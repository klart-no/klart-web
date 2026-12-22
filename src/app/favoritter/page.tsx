"use client";
import Link from "next/link";
import { useSaved } from "@/components/venues/Saved";
import { getAllVenues } from "@/lib/venues";
import { formatPriceRange } from "@/lib/format";
import VenueCard from "@/components/venues/VenueCard";
export default function SavedPage() {
  const { ids } = useSaved();
  const list = getAllVenues().filter((v) => ids?.includes(v.slug));
  return (
    <div className="space-y-6">
      <h1 className="text-4xl">Lagrede lokaler</h1>
      <p>
        Trykk på hjertet for å lagre lokaler i denne nettleseren. Lagre minst to
        for å sammenligne dem.
      </p>
      <Link
        className="inline-block rounded-full bg-navy-900 px-5 py-3 text-white"
        href="/selskapslokaler"
      >
        Finn flere lokaler →
      </Link>
      {!ids ? (
        <p>Laster …</p>
      ) : list.length === 0 ? (
        <p>Du har ingen lagrede lokaler ennå.</p>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((v) => (
            <VenueCard venue={v} key={v.slug} />
          ))}
        </div>
      )}
      {list.length > 1 && (
        <div className="overflow-x-auto rounded-2xl bg-white p-4">
          <table className="w-full text-left text-sm">
            <caption className="p-3 text-left font-serif text-2xl">
              Sammenlign lokaler
            </caption>
            <thead>
              <tr>
                <th scope="col">Lokale</th>
                {list.map((v) => (
                  <th key={v.slug} scope="col" className="min-w-48 p-3">
                    {v.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {["Sted", "Pris", "Gjester", "Anledninger", "Fasiliteter"].map(
                (label, i) => (
                  <tr key={label} className="border-t border-stone-200">
                    <th scope="row">{label}</th>
                    {list.map((v) => (
                      <td key={v.slug} className="p-3 align-top">
                        {
                          [
                            v.place,
                            formatPriceRange(v.priceMin, v.priceMax),
                            v.capacity,
                            v.eventTypes.join(", "),
                            v.facilities.join(", "),
                          ][i]
                        }
                      </td>
                    ))}
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
