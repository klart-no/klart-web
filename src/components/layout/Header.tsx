import Image from "next/image";
import Link from "next/link";
import MainMenu from "./MainMenu";

// Toppfeltet: går fra logoens mørke marineblå til en litt lysere tone mot høyre.
export default function Header() {
  return (
    <header className="border-b border-gold-500/30 bg-gradient-to-r from-navy-950 via-navy-900 to-navy-800">
      <div className="mx-auto flex max-w-6xl items-center gap-2 px-3 sm:gap-6 py-2">
        <div className="lg:hidden">
          <MainMenu />
        </div>
        <Link href="/" aria-label="Nordic Occasions – til forsiden">
          <Image
            src="/logo.png"
            alt="Nordic Occasions"
            width={400}
            height={243}
            priority
            unoptimized
            className="logo-blend h-16 w-auto"
          />
        </Link>
        <nav
          aria-label="Hovedmeny"
          className="hidden items-center gap-6 text-sm text-gold-50 lg:flex"
        >
          {[
            ["/selskapslokaler", "Lokaler"],
            ["/dj", "DJ"],
            ["/fotograf", "Fotograf"],
            ["/utstyr", "Utstyr"],
            ["/leverandor", "Bli leverandør"],
          ].map(([href, label]) => (
            <Link key={href} href={href} className="hover:text-gold-300">
              {label}
            </Link>
          ))}
        </nav>
        <Link
          href="/favoritter"
          className="ml-auto shrink-0 rounded-full border border-gold-300/50 px-3 py-2 text-sm text-gold-100 hover:bg-white/10"
        >
          <span aria-hidden="true">♡ </span>Lagret
        </Link>
      </div>
    </header>
  );
}
