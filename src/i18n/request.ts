import { getRequestConfig } from "next-intl/server";
import { defaultLocale, isLocale } from "./languages";
import { withFallback, type Tree } from "./merge";
import en from "./messages/en.json";

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = isLocale(requested) ? requested : defaultLocale;
  const own: Tree =
    locale === "en" ? en : (await import(`./messages/${locale}.json`)).default;
  // Norwegian is the source text. Every other language falls back to English.
  return { locale, messages: withFallback(en, own) };
});
