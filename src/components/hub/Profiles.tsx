/** Render the operator queue or a supplier's own profile cards. */
import { Link } from "@/i18n/navigation";
import { Review } from "./Review";
import { Profile } from "./Directory";
import { Editor } from "./Controls";
import { type Listing, section } from "./model";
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
export type EventRow = {
  listing_id: string;
  action: string;
  reason: string;
  created_at: string;
};

export function Profiles({
  rows,
  events: log,
  drafts = [],
}: {
  rows: Listing[];
  events: EventRow[];
  drafts?: string[];
}) {
  return (
    <>
      <nav className="flex flex-wrap gap-5 underline">
        <Link href="/dj/registrer">
          {drafts.includes("dj") ? "Fortsett DJ-utkast" : "Ny DJ-profil"}
        </Link>
        <Link href="/fotograf/registrer">
          {drafts.includes("photographer")
            ? "Fortsett fotografutkast"
            : "Ny fotografprofil"}
        </Link>
        <Link href="/utstyr/utleiere/registrer">
          {drafts.includes("rental")
            ? "Fortsett utleieutkast"
            : "Ny utleieprofil"}
        </Link>
      </nav>

      {!rows.length && !drafts.length && (
        <p>
          Velg en tjeneste ovenfor for å registrere din første profil. Du kan
          følge godkjenningen her.
        </p>
      )}
      {rows.map((r) => {
        const events = log.filter((e) => e.listing_id === r.id);
        return (
          <article
            className="space-y-5 rounded-3xl border border-stone-200 bg-white p-5 sm:p-7"
            key={r.id}
          >
            <p className="text-sm text-gold-700">
              {r.kind === "rental"
                ? "Utleie"
                : r.kind === "dj"
                  ? "DJ"
                  : "Fotograf"}{" "}
              · {status[r.status]} ·{" "}
              {new Date(r.updated_at).toLocaleDateString("nb-NO")}
            </p>
            <h2 className="break-words text-3xl">{r.name}</h2>
            {events[0]?.reason && (
              <section className="rounded-2xl bg-gold-50 p-4">
                <h3 className="text-lg">Tilbakemelding fra NordicOccasions</h3>
                <p className="whitespace-pre-wrap break-words">
                  {events[0].reason}
                </p>
                {r.status === "rejected" && (
                  <p className="mt-2 text-sm">
                    Profilen er lagret i Min bedrift og er ikke publisert.
                  </p>
                )}
              </section>
            )}
            {r.status === "published" && (
              <a className="underline" href={section(r.kind) + "/" + r.slug}>
                Åpne delbar profil ↗
              </a>
            )}
            {!!events.length && (
              <details>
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

            {r.status === "draft" && <Editor row={r} />}
            <Review row={r} admin={false} />
          </article>
        );
      })}
    </>
  );
}
