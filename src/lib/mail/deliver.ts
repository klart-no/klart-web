import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { render, type Notice } from "./render";

export function enabled(channel: "booking" | "supplier") {
  const flag =
    channel === "booking"
      ? process.env.BOOKING_EMAIL_ENABLED
      : process.env.SUPPLIER_EMAIL_ENABLED;
  return flag === "true" && process.env.VERCEL_ENV === "production";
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
        to: [user.email],
        ...render(notice),
      }),
    });
    return response.ok ? "mail-accepted" : "mail-failed";
  } catch {
    return "mail-failed";
  }
}
