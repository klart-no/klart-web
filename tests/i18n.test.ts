import { test } from "node:test";
import assert from "node:assert/strict";
import nb from "../src/i18n/messages/nb.json" with { type: "json" };
import en from "../src/i18n/messages/en.json" with { type: "json" };
import {
  defaultLocale,
  directionOf,
  guestLanguageOf,
  guestLanguages,
  guestLocales,
  isGuestLanguage,
  isLocale,
  locales,
  readyGuestLanguages,
  splitLocale,
} from "../src/i18n/languages.ts";
import { keyPaths, withFallback, type Tree } from "../src/i18n/merge.ts";

const placeholders = (text: string) => [...text.matchAll(/\{(\w+)/g)].map((m) => m[1]).sort().join(",");
const lookup = (tree: Tree, path: string) =>
  path.split(".").reduce<string | Tree>((node, key) => (node as Tree)[key], tree) as string;

test("the site is Norwegian and English, and the two dictionaries are complete and equal", () => {
  assert.deepEqual(locales, ["nb", "en"]);
  assert.equal(defaultLocale, "nb");
  assert.deepEqual(keyPaths(nb).sort(), keyPaths(en).sort());
  assert.ok(keyPaths(nb).length > 0);
});

test("a translation keeps the same placeholders as the English text, so no value goes missing", () => {
  for (const key of keyPaths(nb)) assert.equal(placeholders(lookup(nb, key)), placeholders(lookup(en, key)), key);
});

test("a language with missing texts shows English for them and keeps what it has", () => {
  const partial: Tree = { Calendar: { title: "Titel" } };
  const merged = withFallback(en, partial);
  assert.equal(lookup(merged, "Calendar.title"), "Titel");
  assert.equal(lookup(merged, "Calendar.connect"), lookup(en, "Calendar.connect"));
  assert.deepEqual(keyPaths(merged).sort(), keyPaths(en).sort());
  assert.deepEqual(withFallback(en, {}), en);
});

test("guests can get eight languages, and only Urdu is right to left", () => {
  assert.deepEqual([...guestLocales].sort(), ["de", "en", "es", "fr", "hi", "nb", "ta", "ur"]);
  assert.deepEqual(guestLocales.filter((l) => guestLanguages[l].direction === "rtl"), ["ur"]);
  assert.equal(directionOf("ur"), "rtl");
  assert.equal(directionOf("nb"), "ltr");
  assert.equal(directionOf("xx"), "ltr");
});

test("couples are offered the switched-on guest languages, and the site languages are among them", () => {
  assert.ok(readyGuestLanguages.includes("nb") && readyGuestLanguages.includes("en"));
  assert.deepEqual([...readyGuestLanguages].sort(), [...guestLocales].sort());
  for (const l of locales) assert.ok(isGuestLanguage(l));
});

test("a language from a link is checked, and anything unknown falls back to Norwegian", () => {
  assert.equal(guestLanguageOf("ta"), "ta");
  for (const v of ["xx", "", "TA", "ta ", "__proto__", "constructor", null, undefined, 5]) assert.equal(guestLanguageOf(v), "nb", String(v));
  assert.ok(isLocale("en") && !isLocale("ta") && !isLocale(undefined) && !isLocale("toString"));
});

test("the language prefix is read from the first whole segment only", () => {
  assert.deepEqual(splitLocale("/en/dj"), { locale: "en", path: "/dj" });
  assert.deepEqual(splitLocale("/en"), { locale: "en", path: "/" });
  assert.deepEqual(splitLocale("/en/"), { locale: "en", path: "/" });
  assert.deepEqual(splitLocale("/dj"), { locale: "nb", path: "/dj" });
  assert.deepEqual(splitLocale("/"), { locale: "nb", path: "/" });
  // Not a prefix: a longer word, a later segment, an unknown or upper-case code, or an API call.
  for (const path of ["/english", "/dj/en", "/ta/invitasjon", "/EN/invitasjon", "/api/invitasjon", "/ens/x"])
    assert.equal(splitLocale(path).path, path, path);
});

test("the public invitation page is the only address that a prefix makes public", () => {
  // The gate lets through exactly the page path "/invitasjon" after the prefix is removed.
  // A guest's language rides in the query string (?lang=ta), which is not part of the path.
  const publicPage = (p: string) => splitLocale(p).path === "/invitasjon";
  for (const p of ["/invitasjon", "/en/invitasjon"]) assert.ok(publicPage(p), p);
  for (const p of ["/invitasjon/x", "/en/dj", "/en/invitasjon/x", "/ta/invitasjon", "/en/en/invitasjon", "/api/invitasjon"])
    assert.ok(!publicPage(p), p);
});
