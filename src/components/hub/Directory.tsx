/** Fetch published supplier listings for public search and detail views. */
/* eslint-disable @next/next/no-img-element -- Private, expiring Supabase URLs must not be cached by the image optimizer. */
import { Link } from "@/i18n/navigation";
import { SaveButton } from "../venues/Saved";
import {
  prices,
  searchQuery,
  keywordMatch,
  summary,
} from "./discovery";
import { supplierTypes } from "@/lib/supplier";
import Enquiry from "../bookings/Enquiry";
import { issue } from "@/lib/diagnostics";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { parseVendorSearch } from "@/lib/vendors";
import { parsePhotographerSearch } from "@/lib/photographers";
import VendorFilterForm from "@/components/vendors/VendorFilterForm";
import PhotographerFilters from "@/components/photographer/PhotographerFilters";
import { formatNok } from "@/lib/format";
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
  type FieldKey,
  type LinkKey,
} from "./model";
import { sign, columns, configured } from "./server";
import { getLocale, getTranslations } from "next-intl/server";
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
type T = Awaited<ReturnType<typeof getTranslations<"Suppliers">>>;
function label(r: Listing, t: T) {
  return r.kind === "rental"
    ? t("label.rental")
    : r.kind === "dj"
      ? t("label.dj")
      : r.details.service === "begge"
        ? t("label.both")
        : r.details.service === "video"
          ? t("label.video")
          : t("label.photo");
}
function filters(kind: Kind, params: Awaited<Search>) {
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const sort = params.sort === "price" ? "price" : "";
  const search = {
    ...parseVendorSearch(params),
    ...(kind === "photographer" ? parsePhotographerSearch(params) : {}),
    q,
    sort,
  };
  if (
    search.date &&
    (!/^\d{4}-\d{2}-\d{2}$/.test(search.date) ||
      !Number.isFinite(Date.parse(search.date)) ||
      new Date(search.date).toISOString().slice(0, 10) !== search.date)
  )
    search.date = undefined;
  return search;
}
async function Card({
  row,
  query,
  image,
}: {
  row: Listing;
  query: string;
  image?: string;
}) {
  const t = await getTranslations("Suppliers");
  const locale = await getLocale();
  const [cover] = image ? [{ url: image }] : await sign(row, true);
  const card = summary(row, locale);
  const highlights =
    card.focus ||
    packages(row.details.packages)
      .map((p) => p.name)
      .join(" · ") ||
    card.includes;
  return (
    <article className="relative min-w-0 overflow-hidden rounded-3xl bg-white shadow-sm transition hover:shadow-lg">
      {image ? (
        <span className="absolute top-3 right-3 rounded-full bg-navy-950 px-3 py-2 text-sm text-white">
          {t("demo")}
        </span>
      ) : (
        <SaveButton supplier slug={row.id} name={row.name} />
      )}
      <a
        className="flex h-full flex-col"
        href={
          image ? "/demo" + query + "&profile=" + row.slug : card.href + query
        }
      >
        <strong className="absolute left-3 top-3 max-w-[calc(100%-5rem)] rounded-2xl bg-white px-3 py-2 text-sm text-navy-950 shadow-sm">
          {card.price}
        </strong>
        {cover?.url ? (
          <img
            className="aspect-[16/9] w-full object-cover"
            alt=""
            loading="lazy"
            src={cover.url}
          />
        ) : (
          <div className="grid aspect-[16/9] place-items-center bg-gradient-to-br from-navy-800 to-navy-950 font-serif text-5xl text-gold-200">
            <span
              className="grid size-24 place-items-center rounded-full border border-gold-200/40"
              aria-hidden="true"
            >
              {row.name.slice(0, 1)}
            </span>
          </div>
        )}
        <div className="flex flex-1 flex-col gap-2 p-5">
          <p className="text-sm text-gold-700">
            {label(row, t)} · {row.region}
            {card.travel.startsWith("Hele Norge") && " · " + t("allNorway")}
          </p>
          <h2 className="break-words text-3xl">{row.name}</h2>
          <p className="mb-2 line-clamp-2 break-words text-stone-600">
            {highlights || row.about}
          </p>
          <span className="mt-auto text-sm font-medium text-gold-700">
            {t("viewProfile")}
          </span>
        </div>
      </a>
    </article>
  );
}
export function Directory(props: { kind: Kind; searchParams: Search }) {
  return <SupplierDirectory {...props} />;
}
export async function SupplierDirectory({
  kind,
  searchParams,
  demo,
}: {
  demo?: { rows: Listing[]; images: Record<string, string> };
  kind: Kind;
  searchParams: Search;
}) {
  const t = await getTranslations("Suppliers");
  const locale = await getLocale();
  const search = filters(kind, await searchParams),
    photo = kind === "photographer",
    base = demo ? "/demo" : section(kind);
  const reset = demo ? base + "?kind=" + kind : base;
  if (!demo && !configured) return unavailable();
  const { data, error } = demo
    ? { data: demo.rows, error: null }
    : await publicRows(kind).order("name");
  if (error) return unavailable();
  const results = (data as Listing[]).filter(
    (r) => matches(r, search) && keywordMatch(r, search.q),
  );
  if (search.sort === "price")
    results.sort((a, b) => a.price_min - b.price_min);
  const params = { ...search, kind: demo ? kind : undefined };
  const query = searchQuery(params);
  const shared = searchQuery({ region: search.region, date: search.date });
  const hint = {
    dj: t("hintDj"),
    photographer: t("hintPhotographer"),
    rental: t("hintRental"),
  }[kind];
  const upTo = (n: number) => t("upTo", { amount: formatNok(n, locale) });
  const steps = (values: number[]) => [
    { value: "", label: t("allPrices") },
    ...values.map((n) => ({ value: String(n), label: upTo(n) })),
  ];
  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="mb-2 text-4xl">{t(`kind.${kind}`)}</h1>
          {demo ? (
            <p>{t("demoPrompt")}</p>
          ) : (
            <p className="text-stone-600">
              {t.rich("saveHint", {
                link: (chunks) => (
                  <Link
                    href="/favoritter"
                    className="underline underline-offset-4"
                  >
                    {chunks}
                  </Link>
                ),
              })}
            </p>
          )}
        </div>
        <nav aria-label={t("chooseService")} className="flex flex-wrap gap-2">
          {Object.entries(supplierTypes).map(([key, item]) => (
            <a
              key={key}
              href={
                demo
                  ? base +
                    searchQuery({
                      kind: key,
                      region: search.region,
                      date: search.date,
                    })
                  : item.path + shared
              }
              aria-current={key === kind ? "page" : undefined}
              className={
                "rounded-full px-5 py-2 text-sm " +
                (key === kind
                  ? "bg-navy-900 text-white"
                  : "border border-stone-300 hover:bg-white")
              }
            >
              {t(`tab.${key as Kind}`)}
            </a>
          ))}
        </nav>
      </header>
      {!!data.length && (
        <VendorFilterForm
          demoKind={demo ? kind : undefined}
          action={base}
          search={search}
          term={search.q}
          sort={search.sort}
          hint={hint}
          priceOptions={
            photo
              ? steps([15000, 25000, 40000])
              : kind === "rental"
                ? steps([2000, 5000, 10000])
                : steps([8000, 12000, 16000])
          }
        >
          {photo && <PhotographerFilters search={search} />}
        </VendorFilterForm>
      )}
      {!data.length ? (
        <div className="rounded-3xl bg-white p-10 text-center">
          <h2 className="mb-3 text-3xl">
            {t(
              kind === "rental"
                ? "firstRental"
                : photo
                  ? "firstPhotographer"
                  : "firstDj",
            )}
          </h2>
          <p>{t("emptyText")}</p>
          <a
            className="mt-5 inline-block rounded-full bg-navy-900 px-6 py-3 text-white"
            href={base + "/registrer"}
          >
            {t("register")}
          </a>
        </div>
      ) : !results.length ? (
        <div className="rounded-2xl bg-white p-8 text-center">
          <h2 className="text-2xl">{t("noMatch")}</h2>
          <a className="mt-3 inline-block underline" href={reset}>
            {t("showAll")}
          </a>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
            <p>
              <strong>{t("hits", { count: results.length })}</strong>
              {search.date && !demo && t("confirmDate")}
            </p>
            <div className="flex gap-4">
              {searchQuery(search) && (
                <a href={reset} className="underline">
                  {t("reset")}
                </a>
              )}
              <a
                href={
                  base +
                  searchQuery({ ...params, sort: search.sort ? "" : "price" })
                }
                className="underline"
              >
                {search.sort ? t("sortByName") : t("sortByPrice")}
              </a>
            </div>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {results.map((row) => (
              <Card
                key={row.id}
                row={row}
                query={query}
                image={demo?.images[row.slug]}
              />
            ))}
          </div>
        </>
      )}
      {!demo && (
        <div className="flex flex-wrap gap-5 text-sm underline">
          {process.env.SITE_PASSWORD && (
            <Link href={"/demo?kind=" + kind}>
              {t("tryDemo")}
            </Link>
          )}
          {kind === "rental" && (
            <Link href="/utstyr/fotoboks">
              {t("rentalExamples")}
            </Link>
          )}
          {!!data.length && (
            <a href={base + "/registrer"}>{t("becomeFree")}</a>
          )}
        </div>
      )}
    </section>
  );
}
// Shared by the live profile, supplier preview and moderation queue.
export async function Profile({
  row: r,
  live = false,
}: {
  row: Listing;
  live?: boolean;
}) {
  const t = await getTranslations("Suppliers");
  const locale = await getLocale();
  const files = await sign(r),
    d = r.details;
  const styles = tags(d.styles ?? d.genres);
  return (
    <article className="space-y-6 rounded-3xl bg-white p-5 break-words shadow-sm sm:p-8">
      <header className="relative space-y-2 pr-14">
        {live && <SaveButton supplier slug={r.id} name={r.name} />}
        <p className="text-sm text-gold-700">
          {label(r, t)} · {r.region}
        </p>
        {live ? (
          <h1 className="text-4xl">{r.name}</h1>
        ) : (
          <h2 className="text-4xl">{r.name}</h2>
        )}
        <p>{styles.join(" · ")}</p>
        <strong>{prices(r, locale)}</strong>
        {live && packages(d.packages).length > 0 && (
          <a className="ml-3 inline-block text-sm underline" href="#pakker">
            {t("seePackages")}
          </a>
        )}
      </header>
      <p className="whitespace-pre-line">{r.about}</p>
      {!!files.length && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {files.map((f, i) =>
            !f.url ? (
              <p key={i}>{t("fileMissing")}</p>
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
                  alt={t("imageN", { name: r.name, n: i + 1 })}
                />
              </a>
            ),
          )}
        </div>
      )}
      {packages(d.packages).map((p, i) => (
        <section
          key={i}
          id={live && i === 0 ? "pakker" : undefined}
          className="scroll-mt-5 rounded-xl bg-stone-50 p-4"
        >
          <h3 className="text-xl">
            {p.name} · {formatNok(+p.price, locale)}
          </h3>
          {p.includes}
        </section>
      ))}
      {!!tags(d.included).length && (
        <p>{t("included", { list: tags(d.included).join(", ") })}</p>
      )}
      <dl className="grid gap-3 sm:grid-cols-2">
        {(Object.keys(fields) as FieldKey[]).map(
          (k) =>
            str(d[k]) && (
              <div key={k}>
                <dt className="text-sm text-stone-500">
                  {t(`field.${k}`)}
                </dt>
                <dd>{str(d[k])}</dd>
              </div>
            ),
        )}
      </dl>
      <div className="flex flex-wrap gap-5">
        {(Object.keys(links) as LinkKey[]).map(
          (k) =>
            link(d[k]) && (
              <a
                className="underline"
                key={k}
                href={link(d[k])!}
                rel="nofollow noreferrer"
                target="_blank"
              >
                {t(`link.${k}`)} ↗
              </a>
            ),
        )}
      </div>
      <p className="border-t border-stone-200 pt-4">
        {t("contact", { email: r.contact_email })}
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
  const t = await getTranslations("Suppliers");
  const { data, error } = await publicRows(kind)
    .eq("slug", (await params).slug)
    .maybeSingle();
  if (error) return unavailable();
  if (!data) notFound();
  const row = data as Listing;
  const query = await searchParams;
  const search = filters(kind, query);
  const saved = query.from === "saved";
  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <a href={saved ? "/favoritter" : section(kind) + searchQuery(search)}>
        ← {saved ? t("backSaved") : t("backResults")}
      </a>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_23rem]">
        <Profile row={row} live />
        <aside className="space-y-4 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-auto">
          <Enquiry
            key={search.date}
            listing={row.id}
            date={search.date}
            blocked={row.listing_busy_dates.map((d) => d.date)}
          />
          <Link className="block text-center text-sm underline" href="/favoritter">
            {t("compareSaved")}
          </Link>
        </aside>
      </div>
    </div>
  );
}
