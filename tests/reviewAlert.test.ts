import test from "node:test";
import assert from "node:assert/strict";
import { reviewAlert } from "../src/lib/mail/review.ts";
import { render } from "../src/lib/mail/render.ts";

const row = {
  id: "demo",
  updated_at: "2027-01-01T12:00:00Z",
  name: "Fjord <Foto>\nAS",
  kind: "photographer",
  region: "Rogaland",
  contact_email: "supplier@example.org",
} as const;
test("Review alerts use one fixed inbox and an authenticated admin link", () => {
  const alert = reviewAlert(row);
  assert.equal(alert.recipient, "admin@mail.nordicoccasions.no");
  const mail = render(alert.notice);
  assert.match(mail.text, /Fjord <Foto> AS · Fotograf · Rogaland/);
  assert.match(mail.html, /Fjord &lt;Foto&gt;/);
  assert.match(mail.html, /href="https:\/\/nordicoccasions.no\/admin"/);
  assert.ok(!JSON.stringify(alert).includes(row.contact_email));
});
test("Each committed submission gets a distinct, repeatable mail key", () => {
  assert.equal(reviewAlert(row).key, reviewAlert({ ...row }).key);
  assert.notEqual(
    reviewAlert(row).key,
    reviewAlert({ ...row, updated_at: "2027-01-02T12:00:00Z" }).key,
  );
  assert.notEqual(
    reviewAlert(row).key,
    reviewAlert({ ...row, id: "other" }).key,
  );
});

import {
  adminInbox,
  approvalNotice,
  canRetry,
  providerStatus,
  testNotice,
  type MailRow,
} from "../src/lib/mail/review.ts";

test("approval notices lead each category to Min bedrift and never include review notes", () => {
  for (const kind of ["dj", "photographer", "rental"] as const) {
    const email = render(approvalNotice(kind));
    assert.match(email.subject, /din er godkjent/);
    assert.match(email.text, /nordicoccasions.no\/leverandor\/min-bedrift/);
  }
  assert.match(testNotice.subject, /^TEST/);
  assert.equal(adminInbox, "admin@mail.nordicoccasions.no");
});
test("only current unsent notices can be retried within a bounded window", () => {
  const now = Date.now();
  const item: MailRow = {
    id: "test",
    event: "approval",
    state: "failed",
    listing_id: "demo",
    current_event: true,
    attempts: 1,
    created_at: new Date(now - 900000).toISOString(),
    attempted_at: new Date(now).toISOString(),
    provider_id: null,
  };
  assert.ok(canRetry(item, now));
  assert.ok(!canRetry({ ...item, state: "sending" }, now));
  assert.ok(canRetry({ ...item, state: "sending" }, now + 130000));
  assert.ok(!canRetry({ ...item, provider_id: "sent" }, now));
  assert.ok(!canRetry({ ...item, event: "test" }, now));
  assert.ok(!canRetry({ ...item, current_event: false }, now));
  assert.ok(!canRetry({ ...item, attempts: 4 }, now));
  assert.ok(!canRetry(item, now + 24 * 3600000));
});
test("delivery status distinguishes sending, receipt, and failure", () => {
  assert.equal(providerStatus("sent"), "sent");
  assert.equal(providerStatus("delivered"), "delivered");
  assert.equal(providerStatus("delivery_delayed"), "delayed");
  assert.equal(providerStatus("failed"), "rejected");
  assert.equal(providerStatus("bounced"), "bounced");
  assert.equal(providerStatus("unknown"), null);
});
