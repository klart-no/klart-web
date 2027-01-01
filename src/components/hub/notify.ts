import { deliver, enabled } from "@/lib/mail/deliver";
import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

// Only call after no_supplier_decide has authorized and committed the transition.
// Never use an address, name or free-text reason from the admin form in email.
export async function notifyApproval(id: string, version: string) {
  if (!enabled("supplier")) return "mail-off";
  try {
    const db = createAdminClient();
    const { data: listing, error } = await db
      .from("listings")
      .select("owner_user_id,kind")
      .eq("id", id)
      .eq("status", "published")
      .single();
    if (error || !listing?.owner_user_id) return "mail-failed";
    const kind =
      listing.kind === "rental"
        ? "Utleieprofilen"
        : listing.kind === "dj"
          ? "DJ-profilen"
          : "Fotografprofilen";
    const subject = kind + " din er godkjent";
    return await deliver(
      "supplier",
      listing.owner_user_id,
      id + "/approve/" + new Date(version).toISOString(),
      {
        subject,
        body: "Profilen din er nå synlig. I Min bedrift kan du oppdatere kalenderen og svare på forespørsler.",
        path: "/leverandor/min-bedrift",
        label: "Gå til Min bedrift",
      },
    );
  } catch {
    return "mail-failed";
  }
}
