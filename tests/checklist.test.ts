import test from "node:test";
import assert from "node:assert/strict";
import {
  demoPlan,
  scheduleTasks,
  rescheduleTasks,
} from "../src/lib/wedding.ts";
test("late-start plans stagger past milestones without postponing future ones", () => {
  const start = "2027-01-01",
    day = "2027-08-14",
    deadline = "2027-06-01";
  const plan = scheduleTasks(day, deadline, start);
  const original = scheduleTasks(day, deadline, "2025-01-01");
  const early = original.filter((t) => t.due! < start);
  assert.ok(
    new Set(
      plan.filter((t) => early.some((e) => e.id === t.id)).map((t) => t.due),
    ).size > 1,
  );
  for (const [i, t] of plan.entries()) {
    assert.ok(t.due! >= start);
    if (original[i].due! >= start) assert.equal(t.due, original[i].due);
  }
});
test("a manually cleared deadline and an excluded task survive rescheduling", () => {
  const w = demoPlan().wedding;
  const items = rescheduleTasks(
    {
      ...w,
      tasks: [
        { ...w.tasks[0], relative: false, due: "" },
        { ...w.tasks[1], skipped: true },
      ],
    },
    "2031-05-07",
    null,
  );
  assert.equal(items[0].due, "");
  assert.equal(items[1].skipped, true);
});
