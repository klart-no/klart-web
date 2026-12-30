import test from "node:test";
import assert from "node:assert/strict";
import {
  readMembers,
  readRsvpMembers,
  validMembers,
} from "../src/lib/wedding.ts";

test("a fresh household confirmation covers all dietary entries and preserves the selected seats", () => {
  const data = new FormData();
  for (const [i, name] of ["Anna", "Lise", "Bo"].entries())
    data.set("person" + i, name);
  data.set("slot1", "3");
  data.set("allergy0", "Egg");
  data.set("diet1", "Vegetar");
  data.set("consent0", "on");
  assert.equal(readRsvpMembers(data, 3), null);
  data.set("householdConsent", "yes");
  const members = readRsvpMembers(data, 3);
  assert.ok(members && validMembers(members, 3));
  assert.deepEqual(
    members.map((m) => m.consent),
    [true, true, false],
  );
  assert.equal(members[1].slot, "3");
  assert.deepEqual(
    readMembers(data, 3).map((m) => m.consent),
    [true, false, false],
  );
});
test("declining needs no confirmation and an unchecked acceptance is blocked", () => {
  const data = new FormData();
  assert.deepEqual(readRsvpMembers(data, 0), []);
  data.set("person0", "Kari");
  assert.equal(readRsvpMembers(data, 1), null);
  data.set("householdConsent", "yes");
  assert.ok(validMembers(readRsvpMembers(data, 1), 1));
});
