import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

// Only call after no_supplier_decide has authorized and committed the transition.
// Never use an address, name or free-text reason from the admin form in email.
export async function notifyDecision(
  id: string,
  decision: string,
  version: string,
) {
  if (decision !== "approve" && decision !== "reject") return "saved";
  if (
    process.env.SUPPLIER_EMAIL_ENABLED !== "true" ||
    process.env.VERCEL_ENV !== "production"
  )
    return "mail-off";
  const key = process.env.SUPPLIER_RESEND_API_KEY;
  if (!key) return "mail-failed";
  try {
    const db = createAdminClient();
    const approved = decision === "approve";
    const { data: listing, error } = await db
      .from("listings")
      .select("owner_user_id,kind")
      .eq("id", id)
      .eq("status", approved ? "published" : "rejected")
      .single();
    if (error || !listing?.owner_user_id) return "mail-failed";
    const {
      data: { user },
    } = await db.auth.admin.getUserById(listing.owner_user_id);
    if (!user?.email_confirmed_at || !user.email) return "mail-failed";
    const kind = listing.kind === "dj" ? "DJ-profilen" : "Fotografprofilen";
    const subject = kind + (approved ? " din er godkjent" : " din er avslått");
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(6000),
      redirect: "error",
      headers: {
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
        "Idempotency-Key":
          "supplier/" +
          id +
          "/" +
          decision +
          "/" +
          new Date(version).toISOString(),
      },
      body: JSON.stringify({
        from: "NordicOccasions <noreply@mail.nordicoccasions.no>",
        to: [user.email],
        subject,
        text: [
          subject + ".",
          approved
            ? "Profilen er publisert. Du kan se og administrere den i Min bedrift."
            : "Logg inn på Min bedrift og åpne Historikk for å lese begrunnelsen.",
          "https://nordicoccasions.no/leverandor/min-bedrift",
          "NordicOccasions",
        ].join("\n\n"),
      }),
    });
    return response.ok ? "mail-accepted" : "mail-failed";
  } catch {
    return "mail-failed";
  }
}
