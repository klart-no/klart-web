import { Link } from "@/i18n/navigation";
export default function Footer() {
  return (
    <footer className="mt-16 bg-navy-950 py-8 text-center text-sm text-gold-200">
      <nav
        aria-label="Snarveier"
        className="mb-6 flex flex-wrap justify-center gap-5 px-5 text-white"
      >
        <Link href="/selskapslokaler">Selskapslokaler</Link>
        <Link href="/mitt-bryllup">Mitt bryllup</Link>
        <Link href="/favoritter">Lagret</Link>
        <Link href="/leverandor">Bli leverandør</Link>
        <Link href="/personvern">Personvern (utkast)</Link>
      </nav>
      <p className="mb-4 px-4 text-gold-100">
        Privat forhåndsvisning · Eksempeldata · Ingen bestillinger sendes
      </p>
      © {new Date().getFullYear()} Nordic Occasions · nordicoccasions.no
    </footer>
  );
}
