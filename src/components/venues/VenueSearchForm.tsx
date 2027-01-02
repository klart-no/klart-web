import { getAllVenues } from "@/lib/venues";
import { Link } from "@/i18n/navigation";
// Søkefeltet: region, dato, antall gjester. Vanlig skjema – søket havner i nettadressen,
// så et søk kan deles som lenke.
import { regions } from "@/data/regions";
import { todayIso } from "@/lib/dates";
import type { VenueSearch } from "@/types/venue";
import { getTranslations } from "next-intl/server";
import { isEvent } from "@/lib/eventLabel";

const field =
  "mt-1 block min-w-0 w-full rounded-lg border border-stone-300 bg-white px-3 py-3 focus:border-gold-500 focus:outline-none";

export default async function VenueSearchForm({
  search,
  compact = false,
}: {
  search: VenueSearch;
  compact?: boolean;
}) {
  const t = await getTranslations("Venues");
  const events = await getTranslations("Events");
  return (
    <form
      action="/selskapslokaler"
      className="grid gap-3 rounded-2xl bg-white p-4 shadow-sm md:grid-cols-[repeat(3,minmax(0,1fr))_auto]"
    >
      <label className="min-w-0 text-sm font-medium text-stone-600">
        {t("region")}
        <select
          name="region"
          defaultValue={search.region ?? ""}
          className={field}
        >
          <option value="">{t("allNorway")}</option>
          {regions.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
      </label>

      <label className="min-w-0 text-sm font-medium text-stone-600">
        {t("date")}
        <input
          type="date"
          name="date"
          min={todayIso()}
          defaultValue={search.date ?? ""}
          className={field}
        />
      </label>

      <label className="min-w-0 text-sm font-medium text-stone-600">
        {t("guests")}
        <input
          type="number"
          name="guests"
          min={1}
          placeholder={t("guestsExample")}
          defaultValue={search.guests ?? ""}
          className={field}
        />
      </label>

      <button className="self-end rounded-lg bg-navy-900 px-8 py-3 font-semibold text-white hover:bg-navy-700">
        {t("submit")}
      </button>
      {!compact && (
        <div className="col-span-full grid gap-3 border-t border-stone-100 pt-3 text-sm text-stone-600 sm:grid-cols-2 lg:grid-cols-4">
          <label>
            {t("place")}
            <select className={field} name="place" defaultValue={search.place}>
              <option value="">{t("allPlaces")}</option>
              {Array.from(new Set(getAllVenues().map((v) => v.place))).map(
                (x) => (
                  <option key={x}>{x}</option>
                ),
              )}
            </select>
          </label>
          <label>
            {t("event")}
            <select className={field} name="event" defaultValue={search.event}>
              <option value="">{t("allEvents")}</option>
              {Array.from(
                new Set(getAllVenues().flatMap((v) => v.eventTypes)),
              ).map((x) => (
                <option key={x} value={x}>
                  {isEvent(x) ? events(x) : x}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t("budget")}
            <input
              type="number"
              min="1"
              name="budget"
              defaultValue={search.budget}
              placeholder={t("noLimit")}
              className={field}
            />
          </label>
          <label>
            {t("sort")}
            <select className={field} name="sort" defaultValue={search.sort}>
              <option value="">{t("sortDefault")}</option>
              <option value="price">{t("sortPrice")}</option>
              <option value="capacity">{t("sortCapacity")}</option>
            </select>
          </label>
          <Link
            href="/selskapslokaler"
            className="underline underline-offset-4 text-gold-700"
          >
            {t("reset")}
          </Link>
        </div>
      )}
    </form>
  );
}
