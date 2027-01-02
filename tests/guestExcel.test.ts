import test from "node:test";
import assert from "node:assert/strict";
import Excel from "exceljs";
import { setupTemplate, readSheet, reviewRows } from "../src/lib/guestExcel.ts";

function sheet() {
  const ws = new Excel.Workbook().addWorksheet("Gjesteliste");
  setupTemplate(ws);
  return ws;
}
async function reload(ws: Excel.Worksheet) {
  const workbook = new Excel.Workbook();
  await workbook.xlsx.load(await ws.workbook.xlsx.writeBuffer());
  return workbook.worksheets[0];
}

test("filled template survives Excel serialization including empty styled rows", async () => {
  const ws = sheet();
  ws.addRows([
    ["Ola"],
    [
      "Husstand",
      4791234567,
      { text: "Ola@example.org", hyperlink: "mailto:Ola@example.org" },
      4,
      "Venner",
    ],
    ["Ingrid", "0047 41 23 45 67"],
  ]);
  ws.getCell("A2000").numFmt = "@";
  const saved = await reload(ws);
  assert.equal(saved.columnCount, 7);
  assert.equal(saved.getColumn(2).numFmt, "@");
  const result = reviewRows(readSheet(saved), []);
  assert.equal(result.length, 3);
  assert.equal(result[0].guest?.seats, 1);
  assert.deepEqual(result[1].guest, {
    guest_name: "Husstand",
    seats: 4,
    phone: "+4791234567",
    email: "ola@example.org",
    attending: null,
    circle: "Venner",
    note: "",
  });
  assert.equal(result[2].guest?.phone, "+4741234567");
});

test("old export keeps counts, replies and notes, and accepts Norwegian words", () => {
  const ws = sheet();
  ws.getRow(1).values = [
    "Navn",
    "Inviterte",
    "Kommer",
    "Status",
    "Hilsen",
    "Bord og plass",
    "Telefon",
    "E-post",
    "Gruppe",
  ];
  ws.addRows([
    ["A", 4, 2, "Kommer", "Takk", "Bord 2", 91234567, "", "Familie"],
    ["B", 3, "Ja"],
    ["C", 1, "Nei"],
    ["D", 2, null, "Kommer ikke"],
    ["E", 1, null, "Venter"],
  ]);
  const result = reviewRows(readSheet(ws), []);
  assert.deepEqual(
    result.map((r) => r.guest?.attending),
    [2, 3, 0, 0, null],
  );
  assert.equal(result[0].guest?.note, "Takk");
  assert.equal(result[0].guest?.circle, "Familie");
});

test("review isolates bad fields and duplicates and rechecks corrected rows", () => {
  const ws = sheet();
  ws.addRows([
    ["Ola", "91234567"],
    ["Ola", "+47 91234567"],
    ["Ola", "91234568"],
    ["Eva", 123, "invalid", 13],
    ["Eva", "91234569"],
  ]);
  const rows = readSheet(ws);
  const result = reviewRows(rows, []);
  assert.equal(result[1].duplicate, true);
  assert.ok(result[1].errors.phone);
  assert.ok(result[2].guest);
  assert.deepEqual(Object.keys(result[3].errors).sort(), [
    "email",
    "phone",
    "seats",
  ]);
  assert.ok(result[4].guest);
  const existing = { ...result[0].guest!, id: "demo", token: "fake" };
  assert.equal(reviewRows([rows[1]], [existing])[0].duplicate, true);
  assert.ok(
    reviewRows(
      [{ ...rows[1], phone: "", email: "test@example.org" }],
      [existing],
    )[0].guest,
  );
});
test("recognizes reordered headers, flags formulas and rejects ambiguous sheets", async () => {
  const ws = sheet();
  ws.getRow(1).values = [
    "Mobilnr.",
    "Antall gjester",
    "Fullt navn",
    "Epostadresse",
  ];
  ws.addRow([{ formula: "1+2", result: 3 }, 2, "Test", "demo@example.org"]);
  const rows = readSheet(await reload(ws));
  const check = reviewRows(rows, [])[0];
  assert.ok(check.errors.phone);
  assert.equal(check.guest, null);
  assert.equal(check.row.email, "demo@example.org");
  ws.getCell("D1").value = "Navn";
  assert.throws(() => readSheet(ws), /Flere kolonner/);
  ws.getRow(1).values = ["Telefon"];
  assert.throws(() => readSheet(ws), /Mangler/);
});
test("limit applies to populated rows only", () => {
  const ws = sheet();
  for (let i = 0; i < 1000; i++) ws.addRow(["Demo " + i]);
  assert.equal(readSheet(ws).length, 1000);
  ws.addRow(["Extra"]);
  assert.throws(() => readSheet(ws), /1 000/);
});

test("one numbered invitation keeps all five names and only the chosen contact", async () => {
  const ws = sheet();
  ws.addRows([
    ["Anna", "91234567", "", "", "", 1],
    ["Bo", "", "", "", "", 1],
    ["Unrelated"],
    ["Cam", "92345678", "", "", "", 1],
    ["Dana", "", "", "", "", 1],
    ["Eva", "", "", "", "", 1, "Charles family"],
  ]);
  const rows = readSheet(await reload(ws));
  assert.ok(reviewRows(rows, [])[0].errors.phone);
  const review = reviewRows(rows, [], { 2: 5 });
  assert.equal(review.length, 2);
  const family = review[0].guest!;
  assert.equal(family.phone, "+4792345678");
  assert.equal(family.guest_name, "Charles family");
  assert.equal(family.invitation_no, 1);
  assert.equal(family.seats, 5);
  assert.deepEqual(
    family.members?.map((m) => m.name),
    ["Anna", "Bo", "Cam", "Dana", "Eva"],
  );
  assert.ok(
    reviewRows(rows, [{ ...family, id: "x", token: "t" }], { 2: 5 })[0].errors
      .number,
  );
  rows[1].seats = "2";
  assert.equal(reviewRows(rows, [], { 2: 5 })[0].guest, null);
});
test("numbered households support individual replies and contact as default salutation", () => {
  const ws = sheet();
  ws.getRow(1).values = ["Navn", "Telefon", "Invitasjon nr", "Kommer"];
  ws.addRows([
    ["Anna", "", "07", "nei"],
    ["Bo", "91234567", 7, "ja"],
  ]);
  const guest = reviewRows(readSheet(ws), [])[0].guest!;
  assert.equal(guest.guest_name, "Bo");
  assert.equal(guest.attending, 1);
  assert.deepEqual(
    guest.members?.map((m) => m.name),
    ["Bo", "Anna"],
  );
});
