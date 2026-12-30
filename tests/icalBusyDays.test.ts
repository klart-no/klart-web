import { test } from "node:test";
import assert from "node:assert/strict";
import { busyDays, FeedError } from "../src/lib/ical/busyDays.ts";

const wrap = (...events: string[]) =>
  `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//t//t//EN\r\n${events.join("\r\n")}\r\nEND:VCALENDAR\r\n`;
const ev = (...lines: string[]) =>
  ["BEGIN:VEVENT", "UID:" + Math.random().toString(36).slice(2), ...lines, "END:VEVENT"].join("\r\n");
const win = { from: "2027-01-01", to: "2027-12-31" };

test("an all-day event claims its days and not the exclusive end", () => {
  const feed = wrap(ev("DTSTART;VALUE=DATE:20270701", "DTEND;VALUE=DATE:20270703"));
  assert.deepEqual(busyDays(feed, win), ["2027-07-01", "2027-07-02"]);
});

test("an all-day event without an end claims one day", () => {
  const feed = wrap(ev("DTSTART;VALUE=DATE:20270705"));
  assert.deepEqual(busyDays(feed, win), ["2027-07-05"]);
});

test("a timed event is placed on the supplier's local day", () => {
  // 23:30 UTC in June is 01:30 the next day in Oslo.
  const feed = wrap(ev("DTSTART:20270611T233000Z", "DTEND:20270612T003000Z"));
  assert.deepEqual(busyDays(feed, win), ["2027-06-12"]);
});

test("an event across midnight claims both days, one ending at midnight does not", () => {
  const across = wrap(ev("DTSTART:20270612T200000Z", "DTEND:20270612T230000Z"));
  assert.deepEqual(busyDays(across, win), ["2027-06-12", "2027-06-13"]);
  const exact = wrap(
    ev("DTSTART;TZID=Europe/Oslo:20270612T180000", "DTEND;TZID=Europe/Oslo:20270613T000000"),
  );
  assert.deepEqual(busyDays(exact, win), ["2027-06-12"]);
});

test("a zone name without a VTIMEZONE block is still read", () => {
  const feed = wrap(
    ev("DTSTART;TZID=America/New_York:20270612T200000", "DTEND;TZID=America/New_York:20270612T220000"),
  );
  // 20:00 in New York is 02:00 the next day in Oslo.
  assert.deepEqual(busyDays(feed, win), ["2027-06-13"]);
});

test("a VTIMEZONE block in the feed is used", () => {
  const vtz = [
    "BEGIN:VTIMEZONE",
    "TZID:Custom/Far",
    "BEGIN:STANDARD",
    "DTSTART:19700101T000000",
    "TZOFFSETFROM:+1000",
    "TZOFFSETTO:+1000",
    "END:STANDARD",
    "END:VTIMEZONE",
  ].join("\r\n");
  const feed = wrap(vtz, ev("DTSTART;TZID=Custom/Far:20270612T080000", "DTEND;TZID=Custom/Far:20270612T100000"));
  // 08:00 at +10 is 22:00 UTC the day before, 00:00 in Oslo on the 12th.
  assert.deepEqual(busyDays(feed, win), ["2027-06-12"]);
});

test("floating times are read in the supplier's own zone", () => {
  const feed = wrap(ev("DTSTART:20270612T190000", "DTEND:20270612T230000"));
  assert.deepEqual(busyDays(feed, win), ["2027-06-12"]);
});

test("cancelled and free events do not block", () => {
  const feed = wrap(
    ev("DTSTART;VALUE=DATE:20270701", "STATUS:CANCELLED"),
    ev("DTSTART;VALUE=DATE:20270702", "TRANSP:TRANSPARENT"),
    ev("DTSTART;VALUE=DATE:20270703", "STATUS:CONFIRMED", "TRANSP:OPAQUE"),
  );
  assert.deepEqual(busyDays(feed, win), ["2027-07-03"]);
});

test("weekly series honour exclusions and moved occurrences", () => {
  const feed = wrap(
    [
      "BEGIN:VEVENT",
      "UID:series",
      "DTSTART;TZID=Europe/Oslo:20270604T180000",
      "DTEND;TZID=Europe/Oslo:20270604T220000",
      "RRULE:FREQ=WEEKLY;COUNT=4",
      "EXDATE;TZID=Europe/Oslo:20270611T180000",
      "END:VEVENT",
    ].join("\r\n"),
    [
      "BEGIN:VEVENT",
      "UID:series",
      "RECURRENCE-ID;TZID=Europe/Oslo:20270618T180000",
      "DTSTART;TZID=Europe/Oslo:20270619T180000",
      "DTEND;TZID=Europe/Oslo:20270619T220000",
      "END:VEVENT",
    ].join("\r\n"),
  );
  // 4 June, 11 June removed, 18 June moved to 19 June, 25 June.
  assert.deepEqual(busyDays(feed, win), ["2027-06-04", "2027-06-19", "2027-06-25"]);
});

test("an unbounded series stops at the end of the window", () => {
  const feed = wrap(ev("DTSTART;VALUE=DATE:20270101", "RRULE:FREQ=MONTHLY;BYMONTHDAY=15"));
  const days = busyDays(feed, { from: "2027-03-01", to: "2027-05-31" });
  assert.deepEqual(days, ["2027-03-15", "2027-04-15", "2027-05-15"]);
});

test("a series that started long ago still reaches the window", () => {
  const feed = wrap(ev("DTSTART;VALUE=DATE:20200105", "RRULE:FREQ=YEARLY"));
  assert.deepEqual(busyDays(feed, win), ["2027-01-05"]);
});

test("a long event is clipped to the window", () => {
  const feed = wrap(ev("DTSTART;VALUE=DATE:20260101", "DTEND;VALUE=DATE:20300101"));
  const days = busyDays(feed, { from: "2027-02-27", to: "2027-03-02" });
  assert.deepEqual(days, ["2027-02-27", "2027-02-28", "2027-03-01", "2027-03-02"]);
});

test("events outside the window are ignored and the result is sorted and unique", () => {
  const feed = wrap(
    ev("DTSTART;VALUE=DATE:20270302"),
    ev("DTSTART;VALUE=DATE:20270301"),
    ev("DTSTART;VALUE=DATE:20270301"),
    ev("DTSTART;VALUE=DATE:20250101"),
  );
  assert.deepEqual(busyDays(feed, win), ["2027-03-01", "2027-03-02"]);
});

test("text that is not a calendar is refused with a code only", () => {
  for (const bad of ["", "<html>login</html>", "BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\n"]) {
    assert.throws(
      () => busyDays(bad, win),
      (e: unknown) => e instanceof FeedError && e.code === "format" && e.message === "format",
    );
  }
});

test("a feed with too many events is refused", () => {
  const many = Array.from({ length: 10_001 }, () => ev("DTSTART;VALUE=DATE:20270101"));
  assert.throws(() => busyDays(wrap(...many), win), (e: unknown) => e instanceof FeedError && e.code === "limit");
});

test("titles and descriptions never appear in the result or an error", () => {
  const feed = wrap(ev("DTSTART;VALUE=DATE:20270701", "SUMMARY:Secret wedding", "DESCRIPTION:Private"));
  assert.ok(!JSON.stringify(busyDays(feed, win)).includes("Secret"));
});

test("an unknown zone for the supplier is refused", () => {
  assert.throws(() => busyDays(wrap(ev("DTSTART;VALUE=DATE:20270701")), { ...win, zone: "Mars/Base" }), FeedError);
});
