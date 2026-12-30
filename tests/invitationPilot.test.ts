import test from "node:test";
import assert from "node:assert/strict";
import {
  channels,
  allowedDestinations,
  deliver,
} from "../src/app/api/utsending/provider.ts";
import { invitationText } from "../src/lib/invitations.ts";

test("restricted SMS pilot validates all destinations before sending, without enabling email", async (t) => {
  const numbers = Array.from({ length: 10 }, (_, i) => "+479000000" + i);
  const old = process.env;
  t.after(() => {
    process.env = old;
  });
  process.env = {
    NODE_ENV: "test",
    INVITATION_DELIVERY: "sms-pilot",
    INVITATION_SENDERS: "couple",
    VERCEL_ENV: "production",
    TWILIO_ACCOUNT_SID: "fake",
    TWILIO_AUTH_TOKEN: "fake",
    TWILIO_FROM: "fake",
    RESEND_API_KEY: "fake",
    RESEND_FROM: "fake",
  };
  assert.equal(channels("couple").sms, false);
  process.env.INVITATION_PILOT_NUMBERS = numbers.join(",");
  assert.deepEqual(channels("couple"), { sms: true, email: false });
  assert.equal(channels("other").sms, false);
  assert.ok(allowedDestinations(numbers));
  assert.ok(!allowedDestinations([...numbers.slice(1), "+4791111111"]));
  const jobs = numbers.map((to, i) => ({
    job: String(i),
    guest: String(i),
    to,
    text: invitationText(
      { couple: "A og B", event_date: "2028-01-02", deadline: null },
      {
        id: String(i),
        guest_name: "Åse" + i,
        token: "test" + i,
        attending: null,
        seats: 1,
        note: "",
      },
      false,
      "https://example.invalid/invitasjon#test" + i,
    ),
  }));
  const received = new Map<string, string>();
  t.mock.method(
    globalThis,
    "fetch",
    async (_url: string, options: RequestInit) => {
      const params = options.body as URLSearchParams;
      received.set(params.get("To")!, params.get("Body")!);
      return Response.json({ sid: "fake", status: "queued" });
    },
  );
  const results = await deliver("sms", jobs, "Test", async () => true);
  assert.equal(results.filter((r) => r.state === "accepted").length, 10);
  assert.equal(received.size, 10);
  numbers.forEach((n, i) =>
    assert.match(
      received.get(n)!,
      new RegExp("Åse" + i + "!.*#test" + i + " "),
    ),
  );
  process.env.INVITATION_PILOT_NUMBERS += ",PlusOne";
  assert.equal(channels("couple").sms, false);
  assert.ok(!allowedDestinations(numbers));
  process.env.INVITATION_PILOT_NUMBERS = numbers.join(",");
  process.env.VERCEL_ENV = "preview";
  assert.equal(channels("couple").sms, false);
  delete process.env.INVITATION_DELIVERY;
  process.env.VERCEL_ENV = "production";
  assert.equal(channels("couple").sms, false);
  assert.ok(!allowedDestinations(numbers));
});
