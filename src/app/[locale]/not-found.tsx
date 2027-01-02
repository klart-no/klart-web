import { Link } from "@/i18n/navigation";
import { getTranslations } from "next-intl/server";

// Shown for unknown addresses. It renders inside the normal layout, so the menu stays available.
export default async function NotFound() {
  const t = await getTranslations("NotFound");
  return (
    <section className="mx-auto max-w-xl space-y-4 rounded-2xl bg-white p-7 shadow-sm">
      <h1 className="text-3xl">{t("title")}</h1>
      <p>{t("text")}</p>
      <div className="flex flex-wrap gap-4 pt-2">
        <Link
          href="/"
          className="rounded-full bg-navy-900 px-5 py-2.5 text-sm font-semibold text-gold-50 hover:bg-navy-800"
        >
          {t("home")}
        </Link>
        <Link
          href="/selskapslokaler"
          className="px-2 py-2.5 text-sm underline underline-offset-4"
        >
          {t("venues")}
        </Link>
      </div>
    </section>
  );
}
