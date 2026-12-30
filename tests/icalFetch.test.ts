import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cleanFeedUrl, fetchFeed, isPublicAddress, openHttps, type Open } from "../src/lib/ical/fetchFeed.ts";
import { FeedError } from "../src/lib/ical/busyDays.ts";

const code = (c: string) => (e: unknown) => e instanceof FeedError && e.code === c && e.message === c;

async function* chunks(...parts: string[]) {
  for (const p of parts) yield new TextEncoder().encode(p);
}
const reply = (status: number, body = "", location?: string) => ({ status, location, body: chunks(body) });

test("private, loopback and reserved addresses are refused, public ones allowed", () => {
  for (const a of ["127.0.0.1", "10.1.2.3", "172.16.0.1", "172.31.255.255", "192.168.1.1", "169.254.169.254",
    "100.64.0.1", "0.0.0.0", "224.0.0.1", "255.255.255.255", "::1", "::", "fe80::1", "fc00::1", "fd12::1",
    "::ffff:127.0.0.1", "::ffff:10.0.0.1", "::ffff:7f00:1", "::127.0.0.1", "::7f00:1", "::ffff:0:7f00:1", "64:ff9b::7f00:1", "2002::1", "not-an-ip", ""]) {
    assert.equal(isPublicAddress(a), false, a);
  }
  for (const a of ["8.8.8.8", "93.184.216.34", "172.32.0.1", "2606:4700:4700::1111", "::ffff:8.8.8.8"]) {
    assert.equal(isPublicAddress(a), true, a);
  }
});

test("only https links in the normal form are accepted; webcal becomes https", () => {
  assert.equal(cleanFeedUrl("webcal://calendar.example.com/a.ics#x").href, "https://calendar.example.com/a.ics");
  assert.equal(cleanFeedUrl("  https://calendar.example.com/a.ics?t=1 ").search, "?t=1");
  for (const bad of ["http://example.com/a.ics", "ftp://example.com/a", "file:///etc/passwd", "javascript:alert(1)",
    "https://user:pw@example.com/a", "https://example.com:8443/a", "", "   ", "nonsense", "https://" + "a".repeat(2100) + ".com"]) {
    assert.throws(() => cleanFeedUrl(bad), code("url"), bad.slice(0, 40));
  }
});

test("names and literals that point inside are refused before any connection", () => {
  for (const bad of ["https://localhost/a", "https://printer.local/a", "https://db.internal/a", "https://intranet/a",
    "https://127.0.0.1/a", "https://[::1]/a", "https://169.254.169.254/latest/meta-data", "https://10.0.0.5/a",
    "https://[::ffff:7f00:1]/a", "https://2130706433/a"]) {
    assert.throws(() => cleanFeedUrl(bad), (e: unknown) => e instanceof FeedError && (e.code === "blocked" || e.code === "url"), bad);
  }
});

test("the real connector refuses loopback, by literal and by name, without connecting", async () => {
  const ac = new AbortController();
  for (const target of ["https://127.0.0.1/a", "https://[::1]/a", "https://localhost/a"]) {
    await assert.rejects(openHttps(new URL(target), ac.signal), code("blocked"), target);
  }
});

test("a good feed is returned as text", async () => {
  const open: Open = async () => reply(200, "BEGIN:VCALENDAR\r\nEND:VCALENDAR");
  assert.equal(await fetchFeed("https://calendar.example.com/a.ics", { open }), "BEGIN:VCALENDAR\r\nEND:VCALENDAR");
});

test("redirects are followed with the same rules on every hop, and capped", async () => {
  const seen: string[] = [];
  const hop: Open = async (url) => {
    seen.push(url.hostname);
    return url.hostname === "a.example.com" ? reply(302, "", "https://b.example.com/x") : reply(200, "ok");
  };
  assert.equal(await fetchFeed("https://a.example.com/", { open: hop }), "ok");
  assert.deepEqual(seen, ["a.example.com", "b.example.com"]);

  const toPrivate: Open = async () => reply(302, "", "https://169.254.169.254/latest");
  await assert.rejects(fetchFeed("https://a.example.com/", { open: toPrivate }), code("blocked"));
  const toHttp: Open = async () => reply(302, "", "http://example.com/");
  await assert.rejects(fetchFeed("https://a.example.com/", { open: toHttp }), code("url"));
  const loop: Open = async () => reply(301, "", "https://a.example.com/");
  await assert.rejects(fetchFeed("https://a.example.com/", { open: loop }), code("redirects"));
  const noLocation: Open = async () => reply(302);
  await assert.rejects(fetchFeed("https://a.example.com/", { open: noLocation }), code("redirects"));
});

test("error statuses and oversized bodies are refused", async () => {
  for (const status of [204, 401, 403, 404, 410, 500]) {
    await assert.rejects(fetchFeed("https://a.example.com/", { open: async () => reply(status, "x") }), code("status"));
  }
  const big: Open = async () => ({ status: 200, body: chunks("x".repeat(600), "x".repeat(600)) });
  await assert.rejects(fetchFeed("https://a.example.com/", { open: big, limits: { bytes: 1000 } }), code("size"));
});

test("a server that never answers times out", async () => {
  const hang: Open = (_url, signal) => new Promise((_, reject) => signal.addEventListener("abort", () => reject(new Error("aborted"))));
  await assert.rejects(fetchFeed("https://a.example.com/", { open: hang, limits: { ms: 30 } }), code("timeout"));
  const slow: Open = async (_url, signal) => ({
    status: 200,
    body: (async function* () {
      yield new TextEncoder().encode("a");
      await new Promise((_, reject) => signal.addEventListener("abort", () => reject(new Error("aborted"))));
    })(),
  });
  await assert.rejects(fetchFeed("https://a.example.com/", { open: slow, limits: { ms: 30 } }), code("timeout"));
});

test("errors never contain the address", async () => {
  const secret = "https://calendar.example.com/private-token-abc123/a.ics";
  for (const status of [403, 500]) {
    await assert.rejects(fetchFeed(secret, { open: async () => reply(status) }),
      (e: unknown) => e instanceof Error && !e.message.includes("abc123") && !JSON.stringify(e).includes("abc123"));
  }
});

// tests/fixtures/iana-special-registry.json is a saved copy of IANA's IPv4 and
// IPv6 special-purpose address registries (fetched 2026-12-30; the two CSV
// addresses are listed under "source" in the file; to refresh, download them
// again and rebuild the JSON the same way). Every block
// that is not globally reachable must be refused at both ends.
const registry = JSON.parse(readFileSync(new URL("./fixtures/iana-special-registry.json", import.meta.url), "utf8")) as {
  entries: { block: string; name: string; reachable: boolean | null; first: string; last: string }[];
};

test("every block the registries say is not globally reachable is refused", () => {
  const missed = registry.entries
    .filter((e) => e.reachable !== true)
    .filter((e) => isPublicAddress(e.first) || isPublicAddress(e.last))
    .map((e) => `${e.block} ${e.name}`);
  assert.deepEqual(missed, []);
});

test("the only registry blocks we refuse although they are reachable are the ones we chose to", () => {
  // Anycast helper services (AS112, AMT, PCP), address translation and ranges inside
  // 2001::/23 are refused on purpose: a calendar never lives there.
  const chosen = new Set([
    "192.0.0.9/32", "192.0.0.10/32", "64:ff9b::/96", "2001:1::1/128", "2001:1::2/128", "2001:1::3/128",
    "2001:3::/32", "2001:4:112::/48", "2001:20::/28", "2001:30::/28",
    "192.31.196.0/24", "192.52.193.0/24", "192.175.48.0/24", "2620:4f:8000::/48",
  ]);
  const refused = registry.entries
    .filter((e) => e.reachable === true && (!isPublicAddress(e.first) || !isPublicAddress(e.last)))
    .map((e) => e.block);
  assert.deepEqual(new Set(refused), chosen);
  // The rest are public and must stay usable.
  for (const e of registry.entries.filter((x) => x.reachable === true && !chosen.has(x.block))) {
    assert.equal(isPublicAddress(e.first), true, e.block);
  }
});

test("multicast and old site-local ranges, which the special registries leave out, are refused", () => {
  for (const a of ["224.0.0.1", "239.255.255.255", "ff02::1", "ff0e::1", "fec0::1", "255.255.255.255"]) {
    assert.equal(isPublicAddress(a), false, a);
  }
});
