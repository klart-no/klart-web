import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { bucket } from "@/lib/supplier";
import { assets, type Listing } from "./model";
export const columns =
  "id,owner_user_id,kind,status,slug,name,region,about,contact_email,price_min,price_max,updated_at,details,listing_busy_dates(date,source)";
export const configured = !!(
  process.env.NEXT_PUBLIC_SUPABASE_URL &&
  process.env.SUPABASE_SERVICE_ROLE_KEY &&
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);
// Call only with rows fetched by the server after checking visibility.
export async function sign(row: Listing, coverOnly = false) {
  let files = assets(row);
  if (coverOnly)
    files = files
      .filter((f) => f.group !== "video")
      .sort(
        (a, b) => Number(a.group === "profile") - Number(b.group === "profile"),
      )
      .slice(0, 1);
  if (!files.length) return [];
  const { data } = await createAdminClient()
    .storage.from(bucket)
    .createSignedUrls(
      files.map((f) => f.path),
      900,
    );
  return files.map((file, i) => ({ ...file, url: data?.[i]?.signedUrl }));
}
