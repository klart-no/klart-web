"use client";
import Suppliers from "./Suppliers";
import { Link } from "@/i18n/navigation";
import { useSaved } from "@/components/venues/Saved";
import { getAllVenues } from "@/lib/venues";
import { formatPriceRange } from "@/lib/format";
import VenueCard from "@/components/venues/VenueCard";
export default function SavedPage() {
  const { ids } = useSaved();
  const list = getAllVenues().filter((v) => ids?.includes(v.slug));
  return (
    <div className="space-y-6">
      <h1 className="text-4xl">Lagret</h1>
      <p>
        Trykk på hjertet for å lagre i denne nettleseren. Sammenlign
        leverandører i samme kategori her.
      </p>
      <nav aria-label="Finn flere" className="flex flex-wrap gap-3">
        {[
          ["Lokaler", "/selskapslokaler"],
          ["DJ", "/dj"],
          ["Fotograf", "/fotograf"],
          ["Utleie", "/utstyr/utleiere"],
        ].map(([name, href]) => (
          <Link
            key={href}
            href={href}
            className="rounded-full border border-stone-300 bg-white px-5 py-2 hover:border-gold-500"
          >
            {name} →
          </Link>
        ))}
      </nav>
      <Suppliers hasVenues={list.length > 0} />
      {!ids ? (
        <p>Laster …</p>
      ) : list.length === 0 ? null : (
        <>
          <h2 className="text-3xl">Lokaler</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((v) => (
              <VenueCard venue={v} key={v.slug} />
            ))}
          </div>
        </>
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
