import test from "node:test";
import assert from "node:assert/strict";
import {
  confirmationFor,
  retrySeconds,
} from "../src/lib/signupConfirmation.ts";
const email = "test@example.invalid",
  now = 50000;
test("a signup awaiting email gets a minute, active sessions skip confirmation", () => {
  assert.deepEqual(confirmationFor(email, true, null, false, now), {
    email,
    reason: "signup",
    retryAt: now + 60000,
  });
  assert.equal(confirmationFor(email, true, null, true, now), null);
  assert.equal(confirmationFor(email, false, null, true, now), null);
});
test("repeated signup honors the remaining Supabase cooldown", () => {
  const error = {
    status: 429,
    code: "over_email_send_rate_limit",
    message:
      "For security purposes, you can only request this after 49 seconds.",
  };
  assert.deepEqual(confirmationFor(email, true, error, false, now), {
    email,
    reason: "waiting",
    retryAt: now + 49000,
  });
  assert.equal(retrySeconds({ ...error, message: "after 1 second." }), 1);
  assert.equal(retrySeconds({ ...error, message: "Too many requests" }), 60);
  assert.equal(confirmationFor(email, false, error, false, now), null);
  assert.equal(
    confirmationFor(
      email,
      true,
      { ...error, code: "over_request_rate_limit" },
      false,
      now,
    ),
    null,
  );
});
test("unconfirmed login can request a link, other login errors stay on the form", () => {
  assert.equal(
    confirmationFor(
      email,
      false,
      { code: "email_not_confirmed", message: "unconfirmed" },
      false,
      now,
    )?.reason,
    "unconfirmed",
  );
  assert.equal(
    confirmationFor(
      email,
      false,
      { code: "invalid_credentials", message: "invalid" },
      false,
      now,
    ),
    null,
  );
});
