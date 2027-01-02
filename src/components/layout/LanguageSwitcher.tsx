"use client";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { isLocale, locales, siteLanguages } from "@/i18n/languages";

// The site is shown in Norwegian and English. The guest pages have their own,
// longer list of languages (see languages.ts).
export default function LanguageSwitcher() {
  const current = useLocale();
  const t = useTranslations("Language");
  const pathname = usePathname();
  const router = useRouter();
  return (
    <label className="shrink-0 text-sm text-gold-50">
      <span className="sr-only">{t("label")}</span>
      <select
        value={current}
        onChange={(e) => {
          const next = e.target.value;
          if (!isLocale(next)) return;
          router.replace(
            {
              pathname,
              query: Object.fromEntries(new URLSearchParams(location.search)),
            },
            { locale: next },
          );
        }}
        className="rounded-full border border-gold-300/50 bg-transparent px-3 py-2 hover:bg-white/10"
      >
        {locales.map((l) => (
          <option key={l} value={l} className="text-navy-950">
            {siteLanguages[l].name}
          </option>
        ))}
      </select>
    </label>
  );
}
