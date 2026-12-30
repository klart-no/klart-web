import { test } from "node:test";
import assert from "node:assert/strict";
import { isStale, maskFeedUrl, open, parseKeyring, seal, SecretError } from "../src/lib/ical/secret.ts";
import { randomBytes } from "node:crypto";

const k = () => randomBytes(32).toString("base64");
const ring = parseKeyring(`k1:${k()}`);
const url = "https://calendar.example.com/private-token-abc123/a.ics";
const fails = (code: string) => (e: unknown) => e instanceof SecretError && e.code === code && e.message === code;

test("a sealed link opens again, is not readable, and differs each time", () => {
  const a = seal(url, "listing-1", ring);
  assert.equal(open(a, "listing-1", ring), url);
  assert.ok(!a.includes("abc123") && !a.includes("example.com"));
  assert.notEqual(a, seal(url, "listing-1", ring));
});

test("a value moved to another row, edited, or opened with another key is refused", () => {
  const a = seal(url, "listing-1", ring);
  assert.throws(() => open(a, "listing-2", ring), fails("tamper"));
  const parts = a.split(".");
  parts[3] = parts[3].slice(0, -2) + (parts[3].endsWith("AA") ? "BB" : "AA");
  assert.throws(() => open(parts.join("."), "listing-1", ring), fails("tamper"));
  const other = parseKeyring(`k1:${k()}`); // same id, different key
  assert.throws(() => open(a, "listing-1", other), fails("tamper"));
  // The key id is part of what is authenticated, so relabelling it fails.
  const two = parseKeyring(`k1:${ring[0].key.toString("base64")},k2:${ring[0].key.toString("base64")}`);
  assert.throws(() => open(["v1", "k2", parts[2], a.split(".")[3]].join("."), "listing-1", two), fails("tamper"));
});

test("malformed values and unknown key ids are refused with a code only", () => {
  for (const bad of ["", "abc", "v2.k1.a.b", "v1.k1.short.short", "v1.k1.AAAAAAAAAAAAAAAA.AA"]) {
    assert.throws(() => open(bad, "x", ring), (e: unknown) => e instanceof SecretError);
  }
  const a = seal(url, "x", ring);
  assert.throws(() => open(a.replace(".k1.", ".k9."), "x", ring), fails("key"));
});

test("rotation: new values use the first key, old ones still open until swept", () => {
  const old = seal(url, "listing-1", ring);
  const next = parseKeyring(`k2:${k()},k1:${ring[0].key.toString("base64")}`);
  assert.equal(open(old, "listing-1", next), url);
  assert.equal(isStale(old, next), true);
  const moved = seal(open(old, "listing-1", next), "listing-1", next);
  assert.equal(isStale(moved, next), false);
  assert.equal(open(moved, "listing-1", next), url);
  // Once the old key is dropped, only unswept values are lost.
  const dropped = parseKeyring(next.slice(0, 1).map((e) => `${e.id}:${e.key.toString("base64")}`).join(","));
  assert.throws(() => open(old, "listing-1", dropped), fails("key"));
  assert.equal(open(moved, "listing-1", dropped), url);
});

test("the key setting is checked strictly", () => {
  for (const bad of [undefined, "", " , ", "k1", "k1:", `k1:${randomBytes(16).toString("base64")}`,
    `:${k()}`, `K1:${k()}`, `k 1:${k()}`, `${"a".repeat(17)}:${k()}`]) {
    assert.throws(() => parseKeyring(bad), fails("keys"), String(bad));
  }
  const same = k();
  assert.throws(() => parseKeyring(`k1:${same},k1:${k()}`), fails("keys"));
  assert.equal(parseKeyring(` k1:${same} , k2:${k()} `).length, 2);
});

test("the owner sees the site, never the path or token", () => {
  assert.equal(maskFeedUrl(url), "calendar.example.com/…");
  assert.equal(maskFeedUrl("garbage"), "…");
  assert.ok(!maskFeedUrl(url).includes("abc123"));
});
