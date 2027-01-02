import { formatPriceRange } from "@/lib/format";
import type { Venue } from "@/types/venue";
import { getLocale, getTranslations } from "next-intl/server";
import { isEvent } from "@/lib/eventLabel";

// Navn, nøkkeltall og beskrivelse av lokalet.
export default async function VenueDetails({ venue }: { venue: Venue }) {
  const t = await getTranslations("Venues");
  const events = await getTranslations("Events");
  const locale = await getLocale();
  return (
    <section>
      <h1 className="text-3xl font-bold">{venue.name}</h1>
      <p className="text-stone-500">
        {venue.place}, {venue.region}
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        {venue.eventTypes.map((type) => (
          <span
            key={type}
            className="rounded-full bg-gold-100 px-3 py-1 text-sm text-gold-700"
          >
            {isEvent(type) ? events(type) : type}
          </span>
        ))}
      </div>

      <dl className="mt-6 grid grid-cols-2 gap-4 rounded-2xl bg-white p-4 shadow-sm">
        <div>
          <dt className="text-sm text-stone-500">{t("capacity")}</dt>
          <dd className="font-semibold">
            {t("capacityValue", { capacity: venue.capacity })}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-stone-500">{t("priceEstimate")}</dt>
          <dd className="font-semibold">
            {formatPriceRange(venue.priceMin, venue.priceMax, locale)}
          </dd>
        </div>
      </dl>

      <h2 className="mt-8 text-xl font-semibold">{t("about")}</h2>
      <p className="mt-2 leading-relaxed text-stone-700">{venue.description}</p>

      <h3 className="mt-6 font-semibold">{t("facilities")}</h3>
      <ul className="mt-2 grid grid-cols-2 gap-1 text-stone-700">
        {venue.facilities.map((f) => (
          <li key={f}>✓ {f}</li>
        ))}
      </ul>
    </section>
  );
}
