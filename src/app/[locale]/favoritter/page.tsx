"use client";
import Suppliers from "./Suppliers";
import { Link } from "@/i18n/navigation";
import { useSaved } from "@/components/venues/Saved";
import { getAllVenues } from "@/lib/venues";
import { formatPriceRange } from "@/lib/format";
import VenueCard from "@/components/venues/VenueCard";
import { useLocale, useTranslations } from "next-intl";
import { isEvent } from "@/lib/eventLabel";
export default function SavedPage() {
  const t = useTranslations("Saved");
  const events = useTranslations("Events");
  const locale = useLocale();
  const { ids } = useSaved();
  const list = getAllVenues().filter((v) => ids?.includes(v.slug));
  return (
    <div className="space-y-6">
      <h1 className="text-4xl">{t("title")}</h1>
      <p>{t("intro")}</p>
      <nav aria-label={t("findMore")} className="flex flex-wrap gap-3">
        {(
          [
            [t("venues"), "/selskapslokaler"],
            [t("dj"), "/dj"],
            [t("photographer"), "/fotograf"],
            [t("rental"), "/utstyr/utleiere"],
          ] as const
        ).map(([name, href]) => (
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
        <p>{t("loading")}</p>
      ) : list.length === 0 ? null : (
        <>
          <h2 className="text-3xl">{t("venues")}</h2>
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
              {t("compareVenues")}
            </caption>
            <thead>
              <tr>
                <th scope="col">{t("venue")}</th>
                {list.map((v) => (
                  <th key={v.slug} scope="col" className="min-w-48 p-3">
                    {v.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[
                t("place"),
                t("price"),
                t("guests"),
                t("occasions"),
                t("facilities"),
              ].map(
                (label, i) => (
                  <tr key={label} className="border-t border-stone-200">
                    <th scope="row">{label}</th>
                    {list.map((v) => (
                      <td key={v.slug} className="p-3 align-top">
                        {
                          [
                            v.place,
                            formatPriceRange(v.priceMin, v.priceMax, locale),
                            v.capacity,
                            v.eventTypes
                              .map((e) => (isEvent(e) ? events(e) : e))
                              .join(", "),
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
