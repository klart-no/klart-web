import test from "node:test";
import assert from "node:assert/strict";
import { readMembers } from "../src/lib/wedding.ts";
import { recipient, invitationText } from "../src/lib/invitations.ts";

test("one household keeps four names in order and one SMS destination", () => {
  const form = new FormData();
  const names = ["Anna Charles", "Bo Charles", "Cara Charles", "David Charles"];
  names.forEach((name, index) => form.set("person" + index, name));
  const members = readMembers(form, 4);
  assert.deepEqual(
    members.map((m) => m.name),
    names,
  );
  assert.ok(members.every((m) => !m.allergy && !m.diet && !m.consent));
  const household = {
    id: "household",
    token: "test",
    guest_name: "Charles",
    phone: "90000001",
    attending: null,
    seats: 4,
    note: "",
    members,
  };
  assert.equal(recipient(household, "sms"), "+4790000001");
  const message = invitationText(
    { couple: "A og B", event_date: "2028-07-01", deadline: null },
    household,
    false,
    "https://example.invalid/invitasjon#test",
  );
  assert.equal(message.match(/invitasjon#test/g)?.length, 1);
  assert.ok(!message.includes(names[0]));
});
