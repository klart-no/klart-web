/** Fetch published supplier listings for public search and detail views. */
/* eslint-disable @next/next/no-img-element -- Private, expiring Supabase URLs must not be cached by the image optimizer. */
import Enquiry from "../bookings/Enquiry";
import { issue } from "@/lib/diagnostics";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { parseVendorSearch } from "@/lib/vendors";
import {
  parsePhotographerSearch,
  PHOTO_PRICE_OPTIONS,
} from "@/lib/photographers";
import VendorFilterForm from "@/components/vendors/VendorFilterForm";
import PhotographerFilters from "@/components/photographer/PhotographerFilters";
import { formatNok, formatDate } from "@/lib/format";
import type { Kind } from "@/lib/supplier";
import {
  type Listing,
  fields,
  links,
  link,
  tags,
  str,
  packages,
  section,
  matches,
} from "./model";
import { sign, columns, configured } from "./server";
type Search = Promise<Record<string, string | string[] | undefined>>;
const unavailable = () => <p role="alert">{issue("SUP-003", "unavailable")}</p>;
function publicRows(kind: Kind) {
  return createAdminClient()
    .from("listings")
    .select(columns)
    .eq("kind", kind)
    .eq("status", "published")
    .not("owner_user_id", "is", null);
}
function label(r: Listing) {
  return r.kind === "rental"
    ? "Utleie"
    : r.kind === "dj"
      ? "DJ"
      : r.details.service === "begge"
        ? "Foto og video"
        : r.details.service === "video"
          ? "Video"
          : "Foto";
}
function price(r: Listing) {
  return (r.price_min === r.price_max ? "" : "Fra ") + formatNok(r.price_min);
}
async function Card({ row, date }: { row: Listing; date?: string }) {
  const [cover] = await sign(row, true);
  return (
    <a
      className="overflow-hidden rounded-3xl bg-white shadow-sm transition hover:shadow-lg"
      href={
        section(row.kind) +
        "/" +
        encodeURIComponent(row.slug) +
        (date ? "?date=" + encodeURIComponent(date) : "")
      }
    >
      {cover?.url ? (
        <img
          className="aspect-[4/3] w-full object-cover"
          alt=""
          loading="lazy"
          src={cover.url}
        />
      ) : (
        <div className="grid aspect-[4/3] place-items-center bg-navy-900 font-serif text-6xl text-gold-200">
          {row.name.slice(0, 1)}
        </div>
      )}
      <div className="space-y-2 p-5">
        <p className="text-sm text-gold-700">
          {label(row)} · {row.region}
        </p>
        <h2 className="break-words text-3xl">{row.name}</h2>
        <p className="line-clamp-2">{row.about}</p>
        <p className="flex justify-between border-t border-stone-200 pt-3">
          {price(row)}
          <span>Se profil →</span>
        </p>
      </div>
    </a>
  );
}
export async function Directory({
  kind,
  searchParams,
}: {
  kind: Kind;
  searchParams: Search;
}) {
  const params = await searchParams,
    photo = kind === "photographer",
    base = section(kind);
  const search = {
    ...parseVendorSearch(params),
    ...(photo ? parsePhotographerSearch(params) : {}),
  };
  if (!configured) return unavailable();
  const { data, error } = await publicRows(kind).order("name");
  if (error) return unavailable();
  const results = (data as Listing[]).filter((r) => matches(r, search));
  return (
    <section className="space-y-7">
      <header className="flex flex-wrap items-center justify-between gap-5">
        <div>
          <h1 className="mb-2 text-4xl">
            {kind === "rental" ? "Utleiere" : photo ? "Fotografer" : "DJ-er"}
          </h1>
          <p>Sammenlign priser og porteføljer fra godkjente leverandører.</p>
        </div>
        <a
          className="rounded-full bg-navy-900 px-5 py-3 text-white"
          href={base + "/registrer"}
        >
          Registrer{" "}
          {kind === "rental" ? "utleieprofil" : photo ? "fotograf" : "DJ"}{" "}
          gratis →
        </a>
      </header>
      <VendorFilterForm
        action={base}
        search={search}
        priceOptions={photo ? PHOTO_PRICE_OPTIONS : undefined}
      >
        {photo && <PhotographerFilters search={search} />}
      </VendorFilterForm>
      {!data.length ? (
        <div className="rounded-3xl bg-white p-10 text-center">
          <h2 className="mb-3 text-3xl">
            Vi åpner for de første{" "}
            {kind === "rental" ? "utleierne" : photo ? "fotografene" : "DJ-ene"}
          </h2>
          <p>Her vises profilene så snart de er godkjent.</p>
          <a className="mt-4 inline-block underline" href={base + "/registrer"}>
            Bli med fra starten
          </a>
        </div>
      ) : (
        <>
          <p>
            {results.length} treff{" "}
            {search.date && "· Datoen må bekreftes med leverandøren."}{" "}
            <a href={base} className="underline">
              Nullstill filtre
            </a>
          </p>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {results.map((row) => (
              <Card key={row.id} row={row} date={search.date} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
// Shared by the live profile, supplier preview and moderation queue.
export async function Profile({ row: r }: { row: Listing }) {
  const files = await sign(r),
    d = r.details;
  const styles = tags(d.styles ?? d.genres);
  return (
    <article className="space-y-6 rounded-3xl bg-white p-5 break-words shadow-sm sm:p-8">
      <header className="space-y-2">
        <p className="text-sm text-gold-700">
          {label(r)} · {r.region}
        </p>
        <h2 className="text-4xl">{r.name}</h2>
        <p>{styles.join(" · ")}</p>
        <strong>
          {price(r)}
          {r.price_min !== r.price_max && " – " + formatNok(r.price_max)}
        </strong>
      </header>
      <p className="whitespace-pre-line">{r.about}</p>
      {!!files.length && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {files.map((f, i) =>
            !f.url ? (
              <p key={i}>Fil utilgjengelig</p>
            ) : f.group === "video" ? (
              <video
                key={i}
                className="w-full"
                controls
                preload="none"
                src={f.url}
              />
            ) : (
              <a key={i} target="_blank" rel="noreferrer" href={f.url}>
                <img
                  loading="lazy"
                  className="aspect-square w-full rounded-xl object-cover"
                  src={f.url}
                  alt={r.name + " · bilde " + (i + 1)}
                />
              </a>
            ),
          )}
        </div>
      )}
      {packages(d.packages).map((p, i) => (
        <section key={i} className="rounded-xl bg-stone-50 p-4">
          <h3 className="text-xl">
            {p.name} · {formatNok(+p.price)}
          </h3>
          {p.includes}
        </section>
      ))}
      {!!tags(d.included).length && (
        <p>Inkludert · {tags(d.included).join(", ")}</p>
      )}
      <dl className="grid gap-3 sm:grid-cols-2">
        {Object.entries(fields).map(
          ([k, title]) =>
            str(d[k]) && (
              <div key={k}>
                <dt className="text-sm text-stone-500">{title}</dt>
                <dd>{str(d[k])}</dd>
              </div>
            ),
        )}
      </dl>
      <div className="flex flex-wrap gap-5">
        {Object.entries(links).map(
          ([k, title]) =>
            link(d[k]) && (
              <a
                className="underline"
                key={k}
                href={link(d[k])!}
                rel="nofollow noreferrer"
                target="_blank"
              >
                {title} ↗
              </a>
            ),
        )}
      </div>
      <p className="border-t border-stone-200 pt-4">
        Kontakt · {r.contact_email}
      </p>
    </article>
  );
}
export async function Detail({
  kind,
  params,
  searchParams,
}: {
  kind: Kind;
  params: Promise<{ slug: string }>;
  searchParams: Search;
}) {
  if (!configured) return unavailable();
  const { data, error } = await publicRows(kind)
    .eq("slug", (await params).slug)
    .maybeSingle();
  if (error) return unavailable();
  if (!data) notFound();
  const row = data as Listing;
  const { date } = parseVendorSearch(await searchParams);
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <a href={section(kind)}>← Tilbake til oversikten</a>
      <Profile row={row} />
      <Enquiry
        listing={row.id}
        date={date}
        blocked={row.listing_busy_dates.map((d) => d.date)}
      />
      <form className="planner flex flex-wrap items-end gap-4">
        <label>
          Sjekk dato
          <input name="date" required type="date" defaultValue={date} />
        </label>
        <button className="secondary">Sjekk</button>
        {date && Number.isFinite(Date.parse(date)) && (
          <p>
            {formatDate(date)} ·{" "}
            {matches(row, { date })
              ? "Ikke markert opptatt. Bekreft med leverandøren."
              : "Opptatt"}
          </p>
        )}
      </form>
    </div>
  );
}
