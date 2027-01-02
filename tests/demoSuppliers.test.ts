import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { catalog, demoListing } from "../src/app/[locale]/demo/catalog.ts";
import {
  change,
  validDay,
  resolveOffer,
  type Offer,
} from "../src/app/[locale]/demo/offers.ts";
import { keywordMatch } from "../src/components/hub/discovery.ts";
import { matches } from "../src/components/hub/model.ts";
const now = "2030-01-01";
const dj = { day: "2030-06-05", slug: "kveld", index: 0, booked: false };
const other = { ...dj, slug: "puls" };
test("demo profiles use local images, accurate package ranges and no live identity", () => {
  assert.equal(new Set(catalog.map((s) => s.slug)).size, 9);
  for (const s of catalog) {
    const r = demoListing(s);
    assert.ok(existsSync("public/home/" + s.image + ".webp"));
    assert.equal(r.status, "draft");
    assert.ok(!r.owner_user_id && !r.contact_email);
    assert.equal(s.packages.length, 2);
    assert.equal(r.price_min, s.packages[0].price);
    assert.equal(r.price_max, s.packages[1].price);
  }
  const rows = catalog.map(demoListing);
  assert.equal(rows.filter((r) => keywordMatch(r, "fotoboks")).length, 1);
  assert.equal(rows.filter((r) => matches(r, { service: "video" })).length, 1);
});
test("booking requires an existing offer, prevents duplicate reservations and supports cancellation", () => {
  let rows: Offer[] = [];
  assert.deepEqual(change(rows, "book", dj, now), []);
  for (const offer of [dj, other, dj]) rows = change(rows, "add", offer, now);
  assert.equal(rows.length, 2);
  rows = change(rows, "book", dj, now);
  assert.equal(rows[0].booked, true);
  assert.deepEqual(change(rows, "book", other, now), rows);
  assert.deepEqual(change(rows, "remove", dj, now), rows);
  for (const offer of [
    { ...dj, slug: "blink" },
    { ...dj, day: "2030-06-06" },
  ])
    rows = change(change(rows, "add", offer, now), "book", offer, now);
  assert.equal(rows.filter((r) => r.booked).length, 3);
  rows = change(rows, "cancel", dj, now);
  assert.equal(change(rows, "book", other, now)[1].booked, true);
});
test("ignore invalid or expired selections", () => {
  assert.equal(validDay("2030-02-29"), false);
  assert.equal(resolveOffer({ ...dj, index: 22 }), null);
  assert.equal(resolveOffer({ ...dj, slug: "unknown" }), null);
  assert.deepEqual(change([], "add", dj, "2031-01-01"), []);
});
