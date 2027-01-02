import { formatDate } from "@/lib/format";
import type { Venue, VenueSearch } from "@/types/venue";
import VenueCard from "./VenueCard";
import { getLocale, getTranslations } from "next-intl/server";

export default async function VenueResults({
  venues,
  search,
}: {
  venues: Venue[];
  search: VenueSearch;
}) {
  const t = await getTranslations("Venues");
  const locale = await getLocale();
  const hasSearch = Boolean(
    search.event ||
    search.budget ||
    search.place ||
    search.region ||
    search.date ||
    search.guests,
  );

  return (
    <section>
      <h2 className="mb-4 text-xl font-semibold">
        {hasSearch
          ? search.date
            ? t("countOn", {
                count: venues.length,
                date: formatDate(search.date, locale),
              })
            : t("count", { count: venues.length })
          : t("all")}
      </h2>

      {venues.length === 0 ? (
        <p className="rounded-2xl bg-white p-8 text-center text-stone-500">
          {t("none")}
        </p>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {venues.map((v) => (
            <VenueCard key={v.slug} venue={v} date={search.date} />
          ))}
        </div>
      )}
    </section>
  );
}
