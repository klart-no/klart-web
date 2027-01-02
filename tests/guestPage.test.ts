import assert from "node:assert/strict";
import { test } from "node:test";
import { displayDate, fill, guestPage } from "../src/lib/guestMessages.ts";
import { guestLocales } from "../src/i18n/languages.ts";

const placeholders = (text: string) =>
  [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

test("every language has every text, and none is empty", () => {
  const source = guestPage("nb");
  for (const lang of guestLocales) {
    const page = guestPage(lang);
    assert.deepEqual(Object.keys(page), Object.keys(source), lang);
    for (const [key, value] of Object.entries(page)) {
      if (key === "allergens") continue;
      assert.ok(typeof value === "string" && value.trim(), lang + "." + key);
    }
    assert.deepEqual(
      Object.keys(page.allergens),
      Object.keys(source.allergens),
      lang,
    );
    for (const value of Object.values(page.allergens))
      assert.ok(value.trim(), lang + " allergen");
  }
});

test("placeholders match the Norwegian source in every language", () => {
  const source = guestPage("nb");
  for (const lang of guestLocales) {
    const page = guestPage(lang);
    for (const [key, value] of Object.entries(source)) {
      if (typeof value !== "string") continue;
      const other = page[key as keyof typeof page] as string;
      assert.deepEqual(
        placeholders(other),
        placeholders(value),
        lang + "." + key,
      );
    }
  }
});

test("Norwegian and English read as before", () => {
  const nb = guestPage("nb");
  const en = guestPage("en");
  assert.equal(fill(nb.thanks, { name: "Nora" }), "Takk for svaret, Nora!");
  assert.equal(
    fill(en.thanks, { name: "Nora" }),
    "Thank you for replying, Nora!",
  );
  assert.equal(
    fill(nb.rsvpBy, { date: "1. juni 2028" }),
    "Svar innen 1. juni 2028",
  );
  assert.equal(
    fill(en.rsvpBy, { date: "1 June 2028" }),
    "Please RSVP by 1 June 2028",
  );
  assert.equal(en.allergens.Peanøtter, "Peanuts");
  assert.equal(nb.allergens.Peanøtter, "Peanøtter");
});

test("dates are written out in the guest's language", () => {
  assert.equal(displayDate("2028-06-01", "nb"), "1. juni 2028");
  assert.match(displayDate("2028-06-01", "en"), /1 June 2028/);
  assert.match(displayDate("2028-06-01", "de"), /1\. Juni 2028/);
  assert.equal(displayDate("", "nb"), "Dato ikke bestemt");
  assert.equal(displayDate("2028-06-01", "unknown"), "1. juni 2028");
});
