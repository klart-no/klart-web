import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  adminInbox,
  approvalNotice,
  reviewAlert,
  testNotice,
  providerStatus,
  type MailRow,
} from "@/lib/mail/review";
import { post } from "@/lib/mail/transport";

export const ledger = "no_supplier_notifications";
// Profile events are independent of the opt-in booking and sample channels.
export function active(event: MailRow["event"]) {
  return (
    process.env.VERCEL_ENV === "production" &&
    (event === "review"
      ? process.env.ADMIN_REVIEW_EMAIL_ENABLED
      : process.env.SUPPLIER_APPROVAL_EMAIL_ENABLED) !== "false"
  );
}

// The version belongs to the submitted draft or the pending application that was approved.
export async function notifyTransition(
  listing: string,
  version: string,
  event: "approval" | "review",
) {
  if (process.env.VERCEL_ENV !== "production") return "mail-off";
  try {
    const { data } = await createAdminClient()
      .from(ledger)
      .select("id")
      .eq("listing_id", listing)
      .eq("event", event)
      .eq("version_at", version)
      .eq("current_event", true)
      .single();
    if (data) return await dispatch(data.id, false);
  } catch {
    /* A committed moderation decision must survive provider outages. */
  }
  return "mail-failed";
}

async function send(row: MailRow) {
  const key = "supplier-notification/" + row.id;
  if (row.event === "test") return post(adminInbox, key, testNotice);
  const db = createAdminClient();
  const { data: profile } = await db
    .from("listings")
    .select("id,owner_user_id,kind,name,region,updated_at")
    .eq("id", row.listing_id)
    .eq("status", row.event === "approval" ? "published" : "pending")
    .single();
  if (!profile?.owner_user_id) return null;
  if (row.event === "review")
    return post(adminInbox, key, reviewAlert(profile).notice);
  const {
    data: { user },
  } = await db.auth.admin.getUserById(profile.owner_user_id);
  if (!user?.email_confirmed_at || !user.email) return null;
  return post(user.email, key, approvalNotice(profile.kind));
}

// Only a committed event or an authenticated administrator can start a send.
export async function dispatch(id: string, retry: boolean) {
  if (process.env.VERCEL_ENV !== "production") return "mail-off";
  const db = createAdminClient();
  const { data: row } = await db
    .rpc("no_claim_supplier_notification", { p_id: id, p_retry: retry })
    .maybeSingle<MailRow>();
  if (!row) return "mail-failed";
  const enabled = active(row.event);
  let provider_id: string | null = null;
  try {
    if (enabled) provider_id = await send(row);
  } catch {
    /* keep failure details out of the log */
  }
  const state = !enabled ? "off" : provider_id ? "accepted" : "failed";
  const { error } = await db
    .from(ledger)
    .update({ state, provider_id })
    .eq("id", id)
    .eq("attempts", row.attempts)
    .eq("state", "sending")
    .select("id")
    .single();
  if (error || state === "failed") {
    console.error("Supplier notification could not be confirmed", row.id);
    return "mail-failed";
  }
  return state === "off" ? "mail-off" : "mail-accepted";
}

export async function checkDelivery(id: string) {
  const db = createAdminClient();
  const { data } = await db
    .from(ledger)
    .select("provider_id,state")
    .eq("id", id)
    .single();
  const key =
    process.env.RESEND_STATUS_API_KEY || process.env.SUPPLIER_RESEND_API_KEY;
  if (!key || !data?.provider_id) return "unavailable";
  const response = await fetch(
    "https://api.resend.com/emails/" + data.provider_id,
    {
      headers: { Authorization: "Bearer " + key },
      signal: AbortSignal.timeout(10000),
      redirect: "error",
      cache: "no-store",
    },
  );
  if (response.status === 401 || response.status === 403) return "restricted";
  if (!response.ok) return "unavailable";
  const mail = await response.json();
  const state = providerStatus(mail.last_event);
  if (mail.id !== data.provider_id || !state) return "unavailable";
  const { error } = await db
    .from(ledger)
    .update({ state })
    .eq("id", id)
    .eq("state", data.state);
  return error ? "unavailable" : "checked";
}
