/** Receive failure reports from the browser. Only a code, a coarse reason and a reference are accepted. */
import { messages, reasons, type Code } from "./diagnostics.ts";

export type FailureReport = {
  code: Code;
  reason: (typeof reasons)[number];
  reference: string;
};
const maxBytes = 512;

/** Strict allowlist: exactly these three fields, each with a known value. Anything else is rejected. */
export function parseReport(raw: unknown): FailureReport | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const keys = Object.keys(raw).sort().join();
  if (keys !== "code,reason,reference") return null;
  const { code, reason, reference } = raw as Record<string, unknown>;
  if (typeof code !== "string" || !Object.hasOwn(messages, code)) return null;
  if (
    typeof reason !== "string" ||
    !(reasons as readonly string[]).includes(reason)
  )
    return null;
  if (typeof reference !== "string" || !/^[0-9a-f]{8}$/.test(reference))
    return null;
  return {
    code: code as Code,
    reason: reason as FailureReport["reason"],
    reference,
  };
}

/** Allow at most `max` calls per `windowMs`. Per server instance, so it bounds log volume, not abuse in general. */
export function createLimiter(max: number, windowMs: number, now = Date.now) {
  let start = now();
  let count = 0;
  return () => {
    const t = now();
    if (t - start >= windowMs) {
      start = t;
      count = 0;
    }
    return ++count <= max;
  };
}

/** Validate a report request and log it with the same shape as server failures. */
export async function receiveReport(req: Request, allowed: () => boolean) {
  const empty = (status: number) =>
    new Response(null, {
      status,
      headers: { "Cache-Control": "private, no-store" },
    });
  if (req.headers.get("sec-fetch-site") === "cross-site") return empty(403);
  if (Number(req.headers.get("content-length") ?? 0) > maxBytes)
    return empty(413);
  if (!allowed()) return empty(429);
  const text = await req.text().catch(() => "");
  if (!text || text.length > maxBytes) return empty(text ? 413 : 400);
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return empty(400);
  }
  const report = parseReport(raw);
  if (!report) return empty(400);
  console.warn("NordicOccasions", { ...report, source: "browser" });
  return empty(204);
}
