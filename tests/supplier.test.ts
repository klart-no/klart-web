import { test } from "node:test";
import assert from "node:assert/strict";
import { detailKeys, pickDetails } from "../src/lib/supplier.ts";

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [k, v] of Object.entries(fields)) data.append(k, v);
  return data;
}

test("saves the listed profile fields", () => {
  const details = pickDetails(
    form({ travel: "Hele Norge", service: "begge", instagram: "@fotograf" }),
  );
  assert.deepEqual(details, {
    travel: "Hele Norge",
    service: "begge",
    instagram: "@fotograf",
  });
});

test("drops fields that are not on the allowlist", () => {
  const details = pickDetails(
    form({
      travel: "Oslo",
      media: '[{"group":"gallery","path":"someone-else/file.jpg"}]',
      consent_at: "2020-01-01T00:00:00.000Z",
      is_admin: "true",
      "package-0-name": "Vielse",
      password: "secret",
      email: "a@example.invalid",
    }),
  );
  assert.deepEqual(details, { travel: "Oslo" });
});

test("keeps empty optional fields as empty strings and skips missing ones", () => {
  const details = pickDetails(form({ website: "" }));
  assert.deepEqual(details, { website: "" });
});

test("ignores uploaded files in the form data", () => {
  const data = form({ travel: "Bergen" });
  data.append("equipment", new Blob(["x"]), "x.txt");
  assert.deepEqual(pickDetails(data), { travel: "Bergen" });
});

test("allowlist has no duplicates and no reserved or secret keys", () => {
  assert.equal(new Set(detailKeys).size, detailKeys.length);
  for (const reserved of ["media", "consent_at", "password", "email", "status"])
    assert.ok(!(detailKeys as readonly string[]).includes(reserved), reserved);
});
