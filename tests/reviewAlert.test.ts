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
