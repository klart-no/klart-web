import { failureResponse } from "@/lib/diagnostics";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { bucket, types, maxBytes } from "@/lib/supplier";

export async function POST(req: Request) {
  if (req.headers.get("sec-fetch-site") === "cross-site")
    return new Response(null, { status: 403 });
  try {
    const client = await createClient();
    const {
      data: { user },
    } = await client.auth.getUser();
    if (!user?.email_confirmed_at) return new Response(null, { status: 401 });
    const { storage } = createAdminClient();
    let { data } = await storage.getBucket(bucket);
    if (!data) {
      await storage.createBucket(bucket, {
        public: false,
        fileSizeLimit: maxBytes,
        allowedMimeTypes: Object.keys(types),
      });
      data = (await storage.getBucket(bucket)).data;
    }
    return data && !data.public
      ? new Response(null, { status: 204 })
      : failureResponse("SUP-002", 503, "storage");
  } catch {
    return failureResponse("SUP-002", 503);
  }
}
