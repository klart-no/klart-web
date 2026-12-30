import { BlockList, isIP } from "node:net";
import ipaddr from "ipaddr.js";
import { lookup } from "node:dns";
import https from "node:https";
import type { IncomingMessage } from "node:http";
import { FeedError } from "./busyDays.ts";

// Downloads a supplier's private calendar link from the server. The link is
// supplied by a user, so it is treated as hostile: only https, only public
// addresses (checked at connection time, so a changed DNS answer cannot slip
// through), a few redirects, a small body, a short deadline. Nothing here
// logs or returns the address or the body; failures are codes only.

export type Limits = { bytes: number; ms: number; redirects: number };
export const defaultLimits: Limits = { bytes: 2_000_000, ms: 10_000, redirects: 3 };

// Ranges a calendar link must never point at: this machine, private networks,
// cloud metadata (169.254.169.254), carrier-grade NAT, multicast, documentation
// and translation ranges. Taken from the IANA special-purpose address
// registries (RFC 6890 and the RFCs it lists: 1918, 6598, 3927, 5737, 2544,
// 3068, 4291, 6052, 6666, 3849, 3056, 4193, 2928). Anything public falls
// through. Two independent checks must both pass (see isPublicAddress): this
// hand-written list, and the ipaddr.js library, which tracks the registries
// separately. tests/icalFetch.test.ts compares both with a saved copy of the
// IANA registries, so a gap in either shows up there.
const reserved = new BlockList();
for (const [net, bits] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
] as const) {
  reserved.addSubnet(net, bits, "ipv4");
}
for (const [net, bits] of [
  ["::", 96], // unspecified, loopback and the old IPv4-compatible form
  ["::ffff:0:0:0", 96], // IPv4-translated (SIIT)
  ["64:ff9b::", 96],
  ["100::", 64],
  ["2001::", 23],
  ["2001:db8::", 32],
  ["2002::", 16],
  ["64:ff9b:1::", 48],
  ["100:0:0:1::", 64],
  ["3fff::", 20],
  ["5f00::", 16],
  ["fc00::", 7],
  ["fe80::", 10],
  ["fec0::", 10],
  ["ff00::", 8],
] as const) {
  reserved.addSubnet(net, bits, "ipv6");
}

export function isPublicAddress(address: string): boolean {
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address);
  if (mapped) return isPublicAddress(mapped[1]);
  const family = isIP(address);
  if (family === 0) return false;
  if (reserved.check(address, family === 4 ? "ipv4" : "ipv6")) return false;
  try {
    return ipaddr.parse(address).range() === "unicast";
  } catch {
    return false;
  }
}

// Accepts what a calendar app shows: https, or its webcal alias. Anything else
// (other schemes, passwords in the address, odd ports, raw private addresses)
// is refused before a connection is made.
export function cleanFeedUrl(raw: string): URL {
  let text = raw.trim();
  if (text.length === 0 || text.length > 2048) throw new FeedError("url");
  text = text.replace(/^webcals?:\/\//i, "https://");
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    throw new FeedError("url");
  }
  if (url.protocol !== "https:") throw new FeedError("url");
  if (url.username || url.password) throw new FeedError("url");
  if (url.port && url.port !== "443") throw new FeedError("url");
  const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (!host) throw new FeedError("url");
  if (isIP(host)) {
    if (!isPublicAddress(host)) throw new FeedError("blocked");
  } else if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal") || !host.includes(".")) {
    throw new FeedError("blocked");
  }
  url.hash = "";
  return url;
}

export type Reply = { status: number; location?: string; body: AsyncIterable<Uint8Array> };
export type Open = (url: URL, signal: AbortSignal) => Promise<Reply>;

// Connects to exactly the address that passed the check: the lookup is done
// here, not by the socket, so DNS cannot answer differently a second time.
export const openHttps: Open = (url, signal) =>
  new Promise((resolve, reject) => {
    // A literal address never reaches the lookup below, so check it here too.
    const literal = url.hostname.replace(/^\[|\]$/g, "");
    if (isIP(literal) && !isPublicAddress(literal)) return reject(new FeedError("blocked"));
    const request = https.request(
      url,
      {
        method: "GET",
        signal,
        headers: {
          accept: "text/calendar, text/plain;q=0.5, */*;q=0.1",
          "accept-encoding": "identity",
          "user-agent": "NordicOccasions-calendar-sync",
        },
        lookup: (host, options, done) => {
          lookup(host, { ...options, all: true }, (error, addresses) => {
            const list = Array.isArray(addresses) ? addresses : [];
            if (error || list.length === 0) return done(new FeedError("dns") as never, "", 4);
            if (!list.every((a) => isPublicAddress(a.address))) {
              return done(new FeedError("blocked") as never, "", 4);
            }
            const pick = list[0];
            if (options.all) return done(null, [pick] as never, undefined as never);
            done(null, pick.address, pick.family);
          });
        },
      },
      (res: IncomingMessage) => {
        const location = res.headers.location;
        resolve({ status: res.statusCode ?? 0, location, body: res });
      },
    );
    request.on("error", (error) => reject(error));
    request.end();
  });

export async function fetchFeed(
  raw: string,
  options: { open?: Open; limits?: Partial<Limits> } = {},
): Promise<string> {
  const open = options.open ?? openHttps;
  const limits = { ...defaultLimits, ...options.limits };
  let url = cleanFeedUrl(raw);

  const timer = new AbortController();
  const deadline = setTimeout(() => timer.abort(), limits.ms);
  try {
    for (let hop = 0; ; hop++) {
      let reply: Reply;
      try {
        reply = await open(url, timer.signal);
      } catch (error) {
        throw asFeedError(error, timer.signal);
      }

      if ([301, 302, 303, 307, 308].includes(reply.status)) {
        reply.body[Symbol.asyncIterator]().return?.();
        if (hop >= limits.redirects || !reply.location) throw new FeedError("redirects");
        let next: URL;
        try {
          next = new URL(reply.location, url);
        } catch {
          throw new FeedError("redirects");
        }
        url = cleanFeedUrl(next.href); // same rules on every hop
        continue;
      }
      if (reply.status !== 200) {
        reply.body[Symbol.asyncIterator]().return?.();
        throw new FeedError("status");
      }

      const chunks: Uint8Array[] = [];
      let size = 0;
      try {
        for await (const chunk of reply.body) {
          size += chunk.byteLength;
          if (size > limits.bytes) throw new FeedError("size");
          chunks.push(chunk);
        }
      } catch (error) {
        throw asFeedError(error, timer.signal);
      }
      return new TextDecoder("utf-8", { fatal: false }).decode(Buffer.concat(chunks));
    }
  } finally {
    clearTimeout(deadline);
    timer.abort();
  }
}

function asFeedError(error: unknown, signal: AbortSignal) {
  if (error instanceof FeedError) return error;
  if (signal.aborted) return new FeedError("timeout");
  const code = (error as { code?: string } | null)?.code;
  if (code === "ENOTFOUND" || code === "EAI_AGAIN") return new FeedError("dns");
  if (code === "ABORT_ERR") return new FeedError("timeout");
  return new FeedError("status");
}
