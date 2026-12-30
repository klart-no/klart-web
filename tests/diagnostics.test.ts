import { test } from "node:test";
import assert from "node:assert/strict";
import {
  failureResponse,
  responseIssue,
  issue,
  issueUnlessFixable,
  explain,
  DisplayError,
  recordFailure,
  reasonFor,
  messages,
  type Code,
} from "../src/lib/diagnostics.ts";
import { demoPlan } from "../src/lib/wedding.ts";
import { weddingWrites } from "../src/components/wedding/weddingWrites.ts";

test("the API and support message share a reference without a duplicate browser log", async (t) => {
  const warn = t.mock.method(console, "warn", () => {});
  const res = failureResponse("RSVP-001", 503, "database");
  assert.equal(res.status, 503);
  assert.match(res.headers.get("Cache-Control")!, /no-store/);
  assert.equal(await res.json(), null);
  const reference = res.headers.get("X-Error-Reference")!;
  assert.match(reference, /^[a-f0-9]{8}$/);
  assert.ok(responseIssue(res, "RSVP-002").includes("RSVP-001 · " + reference));
  assert.equal(warn.mock.callCount(), 1);
  assert.deepEqual(warn.mock.calls[0].arguments, [
    "NordicOccasions",
    { reference, code: "RSVP-001", reason: "database" },
  ]);
});
test("unexpected messages, request values and untrusted headers never become log fields", (t) => {
  const warn = t.mock.method(console, "warn", () => {});
  const secret = "guest@example.test /invitasjon#private allergy";
  assert.ok(!explain(Error(secret), "PHOTO-001").includes(secret));
  issue("AUTH-001", "access", secret);
  recordFailure(secret as Code, secret as never);
  for (const code of ["__proto__", secret, "PLAN-001"]) {
    const res = new Response(null, {
      status: 429,
      headers: { "X-Error-Code": code, "X-Error-Reference": secret },
    });
    const message = responseIssue(res, "INV-001");
    assert.match(message, /INV-001/);
    assert.ok(!message.includes(secret));
  }
  for (const call of warn.mock.calls)
    assert.ok(!JSON.stringify(call.arguments).includes(secret));
  assert.equal(
    explain(new DisplayError("Velg en fil"), "SUP-002"),
    "Velg en fil",
  );
});
test("quota, access and stale data are distinct and each code has recovery text", () => {
  assert.equal(reasonFor(409), "conflict");
  assert.equal(reasonFor(403), "access");
  assert.equal(reasonFor(429), "limit");
  for (const [code, text] of Object.entries(messages)) {
    assert.match(code, /^[A-Z]+-\d{3}$/);
    assert.ok(text.length > 15);
  }
});
test("save context differentiates budget, guest, import and general edits without including payloads", async () => {
  const plan = demoPlan();
  const codes: Code[] = [];
  const writes = weddingWrites(
    null,
    {
      plan,
      target: "demo",
      demo: true,
      lastSavedRevision: { current: undefined },
      setPlan: () => assert.fail(),
    },
    async (_fn, code) => {
      codes.push(code);
      return false;
    },
  );
  await writes.save({ ...plan.wedding, budget: 50000 });
  await writes.save({ ...plan.wedding, venue: "Example" });
  await writes.change(plan.guests[0], "edit");
  await writes.importGuests([plan.guests[1]]);
  assert.deepEqual(codes, ["BUD-001", "PLAN-002", "GUEST-001", "GUEST-003"]);
});

test("a mistake the person can fix shows plain advice, with no code, log or report", (t) => {
  const warn = t.mock.method(console, "warn", () => {});
  for (const status of [400, 401, 403, 422, 429]) {
    const text = issueUnlessFixable(status, "AUTH-002", "Sjekk e-post og passord.");
    assert.equal(text, "Sjekk e-post og passord.", String(status));
  }
  assert.equal(warn.mock.callCount(), 0);
});

test("a failure on our side still shows a code and a reference, and is logged once", (t) => {
  const warn = t.mock.method(console, "warn", () => {});
  for (const status of [0, 500, 502, 503]) {
    warn.mock.resetCalls();
    const text = issueUnlessFixable(status, "AUTH-002", "Kunne ikke logge inn.");
    assert.match(text, /^Kunne ikke logge inn\. \(Feilkode AUTH-002 · [a-f0-9]{8}\)$/, String(status));
    assert.equal(warn.mock.callCount(), 1);
  }
});
