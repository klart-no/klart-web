"use server";

import { after } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { notifyTransition } from "@/components/hub/notify";
import { supplierTypes, type profile } from "@/lib/supplier";

export async function submitForReview(
  id: string,
  owner: string,
  row: ReturnType<typeof profile>,
  media: { group: string; path: string }[],
  version?: string,
) {
  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (
    !user?.email ||
    !user.email_confirmed_at ||
    user.id !== owner ||
    typeof row.kind !== "string" ||
    !Object.hasOwn(supplierTypes, row.kind)
  )
    return "failed";

  // Only the request that moves this supplier's draft into review schedules mail.
  const update = db
    .from("listings")
    .update({
      name: row.name,
      region: row.region,
      about: row.about,
      price_min: row.price_min,
      price_max: row.price_max,
      contact_email: user.email,
      details: { ...row.details, media, consent_at: new Date().toISOString() },
      status: "pending",
    })
    .eq("id", id)
    .eq("owner_user_id", user.id)
    .eq("kind", row.kind)
    .eq("status", "draft");
  if (version) update.eq("updated_at", version);
  const { data, error } = await update.select("id,updated_at").single();
  if (error)
    return error.message.startsWith("incomplete submission")
      ? error.message
      : "failed";
  after(async () => {
    await notifyTransition(data.id, data.updated_at, "review");
  });
  return null;
}
