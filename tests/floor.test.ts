// Tests for the seating-plan rules in src/lib/floor.ts.
// Run with: npm test
import test from "node:test";
import assert from "node:assert/strict";
import * as floor from "../src/lib/floor.ts";

type Guest = {
  id: string;
  guest_name: string;
  token: string;
  seats: number;
  attending: number | null;
  note: string;
};
const guest = (id: string, seats: number, attending: number | null): Guest => ({
  id,
  guest_name: id,
  token: id,
  seats,
  attending,
  note: "",
});
const guests = [
  guest("nora", 2, 2),
  guest("maja", 1, null),
  guest("andreas", 1, 0),
  guest("sofie", 3, null),
];

test("only confirmed guests get chairs by default", () => {
  const roster = floor.people(guests);
  assert.deepEqual(
    roster.map((p) => p.id),
    ["nora-0", "nora-1"],
  );
});

test("guests who have not replied can be included", () => {
  const roster = floor.people(guests, true);
  assert.equal(roster.length, 2 + 1 + 3);
  assert.ok(roster.filter((p) => p.house === "sofie").every((p) => p.pending));
  assert.ok(
    !roster.some((p) => p.house === "andreas"),
    "declined never seated",
  );
});

test("auto-seating keeps households together and skips the head table", () => {
  let room: floor.Room = { width: 16, height: 12, items: [] };
  room = floor.addPiece(room, "top").room;
  room = floor.addPiece(room, "round").room; // 8 chairs
  room = floor.addPiece(room, "round").room;
  const roster = floor.people(guests, true);
  const seated = floor.autoSeat(room, roster);
  const head = seated.items.find((t) => t.kind === "top")!;
  assert.ok(
    head.places.every((s) => !s),
    "head table left alone",
  );
  const tableOf = (id: string) =>
    seated.items.find((t) => t.places.includes(id))?.id;
  for (const house of ["nora", "sofie"]) {
    const tables = new Set(
      roster.filter((p) => p.house === house).map((p) => tableOf(p.id)),
    );
    assert.equal(tables.size, 1, house + " sits at one table");
  }
  assert.equal(
    roster.filter((p) => !tableOf(p.id)).length,
    0,
    "everyone placed",
  );
});

test("seats of guests who changed their reply are found and cleared", () => {
  let room: floor.Room = { width: 16, height: 12, items: [] };
  room = floor.addPiece(room, "round").room;
  const table = room.items[0];
  room = floor.seatPerson(room, table.id, 0, "nora-0");
  room = floor.seatPerson(room, table.id, 1, "nora-1");
  const fewer = floor.people([guest("nora", 2, 1)]);
  assert.equal(floor.staleSeats(room, fewer), 1);
  const cleaned = floor.clearStale(room, fewer);
  assert.deepEqual(cleaned.items[0].places.slice(0, 2), ["nora-0", ""]);
});

test("moving a person to another chair frees the old one", () => {
  let room: floor.Room = { width: 16, height: 12, items: [] };
  room = floor.addPiece(room, "round").room;
  const id = room.items[0].id;
  room = floor.seatPerson(room, id, 0, "nora-0");
  room = floor.seatPerson(room, id, 3, "nora-0");
  assert.equal(room.items[0].places.indexOf("nora-0"), 3);
  assert.equal(room.items[0].places[0], "");
});

test("new pieces never land on top of each other and stay inside the room", () => {
  let room: floor.Room = { width: 16, height: 12, items: [] };
  for (let i = 0; i < 4; i++) room = floor.addPiece(room, "round").room;
  const [a, b, c, d] = room.items;
  for (const [x, y] of [
    [a, b],
    [a, c],
    [b, d],
    [c, d],
  ])
    assert.ok(!floor.collides(x, y), "no overlap");
  assert.ok(room.items.every((t) => floor.fitsInRoom(t, room)));
});

import { meals, serviceMap, validMembers } from "../src/lib/wedding.ts";
test("only consented needs of attendees reach catering, with no household identifiers", () => {
  const person = { name: "Kari", allergy: "Nøtter", diet: "", consent: true };
  const privateInfo = {
    name: "Other",
    allergy: "Milk",
    diet: "",
    consent: false,
  };
  const group = {
    ...guest("secret-id", 2, 2),
    members: [person, privateInfo],
    phone: "secret-phone",
  };
  const table: floor.Piece = {
    label: "Rundbord 1",
    kind: "round",
    places: ["secret-id-1", "secret-id-0"],
    width: 2,
    height: 2,
    x: 3,
    y: 3,
    id: "secret-table",
    angle: 0,
  };
  const room = { width: 15, height: 10, items: [table] };
  assert.equal(validMembers([privateInfo], 1), false);
  assert.equal(validMembers([person], 2), false);
  assert.equal(validMembers([person], 1), true);
  assert.deepEqual(meals([group], room), [
    {
      name: "Kari",
      allergy: "Nøtter",
      diet: "",
      place: "Rundbord 1 · plass 2",
      spot: "0-1",
    },
  ]);
  assert.equal(meals([{ ...group, attending: 0 }], room).length, 0);
  assert.equal(meals([group], null)[0].place, "Mangler plass");
  assert.ok(!JSON.stringify(serviceMap(room)).includes("secret"));
});
test("a named group prefers a shared table without moving existing seats", () => {
  const table: floor.Piece = {
    label: "A",
    kind: "round",
    places: ["", "", ""],
    width: 2,
    height: 2,
    x: 3,
    y: 3,
    id: "a",
    angle: 0,
  };
  const room = {
    width: 15,
    height: 10,
    items: [table, { ...table, id: "b", places: ["friend-0", "", "", ""] }],
  };
  const result = floor.autoSeat(
    room,
    floor.people(
      ["friend", "new"].map((id) => ({ ...guest(id, 1, 1), circle: "Venner" })),
    ),
  );
  assert.deepEqual(result.items[1].places.slice(0, 2), ["friend-0", "new-0"]);
});

import { allergySummary, allergyLabels } from "../src/lib/wedding.ts";
test("allergy counts are per person, preserving the original entry", () => {
  const entries = [
    { allergy: "Peanøtter, Fisk, Lactose, FISK" },
    { allergy: "fisk; laktose" },
    { allergy: "" },
  ];
  assert.deepEqual(allergySummary(entries), [
    ["Fisk", 2],
    ["Laktose", 2],
    ["Peanøtter", 1],
  ]);
  assert.equal(entries[0].allergy, "Peanøtter, Fisk, Lactose, FISK");
  assert.deepEqual(
    allergyLabels(" Nøtter ; nøtter, , peanøtter, melk, laktose"),
    ["Nøtter", "Peanøtter", "Melk", "Laktose"],
  );
  assert.deepEqual(allergySummary([]), []);
});

import {
  preservePeople,
  chairsFor,
  scheduleTasks,
  taskDone,
  demoPlan,
} from "../src/lib/wedding.ts";
test("a retained attendee keeps their chair and food details across RSVP changes", () => {
  const { guests, wedding } = demoPlan();
  const member = (name: string) => ({
    name,
    allergy: "",
    diet: "",
    consent: false,
  });
  const kari = { ...member("Kari"), allergy: "Fisk", consent: true };
  const g = { ...guests[0], members: [member("Anne"), kari] };
  const room = floor.addPiece(
    { width: 12, height: 10, items: [] },
    "round",
  ).room;
  room.items[0].places = [g.id + "-0", g.id + "-1"];
  const updated = { ...g, attending: 1, members: preservePeople(g, [kari]) };
  assert.equal(floor.people([updated])[0].id, g.id + "-1");
  assert.equal(
    chairsFor({ ...wedding, seating: room, show_seats: true }, updated)[0].seat,
    2,
  );
  assert.equal(meals([updated], room)[0].spot, "0-1");
  assert.equal(
    chairsFor(
      { ...wedding, seating: room, show_seats: true },
      { ...g, attending: 1, members: preservePeople(g, [member("Nora")]) },
    ).length,
    0,
  );
});
test("date based timeline and automatic completion respond to new guests", () => {
  const { wedding, guests } = demoPlan();
  const tasks = scheduleTasks("2028-08-10", "2028-07-01", "2028-01-01");
  assert.deepEqual(
    new Set(tasks.map((t) => t.category)),
    new Set([
      "Grunnleggende",
      "Invitasjon",
      "Program",
      "Logistikk",
      "Booking",
      "Bestillinger",
    ]),
  );
  assert.equal(tasks.find((t) => t.rule === "responses")?.due, "2028-06-24");
  const sent = tasks.find((t) => t.rule === "sent")!;
  assert.equal(taskDone(sent, wedding, guests, 0), false);
  assert.equal(taskDone(sent, wedding, [guests[0]], 0), true);
  assert.equal(taskDone(sent, wedding, [], 0), false);
});
test("identical names keep distinct slots including a reduced reply", () => {
  const m = { name: "Kari", allergy: "", diet: "", consent: false };
  const g = {
    ...guests[0],
    members: [
      { ...m, slot: "2" },
      { ...m, slot: "3" },
    ],
  };
  assert.deepEqual(
    preservePeople(g, [m, m]).map((p) => p.slot),
    ["2", "3"],
  );
  assert.equal(preservePeople(g, [g.members[1]])[0].slot, "3");
  assert.throws(() => preservePeople(g, [g.members[1], g.members[1]]));
  assert.notEqual(preservePeople(g, [{ ...m, slot: "9" }])[0].slot, "9");
});

import * as analysis from "../src/lib/budget.ts";
test("food outside venue vs fixed package including food", () => {
  const common = {
    name: "Tilbud",
    id: "1",
    status: "quoted" as const,
    phone: "",
    email: "",
    notes: "",
    per: 0,
    extra: 0,
  };
  const a = {
    ...common,
    fixed: 150000,
    supplements: [{ name: "Mat", fixed: 0, per: 750 }],
  };
  const b = { ...common, fixed: 225000 };
  assert.equal(analysis.crossover(a, b), 100);
  assert.equal(analysis.price(a, 99), 224250);
  assert.equal(analysis.price(a, 101), 225750);
  assert.equal(analysis.crossover(b, b), null);
  assert.equal(
    analysis.amount(
      {
        name: "Lokale",
        fixed: 0,
        per: 0,
        quotes: [{ ...a, status: "booked" }],
      },
      101,
    ),
    225750,
  );
});
test("moving a group preserves spacing at a wall, rugs may sit below tables", () => {
  const a = floor.addPiece({ width: 16, height: 12, items: [] }, "wall").room;
  const b = floor.addPiece(a, "round").room;
  const r = floor.addPiece(b, "rug").room;
  const moved = floor.translateGroup(
    r,
    b.items.map((t) => t.id),
    100,
    20,
  );
  assert.equal(moved.items[2], r.items[2]);
  assert.ok(
    Math.abs(
      moved.items[0].x - moved.items[1].x - (a.items[0].x - b.items[1].x),
    ) < 1e-8,
  );
  assert.equal(floor.collides(r.items[2], r.items[1]), false);
});

import { chairIndex } from "../src/lib/wedding.ts";
test("300 guests retain unique chairs after save, reload and lookup", () => {
  const guests = Array.from({ length: 300 }, (_, i) => ({
    id: "g" + i,
    token: "fixture-" + i,
    guest_name: "Gjest " + i,
    attending: 1,
    seats: 1,
    note: "",
    circle: "Gruppe " + (i % 10),
  }));
  const room: floor.Room = {
    width: 36,
    height: 30,
    items: Array.from({ length: 30 }, (_, i) => ({
      id: "t" + i,
      kind: "round",
      x: 3 + 6 * (i % 6),
      y: 3 + 6 * Math.floor(i / 6),
      width: 3,
      height: 3,
      angle: 0,
      label: "Bord " + (i + 1),
      places: Array(10).fill(""),
    })),
  };
  const roster = floor.people(guests);
  const saved: floor.Room = JSON.parse(
    JSON.stringify(floor.autoSeat(room, roster)),
  );
  const positions = chairIndex(saved);
  assert.equal(positions.size, 300);
  const wedding = { ...demoPlan().wedding, seating: saved, show_seats: true };
  const chairs = guests.flatMap((g) => chairsFor(wedding, g, positions));
  assert.equal(chairs.length, 300);
  assert.equal(new Set(chairs.map((c) => c.table + ":" + c.seat)).size, 300);
  assert.deepEqual(floor.autoSeat(saved, roster), saved);
  assert.deepEqual(
    chairsFor({ ...wedding, show_seats: false }, guests[0], positions),
    [],
  );
  assert.equal(chairIndex(room).size, 0);
});
