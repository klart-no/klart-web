import Link from "next/link";
import CategoryGrid from "@/components/home/CategoryGrid";
import VenueSearchForm from "@/components/venues/VenueSearchForm";
import { getAllVenues } from "@/lib/venues";

export const dynamic = "force-dynamic";

export default function Home() {
  return (
    <div className="space-y-12 sm:space-y-16">
      <section className="fjord-hero">
        <div className="mx-auto max-w-[1536px] px-5 pb-9 pt-12 sm:px-10 sm:pt-20 lg:pt-24 lg:pb-14">
          <p className="text-xs font-semibold tracking-[.22em] text-gold-200 uppercase">
            Bryllup · Bursdag · Selskap
          </p>
          <h1 className="mt-5 max-w-2xl font-serif text-5xl leading-[1.03] text-ivory sm:text-7xl lg:text-[5.5rem]">
            Finn lokalet til
            <br />
            <em className="text-gold-100">din feiring</em>
          </h1>
          <p className="mt-5 mb-9 max-w-md text-base text-white sm:text-lg">
            Se hva som er ledig, sammenlign priser og lagre favorittene dine.
          </p>
          <div className="max-w-6xl">
            <VenueSearchForm search={{}} compact />
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-2 text-sm text-white">
            {Array.from(new Set(getAllVenues().map((v) => v.place))).map(
              (place) => (
                <Link
                  className="rounded-full border border-white/40 bg-navy-950/50 px-4 py-2 hover:bg-navy-800"
                  key={place}
                  href={"/selskapslokaler?place=" + encodeURIComponent(place)}
                >
                  {place}
                </Link>
              ),
            )}
            <Link
              className="px-2 py-2 underline underline-offset-4"
              href="/selskapslokaler"
            >
              Vis alle lokaler
            </Link>
          </div>
        </div>
      </section>
      <section className="grid gap-6 xl:grid-cols-[1.8fr_1fr]">
        <div>
          <h2 className="mb-5 text-3xl sm:text-4xl">Hva mer trenger du?</h2>
          <CategoryGrid />
        </div>
        <Link
          href="/mitt-bryllup"
          className="group relative isolate flex flex-col justify-center overflow-hidden rounded-3xl bg-navy-900 p-8 text-gold-50 sm:px-10"
        >
          <div
            aria-hidden="true"
            className="absolute -top-20 -right-12 -z-10 size-56 rounded-full border border-gold-300/40 after:absolute after:inset-0 after:translate-x-10 after:translate-y-10 after:rounded-full after:border after:border-gold-300/40"
          />
          <p className="text-xs tracking-[.2em] text-gold-200 uppercase">
            Mitt bryllup
          </p>
          <h2 className="mt-4 text-3xl">Fra invitasjon til gjesteliste</h2>
          <p className="mt-3 max-w-sm text-sm leading-6 text-gold-50">
            Lag personlige QR-koder, følg svarene og hold oversikt over
            budsjettet.
          </p>
          <span className="mt-5 font-medium text-gold-200 group-hover:underline">
            Åpne planleggeren →
          </span>
        </Link>
      </section>
      <section className="flex flex-wrap items-center justify-between gap-6 rounded-2xl bg-gold-100 p-7 sm:p-10">
        <div>
          <h2 className="text-3xl">Er du DJ eller fotograf?</h2>
          <p className="mt-2">
            Vis frem arbeidet ditt, legg inn priser og send profilen til godkjenning.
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
