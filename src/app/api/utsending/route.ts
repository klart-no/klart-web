/** Validate the current guest revisions, reserve the batch, then reconcile provider results with no_dispatch. */
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  destinationOwners,
  batchLimit,
  canInvite,
  invitationText,
  recipient,
  type Channel,
} from "@/lib/invitations";
import type { Guest } from "@/lib/wedding";
import { channels, deliver, type Job } from "./provider";
export const maxDuration = 300;
function reply(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
export async function GET() {
  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  return reply(
    user?.email_confirmed_at ? channels(user.id) : { sms: false, email: false },
  );
}
const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
type Target = { id: string; revision: number };
export async function POST(req: Request) {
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
      template = "",
    }: {
      channel: Channel;
      owner: string;
      revision: number;
      targets: Target[];
      reminder: boolean;
      confirm: boolean;
      template?: string;
    } = await req.json();
    if (
      confirm !== true ||
      typeof template !== "string" ||
      template.length > 600 ||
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
              "id,guest_name,phone,email,token,attending,sent_at,reminded_at,revision",
            )
            .eq("owner_id", owner)
            .in(
              "id",
              targets.slice(i * 50, (i + 1) * 50).map((t) => t.id),
            ),
        ),
      ),
    ]);
    const rows = chunks.flatMap((c) => c.data || []) as Guest[];
    if (
      w.error ||
      !w.data?.event_date ||
      chunks.some((c) => c.error) ||
      rows.length !== targets.length
    )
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
    // Include other groups and prior recipients in the server-side duplicate check.
    const contacts: Pick<Guest, "id" | "phone" | "email">[] = [];
    for (let offset = 0; ; offset += 250) {
      const page = await db
        .from("no_guests")
        .select("id,phone,email")
        .eq("owner_id", owner)
        .order("id")
        .range(offset, offset + 249);
      if (page.error) return reply(null, 503);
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
        return {
          job,
          guest,
          to: recipient(g, channel),
          text: invitationText(
            w.data,
            g,
            reminder,
            "https://www.nordicoccasions.no/invitasjon#" + g.token,
            template,
          ),
        };
      },
    );
    const results = await deliver(
      channel,
      jobs,
      "Bryllup · " + w.data.couple.replace(/[\r\n]/g, " "),
      async (results) => {
        const { error } = await admin.rpc("no_dispatch_finish", { results });
        return !error;
      },
    );
    return reply({ results });
  } catch {
    return reply(null, 503);
  }
}
