import Link from "next/link";
export const metadata = { title: "Bli leverandør | NordicOccasions" };
export default function Supplier() {
  return (
    <section className="mx-auto max-w-4xl py-8">
      <a
        className="mb-5 inline-block rounded-full border border-stone-300 bg-white px-5 py-3"
        href="/leverandor/min-bedrift"
      >
        Min bedrift · Logg inn og administrer profil →
      </a>
      <p className="text-sm tracking-widest text-gold-700 uppercase">
        For leverandører
      </p>
      <h1 className="mt-3 text-4xl sm:text-5xl">Vis frem det du gjør best</h1>
      <p className="my-6 max-w-xl text-stone-600">
        Opprett en konto eller logg inn. Legg inn priser, erfaring og bilder, og
        se gjennom profilen før du sender den til godkjenning.
      </p>
      <Link
        href="/leverandor/oppdrag"
        className="mb-6 flex flex-wrap items-center justify-between gap-5 rounded-2xl bg-navy-900 p-7 text-white"
      >
        <div>
          <p className="text-sm text-gold-200">
            Gratis i lanseringsperioden · Ingen provisjon
          </p>
          <h2 className="my-2 text-3xl">Kommende bryllup</h2>
          <p>
            Med godkjent profil kan du finne oppdrag og sende private tilbud.
          </p>
        </div>
        <strong className="rounded-full bg-gold-100 px-5 py-3 text-navy-900">
          Se oppdrag →
        </strong>
      </Link>
      <div className="grid gap-5 sm:grid-cols-2">
        {[
          [
            "dj",
            "DJ",
            "Fortell om musikken din, hva du tar med av utstyr og hva en kveld koster.",
          ],
          [
            "fotograf",
            "Fotograf",
            "Vis stilen din gjennom en portefølje, og sett sammen pakker for ulike feiringer.",
          ],
        ].map(([path, label, description]) => (
          <Link
            key={path}
            href={"/" + path + "/registrer"}
            className="flex flex-col rounded-2xl border border-gold-200 bg-white p-8 transition hover:border-gold-500 hover:shadow-md"
          >
            <h2 className="text-3xl">{label}</h2>
            <p className="my-5 grow text-stone-600">{description}</p>
            <strong className="text-gold-700">
              Lag {label === "DJ" ? "DJ-profil" : "fotografprofil"} →
            </strong>
          </Link>
        ))}
      </div>
    </section>
  );
}
