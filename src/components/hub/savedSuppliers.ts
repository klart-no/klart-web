"use server";
import { createAdminClient } from "@/lib/supabase/admin";
import { configured } from "./server";
import { savedIds, summary } from "./discovery";
export async function savedSuppliers(input: unknown, locale = "nb") {
  const ids = savedIds(input);
  if (!ids.length) return [];
  if (!configured) return null;
  const { data, error } = await createAdminClient()
    .from("listings")
    .select("id,kind,name,region,slug,price_min,price_max,details")
    .eq("status", "published")
    .not("owner_user_id", "is", null)
    .in("kind", ["dj", "photographer", "rental"])
    .in("id", ids);
  if (error) return null;
  return data.map((row) => summary(row, locale === "en" ? "en" : "nb"));
}
