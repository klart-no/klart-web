import "server-only";
import { reviewAlert, type Submission } from "./review";
import { createAdminClient } from "@/lib/supabase/admin";
import { render, type Notice } from "./render";

type Channel = "booking" | "supplier";
function mode(channel: Channel) {
  if (process.env.VERCEL_ENV !== "production") return "off";
  const flag =
    channel === "booking"
      ? process.env.BOOKING_EMAIL_ENABLED
      : process.env.SUPPLIER_EMAIL_ENABLED;
  return flag === "test" || flag === "true" ? flag : "off";
}

// Test mode requires exactly two distinct server-configured inboxes.
export function testRecipients() {
  const emails = (process.env.NOTIFICATION_TEST_RECIPIENTS ?? "")
    .split(",")
    .map((v) => v.trim().toLowerCase());
  return emails.length === 2 &&
    new Set(emails).size === 2 &&
    emails.every((v) => /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(v))
    ? emails
    : [];
}
export function testing() {
  return (
    mode("booking") === "test" &&
    mode("supplier") === "test" &&
    testRecipients().length === 2
  );
}
export function enabled(channel: Channel) {
  return mode(channel) !== "off";
}

export async function deliver(
  channel: "booking" | "supplier",
  account: string,
  id: string,
  notice: Notice,
) {
  if (!enabled(channel)) return "mail-off";
  const key = process.env.SUPPLIER_RESEND_API_KEY;
  if (!key) return "mail-failed";
  try {
    const {
      data: { user },
    } = await createAdminClient().auth.admin.getUserById(account);
    if (!user?.email_confirmed_at || !user.email) return "mail-failed";
    return await send(channel, user.email, id, notice);
  } catch {
    return "mail-failed";
  }
}

// A sample uses no real booking, review decision, or recipient supplied by the browser.
export async function sendSamples() {
  if (!testing()) return false;
  const [couple, supplier] = testRecipients();
  const day = new Date().toISOString().slice(0, 10);
  const sample = (label: string, path: string, subject: string) => ({
    label,
    path,
    subject: "Test · " + subject,
    body: "Slik vil et varsel fra NordicOccasions se ut.",
    footer: "Testmelding · Ingen profiler eller bookinger er endret.",
  });
  const first = await send(
    "booking",
    couple,
    "sample/" + day,
    sample(
      "Gå til Mitt bryllup",
      "/mitt-bryllup?vis=booking#plan-13",
      "Nytt tilbud",
    ),
  );
  const second = await send(
    "supplier",
    supplier,
    "sample/" + day,
    sample("Gå til Min bedrift", "/leverandor/min-bedrift", "Profilvurdering"),
  );
  return first === "mail-accepted" && second === "mail-accepted";
}
async function send(
  channel: Channel,
  email: string,
  id: string,
  notice: Notice,
) {
  const setting = mode(channel);
  if (
    setting === "off" ||
    (setting === "test" && !testRecipients().includes(email.toLowerCase()))
  )
    return "mail-off";
  return post(email, channel + "/" + id, notice);
}

// This channel only delivers to the fixed NordicOccasions review inbox.
export async function notifyReview(row: Submission) {
  if (
    process.env.VERCEL_ENV !== "production" ||
    process.env.ADMIN_REVIEW_EMAIL_ENABLED === "false"
  )
    return;
  const { recipient, key, notice } = reviewAlert(row);
  if ((await post(recipient, key, notice)) !== "mail-accepted")
    console.error(
      "Supplier review alert failed",
      process.env.SUPPLIER_RESEND_API_KEY
        ? "Resend request failed"
        : "Missing mail key",
    );
}

async function post(email: string, idempotencyKey: string, notice: Notice) {
  const key = process.env.SUPPLIER_RESEND_API_KEY;
  if (!key) return "mail-failed";
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(6000),
      redirect: "error",
      headers: {
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify({
        from: "NordicOccasions <noreply@mail.nordicoccasions.no>",
        to: [email],
        ...render(notice),
      }),
    });
    return response.ok ? "mail-accepted" : "mail-failed";
  } catch {
    return "mail-failed";
  }
}
