/** Server-only Twilio and Resend adapters. Preserve uncertain outcomes to prevent duplicate sends. */
import type { Channel } from "@/lib/invitations";
export type Job = {
  job: string;
  guest: string;
  to: string;
  text: string;
  // Email subject in the guest's language. Falls back to the batch subject.
  subject?: string;
};
type Result = {
  job: string;
  state: "accepted" | "failed" | "unknown";
  reference?: string;
};

// Never return the pilot phone list to the browser. An invalid list disables delivery.
function pilotNumbers() {
  const numbers = (process.env.INVITATION_PILOT_NUMBERS || "")
    .split(",")
    .map((n) => n.trim());
  return numbers.length <= 10 && numbers.every((n) => /^\+47[49]\d{7}$/.test(n))
    ? new Set(numbers)
    : new Set<string>();
}

export function allowedDestinations(numbers: string[]) {
  if (process.env.INVITATION_DELIVERY !== "sms-pilot")
    return process.env.INVITATION_DELIVERY === "live";
  const allowed = pilotNumbers();
  return (
    numbers.length > 0 &&
    numbers.length <= 10 &&
    numbers.every((n) => allowed.has(n))
  );
}

export function channels(actor: string) {
  const env = process.env;
  const pilot = env.INVITATION_DELIVERY === "sms-pilot";
  const live =
    (pilot ? pilotNumbers().size > 0 : env.INVITATION_DELIVERY === "live") &&
    !!actor &&
    env.VERCEL_ENV === "production" &&
    env.INVITATION_SENDERS?.split(",")
      .map((s) => s.trim())
      .includes(actor);
  return {
    sms: !!(
      live &&
      env.TWILIO_ACCOUNT_SID &&
      env.TWILIO_AUTH_TOKEN &&
      env.TWILIO_FROM
    ),
    email: !!(!pilot && live && env.RESEND_API_KEY && env.RESEND_FROM),
  };
}

async function sms(item: Job): Promise<Result> {
  const sid = process.env.TWILIO_ACCOUNT_SID!;
  try {
    const res = await fetch(
      "https://api.twilio.com/2010-04-01/Accounts/" + sid + "/Messages.json",
      {
        method: "POST",
        headers: {
          Authorization:
            "Basic " +
            Buffer.from(sid + ":" + process.env.TWILIO_AUTH_TOKEN).toString(
              "base64",
            ),
        },
        body: new URLSearchParams({
          To: item.to,
          From: process.env.TWILIO_FROM!,
          Body: item.text,
        }),
        signal: AbortSignal.timeout(4500),
        redirect: "error",
      },
    );
    const data = await res.json();
    if (res.ok && data.sid)
      return {
        job: item.job,
        state: ["failed", "undelivered"].includes(data.status)
          ? "failed"
          : "accepted",
        reference: data.sid,
      };
    if (res.status >= 400 && res.status < 500 && res.status !== 408)
      return { job: item.job, state: "failed" };
  } catch {}
  return { job: item.job, state: "unknown" };
}

async function email(items: Job[], subject: string): Promise<Result[]> {
  try {
    const res = await fetch("https://api.resend.com/emails/batch", {
      method: "POST",
      signal: AbortSignal.timeout(12000),
      redirect: "error",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + process.env.RESEND_API_KEY,
        "Idempotency-Key": "wedding-" + items[0].job,
      },
      body: JSON.stringify(
        items.map((item) => ({
          from: process.env.RESEND_FROM,
          to: [item.to],
          subject: item.subject ?? subject,
          text: item.text,
        })),
      ),
    });
    const data = await res.json();
    if (res.ok && data.data?.length === items.length)
      return items.map((item, i) => ({
        job: item.job,
        state: data.data[i]?.id ? "accepted" : "unknown",
        reference: data.data[i]?.id,
      }));
    if ([400, 401, 403, 422, 429].includes(res.status))
      return items.map(({ job }) => ({ job, state: "failed" }));
  } catch {}
  return items.map(({ job }) => ({ job, state: "unknown" }));
}
export async function deliver(
  channel: Channel,
  items: Job[],
  subject: string,
  finish: (rows: Result[]) => Promise<boolean>,
) {
  const results: Result[] = [];
  const size = channel === "sms" ? 10 : 50;
  for (let start = 0; start < items.length; start += size) {
    const group = items.slice(start, start + size);
    const rows =
      channel === "sms"
        ? await Promise.all(group.map(sms))
        : await email(group, subject);
    const stored = await finish(rows);
    results.push(
      ...rows.map((r) =>
        stored ? r : { job: r.job, state: "unknown" as const },
      ),
    );
  }
  return results.map(({ job, state }) => ({
    id: items.find((i) => i.job === job)!.guest,
    state,
  }));
}
