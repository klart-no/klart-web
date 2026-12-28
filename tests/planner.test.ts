// Protect the public URL format and the existing task JSON used by older plans.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  pageHash,
  pageFromHash,
  pageLabels,
  type PlannerPage,
} from "../src/lib/plannerPages.ts";
import {
  demoPlan,
  scheduleTasks,
  rescheduleTasks,
  taskId,
  type Task,
} from "../src/lib/wedding.ts";
import {
  alreadyPlanned,
  bookingKind,
  starterCosts,
} from "../src/lib/planning.ts";

test("all original planner links keep their destinations", () => {
  const bookmarks: PlannerPage[] = [
    "overview",
    "guests",
    "budget",
    "checklist",
    "settings",
    "design",
    "seating",
    "album",
    "catering",
    "program",
    "suppliers",
    "runSheet",
    "invitations",
    "offers",
    "findSupplier",
  ];
  bookmarks.forEach((page, index) => {
    assert.equal(pageHash(page), "#plan-" + index);
    assert.equal(pageFromHash("#plan-" + index), page);
  });
  for (const page of Object.keys(pageLabels) as PlannerPage[])
    assert.equal(pageFromHash(pageHash(page)), page);
  assert.equal(pageFromHash("#plan-unknown"), "overview");
});
test("each standard task has a unique ID recoverable from an old plan", () => {
  const tasks = scheduleTasks("", null);
  assert.equal(new Set(tasks.map((t) => t.id)).size, tasks.length);
  for (const { id, ...legacy } of tasks) {
    assert.ok(id);
    assert.equal(taskId(legacy), id);
  }
});
test("a renamed photography task still tracks a booking and its relative deadline", () => {
  const w = demoPlan().wedding;
  w.costs = starterCosts(["photographer"], "");
  const legacy: Task = { name: "Finn fotograf", done: false, relative: true };
  const renamed = { ...legacy, id: taskId(legacy), name: "Bestill fotograf" };
  assert.equal(bookingKind(renamed), "photographer");
  assert.ok(alreadyPlanned(w, renamed));
  const future = "2099-05-23";
  assert.equal(
    rescheduleTasks({ ...w, tasks: [renamed] }, future, null)[0].due,
    scheduleTasks(future, null).find((t) => t.id === "photographer")?.due,
  );
});
test("a custom task sharing a standard title stays manual", () => {
  const w = demoPlan().wedding;
  const custom: Task = { id: null, name: "Sett totalbudsjett", done: false };
  assert.equal(alreadyPlanned(w, custom), false);
  assert.equal(
    alreadyPlanned(w, { ...custom, id: "budget", name: "Økonomi" }),
    true,
  );
});

import { weddingWrites } from "../src/components/wedding/weddingWrites.ts";
import type { Plan } from "../src/lib/wedding.ts";

test("a stale write keeps the current plan, owner and revision intact", async () => {
  const plan = demoPlan();
  plan.wedding.revision = 7;
  const filters: Record<string, unknown> = {};
  let patch: Record<string, unknown> = {};
  const query = {
    update(data: Record<string, unknown>) {
      patch = data;
      return this;
    },
    eq(key: string, value: unknown) {
      filters[key] = value;
      return this;
    },
    select() {
      return this;
    },
    async single() {
      return { error: { code: "PGRST116" } };
    },
  };
  const db = { from: () => query } as unknown as Parameters<
    typeof weddingWrites
  >[0];
  const sync = {
    plan,
    target: "test-owner",
    demo: false,
    lastSavedRevision: { current: 7 },
    setPlan: () => assert.fail("stale response replaced the plan"),
  };
  const writes = weddingWrites(db, sync, async (action) => {
    await action();
    return true;
  });
  await assert.rejects(
    writes.save({ ...plan.wedding, budget: 42500 }),
    /conflict/,
  );
  assert.deepEqual(filters, { owner_id: "test-owner", revision: 7 });
  assert.deepEqual(patch, { budget: 42500 });
  assert.equal(sync.lastSavedRevision.current, 7);
});

test("demo saves, guest imports, replies and removals survive local persistence", async (t) => {
  let plan = demoPlan();
  let saved: Plan | undefined;
  const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      setItem(_key: string, data: string) {
        saved = JSON.parse(data);
      },
    },
  });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, "localStorage", previous);
    else Reflect.deleteProperty(globalThis, "localStorage");
  });
  const writes = () =>
    weddingWrites(
      null,
      {
        plan,
        target: "demo",
        demo: true,
        lastSavedRevision: { current: undefined },
        setPlan: (next) => {
          const updated = typeof next === "function" ? next(plan) : next;
          assert.ok(updated);
          plan = updated;
        },
      },
      async (action) => {
        await action();
        return true;
      },
    );
  const before = plan.guests.length;
  await writes().save({ ...plan.wedding, budget: 125000 });
  const guest = {
    ...plan.guests[1],
    id: "test-import",
    token: "test-token",
    attending: null,
  };
  await writes().importGuests([guest]);
  await writes().change({ ...guest, attending: 1 }, "edit");
  assert.equal(saved?.guests.length, before + 1);
  assert.equal(saved?.guests.at(-1)?.attending, 1);
  const original = plan.guests[0].token;
  await writes().change(
    { ...guest, attending: 1, token: "replacement" },
    "renew",
  );
  assert.equal(saved?.guests.at(-1)?.attending, 1);
  assert.equal(saved?.guests.at(-1)?.token, "replacement");
  assert.equal(saved?.guests[0].token, original);
  await writes().change(guest, "remove");
  assert.equal(saved?.guests.length, before);
  assert.equal(saved?.wedding.budget, 125000);
});

import { guestView, albumOpen } from "../src/lib/guestAccess.ts";
import type { Invite } from "../src/lib/wedding.ts";
const response: Invite = {
  ...demoPlan().wedding,
  event_date: "2027-07-10",
  deadline: "2027-06-10",
  guest_name: "Private household",
  seats: 2,
  attending: 1,
  note: "Private message",
  members: [
    {
      name: "Private guest",
      allergy: "Private allergy",
      diet: "Private diet",
      consent: true,
    },
  ],
  chairs: [{ table: "B", seat: 3, person: 0 }],
  closed: false,
};
test("RSVP stays editable through the deadline and the link expires after the wedding", () => {
  assert.equal(guestView(response, response.deadline), response);
  assert.equal(guestView(response, "2027-07-11"), null);
  assert.equal(guestView({ ...response, event_date: "" }, "2027-05-01"), null);
  assert.equal(guestView(null, "2027-05-01"), null);
});
test("closed RSVP retains numbered places without replies, identities or new database fields", () => {
  const data = { ...response, privateField: "Private extra" };
  for (const view of [
    guestView(data, response.event_date),
    guestView({ ...data, closed: true }, response.deadline),
  ]) {
    assert.ok(view?.closed);
    assert.deepEqual(view.chairs, response.chairs);
    assert.deepEqual(view.program, response.program);
    assert.equal(view.members, undefined);
    assert.equal(view.attending, null);
    assert.doesNotMatch(JSON.stringify(view), /Private/);
  }
  assert.equal(response.members?.[0].allergy, "Private allergy");
});
test("album access includes its last day and preserves undated albums", () => {
  assert.equal(albumOpen({}), true);
  assert.equal(albumOpen({ album_until: null, album_closed: false }), true);
  assert.equal(albumOpen({ album_until: "2027-07-10" }, "2027-07-10"), true);
  assert.equal(albumOpen({ album_until: "2027-07-10" }, "2027-07-11"), false);
  assert.equal(
    albumOpen({ album_closed: true, album_until: "2027-07-10" }, "2027-07-01"),
    false,
  );
});

import { privacyAction, ownedPhotos } from "../src/lib/privacy.ts";
test("privacy requests must match the active account and confirm the exact deletion", () => {
  const request = {
    account: "owner",
    password: "example",
    action: "wedding",
    confirmation: "SLETT BRYLLUP",
    revision: 0,
  };
  assert.ok(privacyAction(request, "owner"));
  assert.equal(privacyAction(request, "partner"), null);
  assert.equal(privacyAction({ ...request, action: "account" }, "owner"), null);
  assert.equal(privacyAction({ ...request, password: "" }, "owner"), null);
  assert.equal(
    privacyAction({ ...request, revision: undefined }, "owner"),
    null,
  );
  assert.equal(
    privacyAction(
      { ...request, action: "account", confirmation: "SLETT KONTO" },
      "owner",
    )?.action,
    "account",
  );
  assert.equal(
    privacyAction({ account: "other", action: "export" }, "owner"),
    null,
  );
});
test("photo cleanup is scoped to the owner's two album directories", () => {
  assert.equal(
    ownedPhotos(["abc/shared/001.jpg", "abc/pending/001.jpg"], "abc"),
    true,
  );
  for (const path of [
    "def/shared/001.jpg",
    "abc/shared/../001.jpg",
    "abc/other/001.jpg",
    "abc/shared/001.png",
  ])
    assert.equal(ownedPhotos([path], "abc"), false);
});
