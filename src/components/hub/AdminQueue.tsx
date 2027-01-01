import { supplierTypes } from "@/lib/supplier";
import { Profile } from "./Directory";
import { section, type Listing } from "./model";
import { reviewGroups } from "./moderation";
import { Review } from "./Review";

export default function AdminQueue({
  rows,
  viewer,
}: {
  rows: Listing[];
  viewer: string;
}) {
  return (
    <>
      {reviewGroups(rows).map(({ status, title, profiles }) => (
        <section key={status} className="space-y-3" aria-label={title}>
          <h2 className="flex items-center gap-3 text-2xl">
            {title}
            <span className="rounded-full bg-gold-100 px-3 py-1 font-sans text-sm">
              {profiles.length}
            </span>
          </h2>
          <div className="divide-y divide-stone-200 rounded-2xl border border-stone-200 bg-white">
            {!profiles.length && (
              <p className="p-5 text-stone-600">
                {status === "pending"
                  ? "Ingen søknader venter på behandling."
                  : "Ingen publiserte profiler."}
              </p>
            )}
            {profiles.map((r) => {
              const own = r.owner_user_id === viewer;
              const similar = rows.filter(
                (other) =>
                  other.id !== r.id &&
                  other.kind === r.kind &&
                  (other.name.trim().toLowerCase() ===
                    r.name.trim().toLowerCase() ||
                    other.contact_email === r.contact_email),
              );
              return (
                <details key={r.id + r.updated_at} className="group">
                  <summary className="grid cursor-pointer list-none items-center gap-2 p-4 text-sm hover:bg-stone-50 sm:grid-cols-[minmax(0,2fr)_1fr_1fr_7rem_7rem]">
                    <strong className="break-words text-base">
                      {r.name}
                      {own && (
                        <small className="ml-2 rounded-full bg-gold-100 px-2 py-1">
                          Egen profil
                        </small>
                      )}
                    </strong>
                    <span>{supplierTypes[r.kind].label}</span>
                    <span>{r.region}</span>
                    <time dateTime={r.updated_at}>
                      {new Date(r.updated_at).toLocaleDateString("nb-NO", {
                        timeZone: "Europe/Oslo",
                      })}
                    </time>
                    <span className="font-semibold text-gold-700 sm:text-right">
                      <span className="group-open:hidden">
                        {own
                          ? "Se profil"
                          : status === "pending"
                            ? "Vurder"
                            : "Administrer"}{" "}
                        ↓
                      </span>
                      <span className="hidden group-open:inline">Lukk ↑</span>
                    </span>
                  </summary>
                  <div className="space-y-3 border-t border-stone-100 p-4">
                    {own && (
                      <p>
                        Du kan ikke vurdere din egen profil. Trekk den tilbake
                        for å redigere den i Min bedrift.
                      </p>
                    )}
                    {!!similar.length && (
                      <p role="alert">
                        Mulig duplikat · {similar.map((s) => s.name).join(", ")}
                      </p>
                    )}
                    {status === "published" && (
                      <a
                        className="underline"
                        href={section(r.kind) + "/" + r.slug}
                      >
                        Åpne publisert profil ↗
                      </a>
                    )}
                    <Review row={r} admin own={own} />
                    <Profile row={r} />
                  </div>
                </details>
              );
            })}
          </div>
        </section>
      ))}
    </>
  );
}
