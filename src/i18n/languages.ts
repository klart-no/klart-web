// Two separate lists, because the site and the guest pages have different needs.
//
// SITE (directories, planner, supplier side): Norwegian and English. The
// language is part of the address: /dj and /en/dj.
//
// GUEST PAGES (invitation, RSVP, wedding card): eight languages. The guest's
// language travels in the link (/invitasjon?lang=ta#token), so one address
// works for any language and the public-page rule in the gate does not change.
//
// Plain data with no framework imports, so the middleware, the components and
// the tests can all read it.

export const siteLanguages = {
  nb: { name: "Norsk" },
  en: { name: "English" },
} as const;

export type Locale = keyof typeof siteLanguages;
export const locales = Object.keys(siteLanguages) as Locale[];
export const defaultLocale: Locale = "nb";

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && Object.hasOwn(siteLanguages, value);
}

// `ready` means the language is switched on. de, fr, es, ta, hi and ur were
// enabled before a native reader reviewed them. Only ready languages
// are offered to couples when they choose a language for their guests; the
// others still fall back to English for any text they lack.
export const guestLanguages = {
  nb: { name: "Norsk", tag: "nb-NO", direction: "ltr", ready: true },
  en: { name: "English", tag: "en-GB", direction: "ltr", ready: true },
  de: { name: "Deutsch", tag: "de-DE", direction: "ltr", ready: true },
  fr: { name: "Français", tag: "fr-FR", direction: "ltr", ready: true },
  es: { name: "Español", tag: "es-ES", direction: "ltr", ready: true },
  ta: { name: "தமிழ்", tag: "ta-IN", direction: "ltr", ready: true },
  hi: { name: "हिन्दी", tag: "hi-IN", direction: "ltr", ready: true },
  ur: { name: "اردو", tag: "ur-PK", direction: "rtl", ready: true },
} as const;

export type GuestLanguage = keyof typeof guestLanguages;
export const guestLocales = Object.keys(guestLanguages) as GuestLanguage[];
export const readyGuestLanguages = guestLocales.filter(
  (l) => guestLanguages[l].ready,
);

export function isGuestLanguage(value: unknown): value is GuestLanguage {
  return typeof value === "string" && Object.hasOwn(guestLanguages, value);
}

// Unknown languages fall back to Norwegian, the source language.
export function guestLanguageOf(value: unknown): GuestLanguage {
  return isGuestLanguage(value) ? value : defaultLocale;
}

export function directionOf(language: string): "ltr" | "rtl" {
  return isGuestLanguage(language) ? guestLanguages[language].direction : "ltr";
}

// "/en/dj" -> { locale: "en", path: "/dj" }. An address without a language
// prefix belongs to the default language. Only a whole first segment counts,
// so "/english" or "/dj/en" are left alone.
export function splitLocale(pathname: string): {
  locale: Locale;
  path: string;
} {
  const match = /^\/([a-z]{2})(?=\/|$)(.*)$/.exec(pathname);
  if (match && isLocale(match[1]))
    return { locale: match[1], path: match[2] || "/" };
  return { locale: defaultLocale, path: pathname };
}
