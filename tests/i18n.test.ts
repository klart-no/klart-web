import { test } from "node:test";
import assert from "node:assert/strict";
import nb from "../src/i18n/messages/nb.json" with { type: "json" };
import en from "../src/i18n/messages/en.json" with { type: "json" };
import de from "../src/i18n/messages/de.json" with { type: "json" };
import fr from "../src/i18n/messages/fr.json" with { type: "json" };
import es from "../src/i18n/messages/es.json" with { type: "json" };
import ta from "../src/i18n/messages/ta.json" with { type: "json" };
import hi from "../src/i18n/messages/hi.json" with { type: "json" };
import ur from "../src/i18n/messages/ur.json" with { type: "json" };
import { directionOf, isLocale, languages, locales, readyLocales, splitLocale } from "../src/i18n/languages.ts";
import { keyPaths, withFallback, type Tree } from "../src/i18n/merge.ts";

const files: Record<string, Tree> = { nb, en, de, fr, es, ta, hi, ur };
const placeholders = (text: string) => [...text.matchAll(/\{(\w+)/g)].map((m) => m[1]).sort().join(",");
const lookup = (tree: Tree, path: string) =>
  path.split(".").reduce<string | Tree>((node, key) => (node as Tree)[key], tree) as string;

test("every language in the list has a message file, and Norwegian and English are complete and equal", () => {
  assert.deepEqual(Object.keys(files).sort(), [...locales].sort());
  assert.deepEqual(keyPaths(nb).sort(), keyPaths(en).sort());
  assert.ok(keyPaths(nb).length > 0);
});

test("no language has a key that the English source does not have", () => {
  const known = new Set(keyPaths(en));
  for (const [name, tree] of Object.entries(files))
    for (const key of keyPaths(tree)) assert.ok(known.has(key), `${name} has unknown key ${key}`);
});

test("a translation keeps the same placeholders as the English text, so no value goes missing", () => {
  for (const [name, tree] of Object.entries(files))
    for (const key of keyPaths(tree))
      assert.equal(placeholders(lookup(tree, key)), placeholders(lookup(en, key)), `${name}: ${key}`);
});

test("a language with missing texts shows English for them and keeps what it has", () => {
  const partial: Tree = { Calendar: { title: "Titel" } };
  const merged = withFallback(en, partial);
  assert.equal(lookup(merged, "Calendar.title"), "Titel");
  assert.equal(lookup(merged, "Calendar.connect"), lookup(en, "Calendar.connect"));
  assert.deepEqual(keyPaths(merged).sort(), keyPaths(en).sort());
  assert.deepEqual(withFallback(en, {}), en);
});

test("only Urdu is right to left, and unknown languages are left to right", () => {
  assert.deepEqual(locales.filter((l) => languages[l].direction === "rtl"), ["ur"]);
  assert.equal(directionOf("ur"), "rtl");
  assert.equal(directionOf("nb"), "ltr");
  assert.equal(directionOf("xx"), "ltr");
});

test("the language switcher offers reviewed languages only, and Norwegian is among them", () => {
  assert.ok(readyLocales.includes("nb") && readyLocales.includes("en"));
  assert.ok(!readyLocales.includes("ta"));
  assert.ok(isLocale("de") && !isLocale("xx") && !isLocale(undefined));
});

test("the language prefix is read from the first whole segment only", () => {
  assert.deepEqual(splitLocale("/en/dj"), { locale: "en", path: "/dj" });
  assert.deepEqual(splitLocale("/ur/invitasjon"), { locale: "ur", path: "/invitasjon" });
  assert.deepEqual(splitLocale("/en"), { locale: "en", path: "/" });
  assert.deepEqual(splitLocale("/en/"), { locale: "en", path: "/" });
  assert.deepEqual(splitLocale("/dj"), { locale: "nb", path: "/dj" });
  assert.deepEqual(splitLocale("/"), { locale: "nb", path: "/" });
  // Not a prefix: a longer word, a later segment, an unknown or upper-case code, or an API call.
  for (const path of ["/english", "/dj/en", "/xx/invitasjon", "/EN/invitasjon", "/api/invitasjon", "/ens/x"])
    assert.equal(splitLocale(path).path, path, path);
});

test("the public invitation page is the only address that a prefix makes public", () => {
  // The gate lets through exactly the page path "/invitasjon" after the prefix is removed.
  const publicPage = (p: string) => splitLocale(p).path === "/invitasjon";
  for (const p of ["/invitasjon", "/en/invitasjon", "/ta/invitasjon"]) assert.ok(publicPage(p), p);
  for (const p of ["/invitasjon/x", "/en/dj", "/en/invitasjon/x", "/xx/invitasjon", "/en/en/invitasjon", "/api/invitasjon"])
    assert.ok(!publicPage(p), p);
});
