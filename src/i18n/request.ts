import { getRequestConfig } from "next-intl/server";
import { defaultLocale, isLocale } from "./languages";
import { withFallback, type Tree } from "./merge";
import en from "./messages/en.json";
import nb from "./messages/nb.json";

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = isLocale(requested) ? requested : defaultLocale;
  // Norwegian is the source text. English is required to match it; a key
  // missing in the chosen language falls back to English.
  const own: Tree = locale === "nb" ? nb : en;
  return { locale, messages: withFallback(en, own) };
});
