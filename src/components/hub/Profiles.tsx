/** Render the operator queue or a supplier's own profile cards. */
import Link from "next/link";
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
  admin,
  rows,
  events: log,
  viewer,
  drafts = [],
}: {
  admin: boolean;
  rows: Listing[];
  events: EventRow[];
  viewer: string;
  drafts?: string[];
}) {
  return (
    <>
      {!admin && (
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
      )}

      {!rows.length && !drafts.length && (
        <p>
          {admin
            ? "Ingen leverandørprofiler å vise."
            : "Velg en tjeneste ovenfor for å registrere din første profil. Du kan følge godkjenningen her."}
        </p>
      )}
      {rows.map((r) => {
        const events = log.filter((e) => e.listing_id === r.id);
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
              {r.kind === "rental"
                ? "Utleie"
                : r.kind === "dj"
                  ? "DJ"
                  : "Fotograf"}{" "}
              · {status[r.status]} ·{" "}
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

            {!admin && r.status === "draft" && <Editor row={r} />}
            {admin && r.owner_user_id === viewer ? (
              <p>
                Du kan ikke vurdere din egen profil. En annen administrator må
                behandle den.
              </p>
            ) : (
              <Review row={r} admin={admin} />
            )}
          </article>
        );
      })}
    </>
  );
}
