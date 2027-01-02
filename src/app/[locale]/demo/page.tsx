import { notFound } from "next/navigation";
import { Link } from "@/i18n/navigation";
import { SupplierDirectory } from "@/components/hub/Directory";
import { searchQuery } from "@/components/hub/discovery";
import { catalog, demoListing } from "./catalog";
import { validDay } from "./offers";
import DemoOffers from "./DemoOffers";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Leverandørdemo | NordicOccasions",
  robots: { index: false, follow: false },
};
export default async function Demo({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!process.env.SITE_PASSWORD) notFound();
  const params = await searchParams;
  const kind =
    params.kind === "photographer" || params.kind === "rental"
      ? params.kind
      : "dj";
  const list = catalog.filter((s) => s.kind === kind);
  const profile = list.find((s) => s.slug === params.profile);
  if (params.profile && !profile) notFound();
  const day =
    typeof params.date === "string" && validDay(params.date) ? params.date : "";
  const query = Object.fromEntries(
    ["q", "region", "service", "style", "maxPrice", "sort"].map((k) => [
      k,
      typeof params[k] === "string" ? params[k] : "",
    ]),
  );
  const back = "/demo" + searchQuery({ ...query, kind, date: day });
  const compare = params.offers === "1";
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-navy-900 p-5 text-white">
        <div>
          <p className="font-semibold text-gold-200">
            Demo · Fiktive leverandører og priser
          </p>
          <p className="text-sm">
            Kun i denne nettleseren. Ingen meldinger, betalinger eller ekte
            reservasjoner.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-5 text-sm">
          {compare ? (
            <a className="underline" href={back}>
              Finn leverandører →
            </a>
          ) : (
            <a
              className="rounded-full bg-gold-200 px-4 py-2 font-semibold text-navy-950"
              href={back + "&offers=1"}
            >
              Tilbud og bookinger →
            </a>
          )}
          <Link href="/">Avslutt demo</Link>
        </div>
      </header>
      {compare || profile ? (
        <DemoOffers
          profile={compare ? undefined : profile}
          day={day}
          back={back}
          kind={kind}
        />
      ) : (
        <SupplierDirectory
          kind={kind}
          searchParams={searchParams}
          demo={{
            rows: list
              .map(demoListing)
              .sort((a, b) => a.name.localeCompare(b.name, "nb")),
            images: Object.fromEntries(
              list.map((s) => [s.slug, "/home/" + s.image + ".webp"]),
            ),
          }}
        />
      )}
    </div>
  );
}
