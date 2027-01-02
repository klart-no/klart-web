// What a guest is sent, in the guest's language: the invitation and reminder
// text, the email subject, dates, and how many SMS parts a text will cost.
// Pure functions, so the server route and the tests use the same code.
import de from "../i18n/guest/de.ts";
import en from "../i18n/guest/en.ts";
import es from "../i18n/guest/es.ts";
import fr from "../i18n/guest/fr.ts";
import hi from "../i18n/guest/hi.ts";
import nb, { type GuestDictionary } from "../i18n/guest/nb.ts";
import ta from "../i18n/guest/ta.ts";
import ur from "../i18n/guest/ur.ts";
import pageDe from "../i18n/guest/page/de.ts";
import pageEn from "../i18n/guest/page/en.ts";
import pageEs from "../i18n/guest/page/es.ts";
import pageFr from "../i18n/guest/page/fr.ts";
import pageHi from "../i18n/guest/page/hi.ts";
import pageNb, { type GuestPage } from "../i18n/guest/page/nb.ts";
import pageTa from "../i18n/guest/page/ta.ts";
import pageUr from "../i18n/guest/page/ur.ts";
import {
  guestLanguageOf,
  guestLanguages,
  type GuestLanguage,
} from "../i18n/languages.ts";

const dictionaries: Record<GuestLanguage, GuestDictionary> = {
  nb,
  en,
  de,
  fr,
  es,
  ta,
  hi,
  ur,
};

// Anything that is not one of the eight languages is treated as Norwegian.
export function guestText(language: unknown): GuestDictionary {
  return dictionaries[guestLanguageOf(language)];
}

// Replaces {name} style placeholders. A placeholder with no value becomes empty,
// and text inside a value is never treated as another placeholder.
export function fill(text: string, values: Record<string, string>): string {
  return text.replace(/\{(\w+)\}/g, (_, key: string) =>
    Object.hasOwn(values, key) ? values[key] : "",
  );
}

// Norwegian keeps the numeric form (24.12.2028); other languages use their own
// long form (24 December 2028, 24. Dezember 2028, ...).
export function guestDate(iso: string, language: unknown): string {
  const code = guestLanguageOf(language);
  const t = dictionaries[code].message;
  if (!iso) return t.dateUnknown;
  if (code === "nb") return iso.split("-").reverse().join(".");
  const date = new Date(iso + "T12:00:00Z");
  if (Number.isNaN(date.getTime())) return t.dateUnknown;
  return date.toLocaleDateString(guestLanguages[code].tag, {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

// The email subject for a couple, in the guest's language. Line breaks are
// removed so a name cannot add a header.
export function guestSubject(couple: string, language: unknown): string {
  return fill(guestText(language).message.subject, {
    couple: couple.replace(/[\r\n]/g, " "),
  });
}

// Characters a plain (GSM 03.38) text message can carry. Anything else, such as
// Tamil, Hindi, Urdu or a curly quote, makes the whole message UCS-2, which fits
// 70 characters per part instead of 160.
const gsm = new Set(
  "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà",
);
const gsmExtended = new Set("^{}\\[~]|€\f");

export function smsParts(text: string): {
  encoding: "gsm" | "ucs2";
  length: number;
  parts: number;
} {
  let length = 0;
  let ucs2 = false;
  for (const ch of text) {
    if (gsm.has(ch)) length += 1;
    else if (gsmExtended.has(ch)) length += 2;
    else {
      ucs2 = true;
      break;
    }
  }
  if (ucs2) {
    const units = text.length; // UTF-16 code units, which is what UCS-2 counts
    return {
      encoding: "ucs2",
      length: units,
      parts: units <= 70 ? 1 : Math.ceil(units / 67),
    };
  }
  return {
    encoding: "gsm",
    length,
    parts: length <= 160 ? 1 : Math.ceil(length / 153),
  };
}

// The invitation page, envelope, card and reply form in the guest's language.
const pages: Record<GuestLanguage, GuestPage> = {
  nb: pageNb,
  en: pageEn,
  de: pageDe,
  fr: pageFr,
  es: pageEs,
  ta: pageTa,
  hi: pageHi,
  ur: pageUr,
};
export function guestPage(language: unknown): GuestPage {
  return pages[guestLanguageOf(language)];
}

// A date for reading on the card and page: Norwegian gets "14. august 2027",
// the others their own long form.
export function displayDate(iso: string, language: unknown): string {
  const code = guestLanguageOf(language);
  if (code !== "nb") return guestDate(iso, code);
  const date = new Date((iso || "") + "T12:00:00");
  if (!iso || Number.isNaN(date.getTime())) return "Dato ikke bestemt";
  return date.toLocaleDateString("nb-NO", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}
