import { test } from "node:test";
import assert from "node:assert/strict";
import { checkSupabaseUrl, describe, missingNames, nameForRef, readValue, refFromUrl } from "../scripts/lib/guard.mjs";

const projects = { test: { ref: "abcdefghijklmnopqrst" }, live: { ref: "tsrqponmlkjihgfedcba" } };
const file = (url: string, extra = "") =>
  `# local\r\nNEXT_PUBLIC_SUPABASE_URL="${url}"\r\nNEXT_PUBLIC_SUPABASE_ANON_KEY=a\r\nSUPABASE_SERVICE_ROLE_KEY=b\r\n${extra}`;

test("values are read from a Windows env file, ignoring comments and quotes", () => {
  const text = file("https://abcdefghijklmnopqrst.supabase.co");
  assert.equal(readValue(text, "NEXT_PUBLIC_SUPABASE_URL"), "https://abcdefghijklmnopqrst.supabase.co");
  assert.equal(readValue(text, "NOPE"), "");
  assert.equal(readValue("# X=1\nY=2", "X"), "");
});

test("the project reference comes only from a bare project address", () => {
  assert.equal(refFromUrl("https://abcdefghijklmnopqrst.supabase.co"), "abcdefghijklmnopqrst");
  assert.equal(refFromUrl("https://abcdefghijklmnopqrst.supabase.co/"), "abcdefghijklmnopqrst");
  assert.equal(refFromUrl("https://abcdefghijklmnopqrst.supabase.co/rest/v1/"), null);
  assert.equal(refFromUrl("http://abcdefghijklmnopqrst.supabase.co"), null);
  assert.equal(refFromUrl("https://example.com"), null);
});

test("the REST address that broke every page is caught with a clear sentence", () => {
  assert.equal(checkSupabaseUrl("https://abcdefghijklmnopqrst.supabase.co"), null);
  assert.match(checkSupabaseUrl("https://abcdefghijklmnopqrst.supabase.co/rest/v1/")!, /nothing after it/);
  assert.match(checkSupabaseUrl("https://abcdefghijklmnopqrst.supabase.co/x")!, /nothing after it/);
  assert.match(checkSupabaseUrl("")!, /empty/);
  assert.match(checkSupabaseUrl("http://abcdefghijklmnopqrst.supabase.co")!, /https/);
  assert.match(checkSupabaseUrl("https://example.com")!, /not a <ref>/);
});

test("a file is matched to the right named project and missing names are listed", () => {
  const d = describe(file("https://tsrqponmlkjihgfedcba.supabase.co"), projects);
  assert.deepEqual([d.name, d.ref, d.urlProblem, d.missing], ["live", "tsrqponmlkjihgfedcba", null, []]);
  assert.equal(describe(file("https://zzzzzzzzzzzzzzzzzzzz.supabase.co"), projects).name, null);
  assert.deepEqual(missingNames("NEXT_PUBLIC_SUPABASE_URL=x"), ["NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"]);
  assert.equal(nameForRef("abcdefghijklmnopqrst", projects), "test");
});

test("nothing in the result carries a secret value", () => {
  const d = describe(file("https://abcdefghijklmnopqrst.supabase.co", "SITE_PASSWORD=hunter2\r\n"), projects);
  assert.ok(!JSON.stringify(d).includes("hunter2"));
});
