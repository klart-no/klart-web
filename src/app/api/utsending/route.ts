/** Validate the current guest revisions, reserve the batch, then reconcile provider results with no_dispatch. */
import { failureResponse, recordFailure } from "@/lib/diagnostics";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  invitationPath,
  destinationOwners,
  batchLimit,
  canInvite,
  invitationText,
  recipient,
  type Channel,
} from "@/lib/invitations";
import { guestSubject } from "@/lib/guestMessages";
import {
  guestLanguageOf,
  guestLanguages,
  guestLocales,
  isGuestLanguage,
} from "@/i18n/languages";
import type { Guest } from "@/lib/wedding";
import { allowedDestinations, channels, deliver, type Job } from "./provider";
export const maxDuration = 300;
function reply(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
export async function GET() {
  try {
    const db = await createClient();
    const {
      data: { user },
      error: authError,
    } = await db.auth.getUser();
    if (authError)
      return failureResponse("INV-003", authError.status === 401 ? 401 : 503);
    return reply(
      user?.email_confirmed_at
        ? channels(user.id)
        : { sms: false, email: false },
    );
  } catch {
    return failureResponse("INV-003", 503);
  }
}
// At most one custom message per guest language, each a plain string up to 600
// characters. Anything else, including unknown languages, is refused.
function validTemplates(value: unknown): value is Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const entries = Object.entries(value);
  return (
    entries.length <= guestLocales.length &&
    entries.every(
      ([lang, text]) =>
        isGuestLanguage(lang) && typeof text === "string" && text.length <= 600,
    )
  );
}
const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
type Target = { id: string; revision: number };
export async function POST(req: Request) {
  let deliveryStarted = false;
  if (
    req.headers.get("origin") !== "https://www.nordicoccasions.no" &&
    req.headers.get("origin") !== "https://nordicoccasions.no"
  )
    return reply(null, 403);
  try {
    const {
      channel,
      owner,
      revision,
      targets,
      reminder,
      confirm,
      templates = {},
      batchLanguage,
    }: {
      channel: Channel;
      owner: string;
      revision: number;
      targets: Target[];
      reminder: boolean;
      confirm: boolean;
      templates?: Record<string, string>;
      batchLanguage?: Guest["language"];
    } = await req.json();
    if (
      confirm !== true ||
      !validTemplates(templates) ||
      (batchLanguage !== undefined &&
        (!isGuestLanguage(batchLanguage) ||
          !guestLanguages[batchLanguage].ready)) ||
      !["sms", "email"].includes(channel) ||
      !uuid.test(owner) ||
      !Number.isInteger(revision) ||
      typeof reminder !== "boolean" ||
      !Array.isArray(targets) ||
      targets.length < 1 ||
      targets.length > batchLimit ||
      targets.some(
        (t) => !t || !uuid.test(t.id) || !Number.isInteger(t.revision),
      ) ||
      new Set(targets.map((t) => t.id)).size !== targets.length
    )
      return reply(null, 400);
    const db = await createClient();
    const {
      data: { user },
    } = await db.auth.getUser();
    if (!user?.email_confirmed_at || !channels(user.id)[channel])
      return reply(null, 403);
    const [w, chunks] = await Promise.all([
      db
        .from("no_weddings")
        .select("owner_id,couple,event_date,deadline,revision")
        .eq("owner_id", owner)
        .eq("revision", revision)
        .single(),
      // Bound PostgREST URL length while reserving the full batch atomically.
      Promise.all(
        Array.from({ length: Math.ceil(targets.length / 50) }, (_, i) =>
          db
            .from("no_guests")
            .select(
              "id,guest_name,seats,phone,email,token,attending,sent_at,reminded_at,revision,language",
            )
            .eq("owner_id", owner)
            .in(
              "id",
              targets.slice(i * 50, (i + 1) * 50).map((t) => t.id),
            ),
        ),
      ),
    ]);
    if (w.error?.code === "PGRST116") return reply(null, 409);
    if (w.error || chunks.some((c) => c.error))
      return failureResponse("INV-001", 503, "database");
    const rows = chunks.flatMap((c) => c.data || []) as Guest[];
    if (!w.data?.event_date || rows.length !== targets.length)
      return reply(null, 409);

    if (
      rows.some(
        (g) =>
          !recipient(g, channel) ||
          !canInvite(g, reminder) ||
          !targets.some((t) => t.id === g.id && t.revision === g.revision),
      )
    )
      return reply(null, 409);
    if (new Set(rows.map((g) => recipient(g, channel))).size !== rows.length)
      return reply(null, 409);
    // A draft translation must never reach a real guest.
    if (rows.some((g) => !guestLanguages[guestLanguageOf(g.language)].ready))
      return reply(null, 409);
    // Include other groups and prior recipients in the server-side duplicate check.
    const contacts: Pick<Guest, "id" | "phone" | "email">[] = [];
    for (let offset = 0; ; offset += 250) {
      const page = await db
        .from("no_guests")
        .select("id,phone,email")
        .eq("owner_id", owner)
        .order("id")
        .range(offset, offset + 249);
      if (page.error) return failureResponse("INV-001", 503, "database");
      contacts.push(...page.data);
      if (page.data.length < 250) break;
    }
    const owners = destinationOwners(contacts, channel);
    if (
      rows.some((g) => {
        const ids = owners.get(recipient(g, channel));
        return ids?.length !== 1 || ids[0] !== g.id;
      })
    )
      return reply(null, 422);
    if (!allowedDestinations(rows.map((g) => recipient(g, channel))))
      return reply(null, 412);
    const admin = createAdminClient();
    const { data, error } = await admin.rpc("no_dispatch_claim", {
      wid: owner,
      actor: user.id,
      wversion: revision,
      targets: targets.map(({ id, revision }) => ({ id, revision })),
      medium: channel,
      followup: reminder,
    });
    if (error?.message === "limit") return reply(null, 429);
    if (error || !data || data.length !== targets.length)
      return reply(null, 409);
    const jobs: Job[] = data.map(
      ({ job, guest }: { job: string; guest: string }) => {
        const g = rows.find((row) => row.id === guest)!;
        const language = batchLanguage ?? guestLanguageOf(g.language);
        return {
          job,
          guest,
          to: recipient(g, channel),
          text: invitationText(
            w.data,
            g,
            reminder,
            "https://www.nordicoccasions.no" +
              invitationPath(language, g.token),
            templates[language] ?? "",
            language,
          ),
          subject: guestSubject(w.data.couple, language),
        };
      },
    );
    deliveryStarted = true;
    let reconciliationFailed = false;
    const results = await deliver(
      channel,
      jobs,
      guestSubject(w.data.couple, "nb"),
      async (results) => {
        const { error } = await admin.rpc("no_dispatch_finish", { results });
        if (error) reconciliationFailed = true;
        return !error;
      },
    );
    // Keep per-recipient outcomes intact. A provider acknowledgement is not proof of delivery.
    const response = reply({ results });
    if (results.some((r) => r.state !== "accepted")) {
      const event = recordFailure(
        results.some((r) => r.state === "unknown") ? "INV-004" : "INV-001",
        reconciliationFailed ? "dispatch" : "provider",
      );
      response.headers.set("X-Error-Code", event.code);
      if (event.reference)
        response.headers.set("X-Error-Reference", event.reference);
    }
    return response;
  } catch {
    return deliveryStarted
      ? failureResponse("INV-004", 503, "dispatch")
      : failureResponse("INV-001", 503);
  }
}
