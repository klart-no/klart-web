/** Owner-only privacy operations. Do not log submitted data or provider errors. */
import { createClient as isolatedClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { privacyAction, ownedPhotos } from "@/lib/privacy";
import { failureResponse } from "@/lib/diagnostics";

function reply(status: number, data: unknown = null) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

// Verify the password in a separate session without replacing the browser's cookies.
async function verify(
  id: string,
  email: string,
  password: string,
  global: boolean,
) {
  const auth = isolatedClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false,
      },
    },
  ).auth;
  const { data, error } = await auth.signInWithPassword({ email, password });
  if (error || !data.session) return false;
  const matches = data.user.id === id;
  const signedOut = await auth.signOut({
    scope: global && matches ? "global" : "local",
  });
  return matches && !signedOut.error;
}

export async function POST(req: Request) {
  if (
    req.headers.get("sec-fetch-site") !== "same-origin" ||
    req.headers.get("content-type")?.split(";")[0] !== "application/json"
  )
    return reply(403);
  if (Number(req.headers.get("content-length")) > 8192) return reply(413);
  try {
    const client = await createClient();
    const {
      data: { user },
      error,
    } = await client.auth.getUser();
    if (error || !user?.email_confirmed_at || !user.email) return reply(401);
    const input = privacyAction(await req.json().catch(() => null), user.id);
    if (!input) return reply(400);
    const admin = createAdminClient();
    const actor = user.id;
    const read = async () => {
      const { data, error } = await admin.rpc("no_privacy_export", { actor });
      if (error || !data || !ownedPhotos(data.photos, actor)) throw Error();
      return data;
    };
    if (input.action === "export") {
      const data = await read();
      // Use the caller's projection so the export contains only their own conversations.
      const [customer, supplier] = await Promise.all(
        [false, true].map((as_supplier) =>
          client.rpc("no_booking_inbox", { as_supplier }),
        ),
      );
      if (customer.error || supplier.error) throw Error();
      return reply(200, {
        exported_at: new Date().toISOString(),
        account: { email: user.email, created_at: user.created_at },
        ...data,
        bookings: {
          customer: customer.data.rows,
          supplier: supplier.data.rows,
          email_updates: customer.data.email,
        },
      });
    }
    if (user.factors?.some((f) => f.status === "verified")) return reply(423);
    if (input.action === "account") {
      const clear = async () => {
        const { data, error } = await admin.rpc("no_account_clear", { actor });
        if (error) throw Error();
        return data === true;
      };
      if (!(await clear())) return reply(423);
      if (!(await verify(actor, user.email, input.password, true)))
        return reply(403);
      if (!(await clear())) return reply(423);
      const { error } = await admin.auth.admin.deleteUser(actor);
      if (error) throw Error();
      return reply(200, { removed: "account" });
    }
    if (!(await verify(actor, user.email, input.password, false)))
      return reply(403);
    const { wedding, photos } = await read();
    if (wedding?.revision !== input.revision) return reply(409);
    const remove = async (expected: number, prepare: boolean) => {
      const { data, error } = await admin.rpc("no_privacy_remove", {
        actor,
        expected,
        prepare,
      });
      if (error) throw Error();
      return data;
    };
    let version = input.revision;
    if (photos.length) {
      version = await remove(version, true);
      if (!Number.isInteger(version)) return reply(409);
      for (let i = 0; i < photos.length; i += 100) {
        const { error } = await admin.storage
          .from("no-wedding-photos")
          .remove(photos.slice(i, i + 100));
        if (error) throw Error();
      }
    }
    // The function refuses to delete a revised plan or leave any album objects behind.
    if ((await remove(version, false)) === null) return reply(409);
    return reply(200, { removed: "wedding" });
  } catch {
    return failureResponse("PRIV-001", 503);
  }
}
