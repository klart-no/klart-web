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

import {
  assets,
  matches,
  link,
  type Listing,
} from "../src/components/hub/model.ts";
const vendor = {
  id: "entry",
  owner_user_id: "owner",
  region: "Agder",
  price_min: 12000,
  details: { service: "begge", styles: ["Editorial"] },
  listing_busy_dates: [{ date: "2027-01-01", source: "manual" }],
} as unknown as Listing;
test("directory checks actual dates, price boundary, region, style and service", () => {
  assert.ok(
    matches(vendor, {
      date: "2027-01-02",
      maxPrice: 12000,
      region: "Agder",
      service: "video",
      style: "Editorial",
    }),
  );
  for (const filter of [
    { region: "Rogaland" },
    { style: "Fine art" },
    { maxPrice: 11999 },
    { date: "2027-01-01" },
  ])
    assert.equal(matches(vendor, filter), false);
});
test("only sign media under the exact owner and listing folder with matching file type", () => {
  const file = crypto.randomUUID() + ".jpg";
  const path = "owner/entry/" + file;
  const media = [
    path,
    "other/entry/" + file,
    "owner/other/" + file,
    "owner/entry/../" + file,
    path + ".html",
    path + ".mp4",
  ].map((path) => ({ path, group: "gallery" }));
  assert.deepEqual(assets({ ...vendor, details: { media } }), [
    { path, group: "gallery" },
  ]);
});
test("public portfolio links use HTTPS and omit embedded credentials", () => {
  assert.equal(link("javascript:void(0)"), null);
  assert.equal(link("https://user@example.org"), null);
  assert.equal(link("https://example.org/"), "https://example.org/");
});

import {
  starterCosts,
  supplierRows,
  alreadyPlanned,
} from "../src/lib/planning.ts";
import { demoPlan, scheduleTasks, taskDone } from "../src/lib/wedding.ts";
test("undecided date generates a checklist without fictional deadlines", () => {
  const items = scheduleTasks("", null);
  assert.ok(items.length > 20);
  assert.ok(items.every((t) => !t.due));
  const dates = scheduleTasks("2031-08-01", null, "2028-01-01");
  assert.ok(dates.every((t) => t.due));
  assert.deepEqual(
    dates.map((t) => t.name),
    items.map((t) => t.name),
  );
  const w = { ...demoPlan().wedding, invitation: {} };
  assert.equal(
    taskDone(
      items.find((t) => t.rule === "design")!,
      w,
      [],
      0,
    ),
    false,
  );
});
test("existing bookings populate the checklist without pretending an unknown price is free", () => {
  const costs = starterCosts(["dj", "venue"], "Hagen");
  const w = { ...demoPlan().wedding, costs };
  assert.ok(
    alreadyPlanned(w, { name: "Bestill DJ eller musikere", done: false }),
  );
  assert.ok(alreadyPlanned(w, { name: "Velg lokale", done: false }));
  assert.ok(!alreadyPlanned(w, { name: "Finn fotograf", done: false }));
  const rows = supplierRows(costs, ["dj", "hair"], 120);
  assert.equal(rows.find((r) => r.kind === "dj")!.total, null);
  assert.equal(rows.find((r) => r.kind === "dj")!.omitted, false);
  assert.equal(rows.find((r) => r.kind === "hair")!.omitted, true);
  assert.equal(rows.find((r) => r.kind === "venue")!.booked[0].q.name, "Hagen");
});
test("supplier and budget agree on bookings, extras and per-person amounts", () => {
  const [c] = starterCosts(["dj"], "");
  const booked = { ...c.quotes![0], fixed: 8000, per: 10, extra: 500 };
  const revised = updateQuote(updateQuote(c, booked), {
    ...booked,
    id: "alternative",
    status: "quoted",
    fixed: 5000,
  });
  const row = supplierRows([revised], [], 100).find((r) => r.kind === "dj")!;
  assert.equal(row.total, 9500);
  assert.equal(row.total, amount(revised, 100));
  assert.equal(row.offers.length, 1);
  assert.equal(row.status, "Bestilt");
});

import { rescheduleTasks } from "../src/lib/wedding.ts";
test("setting a date schedules undated tasks but preserves manual and finished deadlines", () => {
  const w = {
    ...demoPlan().wedding,
    event_date: "",
    deadline: null,
    tasks: scheduleTasks("", null),
  };
  w.tasks[1] = {
    ...w.tasks[1],
    relative: false,
    due: "2029-02-28",
    responsible: "Alex",
  };
  w.tasks[2] = { ...w.tasks[2], done: true };
  const tasks = rescheduleTasks(w, "2030-12-20", null);
  assert.ok(tasks[0].due);
  assert.deepEqual(tasks[1], w.tasks[1]);
  assert.deepEqual(tasks[2], w.tasks[2]);
});

import { dayOrder, changeColumn, scheduleEvents } from "../src/lib/runSheet.ts";
test("private timeline keeps guest events and booked shifts distinct across midnight", () => {
  const w = demoPlan().wedding;
  w.program = [{ time: "14:30", title: "Vielse" }];
  w.run_sheet = { "14:30": ["", "", "", "Overraskelse"] };
  const q = {
    id: "1",
    name: "Lens",
    email: "",
    phone: "",
    notes: "",
    status: "booked" as const,
    fixed: 100,
    per: 0,
    extra: 0,
    arrival: "14:30",
    departure: "01:15",
  };
  w.costs = [
    {
      name: "Fotograf",
      fixed: 0,
      per: 0,
      booked: false,
      supplier: "",
      quotes: [q, { ...q, id: "2", status: "asked", arrival: "10:00" }],
    },
  ];
  const events = scheduleEvents(w);
  assert.deepEqual(events.get("14:30"), [
    "Gjesteprogram · Vielse",
    "Fotograf · Lens møter",
  ]);
  assert.equal(events.has("10:00"), false);
  assert.deepEqual(events.get("01:15"), ["Fotograf · Lens avslutter"]);
  assert.deepEqual(
    ["01:15", "06:00", "23:59", "14:30", "00:00"].sort(dayOrder),
    ["06:00", "14:30", "23:59", "00:00", "01:15"],
  );
  assert.deepEqual(w.program, [{ time: "14:30", title: "Vielse" }]);
});
test("changing supplier columns preserves legacy notes and leaves saved rows intact", () => {
  const rows = { "18:15": ["A", "B", "C", "Tale"] };
  const next = changeColumn(rows, 3, false);
  assert.deepEqual(next["18:15"], ["A", "B", "C", "", "Tale"]);
  assert.deepEqual(changeColumn(next, 1, true)["18:15"], [
    "A",
    "C",
    "",
    "Tale",
  ]);
  assert.deepEqual(rows["18:15"], ["A", "B", "C", "Tale"]);
});
test("rental requests carry equipment, quantities and delivery without unrelated service fields", () => {
  const d = project("rental", {
    mode: "Fast tidspunkt",
    start: "18:00",
    end: "01:00",
    items: "1 fotoboks og 2 mikrofoner",
    transport: "Leveres til lokalet",
    access: "Trapp",
    returns: "Kl. 01",
    Montering: "wish",
    seats: "500",
    genres: "Jazz",
  });
  assert.deepEqual(d.requirements.slice(1), [
    { name: "Utstyr og antall · 1 fotoboks og 2 mikrofoner", level: "must" },
    { name: "Levering · Leveres til lokalet", level: "must" },
    { name: "Montering", level: "wish" },
  ]);
  assert.deepEqual(d.facts, ["Adkomst · Trapp", "Retur · Kl. 01"]);
});
