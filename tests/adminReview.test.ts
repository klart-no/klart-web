import test from "node:test";
import assert from "node:assert/strict";
import { reviewGroups, reviewNote } from "../src/components/hub/moderation.ts";
import type { Listing } from "../src/components/hub/model.ts";
test("admin overview only shows pending and published applications in their original order", () => {
  const rows = ["published", "rejected", "pending", "draft", "pending"].map(
    (status, i) => ({ id: String(i), status }) as Listing,
  );
  const ids = () =>
    reviewGroups(rows).map((group) => group.profiles.map((p) => p.id));
  assert.deepEqual(ids(), [["2", "4"], ["0"]]);
  rows[2].status = "rejected";
  rows[4].status = "published";
  assert.deepEqual(ids(), [[], ["0", "4"]]);
  assert.equal(rows.length, 5);
});
test("only meaningful supplier feedback can accompany a negative decision", () => {
  for (const action of ["reject", "changes", "suspend"] as const) {
    assert.equal(reviewNote(action, " \t\n"), null);
    assert.equal(reviewNote(action, "x".repeat(1001)), null);
    assert.equal(reviewNote(action, "  Rett prisene.  "), "Rett prisene.");
  }
  assert.equal(reviewNote("approve", ""), "");
  assert.equal(reviewNote("edit", "ignored"), "");
});
