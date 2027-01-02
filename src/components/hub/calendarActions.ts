"use server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { issue } from "@/lib/diagnostics";
import { FeedError } from "@/lib/ical/busyDays";
import { cleanFeedUrl } from "@/lib/ical/fetchFeed";
import { loadKeyring, seal } from "@/lib/ical/secret";
import { syncAdvice, syncFeed, type SyncFailure } from "@/lib/ical/sync";

// Connect, refresh and disconnect a supplier's calendar link. The browser only
// ever sends the link in (once) and gets back a short result: the link is
// sealed on the server, never returned, never logged. Ownership is checked
// with the person's own session; the busy days are written with the server key
// because only the server may replace them.

export type CalendarResult =
  | { ok: true; days?: number }
  | { ok: false; message: string; code?: string };

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const notFound = "Fant ikke profilen. Last inn siden på nytt.";
const failure = (): CalendarResult => ({ ok: false, message: issue("CAL-001") });

// Returns the person's own client, or a result to hand back. The status call
// raises for anyone who does not own the listing.
type Owner =
  | { db: Awaited<ReturnType<typeof createClient>>; stop?: undefined }
  | { stop: CalendarResult };
async function owner(listing: string): Promise<Owner> {
  if (!uuid.test(listing)) return { stop: { ok: false, message: notFound } };
  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user?.email_confirmed_at)
    return {
      stop: { ok: false, message: "Logg inn med en bekreftet e-postadresse først." },
    };
  const { error } = await db.rpc("no_calendar_feed_status", { p_listing: listing });
  if (error) return { stop: { ok: false, message: notFound } };
  return { db };
}

function storeFor(listing: string) {
  const admin = createAdminClient();
  return {
    admin,
    store: {
      async apply(from: string, to: string, days: string[]) {
        const { error } = await admin.rpc("no_calendar_feed_apply", {
          p_listing: listing,
          p_from: from,
          p_to: to,
          p_days: days,
        });
        if (error) throw new Error("apply");
      },
      async failed(code: SyncFailure) {
        const { error } = await admin.rpc("no_calendar_feed_failed", {
          p_listing: listing,
          p_code: code,
        });
        if (error) throw new Error("failed");
      },
    },
  };
}

async function run(listing: string, sealed: string): Promise<CalendarResult> {
  let ring;
  try {
    ring = loadKeyring();
  } catch {
    return failure();
  }
  const { store } = storeFor(listing);
  const result = await syncFeed({ listing, sealed, ring, store });
  if (result.ok) return { ok: true, days: result.days };
  // "key" and "other" are on our side; the rest the supplier can act on.
  if (result.code === "key" || result.code === "other") return failure();
  return { ok: false, message: syncAdvice(result.code), code: result.code };
}

export async function connectCalendar(
  listing: string,
  link: string,
): Promise<CalendarResult> {
  const who = await owner(listing);
  if (who.stop) return who.stop;
  let url: URL;
  try {
    url = cleanFeedUrl(String(link));
  } catch (error) {
    const code = error instanceof FeedError ? error.code : "url";
    return { ok: false, message: syncAdvice(code), code };
  }
  let sealed: string;
  try {
    sealed = seal(url.toString(), listing, loadKeyring());
  } catch {
    return failure();
  }
  const { error } = await who.db.rpc("no_calendar_feed_save", {
    p_listing: listing,
    p_sealed: sealed,
    p_host: url.hostname,
  });
  if (error) return failure();
  return run(listing, sealed);
}

export async function syncCalendar(listing: string): Promise<CalendarResult> {
  const who = await owner(listing);
  if (who.stop) return who.stop;
  const { data, error } = await storeFor(listing)
    .admin.from("no_calendar_feeds")
    .select("url_sealed")
    .eq("listing_id", listing)
    .maybeSingle();
  if (error) return failure();
  if (!data) return { ok: false, message: "Ingen kalender er koblet til ennå." };
  return run(listing, data.url_sealed);
}

export async function disconnectCalendar(
  listing: string,
): Promise<CalendarResult> {
  const who = await owner(listing);
  if (who.stop) return who.stop;
  const { error } = await who.db.rpc("no_calendar_feed_remove", {
    p_listing: listing,
  });
  return error ? failure() : { ok: true };
}
