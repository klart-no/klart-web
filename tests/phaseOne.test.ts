import test from "node:test";
import assert from "node:assert/strict";
import {
  canInvite,
  invitationText,
  recipient,
} from "../src/lib/invitations.ts";
import { demoPlan, type Guest } from "../src/lib/wedding.ts";

const w = demoPlan().wedding;
const household: Guest = {
  guest_name: "Familien Charles",
  id: "example",
  token: "example",
  seats: 4,
  attending: null,
  note: "",
};
test("one family greeting and one private link for a household", () => {
  assert.match(
    invitationText(w, household, false, "LINK"),
    /^Hei Familien Charles! .*dere /,
  );
  assert.equal(
    invitationText(
      w,
      household,
      false,
      "LINK",
      "Hei {fornavn}! Kan {du} komme?",
    ),
    "Hei Familien Charles! Kan dere komme?\nLINK",
  );
  assert.equal(
    invitationText(
      w,
      { ...household, seats: 1, guest_name: "Ada Hansen" },
      false,
      "LINK",
      "Hei {fornavn}! Kan {du} komme? {lenke}",
    ),
    "Hei Ada! Kan du komme? LINK",
  );
});
test("ten household messages have ten unique destinations and links", () => {
  const numbers = new Set();
  for (let i = 0; i < 10; i++) {
    const g = { ...household, phone: "9000000" + i, token: "link-" + i };
    numbers.add(recipient(g, "sms"));
    assert.deepEqual(invitationText(w, g, false, g.token).match(/link-\d/g), [
      g.token,
    ]);
  }
  assert.equal(numbers.size, 10);
});
test("only sent, unanswered households can be reminded once", () => {
  const sent = { ...household, sent_at: "2026-01-01" };
  assert.equal(canInvite(household, true), false);
  assert.equal(canInvite(sent, false), false);
  assert.equal(canInvite(sent, true), true);
  assert.equal(canInvite({ ...sent, attending: 0 }, true), false);
  assert.equal(canInvite({ ...sent, reminded_at: sent.sent_at }, true), false);
});
