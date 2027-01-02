import Image from "next/image";
import { Link } from "@/i18n/navigation";
import MainMenu from "./MainMenu";
import LanguageSwitcher from "./LanguageSwitcher";

// Toppfeltet: går fra logoens mørke marineblå til en litt lysere tone mot høyre.
export default function Header() {
  return (
    <header className="border-b border-gold-500/30 bg-gradient-to-r from-navy-950 via-navy-900 to-navy-800">
      <div className="mx-auto flex max-w-[1536px] items-center gap-2 px-3 sm:gap-5 sm:px-10 py-2">
        <div className="xl:hidden">
          <MainMenu />
        </div>
        <Link href="/" aria-label="Nordic Occasions – til forsiden">
          <Image
            src="/logo.webp"
            alt="Nordic Occasions"
            width={320}
            height={194}
            priority
            unoptimized
            className="logo-blend h-16 w-auto"
          />
        </Link>
        <nav
          aria-label="Hovedmeny"
          className="hidden items-center gap-6 text-sm text-gold-50 xl:flex"
        >
          {[
            ["/selskapslokaler", "Lokaler"],
            ["/dj", "DJ"],
            ["/fotograf", "Fotograf"],
            ["/utstyr/utleiere", "Utstyr"],
          ].map(([href, label]) => (
            <Link key={href} href={href} className="hover:text-gold-300">
              {label}
            </Link>
          ))}
        </nav>
        <Link
          href="/leverandor/min-bedrift"
          className="ml-auto hidden text-sm text-gold-50 hover:underline lg:block"
        >
          Min bedrift
        </Link>
        <LanguageSwitcher />
        <Link
          href="/favoritter"
          className="ml-auto lg:ml-0 shrink-0 rounded-full border border-gold-300/50 px-3 py-2 text-sm text-gold-100 hover:bg-white/10"
        >
          <span aria-hidden="true">♡ </span>Lagret
        </Link>
        <Link
          href="/leverandor"
          className="hidden shrink-0 rounded-full border border-gold-300 px-5 py-2.5 text-sm font-semibold text-gold-100 hover:bg-white/10 sm:block"
        >
          Bli leverandør
        </Link>
        <Link
          href="/mitt-bryllup"
          className="hidden shrink-0 rounded-full bg-gold-200 px-5 py-2.5 text-sm font-semibold text-navy-950 hover:bg-gold-50 sm:block"
        >
          Mitt bryllup
        </Link>
      </div>
    </header>
  );
}
