import test from "node:test";
import assert from "node:assert/strict";
import {
  upcomingBookings,
  type Thread,
} from "../src/components/bookings/model.ts";

test("next booking includes today's reservations and flags pending cancellations without changing inbox order", () => {
  const make = (
    id: string,
    day: string,
    stage: Thread["stage"],
    start = "18:00",
  ) => ({ id, day, stage, agreement: { start } }) as Thread;
  const rows = [
    make("later", "2027-06-02", "confirmed"),
    make("past", "2027-05-31", "confirmed"),
    make("released", "2027-06-01", "cancelled"),
    make("quote", "2027-06-01", "quoted"),
    make("evening", "2027-06-01", "confirmed"),
    make("morning", "2027-06-01", "cancel_pending", "09:00"),
  ];
  assert.deepEqual(
    upcomingBookings(rows, "2027-06-01").map((r) => r.id),
    ["morning", "evening", "later"],
  );
  assert.equal(rows[0].id, "later");
  assert.deepEqual(upcomingBookings(rows, "2027-06-03"), []);
});
