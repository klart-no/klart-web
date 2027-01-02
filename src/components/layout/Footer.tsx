import { Link } from "@/i18n/navigation";
import { getTranslations } from "next-intl/server";
export default async function Footer() {
  const t = await getTranslations("Shell");
  return (
    <footer className="mt-16 bg-navy-950 py-8 text-center text-sm text-gold-200">
      <nav
        aria-label={t("shortcuts")}
        className="mb-6 flex flex-wrap justify-center gap-5 px-5 text-white"
      >
        <Link href="/selskapslokaler">{t("venuesFull")}</Link>
        <Link href="/mitt-bryllup">{t("myWedding")}</Link>
        <Link href="/favoritter">{t("saved")}</Link>
        <Link href="/leverandor">{t("becomeSupplier")}</Link>
        <Link href="/personvern">{t("privacy")}</Link>
      </nav>
      <p className="mb-4 px-4 text-gold-100">
        {t("preview")}
      </p>
      © {new Date().getFullYear()} Nordic Occasions · nordicoccasions.no
    </footer>
  );
}
