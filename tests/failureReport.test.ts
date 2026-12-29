import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createLimiter,
  parseReport,
  receiveReport,
} from "../src/lib/failureReport.ts";
import { recordFailure } from "../src/lib/diagnostics.ts";

const good = { code: "SUP-001", reason: "database", reference: "a1b2c3d4" };
const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request("http://localhost/api/diagnostics", {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
    headers,
  });

test("accepts exactly a known code, a known reason and an 8 character reference", () => {
  assert.deepEqual(parseReport(good), good);
});

test("rejects anything else, including extra fields and prototype tricks", () => {
  const bad: unknown[] = [
    null,
    "SUP-001",
    [],
    {},
    { ...good, url: "/invitasjon/abc" },
    { ...good, message: "guest@example.test" },
    { code: good.code, reason: good.reason },
    { ...good, code: "NOPE-001" },
    { ...good, code: "__proto__" },
    { ...good, code: "toString" },
    { ...good, reason: "because" },
    { ...good, reference: "A1B2C3D4" },
    { ...good, reference: "a1b2c3d" },
    { ...good, reference: "a1b2c3d4\nforged log line" },
    { ...good, code: ["SUP-001"] },
  ];
  for (const value of bad)
    assert.equal(parseReport(value), null, String(JSON.stringify(value)));
});

test("a valid report is logged like a server failure, tagged as coming from the browser", async (t) => {
  const warn = t.mock.method(console, "warn", () => {});
  const res = await receiveReport(post(good), () => true);
  assert.equal(res.status, 204);
  assert.equal(await res.text(), "");
  assert.deepEqual(warn.mock.calls[0].arguments, [
    "NordicOccasions",
    { ...good, source: "browser" },
  ]);
});

test("invalid, oversized, cross-site and rate limited requests are refused and not logged", async (t) => {
  const warn = t.mock.method(console, "warn", () => {});
  const ok = () => true;
  assert.equal((await receiveReport(post("not json"), ok)).status, 400);
  assert.equal((await receiveReport(post(""), ok)).status, 400);
  assert.equal(
    (await receiveReport(post({ ...good, code: "X" }), ok)).status,
    400,
  );
  assert.equal((await receiveReport(post("x".repeat(600)), ok)).status, 413);
  assert.equal(
    (await receiveReport(post(good, { "sec-fetch-site": "cross-site" }), ok))
      .status,
    403,
  );
  assert.equal((await receiveReport(post(good), () => false)).status, 429);
  assert.equal(warn.mock.callCount(), 0);
});

test("the limiter allows a burst, then blocks until the window has passed", () => {
  let now = 1000;
  const allowed = createLimiter(3, 60_000, () => now);
  assert.deepEqual(
    [allowed(), allowed(), allowed(), allowed()],
    [true, true, true, false],
  );
  now += 59_999;
  assert.equal(allowed(), false);
  now += 1;
  assert.equal(allowed(), true);
});

test("server side failures are not sent anywhere extra", (t) => {
  const warn = t.mock.method(console, "warn", () => {});
  recordFailure("SUP-001", "database");
  assert.equal(warn.mock.callCount(), 1);
});
