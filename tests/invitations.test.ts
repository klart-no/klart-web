import test from "node:test";
import assert from "node:assert/strict";
import {
  validateContacts,
  alignContacts,
  clipboardRows,
  type Contact,
  recipient,
  invitationText,
  canInvite,
} from "../src/lib/invitations.ts";
import { deliver, channels } from "../src/app/api/utsending/provider.ts";
test("spreadsheet paste normalises addresses and blocks duplicates", () => {
  const list = validateContacts(
    alignContacts(
      clipboardRows(
        "Navn\tTelefon\tE-post\nKari; 90000001 ; A@example.invalid\nLise;+47 90000001\nOla;a@example.invalid\nAli;bad\nPer;b@example.invalid",
      ),
    ).map(([n = "", p = "", e = ""]): Contact => [n, p, e]),
    [],
  );
  assert.equal(list.rows.length, 2);
  assert.equal(list.errors.filter(Boolean).length, 3);
  assert.equal(list.rows[0].phone, "+4790000001");
  assert.equal(recipient({ phone: "0047 90000001" }, "sms"), "+4790000001");
  assert.equal(
    recipient(
      { email: "guest@example.invalid,other@example.invalid" },
      "email",
    ),
    "",
  );
});
test("each request is for one recipient, with separate invitation and reminder eligibility", () => {
  const g = {
    guest_name: "Kari",
    token: "test",
    id: "1",
    seats: 1,
    attending: null,
    note: "private",
  };
  const body = invitationText(
    { couple: "A og B", deadline: null, event_date: "2028-01-02" },
    g,
    false,
    "example.invalid/#unique",
  );
  assert.ok(
    body.includes("Kari") &&
      body.includes("#unique") &&
      !body.includes("private"),
  );
  assert.ok(canInvite(g, false));
  assert.ok(canInvite({ ...g, sent_at: "now" }, true));
  assert.ok(!canInvite({ ...g, sent_at: "now", reminded_at: "now" }, true));
  assert.ok(!canInvite({ ...g, attending: 0 }, false));
  assert.ok(!channels("").sms);
});
test("300 isolated messages through each adapter with local fakes only", async (t) => {
  const jobs = Array.from({ length: 300 }, (_, i) => ({
    guest: String(i),
    job: String(i),
    to: "g" + i + "@example.invalid",
    text: "name " + i + " #link" + i,
  }));
  let calls = 0;
  t.mock.method(
    globalThis,
    "fetch",
    async (url: string, options: RequestInit) => {
      calls++;
      if (url.includes("resend.com")) {
        const offset = (calls - 1) * 50;
        const payload = JSON.parse(String(options.body));
        assert.equal(payload.length, 50);
        for (const [i, item] of payload.entries()) {
          assert.deepEqual(item.to, [jobs[offset + i].to]);
          assert.equal(item.text, jobs[offset + i].text);
        }
        return Response.json({
          data: jobs
            .slice(offset, offset + 50)
            .map((j) => ({ id: "email" + j.job })),
        });
      }
      const params = options.body as URLSearchParams;
      const i = Number(params.get("To")!.slice(-3));
      assert.equal(params.get("Body"), jobs[i].text);
      if (i === 0) throw Error("timeout");
      if (i === 1) return Response.json({}, { status: 400 });
      return Response.json({ sid: "sms" + i, status: "queued" });
    },
  );
  const email = await deliver("email", jobs, "test", async () => true);
  assert.ok(email.every((row) => row.state === "accepted"));
  const sms = await deliver(
    "sms",
    jobs.map((j, i) => ({
      ...j,
      to: "+4790000" + String(i).padStart(3, "0"),
    })),
    "test",
    async () => true,
  );
  assert.equal(sms.filter((r) => r.state === "accepted").length, 298);
  assert.equal(sms[0].state, "unknown");
  assert.equal(sms[1].state, "failed");
  assert.equal(calls, 306);
});
test("Excel headers, blank cells and 300 contacts", () => {
  assert.deepEqual(
    alignContacts(
      clipboardRows("Email\tFull name\tPhone number\r\na@b.no\tA B\t\r\n"),
    ),
    [["A B", "", "a@b.no"]],
  );
  assert.deepEqual(
    alignContacts(
      clipboardRows("Fullt navn\tE-post\nOla Nordmann\tola@example.no"),
    ),
    [["Ola Nordmann", "", "ola@example.no"]],
  );
  assert.throws(() => alignContacts([["Navn", "Mobil", "Telefon"]]));
  const contacts = Array.from({ length: 300 }, (_, i): Contact => [
    "Guest " + i,
    String(90000000 + i),
    "",
  ]);
  assert.equal(validateContacts(contacts, []).rows.length, 300);
});
test("custom text uses the intended guest and always includes a personal link", () => {
  const w = { couple: "A og B", event_date: "2028-08-10", deadline: null };
  const g = {
    guest_name: "Anne A",
    id: "1",
    seats: 1,
    attending: null,
    token: "2",
    note: "",
  };
  assert.equal(
    invitationText(w, g, false, "private", "Hei {fornavn} fra {brudepar}"),
    "Hei Anne fra A og B\nprivate",
  );
  assert.equal(
    invitationText(w, g, false, "private", "{navn} {lenke}"),
    "Anne A private",
  );
});
