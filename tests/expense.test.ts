import test from "node:test";
import assert from "node:assert/strict";
import {
  readExpense,
  amount,
  category,
  updateQuote,
} from "../src/lib/budget.ts";
test("a quick per-person expense follows guest counts and replaces the fixed price", () => {
  const data = new FormData();
  data.set("per", "450");
  const dinner = readExpense(data, "Middag");
  assert.equal(category(dinner), "food");
  assert.equal(amount(dinner, 10), 4500);
  assert.equal(amount(dinner, 9), 4050);
  data.set("fixed", "3000");
  const mixed = readExpense(data, "Middag", dinner);
  assert.equal(amount(mixed, 10), 7500);
  data.delete("per");
  assert.equal(amount(readExpense(data, "Middag", mixed), 10), 3000);
});
test("a quick estimate edit retains targets, category and the actual booked price", () => {
  const data = new FormData();
  data.set("fixed", "9000");
  const booked = updateQuote(
    {
      name: "Foto",
      kind: "photographer",
      subcategory: "Foto",
      target: 13000,
      fixed: 5000,
      per: 0,
    },
    {
      id: "q",
      name: "Test",
      email: "",
      phone: "",
      notes: "",
      status: "booked",
      fixed: 10000,
      extra: 500,
      per: 0,
    },
  );
  const edited = readExpense(data, "Foto", booked);
  assert.deepEqual(edited, { ...booked, fixed: 9000 });
  assert.equal(amount(edited, 20), 10500);
  data.set("target", "");
  assert.equal(readExpense(data, "Foto", edited).target, undefined);
});
