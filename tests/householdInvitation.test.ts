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

import { invitationPath } from "../src/lib/invitations.ts";
import { keepInvitees, meals } from "../src/lib/wedding.ts";
test("English message, reminder and custom text share one language-specific link", () => {
  const w = {
    couple: "A & B",
    event_date: "2030-08-14",
    deadline: "2030-06-01",
  };
  const g = {
    guest_name: "Charles family",
    id: "id",
    token: "private",
    seats: 5,
    attending: null,
    note: "",
  };
  const url = invitationPath("en", g.token);
  assert.equal(url, "/invitasjon?lang=en#private");
  assert.equal(invitationPath("nb", g.token), "/invitasjon#private");
  for (const template of [
    "",
    "Hello {navn}, please reply by {svarfrist} {lenke}",
  ]) {
    for (const reminder of [true, false]) {
      const message = invitationText(w, g, reminder, url, template, "en");
      assert.ok(message.includes("1 June 2030"));
      assert.equal(message.split(url).length, 2);
      assert.ok(message.includes(g.guest_name));
    }
  }
});
test("partial replies retain names and clear food information for declined people", () => {
  const members = ["Ada", "Bo", "Bo"].map((name, i) => ({
    name,
    slot: String(i),
    diet: "",
    allergy: "Egg",
    consent: true,
  }));
  const guest = {
    guest_name: "Family",
    id: "id",
    token: "t",
    seats: 3,
    attending: 1,
    note: "",
    members,
  };
  const next = keepInvitees(guest, [members[2]]);
  assert.deepEqual(
    next.map((m) => m.slot),
    ["2", "0", "1"],
  );
  assert.ok(next.slice(1).every((m) => !m.allergy && !m.consent));
  assert.equal(meals([{ ...guest, members: next }], null).length, 1);
  assert.equal(keepInvitees(guest, []).length, 3);
});
