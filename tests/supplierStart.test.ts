import test from "node:test";
import assert from "node:assert/strict";
import {
  profileProgress,
  supplierStart,
  isKind,
} from "../src/lib/supplierStart.ts";
const dj = { kind: "dj", name: "  DJ Test  ", region: "Agder" };
test("signup defaults allow only known supplier services, business names and regions", () => {
  assert.equal(isKind("constructor"), false);
  assert.equal(supplierStart({ ...dj, kind: "admin" }), null);
  assert.equal(supplierStart({ ...dj, name: "   " }), null);
  assert.equal(supplierStart({ ...dj, region: "unknown" }), null);
  assert.deepEqual(
    supplierStart({ ...dj, role: "admin", password: "ignored" }),
    { ...dj, name: "DJ Test" },
  );
});
test("an initial profile is offered only until the matching listing exists", () => {
  assert.equal(profileProgress([], [], dj)[0].percent, 50);
  assert.deepEqual(profileProgress([], ["dj"], dj), []);
  assert.equal(profileProgress([], ["rental"], dj)[0].kind, "dj");
});
test("saved drafts override signup data and invalid prices do not count", () => {
  const fields = {
    name: ["Edited"],
    region: ["Agder"],
    priceMin: ["5000"],
    priceMax: ["4000"],
  };
  const progress = () => profileProgress([{ kind: "dj", fields }], [], dj);
  assert.equal(progress().length, 1);
  assert.equal(progress()[0].name, "Edited");
  assert.equal(progress()[0].percent, 50);
  fields.priceMax = ["6000"];
  assert.equal(progress()[0].percent, 75);
  fields.name = [""];
  assert.equal(progress()[0].name, "");
});
test("photographers and rental companies need a complete package and submission", () => {
  for (const kind of ["photographer", "rental"]) {
    const fields = {
      name: ["Test"],
      region: ["Agder"],
      "package-0-name": ["Test"],
      "package-0-price": ["4000"],
    };
    const [draft] = profileProgress([{ kind, fields }], [], null);
    assert.equal(draft.percent, 75);
    assert.equal(draft.steps.at(-1)?.done, false);
    assert.equal(
      draft.steps.at(-1)?.title.includes("bilder"),
      kind === "photographer",
    );
  }
});
