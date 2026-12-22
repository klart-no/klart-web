import Link from "next/link";
import CategoryGrid from "@/components/home/CategoryGrid";
import VenueSearchForm from "@/components/venues/VenueSearchForm";
import { getAllVenues } from "@/lib/venues";

export const dynamic = "force-dynamic";

export default function Home() {
  return (
    <div className="space-y-12">
      <section className="relative isolate overflow-hidden rounded-3xl bg-linear-to-br from-navy-950 via-navy-800 to-navy-600 px-4 py-8 sm:px-12 sm:py-14">
        <svg
          aria-hidden="true"
          viewBox="0 0 1100 370"
          preserveAspectRatio="xMaxYMin slice"
          className="absolute inset-0 -z-10 h-full w-full text-gold-300 opacity-15 sm:opacity-40"
          fill="none"
          stroke="currentColor"
        >
          <circle
            cx="910"
            cy="102"
            r="61"
            fill="currentColor"
            fillOpacity=".18"
          />
          {Array.from({ length: 16 }, (_, i) => (
            <path
              key={i}
              transform={`translate(0 ${i * 7})`}
              d={`M0 215 Q260 ${210 + i * 3} 510 215 T865 ${162 - i} Q950 ${140 + i * 2} 1100 46`}
              opacity={1 - i / 19}
            />
          ))}
        </svg>
        <p className="text-xs tracking-[.22em] text-gold-200 uppercase">
          Nordic Occasions
        </p>
        <h1 className="mt-4 max-w-xl text-balance text-4xl leading-[1.05] text-ivory sm:text-6xl">
          Finn lokalet til din feiring
        </h1>
        <p className="mt-4 mb-8 max-w-md text-gold-50">
          Sammenlign priser, kapasitet og fasiliteter. Du kan søke selv om
          datoen ikke er bestemt.
        </p>
        <VenueSearchForm search={{}} compact />
        <div className="mt-5 flex flex-wrap items-center gap-2 text-sm text-gold-50">
          {getAllVenues().map((v) => (
            <Link
              className="rounded-full border border-white/30 px-4 py-2 hover:bg-white/10"
              key={v.slug}
              href={"/selskapslokaler?place=" + encodeURIComponent(v.place)}
            >
              {v.place} →
            </Link>
          ))}
          <Link
            className="px-2 underline underline-offset-4"
            href="/selskapslokaler"
          >
            Vis alle lokaler
          </Link>
        </div>
      </section>
      <section>
        <h2 className="mb-5 text-3xl">Hva mer trenger du?</h2>
        <CategoryGrid />
      </section>
      <section className="flex flex-wrap items-center justify-between gap-6 rounded-2xl bg-gold-100 p-7 sm:p-10">
        <div>
          <h2 className="text-3xl">Er du DJ eller fotograf?</h2>
          <p className="mt-2">
            Prøv profilbyggeren og se hvordan du kan vise frem arbeidet ditt.
          </p>
        </div>
        <Link
          className="rounded-full bg-navy-900 px-6 py-3 text-white hover:bg-navy-700"
          href="/leverandor"
        >
          Lag en profil →
        </Link>
      </section>
    </div>
  );
}
