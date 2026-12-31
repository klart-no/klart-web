import { test } from "node:test";
import assert from "node:assert/strict";
import {
  keywordMatch,
  prices,
  summary,
  searchQuery,
  savedIds,
} from "../src/components/hub/discovery.ts";
import { matches, type Listing } from "../src/components/hub/model.ts";
const row: Listing = {
  id: "00000000-0000-4000-8000-000000000001",
  kind: "rental",
  name: "Studio",
  slug: "foto og lys",
  price_min: 2500,
  price_max: 5500,
  region: "Agder",
  details: {
    packages: [{ name: "Fotoboks", price: "2500", includes: "Levering" }],
    travel: "Hele Norge",
  },
  updated_at: "",
  owner_user_id: "owner",
  contact_email: "private@example.invalid",
  about: "",
  status: "published",
  listing_busy_dates: [{ date: "2030-02-03", source: "booking" }],
};
test("customers can search across packages and genres without matching private fields", () => {
  assert.ok(keywordMatch(row, "LEVERING fotoboks"));
  assert.ok(keywordMatch({ ...row, details: { genres: ["Jazz"] } }, "jazz"));
  assert.equal(keywordMatch(row, "private@example"), false);
  assert.equal(keywordMatch(row, "ukjent"), false);
  assert.ok(matches(row, { region: "Rogaland", maxPrice: 2500 }));
  assert.equal(matches(row, { date: "2030-02-03" }), false);
});
test("saved comparisons include only public presentation fields and show price ranges", () => {
  const result = summary(row);
  assert.equal(result.href, "/utstyr/utleiere/foto%20og%20lys");
  assert.match(result.price, /–/);
  assert.doesNotMatch(prices({ ...row, price_max: 2500 }), /–/);
  assert.match(result.packages[0], /Levering/);
  assert.doesNotMatch(JSON.stringify(result), /private|owner|booking/);
});
test("saved profile queries accept only bounded lists of UUIDs", () => {
  assert.deepEqual(savedIds([row.id, row.id, {}, null, "abc", ""]), [row.id]);
  assert.deepEqual(savedIds(Array(51).fill(row.id)), []);
  assert.deepEqual(savedIds(row.id), []);
});
test("search links preserve terms and filters without injecting parameters", () => {
  const query = searchQuery({
    q: "DJ & lys",
    date: "2030-05-04",
    maxPrice: 12000,
    region: undefined,
  });
  assert.equal(query, "?q=DJ+%26+lys&date=2030-05-04&maxPrice=12000");
  assert.equal(searchQuery({ q: "" }), "");
});
