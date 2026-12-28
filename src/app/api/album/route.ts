import { albumOpen } from "@/lib/guestAccess";
/** Manage private wedding photos. Keep pending uploads separate from approved guest-visible photos. */
import { failureResponse, type Code } from "@/lib/diagnostics";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";
import sharp from "sharp";

const bucket = "no-wedding-photos";
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
function reply(value: unknown, status = 200) {
  return NextResponse.json(value, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
export async function POST(req: Request) {
  let code: Code = "PHOTO-002";
  function failure(status: number) {
    return status >= 500
      ? failureResponse(code, status, "storage")
      : reply(null, status);
  }

  try {
    if (req.headers.get("sec-fetch-site") === "cross-site") return failure(403);
    if (Number(req.headers.get("content-length")) > 4000000)
      return failure(413);
    const form = await req.formData();
    const token = form.get("token"),
      action = form.get("action");
    code =
      action === "upload"
        ? "PHOTO-001"
        : action === "approve" || action === "delete"
          ? "PHOTO-003"
          : "PHOTO-002";
    if (typeof token !== "string" || !uuid.test(token)) return failure(400);
    const admin = createAdminClient();
    const { data: w, error } = await admin
      .from("no_weddings")
      .select("owner_id,couple,album_until,album_closed")
      .eq("album_token", token)
      .maybeSingle();
    if (error) return failureResponse(code, 503, "database");
    if (!w) return failure(404);
    const organizer = form.get("owner") === "yes";
    if (!organizer && !albumOpen(w)) return failure(404);
    if (organizer) {
      const client = await createClient();
      const {
        data: { user },
      } = await client.auth.getUser();
      if (!user) return failure(403);
      if (user.id !== w.owner_id) {
        const { data } = await client
          .from("no_partners")
          .select("owner_id")
          .eq("owner_id", w.owner_id)
          .eq("partner_id", user.id)
          .maybeSingle();
        if (!data) return failure(403);
      }
    }
    const store = admin.storage.from(bucket);
    const dir = (pending: boolean) =>
      w.owner_id + "/" + (pending ? "pending" : "shared");
    const filename = String(form.get("name"));
    if (action === "prepare") {
      if (!organizer) return failure(403);
      let { data } = await admin.storage.getBucket(bucket);
      if (!data) {
        await admin.storage.createBucket(bucket, {
          public: false,
          fileSizeLimit: 4000000,
          allowedMimeTypes: ["image/jpeg"],
        });
        data = (await admin.storage.getBucket(bucket)).data;
      }
      return data && !data.public ? reply({ ready: true }) : failure(503);
    }
    if (action === "approve" || action === "delete") {
      if (
        !organizer ||
        !filename.endsWith(".jpg") ||
        !uuid.test(filename.slice(0, -4))
      )
        return failure(403);
      const path = dir(form.get("pending") === "yes") + "/" + filename;
      const result =
        action === "approve"
          ? await store.move(
              dir(true) + "/" + filename,
              dir(false) + "/" + filename,
            )
          : await store.remove([path]);
      return result.error ? failure(503) : reply({ ok: true });
    }
    async function list(pending: boolean) {
      const { data, error } = await store.list(dir(pending), {
        limit: 501,
        sortBy: { column: "created_at", order: "desc" },
      });
      if (error) throw error;
      return data
        .filter((x) => x.name.endsWith(".jpg"))
        .map((x) => ({
          name: x.name,
          pending,
          path: dir(pending) + "/" + x.name,
        }));
    }
    if (action === "upload") {
      const file = form.get("file");
      if (!(file instanceof File) || file.size > 3900000) return failure(413);
      const images = await Promise.all([list(true), list(false)]);
      if (images[0].length + images[1].length >= 500) return failure(409);
      let jpg;
      try {
        const input = sharp(Buffer.from(await file.arrayBuffer()), {
          limitInputPixels: 16000000,
        });
        if ((await input.metadata()).format !== "jpeg") return failure(415);
        jpg = await input
          .rotate()
          .resize({
            width: 2400,
            height: 2400,
            fit: "inside",
            withoutEnlargement: true,
          })
          .jpeg({ quality: 87 })
          .toBuffer();
      } catch {
        return failure(415);
      }
      const saved = await store.upload(
        dir(!organizer) + "/" + crypto.randomUUID() + ".jpg",
        jpg,
        { contentType: "image/jpeg", cacheControl: "0" },
      );
      return saved.error ? failure(503) : reply({ ok: true });
    }
    if (action !== "list") return failure(400);
    const all = [
      ...(organizer ? await list(true) : []),
      ...(await list(false)),
    ];
    if (!all.length) return reply({ couple: w.couple, photos: [] });
    const signed = await store.createSignedUrls(
      all.map((x) => x.path),
      600,
    );
    if (signed.error) return failure(503);
    return reply({
      couple: w.couple,
      photos: all
        .map(({ name, pending }, i) => ({
          name,
          pending,
          url: signed.data[i]?.signedUrl,
        }))
        .filter((x) => x.url),
    });
  } catch {
    return failure(503);
  }
}
