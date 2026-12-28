/** Server-side supplier workspace and review actions. Check user identity and role before an admin decision. */
import { issue, recordFailure } from "@/lib/diagnostics";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { type Listing, section } from "./model";
import { columns, configured } from "./server";
import { Profile } from "./Directory";
import { Calendar, Editor, Login, Logout } from "./Controls";

const home = "/leverandor/min-bedrift";
const status = {
  published: "Publisert",
  pending: "Til vurdering",
  draft: "Utkast",
  rejected: "Avslått / stanset",
};
const labels: Record<string, string> = {
  edit: "Trukket tilbake for redigering",
  approve: "Godkjent",
  changes: "Endringer ønsket",
  suspend: "Stanset",
  reject: "Avslått",
};
type EventRow = {
  listing_id: string;
  action: string;
  reason: string;
  created_at: string;
};
const failure = () => <p role="alert">{issue("SUP-004", "unavailable")}</p>;

async function decide(form: FormData) {
  "use server";
  const {
    data: { user },
  } = await (await createClient()).auth.getUser();
  if (!user?.email_confirmed_at) redirect(home);
  const decision = String(form.get("decision"));
  const { error } = await createAdminClient().rpc("no_supplier_decide", {
    subject: form.get("id"),
    actor_id: user.id,
    version_at: form.get("version"),
    decision,
    note: decision === "edit" ? "" : String(form.get("note") || ""),
  });
  const ref = error
    ? recordFailure("SUP-005", "database").reference
    : undefined;
  redirect(
    (decision === "edit" ? home : "/admin") +
      (error ? "?result=error" + (ref ? "-" + ref : "") : "?result=saved"),
  );
}
function Review({ row: r, admin }: { row: Listing; admin: boolean }) {
  if (r.status === "draft" || (!admin && r.status === "rejected")) return null;
  return (
    <form action={decide} className="space-y-3 rounded-xl bg-stone-50 p-4">
      <input type="hidden" name="id" value={r.id} />
      <input type="hidden" name="version" value={r.updated_at} />
      {admin ? (
        <>
          <label>
            Tilbakemelding til leverandøren (påkrevd unntatt ved godkjenning)
            <textarea name="note" maxLength={1000} required />
          </label>
          <div className="flex flex-wrap gap-3">
            {r.status === "pending" && (
              <button
                className="rounded-xl bg-navy-900 px-4 py-2 text-white"
                name="decision"
                value="approve"
                formNoValidate
              >
                Godkjenn og publiser
              </button>
            )}
            <button className="secondary" name="decision" value="changes">
              Be om endringer
            </button>
            {r.status !== "rejected" && (
              <button
                className="secondary"
                name="decision"
                value={r.status === "pending" ? "reject" : "suspend"}
              >
                {r.status === "pending" ? "Avslå" : "Stans publisering"}
              </button>
            )}
          </div>
        </>
      ) : (
        <details>
          <summary className="cursor-pointer">Rediger profil</summary>
          <p className="my-3">
            Profilen trekkes tilbake. Profilen, oppdrag og tilbud knyttet til
            den blir utilgjengelige frem til ny godkjenning.
          </p>
          <button className="secondary" name="decision" value="edit">
            Trekk tilbake og rediger
          </button>
        </details>
      )}
    </form>
  );
}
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
    .in("kind", ["dj", "photographer"])
    .not("owner_user_id", "is", null)
    .order("updated_at", { ascending: false });
  if (!admin) query = query.eq("owner_user_id", user.id);
  const { data, error } = await query;
  if (error) return failure();
  const rows = (data as Listing[]).sort(
    (a, b) => Number(b.status === "pending") - Number(a.status === "pending"),
  );
  const history = rows.length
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
  const feed = admin ? null : await client.rpc("no_market_feed");
  const stats: [string, number][] = [
    ["Til vurdering", rows.filter((r) => r.status === "pending").length],
    ["Publisert", rows.filter((r) => r.status === "published").length],
  ];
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
  } else if (feed?.data)
    stats.push(
      ["Aktuelle oppdrag", feed.data.requests.length],
      ["Sendte tilbud", feed.data.sent.length],
    );
  return (
    <section className="planner mx-auto max-w-5xl space-y-6 py-6">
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
        <dl className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-5">
          {stats.map(([title, n]) => (
            <div key={title}>
              <dt className="text-sm text-gold-200">{title}</dt>
              <dd className="text-3xl">{n}</dd>
            </div>
          ))}
        </dl>
      </header>
      {result && /^error(-[0-9a-f]{8})?$/.test(result) && (
        <p role="alert">
          Ingen endring lagret. Sjekk status, begrunnelse, kontaktadresse og
          tilgang. (Feilkode SUP-005
          {result.length > 5 ? " · " + result.slice(6) : ""})
        </p>
      )}
      {result === "saved" && <p role="status">Endringen er lagret.</p>}
      {!admin && (
        <nav className="flex flex-wrap gap-5 underline">
          <a href="/leverandor/oppdrag">Kommende bryllup og sendte tilbud →</a>
          <Link href="/dj/registrer">Ny DJ-profil</Link>
          <Link href="/fotograf/registrer">Ny fotografprofil</Link>
        </nav>
      )}
      {feed?.error && <p role="alert">{issue("OFFER-003", "database")}</p>}
      {!rows.length && (
        <p>
          {admin
            ? "Ingen leverandørprofiler å vise."
            : "Velg DJ eller fotograf ovenfor for å registrere din første profil. Du kan følge godkjenningen her."}
        </p>
      )}
      {rows.map((r) => {
        const events = (history.data as EventRow[]).filter(
          (e) => e.listing_id === r.id,
        );
        const similar = admin
          ? rows.filter(
              (other) =>
                other.id !== r.id &&
                other.kind === r.kind &&
                (other.name.trim().toLowerCase() ===
                  r.name.trim().toLowerCase() ||
                  other.contact_email === r.contact_email),
            )
          : [];
        return (
          <article
            className="space-y-5 rounded-3xl border border-stone-200 bg-white p-5 sm:p-7"
            key={r.id}
          >
            <p className="text-sm text-gold-700">
              {r.kind === "dj" ? "DJ" : "Fotograf"} · {status[r.status]} ·{" "}
              {new Date(r.updated_at).toLocaleDateString("nb-NO")}
            </p>
            <h2 className="break-words text-3xl">{r.name}</h2>
            {similar.length > 0 && (
              <p role="alert">
                Mulig duplikat ·{" "}
                {similar
                  .map((s) => s.name + " (" + status[s.status] + ")")
                  .join(", ")}
              </p>
            )}
            {r.status === "published" && (
              <a className="underline" href={section(r.kind) + "/" + r.slug}>
                Åpne delbar profil ↗
              </a>
            )}
            {!!events.length && (
              <details open={r.status === "draft" || r.status === "rejected"}>
                <summary className="cursor-pointer">
                  Historikk · {labels[events[0].action]}
                </summary>
                {events.map((e, i) => (
                  <p key={i} className="mt-2 break-words">
                    {new Date(e.created_at).toLocaleDateString("nb-NO")} ·{" "}
                    {labels[e.action]} {e.reason}
                  </p>
                ))}
              </details>
            )}
            <details>
              <summary className="cursor-pointer text-xl">
                Forhåndsvis profil og priser
              </summary>
              <Profile row={r} />
            </details>
            {!admin && <Calendar row={r} />}
            {!admin && r.status === "draft" && <Editor row={r} />}
            <Review row={r} admin={admin} />
          </article>
        );
      })}
    </section>
  );
}
