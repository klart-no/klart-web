import VenueQuestion from "@/components/venue-page/VenueQuestion";
import { SaveButton } from "@/components/venues/Saved";
import { Link } from "@/i18n/navigation";
import { notFound } from "next/navigation";
import BefaringForm from "@/components/venue-page/BefaringForm";
import OwnerInfo from "@/components/venue-page/OwnerInfo";
import Reviews from "@/components/venue-page/Reviews";
import VenueDetails from "@/components/venue-page/VenueDetails";
import VenueGallery from "@/components/venue-page/VenueGallery";
import { getVenue } from "@/lib/venues";
import { getTranslations } from "next-intl/server";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ date?: string }>;
};

export default async function VenuePage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { date } = await searchParams;
  const venue = getVenue(slug);
  if (!venue) notFound();
  const t = await getTranslations("Venues");

  return (
    <div className="space-y-8">
      <Link
        href="/selskapslokaler"
        className="text-sm text-stone-500 hover:text-navy-950"
      >
        {t("back")}
      </Link>
      <div className="relative">
        <VenueGallery images={venue.images} />
        <SaveButton slug={slug} name={venue.name} />
      </div>
      <a
        href="#kontakt"
        className="block rounded-xl bg-navy-900 p-3 text-center text-white lg:hidden"
      >
        {t("askPrice")}
      </a>

      <div className="grid gap-10 lg:grid-cols-[1fr_380px]">
        <div className="space-y-10">
          <VenueDetails venue={venue} />
          <Reviews reviews={venue.reviews} />
          <OwnerInfo owner={venue.owner} />
        </div>
        <aside id="kontakt" className="lg:sticky lg:top-4 lg:self-start">
          <VenueQuestion
            name={venue.name}
            capacity={venue.capacity}
            date={date}
          />
          <details className="mt-4">
            <summary className="rounded-xl border border-gold-300 bg-white p-4 text-center font-medium">
              {t("visit")}
            </summary>
            <BefaringForm
              venueSlug={venue.slug}
              venueName={venue.name}
              unavailable={venue.bookedDates}
              eventDate={date}
            />
          </details>
        </aside>
      </div>
    </div>
  );
}
