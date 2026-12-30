import { test } from "node:test";
import assert from "node:assert/strict";
import { requestBudget } from "../src/lib/market.ts";
test("a maximum alone is valid, and an undisclosed budget stays private", () => {
  assert.deepEqual(requestBudget(undefined, "15000"), {
    low: "0",
    high: "15000",
  });
  assert.deepEqual(requestBudget(), { low: "", high: "" });
  assert.deepEqual(requestBudget("5000", "15000"), {
    low: "5000",
    high: "15000",
  });
});
test("reject incomplete or inverted ranges and out-of-bounds ceilings", () => {
  for (const [low, high] of [
    ["5000", ""],
    ["20000", "15000"],
    ["", "0"],
    ["", "100000001"],
    ["-1", "10"],
  ])
    assert.equal(requestBudget(low, high), null);
});
