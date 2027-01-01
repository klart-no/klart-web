// Run against a local production build started with SITE_PASSWORD set.
// SITE_PASSWORD=... node --test tests/private-preview.mjs
import test from "node:test";
import assert from "node:assert/strict";

const origin = "http://127.0.0.1:3000";
const password = process.env.SITE_PASSWORD;
const login = (value) =>
  fetch(origin + "/dj?region=Agder", {
    method: "POST",
    body: new URLSearchParams({ password: value }),
    redirect: "manual",
  });
test("Private pages and APIs require a valid preview session", async () => {
  assert.ok(password, "Set SITE_PASSWORD for the test and local server");
  for (const path of [
    "/",
    "/logo.png",
    "/mitt-bryllup?demo=1",
    "/demo",
    "/demo?offers=1",
    "/home/plan.webp",
    "/selskapslokaler/fjordlaavet",
    "/admin/utleie/ny",
    "/admin",
    "/api/befaring",
    "/fotograf/registrer",
    "/favoritter",
    "/utstyr/utleiere",
    "/dj/testprofil",
    "/leverandor/min-bedrift/profil/dj",
  ]) {
    const response = await fetch(origin + path);
    assert.equal(response.status, 401, path);
    assert.match(response.headers.get("cache-control"), /no-store/);
  }
  assert.equal((await login(password + "-incorrect")).status, 401);
  const result = await login(password);
  assert.equal(result.status, 303);
  const destination = new URL(result.headers.get("location"));
  assert.equal(destination.pathname + destination.search, "/dj?region=Agder");
  const header = result.headers.get("set-cookie");
  assert.match(header, /HttpOnly/i);
  const cookie = header.split(";")[0];
  const visit = (value) =>
    fetch(origin + "/dj", { headers: { cookie: value } });
  assert.equal((await visit(cookie)).status, 200);
  assert.equal((await visit(cookie + "1")).status, 401);
});
test("an invitation grants no preview session or general API access", async () => {
  const shell = await fetch(origin + "/invitasjon");
  assert.equal(shell.status, 200);
  assert.equal(shell.headers.get("set-cookie"), null);
  assert.equal(shell.headers.get("referrer-policy"), "no-referrer");
  for (const path of [
    "/mitt-bryllup",
    "/invitasjon/private",
    "/api/invitasjon",
    "/api/utsending",
  ]) {
    assert.equal((await fetch(origin + path)).status, 401, path);
  }
  const post = (headers) =>
    fetch(origin + "/api/invitasjon", {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify({ token: "invalid" }),
    });
  assert.equal((await post({})).status, 400);
  assert.equal((await post({ origin: "https://example.org" })).status, 403);
});
