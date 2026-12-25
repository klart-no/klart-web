import { test } from "node:test";
import assert from "node:assert/strict";
import {
  schedule,
  project,
  evaluateOffer,
  type Requirement,
  type Line,
} from "../src/lib/market.ts";
import { price, updateQuote, amount } from "../src/lib/budget.ts";
test("work across midnight uses the next day and retains minutes", () => {
  const d = { mode: "Fast tidspunkt", start: "18:00", end: "02:00" };
  assert.equal(schedule(d).work, 480);
  assert.equal(schedule({ ...d, start: "18:15" }).work, 465);
  assert.match(schedule(d).time, /1 dag/);
  assert.ok(schedule({ ...d, end: d.start }).error);
});
test("a flexible shift can fit inside a larger time window", () => {
  const d = { mode: "Fleksibelt", start: "16:00", end: "02:00", hours: "8" };
  assert.equal(schedule(d).work, 480);
  assert.ok(!schedule(d).error);
  assert.ok(schedule({ ...d, hours: "11" }).error);
  assert.ok(schedule({ ...d, end: "" }).error);
  assert.equal(
    schedule({ ...d, mode: "Ikke bestemt" }).time,
    "Ikke bestemt · 8 t",
  );
});
test("conditional questions never send hidden answers", () => {
  const d = {
    mode: "Ikke bestemt",
    hours: "6",
    media: "Foto og video",
    Droneopptak: "must",
    prints: "Papirbilder",
    video: "USB",
    privateNote: "not shared",
  };
  const full = project("photographer", d);
  assert.ok(
    full.requirements.some(
      (r) => r.name === "Droneopptak" && r.level === "must",
    ),
  );
  assert.doesNotMatch(JSON.stringify(full), /not shared/);
  assert.doesNotMatch(
    JSON.stringify(project("photographer", { ...d, media: "Kun foto" })),
    /USB|Drone/,
  );
  assert.doesNotMatch(
    JSON.stringify(project("photographer", { ...d, media: "Kun video" })),
    /Papirbilder/,
  );
  assert.doesNotMatch(
    JSON.stringify(project("dj", d)),
    /USB|Drone|Papirbilder/,
  );
});
test("venue-provided items are informative, not chargeable requirements", () => {
  const data = project("dj", {
    mode: "Ikke bestemt",
    hours: "6",
    Lydanlegg: "venue",
    Røykmaskin: "wish",
  });
  assert.ok(data.facts.includes("Lydanlegg · Finnes på lokalet"));
  assert.ok(!data.requirements.some((r) => r.name === "Lydanlegg"));
  assert.ok(
    data.requirements.some(
      (r) => r.name === "Røykmaskin" && r.level === "wish",
    ),
  );
});
test("selecting an upgrade changes coverage and transfers the price once", () => {
  const needs: Requirement[] = [
    { name: "Drone", level: "must" },
    { name: "Video", level: "wish" },
  ];
  const lines: Line[] = [
    { name: "Drone", state: "extra", price: 3500 },
    { name: "Video", state: "included", price: 0 },
  ];
  assert.equal(evaluateOffer(needs, lines, []).complete, false);
  const v = evaluateOffer(needs, lines, ["Drone", "Drone"]);
  assert.equal(v.complete, true);
  assert.equal(v.must, 1);
  assert.equal(v.wish, 1);
  assert.equal(v.additional, 3500);
  const q = {
    id: "one",
    name: "Photo",
    fixed: 28000,
    extra: 0,
    per: 10,
    status: "quoted" as const,
    notes: "",
    phone: "",
    email: "",
    supplements: v.extras.map((l) => ({
      name: l.name,
      fixed: l.price,
      per: 0,
    })),
  };
  assert.equal(price(q, 100), 32500);
  const cost = updateQuote({ name: "Foto", fixed: 35000, per: 0 }, q);
  assert.equal(amount(cost, 100), 35000);
  assert.equal(updateQuote(cost, q).quotes?.length, 1);
});
