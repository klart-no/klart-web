import "server-only";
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
    body: "Dette er en test av e-postvarsler fra NordicOccasions. Ingen booking eller profil er endret.",
    footer: "Denne e-posten er sendt som en test fra administrasjonssiden.",
  });
  const first = await send(
    "booking",
    couple,
    "sample/" + day,
    sample(
      "Åpne Mitt bryllup",
      "/mitt-bryllup?vis=booking#plan-13",
      "Nytt tilbud",
    ),
  );
  const second = await send(
    "supplier",
    supplier,
    "sample/" + day,
    sample("Åpne Min bedrift", "/leverandor/min-bedrift", "Profilvurdering"),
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
        "Idempotency-Key": channel + "/" + id,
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
