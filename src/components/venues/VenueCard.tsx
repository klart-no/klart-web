import { SaveButton } from "./Saved";
import { Link } from "@/i18n/navigation";
import { formatPriceRange } from "@/lib/format";
import { averageRating } from "@/lib/venues";
import type { Venue } from "@/types/venue";
import HoverGallery from "./HoverGallery";
import { getLocale, getTranslations } from "next-intl/server";

export default async function VenueCard({
  venue,
  date,
}: {
  venue: Venue;
  date?: string;
}) {
  const t = await getTranslations("Venues");
  const locale = await getLocale();
  const rating = averageRating(venue);
  const href = `/selskapslokaler/${venue.slug}${date ? `?date=${date}` : ""}`;

  return (
    <div className="relative">
      <SaveButton slug={venue.slug} name={venue.name} />
      <Link
        href={href}
        className="block h-full overflow-hidden rounded-2xl bg-white shadow-sm transition hover:shadow-md"
      >
        <HoverGallery images={venue.images} />
        <div className="p-4">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-semibold">{venue.name}</h3>
            {rating && <span className="text-sm">★ {rating}</span>}
          </div>
          <p className="text-sm text-stone-500">
            {t("cardLine", {
              place: venue.place,
              region: venue.region,
              capacity: venue.capacity,
            })}
          </p>
          <p className="mt-2 text-sm text-stone-700">
            {venue.shortDescription}
          </p>
          <p className="mt-3 font-medium">
            {formatPriceRange(venue.priceMin, venue.priceMax, locale)}
            <span className="font-normal text-stone-500">{t("estimate")}</span>
          </p>
        </div>
      </Link>
    </div>
  );
}
