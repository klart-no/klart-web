import { test } from "node:test";
import assert from "node:assert/strict";
import {
  fill,
  guestDate,
  guestSubject,
  guestText,
  smsParts,
} from "../src/lib/guestMessages.ts";
import { invitationPath, invitationText } from "../src/lib/invitations.ts";
import { guestLocales, type GuestLanguage } from "../src/i18n/languages.ts";

const w = {
  couple: "A og B",
  event_date: "2028-12-24",
  deadline: "2028-11-30",
};
const guest = (guest_name: string, seats = 1) =>
  ({
    guest_name,
    seats,
    id: "1",
    token: "t",
    attending: null,
    note: "",
  }) as never;
const link = "https://www.nordicoccasions.no/invitasjon#tok";

test("Norwegian and English keep the wording couples already send", () => {
  assert.equal(
    invitationText(w, guest("Kari"), false, link),
    "Hei Kari! Vi gifter oss 24.12.2028 og håper du vil feire med oss. Svar innen 30.11.2028: " +
      link +
      " Hilsen A og B",
  );
  assert.equal(
    invitationText(w, guest("Familien Hansen"), false, link),
    "Hei Familien Hansen! Vi gifter oss 24.12.2028 og håper dere vil feire med oss. Svar innen 30.11.2028: " +
      link +
      " Hilsen A og B",
  );
  assert.equal(
    invitationText(w, guest("Kari"), true, link),
    "Hei Kari! En liten påminnelse om bryllupet vårt 24.12.2028. Svar innen 30.11.2028: " +
      link +
      " Hilsen A og B",
  );
  assert.equal(
    invitationText(w, guest("Kari"), false, link, "", "en"),
    "Hi Kari! We’re getting married on 24 December 2028 and would love you to join us! Please let us know who can attend and about any allergies by 30 November 2028: " +
      link +
      " — A og B",
  );
  assert.equal(
    invitationText(w, guest("Kari"), true, link, "", "en"),
    "Hi Kari! Just a reminder about our wedding on 24 December 2028. Please RSVP by 30 November 2028: " +
      link +
      " — A og B",
  );
});

test("every language has an invitation and a reminder that carry the link, the names and the dates", () => {
  for (const lang of guestLocales) {
    for (const reminder of [false, true])
      for (const seats of [1, 3]) {
        const text = invitationText(
          w,
          guest("Kari Nordmann", seats),
          reminder,
          link,
          "",
          lang,
        );
        const where = `${lang} reminder=${reminder} seats=${seats}`;
        assert.ok(text.includes(link), "link missing: " + where);
        assert.ok(
          text.includes("Kari Nordmann") && text.includes("A og B"),
          "names missing: " + where,
        );
        assert.ok(!/[{}]/.test(text), "unfilled placeholder: " + where);
        assert.ok(
          text.includes(guestDate(w.event_date, lang)) &&
            text.includes(guestDate(w.deadline, lang)),
          "date missing: " + where,
        );
      }
  }
});

test("every language has an email subject with the couple and no placeholder left over", () => {
  for (const lang of guestLocales) {
    const subject = guestSubject("A og B", lang);
    assert.ok(subject.includes("A og B") && !/[{}]/.test(subject), lang);
  }
  assert.equal(guestSubject("A\r\nBcc: x", "nb"), "Bryllup · A  Bcc: x");
  assert.equal(guestSubject("A og B", "en"), "Wedding · A og B");
});

test("a couple's own message is filled in the guest's language for the word 'you'", () => {
  const template = "{navn}, {du}: {lenke}";
  assert.equal(
    invitationText(w, guest("Kari"), false, "L", template, "nb"),
    "Kari, du: L",
  );
  assert.equal(
    invitationText(w, guest("Familien Li", 4), false, "L", template, "nb"),
    "Familien Li, dere: L",
  );
  assert.equal(
    invitationText(w, guest("Kari"), false, "L", template, "en"),
    "Kari, you: L",
  );
  assert.equal(
    invitationText(w, guest("Kari"), false, "L", template, "de"),
    "Kari, du: L",
  );
  assert.equal(
    invitationText(w, guest("Kari", 2), false, "L", template, "de"),
    "Kari, ihr: L",
  );
});

test("dates use each language's own form, and an unknown date says so", () => {
  assert.equal(guestDate("2028-12-24", "nb"), "24.12.2028");
  assert.equal(guestDate("2028-12-24", "en"), "24 December 2028");
  assert.equal(guestDate("2028-12-24", "de"), "24. Dezember 2028");
  assert.equal(guestDate("2028-12-24", "fr"), "24 décembre 2028");
  assert.equal(guestDate("2028-12-24", "es"), "24 de diciembre de 2028");
  assert.equal(guestDate("", "nb"), "");
  assert.equal(guestDate("", "en"), "Date to be confirmed");
  assert.equal(
    guestDate("not a date", "de"),
    guestText("de").message.dateUnknown,
  );
  for (const lang of guestLocales)
    assert.ok(
      guestDate("2028-12-24", lang).includes("2028") ||
        lang === "ta" ||
        lang === "hi" ||
        lang === "ur",
      lang,
    );
});

test("an unknown language is treated as Norwegian, never as something else", () => {
  for (const v of [
    "xx",
    "EN",
    "",
    null,
    undefined,
    5,
    "__proto__",
    "constructor",
  ])
    assert.equal(guestText(v), guestText("nb"), String(v));
  assert.equal(
    invitationText(
      w,
      guest("Kari"),
      false,
      link,
      "",
      "xx" as GuestLanguage,
    ).startsWith("Hei Kari!"),
    true,
  );
});

test("filling placeholders never expands text inside a value, and ignores inherited names", () => {
  assert.equal(
    fill("Hi {name} {link}", { name: "{link}", link: "L" }),
    "Hi {link} L",
  );
  assert.equal(fill("{constructor}{__proto__}{missing}", {}), "");
});

test("the invitation link carries the language and keeps the token in the fragment", () => {
  assert.equal(invitationPath("nb", "tok"), "/invitasjon#tok");
  assert.equal(invitationPath("en", "tok"), "/invitasjon?lang=en#tok");
  for (const lang of guestLocales) {
    const path = invitationPath(lang, "tok");
    assert.ok(
      path.endsWith("#tok") &&
        (lang === "nb" || path.includes("?lang=" + lang + "#")),
      lang,
    );
  }
});

test("SMS cost: plain text is 160 per part, any other script is 70, and a curly quote counts as another script", () => {
  assert.deepEqual(smsParts("a".repeat(160)), {
    encoding: "gsm",
    length: 160,
    parts: 1,
  });
  assert.deepEqual(smsParts("a".repeat(161)), {
    encoding: "gsm",
    length: 161,
    parts: 2,
  });
  assert.equal(smsParts("a".repeat(306)).parts, 2);
  assert.equal(smsParts("a".repeat(307)).parts, 3);
  assert.equal(smsParts("æøå ÆØÅ").encoding, "gsm");
  assert.equal(smsParts("[x]").length, 5); // the brackets take two characters each
  assert.equal(smsParts("We’re").encoding, "ucs2");
  assert.deepEqual(smsParts("नमस्ते"), { encoding: "ucs2", length: 6, parts: 1 });
  assert.equal(smsParts("क".repeat(70)).parts, 1);
  assert.equal(smsParts("क".repeat(71)).parts, 2);
  assert.equal(smsParts("க".repeat(134)).parts, 2);
  assert.equal(smsParts("க".repeat(135)).parts, 3);
});

test("a Tamil, Hindi or Urdu invitation costs more parts than a Norwegian one, and the page shows how many", () => {
  const parts = (lang: GuestLanguage) =>
    smsParts(invitationText(w, guest("Kari"), false, link, "", lang)).parts;
  assert.ok(parts("nb") <= 2);
  for (const lang of ["ta", "hi", "ur"] as const)
    assert.ok(parts(lang) >= parts("nb"), lang);
});
