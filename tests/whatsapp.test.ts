import test from "node:test";
import assert from "node:assert/strict";
import {
  whatsappDraft,
  invitationPath,
  invitationText,
  recipient,
} from "../src/lib/invitations.ts";
test("ten private WhatsApp drafts preserve each recipient, language and fragment", () => {
  const w = { couple: "Åse & Bjørn", event_date: "2028-08-14", deadline: null };
  const links = new Set();
  for (let i = 0; i < 10; i++) {
    const lang = i % 2 ? "en" : "nb";
    const guest = {
      id: String(i),
      token: "private-" + i,
      guest_name: "Family " + i,
      note: "",
      seats: 4,
      attending: null,
      phone: "9000000" + i,
    };
    const link =
      "https://www.nordicoccasions.no" + invitationPath(lang, guest.token);
    const message = invitationText(
      w,
      guest,
      i > 5,
      link,
      "{navn} 💍 {brudepar}\n{lenke}",
      lang,
    );
    const draft = new URL(whatsappDraft(recipient(guest, "sms"), message));
    assert.equal(draft.origin, "https://wa.me");
    assert.equal(draft.pathname, "/479000000" + i);
    assert.equal(draft.hash, "");
    assert.equal(draft.searchParams.get("text"), message);
    assert.equal(message.split(link).length, 2);
    links.add(draft.href);
  }
  assert.equal(links.size, 10);
});
test("only a single normalized phone number can open a WhatsApp chat", () => {
  for (const raw of [
    "",
    "90000000",
    "+04711111111",
    "+4790000000,+4790000001",
    "+4790000000?text=extra",
  ])
    assert.throws(() => whatsappDraft(raw, "Hello"));
  assert.equal(
    whatsappDraft("+447700900000", "Hello"),
    "https://wa.me/447700900000?text=Hello",
  );
});
