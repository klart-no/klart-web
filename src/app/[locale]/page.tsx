import { Link } from "@/i18n/navigation";
import Image from "next/image";
import CategoryGrid from "@/components/home/CategoryGrid";
import SupplierSearch from "@/components/home/SupplierSearch";
import { pageHash } from "@/lib/plannerPages";

export const metadata = {
  title: "NordicOccasions – Planlegg bryllup, bursdag og selskap",
  description:
    "Samle gjesteliste, invitasjoner og budsjett i Mitt bryllup. Finn lokaler, DJ, fotograf og utstyr til bryllup, bursdag, konfirmasjon og firmafest.",
};

const primary =
  "inline-flex items-center justify-center rounded-full bg-gold-200 px-6 py-3.5 font-semibold text-navy-950 transition hover:bg-gold-100";
const eyebrow =
  "mb-3 text-xs font-semibold uppercase tracking-[.18em] text-gold-700";
const occasions = [
  {
    label: "Bryllup",
    image: "bryllup",
    href: "/mitt-bryllup",
    hint: "Åpne Mitt bryllup",
  },
  ...["Bursdag", "Konfirmasjon", "Firmafest"].map((label) => ({
    label,
    image: label.toLowerCase(),
    href: "/selskapslokaler?event=" + label,
    hint: "Se lokaler",
  })),
  {
    label: "Andre selskaper",
    image: "selskap",
    href: "#leverandorer",
    hint: "Finn leverandører",
  },
];

export default function Home() {
  return (
    <div className="space-y-14 md:space-y-20">
      <section className="fjord-hero">
        <div className="mx-auto max-w-[1536px] px-5 py-14 sm:px-10 lg:py-16 2xl:py-24">
          <h1 className="font-serif text-[clamp(2.5rem,6.3vw,6.5rem)] leading-[1.04] text-ivory">
            Hele feiringen.
            <br />
            <em className="text-gold-100">På ett sted.</em>
          </h1>
          <p className="mt-5 max-w-lg text-base leading-relaxed text-white sm:text-lg">
            Planlegg bryllupet med gjesteliste, invitasjoner og budsjett. Finn
            lokaler og leverandører til både bryllup, bursdager og andre
            selskaper.
          </p>
          <div className="mt-8 flex flex-wrap gap-3 text-sm sm:text-base">
            <Link className={primary} href="/mitt-bryllup">
              Start planleggingen →
            </Link>
            <a
              className="inline-flex items-center rounded-full border border-white/70 bg-navy-950/40 px-6 py-3.5 font-semibold text-white transition hover:bg-navy-900"
              href="#leverandorer"
            >
              Finn leverandører ↓
            </a>
          </div>
        </div>
      </section>

      <section className="!mt-10 sm:!mt-12">
        <h2 className="mb-6 text-3xl sm:text-4xl">Hva skal du feire?</h2>
        <CategoryGrid cards={occasions} />
      </section>

      <section className="grid items-center gap-8 rounded-3xl bg-gold-100 p-6 sm:p-10 lg:grid-cols-[2fr_3fr] lg:gap-14 lg:p-14">
        <div>
          <p className={eyebrow}>Mitt bryllup</p>
          <h2 className="text-3xl leading-tight sm:text-4xl lg:text-5xl">
            Fra første gjest til siste detalj
          </h2>
          <p className="my-5 max-w-md leading-7 text-navy-800">
            Følg sjekklisten, hold styr på budsjettet og send personlige
            invitasjoner. Når gjestene svarer, oppdateres gjestelisten og dere
            kan sette opp bordplanen.
          </p>
          <Link
            className="inline-block rounded-full bg-navy-900 px-6 py-3.5 font-semibold text-white hover:bg-navy-700"
            href="/mitt-bryllup?demo=1"
          >
            Prøv planleggeren →
          </Link>
          <p className="mt-3 text-sm text-stone-700">
            Med eksempeldata, uten innlogging.
          </p>
        </div>
        <Image
          unoptimized
          src="/home/plan.webp"
          width={1286}
          height={726}
          alt="Eksempel fra Mitt bryllup med gjestesvar, budsjett og neste oppgaver"
          className="w-full rounded-xl shadow-xl ring-4 ring-white"
        />
      </section>

      <SupplierSearch />
      {process.env.SITE_PASSWORD && (
        <Link
          className="mt-4 inline-block rounded-full bg-navy-900 px-5 py-3 text-sm text-white"
          href="/demo"
        >
          Prøv leverandørsøk og booking i demo →
        </Link>
      )}

      <section className="rounded-3xl bg-navy-900 p-7 text-ivory sm:p-12">
        <p className="mb-3 text-xs font-semibold uppercase tracking-[.18em] text-gold-200">
          Tilbud i Mitt bryllup
        </p>
        <h2 className="text-3xl sm:text-4xl">
          La leverandørene komme til dere
        </h2>
        <ol className="my-8 grid gap-5 md:grid-cols-3">
          {[
            "Fortell hva dere trenger.",
            "Sammenlign pris og innhold.",
            "Velg tilbudet som passer dere.",
          ].map((step, i) => (
            <li
              className="flex items-center gap-4 border-t border-gold-300/40 pt-4"
              key={step}
            >
              <span className="font-serif text-3xl text-gold-200">
                0{i + 1}
              </span>
              {step}
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap items-center gap-4">
          <Link
            className={primary}
            href={"/mitt-bryllup" + pageHash("findSupplier")}
          >
            Be om tilbud →
          </Link>
          <span className="text-sm text-gold-100">
            Privat test · Ingen bindende bestillinger eller betaling.
          </span>
        </div>
      </section>
      <section className="flex flex-wrap items-center justify-between gap-6 px-1 sm:px-6">
        <div>
          <h2 className="text-3xl sm:text-4xl">
            Er du DJ, fotograf eller utleier?
          </h2>
          <p className="mt-3 max-w-2xl leading-7 text-stone-700">
            Vis frem det du tilbyr og motta relevante forespørsler. Gratis
            registrering i lanseringsperioden, uten provisjon.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-5">
          <Link
            className="rounded-full bg-navy-900 px-6 py-3.5 font-semibold text-white hover:bg-navy-700"
            href="/leverandor"
          >
            Bli leverandør →
          </Link>
          <Link
            className="underline underline-offset-4"
            href="/leverandor/min-bedrift"
          >
            Min bedrift
          </Link>
        </div>
      </section>
    </div>
  );
}
