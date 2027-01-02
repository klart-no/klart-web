import { Link } from "@/i18n/navigation";
import CategoryGrid from "@/components/home/CategoryGrid";
import { supplierTypes } from "@/lib/supplier";
export const metadata = { title: "Bli leverandør | NordicOccasions" };
export default function Supplier() {
  return (
    <section className="mx-auto max-w-6xl py-3 text-center">
      <p className="text-xs font-semibold uppercase tracking-[.18em] text-gold-700">
        For leverandører
      </p>
      <h1 className="mt-4 text-4xl leading-tight sm:text-6xl">
        Få flere oppdrag. <em className="text-gold-700">Helt gratis.</em>
      </h1>
      <p className="mx-auto mt-4 max-w-2xl text-lg text-stone-700">
        Vis frem det du tilbyr og få forespørsler fra folk som planlegger
        bryllup og andre feiringer.
      </p>
      <ul className="my-6 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm font-medium">
        {[
          "Gratis i lanseringsperioden",
          "Ingen provisjon",
          "Ingen bindingstid",
        ].map((t) => (
          <li key={t}>
            <span className="text-gold-700" aria-hidden="true">
              ✓{" "}
            </span>
            {t}
          </li>
        ))}
      </ul>
      <div className="mt-9 text-left">
        <h2 className="mb-4 text-3xl">Hva tilbyr du?</h2>
        <CategoryGrid
          cards={Object.values(supplierTypes).map(({ label, path, slug }) => ({
            label,
            href: path + "/registrer",
            image: slug,
            hint: "Registrer deg",
          }))}
        />
      </div>
      <p className="mt-5 text-stone-700">
        Legg til priser og bilder i Min bedrift når det passer deg. Vi
        godkjenner profilen før den blir synlig.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-5">
        <Link
          href="/leverandor/min-bedrift"
          className="font-semibold underline underline-offset-4"
        >
          Logg inn på Min bedrift →
        </Link>
        <Link
          href="/leverandor/oppdrag"
          className="underline underline-offset-4"
        >
          Se ledige oppdrag →
        </Link>
      </div>
    </section>
  );
}
