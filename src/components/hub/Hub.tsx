/** Server-side supplier workspace and review actions. Check user identity and role before an admin decision. */
import { profileProgress } from "@/lib/supplierStart";
import { issue } from "@/lib/diagnostics";
import MailHistory from "./MailHistory";
import { section } from "./model";
import { TestMail } from "./TestMail";
import SupplierDesk from "../bookings/SupplierDesk";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { type Listing } from "./model";
import { columns, configured } from "./server";

import { Calendar, Login, Logout } from "./Controls";

import AdminQueue from "./AdminQueue";
import { queueStatuses } from "./moderation";
import { Profiles, type EventRow } from "./Profiles";
const failure = () => <p role="alert">{issue("SUP-004", "unavailable")}</p>;

export async function Hub({
  admin = false,
  result,
}: {
  admin?: boolean;
  result?: string;
}) {
  if (!configured) return failure();
  const client = await createClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user)
    return (
      <div className="mx-auto max-w-lg">
        <Login />
      </div>
    );
  if (!user.email_confirmed_at)
    return (
      <p>
        Bekreft e-postadressen din først. <Logout />
      </p>
    );
  const db = createAdminClient();
  if (admin) {
    const { data, error } = await db
      .from("no_supplier_admins")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle();
    if (error) return failure();
    if (!data)
      return (
        <p>
          Administrasjon er låst. Kontoen din har ikke tilgang. <Logout />
        </p>
      );
  }
  let query = db
    .from("listings")
    .select(columns)
    .in("kind", ["dj", "photographer", "rental"])
    .not("owner_user_id", "is", null)
    .order("updated_at", { ascending: false });
  query = admin
    ? query.in("status", queueStatuses)
    : query.eq("owner_user_id", user.id);
  const { data, error } = await query;
  if (error) return failure();
  const rows = (data as Listing[]).sort(
    (a, b) => Number(b.status === "pending") - Number(a.status === "pending"),
  );
  const history =
    !admin && rows.length
      ? await db
          .from("no_supplier_events")
          .select("listing_id,action,reason,created_at")
          .in(
            "listing_id",
            rows.map((r) => r.id),
          )
          .order("id", { ascending: false })
      : { data: [], error: null };
  if (history.error) return failure();
  const approvals = admin
    ? []
    : rows.flatMap((row) => {
        if (row.status !== "published") return [];
        const event = (history.data as EventRow[]).find(
          (item) => item.listing_id === row.id,
        );
        return event?.action === "approve"
          ? [
              {
                name: row.name,
                href: section(row.kind) + "/" + row.slug,
                date: event.created_at,
              },
            ]
          : [];
      });
  const feed = admin ? null : await client.rpc("no_market_feed");
  const stats: [string, number][] = [];
  if (admin) {
    for (const [name, table] of [
      ["Bryllup", "no_weddings"],
      ["Forespørsler", "no_requests"],
      ["Tilbud", "no_bids"],
    ]) {
      const { count } = await db
        .from(table)
        .select("*", { count: "exact", head: true });
      if (count !== null) stats.push([name, count]);
    }
  }
  const drafts = admin
    ? null
    : await client
        .from("no_supplier_registration_drafts")
        .select("kind,fields")
        .eq("owner_id", user.id);
  const progress =
    admin || drafts?.error
      ? []
      : profileProgress(
          drafts?.data ?? [],
          rows.map((r) => r.kind),
          user.user_metadata?.supplier_start,
        );
  const profiles = admin ? (
    <AdminQueue rows={rows} viewer={user.id} />
  ) : (
    <Profiles
      rows={rows}
      events={history.data as EventRow[]}
      drafts={progress.map((d) => d.kind)}
    />
  );
  return (
    <section className="planner mx-auto max-w-6xl space-y-6 py-6">
      <header className="rounded-3xl bg-navy-900 p-7 text-white">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-4xl">
            {admin ? "Leverandørkontroll" : "Min bedrift"}
          </h1>
          <div className="break-all">
            {user.email}{" "}
            <span className="text-navy-900">
              <Logout />
            </span>
          </div>
        </div>
      </header>
      {result && /^error(-[0-9a-f]{8})?$/.test(result) && (
        <p role="alert">
          Ingen endring lagret. Sjekk status, begrunnelse, kontaktadresse og
          tilgang. (Feilkode SUP-005
          {result.length > 5 ? " · " + result.slice(6) : ""})
        </p>
      )}
      {result === "saved" && <p role="status">Endringen er lagret.</p>}
      {admin && result === "mail-off" && (
        <p role="status">Profilen er godkjent. E-postvarsling er slått av.</p>
      )}
      {admin && result === "mail-failed" && (
        <p role="alert">
          Profilen er godkjent. Kunne ikke bekrefte sending. Se E-postvarsler
          nedenfor.
        </p>
      )}
      {admin && result === "mail-accepted" && (
        <p role="status">
          Profilen er godkjent. Resend har mottatt e-posten for sending.
        </p>
      )}
      {drafts?.error && (
        <p role="alert">
          Kunne ikke hente utkast. Åpne registreringen for å prøve igjen.
        </p>
      )}
      {feed?.error && <p role="alert">{issue("OFFER-003", "database")}</p>}
      {result === "reject" && admin && (
        <p role="status" className="panel">
          Søknaden er avslått. Profilen og tilbakemeldingen er lagret i
          leverandørens konto.
        </p>
      )}
      {result === "changes" && admin && (
        <p role="status">Endringer forespurt. Profilen er nå et utkast.</p>
      )}
      {result === "suspend" && admin && (
        <p role="status">Publiseringen er stanset.</p>
      )}
      {result === "edit" && (
        <p role="status">
          Profilen er trukket tilbake og lagret som utkast i Min bedrift.
        </p>
      )}
      {admin ? (
        <>
          {profiles}
          <MailHistory rows={rows} result={result} />
          <details open={result?.startsWith("samples-")}>
            <summary className="cursor-pointer text-sm underline">
              Statistikk og verktøy
            </summary>
            <div className="my-4 flex flex-wrap gap-5">
              {stats.map(([title, n]) => (
                <p key={title}>
                  {title} · {n}
                </p>
              ))}
            </div>
            <TestMail result={result} />
          </details>
        </>
      ) : (
        <SupplierDesk
          approvals={approvals}
          summary={{
            drafts: progress,
            statuses: rows.map((r) => r.status),
          }}
          opportunities={feed?.data?.requests?.length ?? null}
          sent={feed?.data?.sent?.length ?? null}
          calendar={
            <>
              {!rows.length && <p>Opprett en profil for å bruke kalenderen.</p>}
              {rows.map((row) => (
                <article key={row.id} className="panel space-y-3">
                  <h3 className="text-xl">{row.name}</h3>
                  <Calendar row={row} />
                </article>
              ))}
            </>
          }
        >
          {profiles}
        </SupplierDesk>
      )}
    </section>
  );
}
