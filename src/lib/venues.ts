// Henting og søk i lokaler. Når vi flytter til Supabase, er det bare denne filen som endres.
import { venues } from "@/data/venues";
import type { Venue, VenueSearch } from "@/types/venue";

export function getVenue(slug: string): Venue | undefined {
  return venues.find((v) => v.slug === slug);
}

export function getAllVenues(): Venue[] {
  return venues;
}

export function isAvailable(venue: Venue, date?: string): boolean {
  return !date || !venue.bookedDates.includes(date);
}

export function searchVenues(search: VenueSearch): Venue[] {
  const results = venues.filter(
    (v) =>
      (!search.region || v.region === search.region) &&
      (!search.guests || v.capacity >= search.guests) &&
      (!search.place || v.place === search.place) &&
      (!search.event || v.eventTypes.includes(search.event)) &&
      (!search.budget || v.priceMin <= search.budget) &&
      isAvailable(v, search.date),
  );
  if (search.sort === "price") results.sort((a, b) => a.priceMin - b.priceMin);
  if (search.sort === "capacity")
    results.sort((a, b) => b.capacity - a.capacity);
  return results;
}

function validDate(value?: string) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return;
  const date = new Date(value + "T00:00:00Z");
  if (
    Number.isFinite(date.valueOf()) &&
    date.toISOString().slice(0, 10) === value
  )
    return value;
}

// Leser søket fra nettadressen (?region=...&date=...&guests=...)
export function parseSearch(
  params: Record<string, string | string[] | undefined>,
): VenueSearch {
  const first = (k: string) => {
    const v = params[k];
    return (Array.isArray(v) ? v[0] : v) || undefined;
  };
  const guests = Number(first("guests"));
  return {
    region: first("region"),
    date: validDate(first("date")),
    place: first("place"),
    event: first("event"),
    sort: first("sort"),
    budget: Number(first("budget")) > 0 ? Number(first("budget")) : undefined,
    guests: guests > 0 ? guests : undefined,
  };
}

export function averageRating(venue: Venue): number | null {
  if (venue.reviews.length === 0) return null;
  const sum = venue.reviews.reduce((s, r) => s + r.rating, 0);
  return Math.round((sum / venue.reviews.length) * 10) / 10;
}
