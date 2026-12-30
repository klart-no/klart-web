import Link from "next/link";
import { minPortfolio } from "@/lib/supplier";
export const metadata = { title: "Bli leverandør | NordicOccasions" };

export default function Supplier() {
  return (
    <section className="mx-auto max-w-6xl py-8">
      <p className="text-xs font-semibold tracking-widest text-gold-700 uppercase">
        Gratis i lanseringsperioden · Ingen provisjon
      </p>
      <h1 className="mt-3 text-4xl sm:text-5xl">Hva tilbyr du?</h1>
      <p className="my-5 text-stone-600">
        Velg tjeneste for å komme i gang. Du kan lagre underveis og fortsette
        senere.
      </p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[
          [
            "dj",
            "DJ",
            "3 steg",
            "Ha prisene dine klare. Bilder og video er valgfritt.",
            "Lag DJ-profil",
          ],
          [
            "fotograf",
            "Fotograf",
            "4 steg",
            "Ha minst én prispakke og " +
              minPortfolio +
              " porteføljebilder klare.",
            "Lag fotografprofil",
          ],
          [
            "utstyr/utleiere",
            "Utleie",
            "3 steg",
            "Legg inn utstyr og pris per arrangement. Bilder og video er valgfritt.",
            "Lag utleieprofil",
          ],
        ].map(([path, name, steps, description, cta]) => (
          <Link
            key={path}
            href={"/" + path + "/registrer"}
            className="flex flex-col rounded-2xl border border-gold-200 bg-white p-6 transition hover:border-gold-500 hover:shadow-sm sm:p-8"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-3xl">{name}</h2>
              <span className="rounded-full bg-gold-50 px-3 py-1 text-sm text-gold-800">
                {steps}
              </span>
            </div>
            <p className="my-5 grow text-stone-600">{description}</p>
            <span className="self-start rounded-xl bg-navy-900 px-5 py-3 text-sm font-semibold text-white">
              {cta} →
            </span>
          </Link>
        ))}
      </div>
      <p className="mt-6">
        Har du allerede en konto?{" "}
        <Link
          className="underline underline-offset-4"
          href="/leverandor/min-bedrift"
        >
          Logg inn på Min bedrift
        </Link>
      </p>
      <p className="mt-8 border-t border-gold-200 pt-5 text-sm text-stone-600">
        Vi vurderer profilen før publisering. Når den er godkjent, kan du{" "}
        <Link className="underline" href="/leverandor/oppdrag">
          se ledige oppdrag og sende tilbud
        </Link>
        .
      </p>
    </section>
  );
}
