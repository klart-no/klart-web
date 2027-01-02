import VenueResults from "@/components/venues/VenueResults";
import VenueSearchForm from "@/components/venues/VenueSearchForm";
import { parseSearch, searchVenues } from "@/lib/venues";
import { getTranslations } from "next-intl/server";
import { isLocale } from "@/i18n/languages";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getTranslations({ locale, namespace: "Venues" });
  return { title: t("metaTitle") };
}

export default async function SelskapslokalerPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const t = await getTranslations("Venues");
  const search = parseSearch(await searchParams);
  const results = searchVenues(search);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold">{t("title")}</h1>
        <p className="mt-1 text-stone-600">{t("intro")}</p>
      </div>
      <VenueSearchForm search={search} />
      <VenueResults venues={results} search={search} />
    </div>
  );
}
