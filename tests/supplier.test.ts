import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { detailKeys, pickDetails, media } from "../src/lib/supplier.ts";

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

test("the database allows exactly the keys the form can send", () => {
  // The newest migration that defines the check is the one in force.
  const dir = "supabase/migrations/";
  const file = readdirSync(dir)
    .sort()
    .reverse()
    .find((f) =>
      readFileSync(dir + f, "utf8").includes(
        "function public.no_supplier_details_valid",
      ),
    );
  assert.ok(file, "no migration defines no_supplier_details_valid");
  const sql = readFileSync(dir + file, "utf8");
  const list = (name: string) =>
    [
      ...(
        sql.match(
          new RegExp(name + " constant text\\[\\]:=array\\[([^\\]]*)\\]"),
        )?.[1] ?? ""
      ).matchAll(/'([^']+)'/g),
    ].map((m) => m[1]);
  const textKeys = list("text_keys");
  assert.ok(textKeys.length > 0, "could not read text_keys");
  for (const key of detailKeys)
    assert.ok(textKeys.includes(key), key + " is not allowed by the database");
  // Everything else the database allows as text is added by submit.ts, not the form fields.
  assert.deepEqual(
    textKeys.filter((k) => !(detailKeys as readonly string[]).includes(k)),
    ["consent_at"],
  );
});

test("photographers need five portfolio images including retained ones, DJs can skip", () => {
  function selection(count: number) {
    const files = Array.from(
      { length: count },
      (_, i) => new File(["jpg"], i + ".jpg", { type: "image/jpeg" }),
    );
    return {
      querySelectorAll: () => [{ files: [] }, { files }, { files: [] }],
    } as unknown as HTMLFormElement;
  }
  assert.throws(() => media(selection(4), "photographer"), /minst 5/);
  assert.equal(media(selection(5), "photographer").length, 5);
  assert.equal(media(selection(4), "photographer", ["gallery"]).length, 4);
  assert.equal(media(selection(0), "dj").length, 0);
});
