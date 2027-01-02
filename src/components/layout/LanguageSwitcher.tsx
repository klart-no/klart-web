"use client";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { isLocale, languages, readyLocales } from "@/i18n/languages";

// Only languages a native reader has reviewed are offered here. The others
// still work by address (/de/dj) and are switched on in languages.ts.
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
        {readyLocales.map((l) => (
          <option key={l} value={l} className="text-navy-950">
            {languages[l].name}
          </option>
        ))}
      </select>
    </label>
  );
}
