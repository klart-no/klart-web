// The languages the site can be shown in. Plain data with no framework imports,
// so the middleware, the components and the tests can all read it.
//
// `ready` means a native reader has reviewed the texts. Only ready languages
// are offered in the language switcher; the others still work by address and
// fall back to English for any text that has no translation yet.

export const languages = {
  nb: { name: "Norsk", direction: "ltr", ready: true },
  en: { name: "English", direction: "ltr", ready: true },
  de: { name: "Deutsch", direction: "ltr", ready: false },
  fr: { name: "Français", direction: "ltr", ready: false },
  es: { name: "Español", direction: "ltr", ready: false },
  ta: { name: "தமிழ்", direction: "ltr", ready: false },
  hi: { name: "हिन्दी", direction: "ltr", ready: false },
  ur: { name: "اردو", direction: "rtl", ready: false },
} as const;

export type Locale = keyof typeof languages;
export const locales = Object.keys(languages) as Locale[];
export const defaultLocale: Locale = "nb";
export const readyLocales = locales.filter((l) => languages[l].ready);

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && value in languages;
}

export function directionOf(locale: string): "ltr" | "rtl" {
  return isLocale(locale) ? languages[locale].direction : "ltr";
}

// "/en/dj" -> { locale: "en", path: "/dj" }. An address without a language
// prefix belongs to the default language. Only a whole first segment counts,
// so "/english" or "/dj/en" are left alone.
export function splitLocale(pathname: string): { locale: Locale; path: string } {
  const match = /^\/([a-z]{2})(?=\/|$)(.*)$/.exec(pathname);
  if (match && isLocale(match[1])) return { locale: match[1], path: match[2] || "/" };
  return { locale: defaultLocale, path: pathname };
}
