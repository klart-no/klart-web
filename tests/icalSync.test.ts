import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { parseKeyring, seal } from "../src/lib/ical/secret.ts";
import { FeedError } from "../src/lib/ical/busyDays.ts";
import { syncAdvice, syncFeed, syncWindow, windowDays, type SyncFailure } from "../src/lib/ical/sync.ts";

const ring = parseKeyring(`k1:${randomBytes(32).toString("base64")}`);
const url = "https://calendar.example.com/private-token-abc123/a.ics";
const now = new Date("2027-03-10T10:00:00Z");
const feed = (start: string, end: string) =>
  ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//t//t//EN", "BEGIN:VEVENT", "UID:1@t",
   "DTSTAMP:20270101T000000Z", `DTSTART;VALUE=DATE:${start}`, `DTEND;VALUE=DATE:${end}`,
   "SUMMARY:Secret client meeting", "END:VEVENT", "END:VCALENDAR"].join("\r\n");

function store() {
  const log = { applied: [] as [string, string, string[]][], failed: [] as SyncFailure[] };
  return {
    log,
    store: {
      apply: async (f: string, t: string, d: string[]) => void log.applied.push([f, t, d]),
      failed: async (c: SyncFailure) => void log.failed.push(c),
    },
  };
}

test("the window starts today in Oslo and stays inside what the database accepts", () => {
  assert.deepEqual(syncWindow(new Date("2027-03-10T23:30:00Z")).from, "2027-03-11"); // already past midnight in Oslo
  const w = syncWindow(now);
  assert.equal(w.from, "2027-03-10");
  assert.equal((Date.parse(w.to) - Date.parse(w.from)) / 86_400_000, windowDays);
  assert.ok(windowDays <= 800);
});

test("busy days from the feed are handed to the store, and nothing else", async () => {
  const s = store();
  const sealed = seal(url, "L1", ring);
  const result = await syncFeed({ listing: "L1", sealed, ring, store: s.store, now, fetch: async (u) => (assert.equal(u, url), feed("20270601", "20270603")) });
  assert.deepEqual(result, { ok: true, days: 2 });
  assert.deepEqual(s.log.applied, [["2027-03-10", syncWindow(now).to, ["2027-06-01", "2027-06-02"]]]);
  assert.deepEqual(s.log.failed, []);
  assert.ok(!JSON.stringify(s.log).includes("Secret"));
});

test("a failed fetch is recorded by code and nothing is replaced", async () => {
  const s = store();
  const sealed = seal(url, "L1", ring);
  const result = await syncFeed({ listing: "L1", sealed, ring, store: s.store, now, fetch: async () => { throw new FeedError("status"); } });
  assert.deepEqual(result, { ok: false, code: "status" });
  assert.deepEqual(s.log, { applied: [], failed: ["status"] });
});

test("garbage from the feed counts as a format failure, not a crash", async () => {
  const s = store();
  const result = await syncFeed({ listing: "L1", sealed: seal(url, "L1", ring), ring, store: s.store, now, fetch: async () => "<html>not a calendar</html>" });
  assert.deepEqual(result, { ok: false, code: "format" });
  assert.deepEqual(s.log.applied, []);
});

test("a value that will not open (wrong row or missing key) is recorded as key", async () => {
  const s = store();
  const result = await syncFeed({ listing: "L2", sealed: seal(url, "L1", ring), ring, store: s.store, now, fetch: async () => assert.fail("must not fetch") });
  assert.deepEqual(result, { ok: false, code: "key" });
  assert.deepEqual(s.log.failed, ["key"]);
});

test("if the database refuses the days, the failure is recorded as other", async () => {
  const s = store();
  const failing = { ...s.store, apply: async () => { throw new Error("db"); } };
  const result = await syncFeed({ listing: "L1", sealed: seal(url, "L1", ring), ring, store: failing, now, fetch: async () => feed("20270601", "20270602") });
  assert.deepEqual(result, { ok: false, code: "other" });
  assert.deepEqual(s.log.failed, ["other"]);
});

test("every failure code has plain advice without the link or technical words", () => {
  for (const c of ["url","blocked","dns","timeout","size","status","redirects","format","limit","key","other"] as const) {
    const text = syncAdvice(c);
    assert.ok(text.length > 20 && !text.includes("example.com") && !/[A-Z]{3,}-\d/.test(text));
  }
});
