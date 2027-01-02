import Marketplace from "@/components/market/Supplier";
import { Link } from "@/i18n/navigation";
export const metadata = {
  title: "Kommende bryllup | NordicOccasions",
  robots: { index: false },
};
export default function Page() {
  return (
    <section className="planner mx-auto max-w-5xl space-y-5 py-8">
      <Link
        className="mb-5 inline-block rounded-full border border-stone-300 bg-white px-5 py-3"
        href="/leverandor/min-bedrift"
      >
        Min bedrift · Logg inn og administrer profil →
      </Link>
      <header className="rounded-3xl bg-navy-900 p-8 text-white">
        <p className="eyebrow text-gold-200">
          For leverandører · Gratis i lanseringsperioden
        </p>
        <h1 className="my-4 text-4xl sm:text-5xl">Kommende bryllup</h1>
        <p className="max-w-2xl">
          Finn oppdrag som passer kalenderen din. Vis hva du kan tilby med en
          privat pris og en tydelig beskrivelse. Kun brudeparet ser tilbudet.
        </p>
      </header>
      {process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ? (
        <Marketplace />
      ) : (
        <p>Innlogging er ikke tilgjengelig nå.</p>
      )}
    </section>
  );
}
