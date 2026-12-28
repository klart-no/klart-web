/** Build the workbook on demand with the same quote and headcount rules used on screen. */
import {
  amount,
  categories,
  category,
  effective,
  price,
  quotes,
  stages,
  totalsFor,
} from "@/lib/budget";
import { type Wedding } from "@/lib/wedding";

export async function download(w: Wedding, guestCount: number) {
  const { Workbook } = await import("exceljs");
  const file = new Workbook();
  const sheet = file.addWorksheet("Budsjett"),
    vendors = file.addWorksheet("Leverandører");
  sheet.addRow([
    "Post",
    "Kategori",
    "Ramme",
    "Fast inkl. tillegg",
    "Per gjest",
    "Gjester",
    "Sum",
    "Status",
    "Leverandør",
  ]);
  vendors.addRow([
    "Post",
    "Leverandør",
    "Status",
    "E-post",
    "Telefon",
    "Fast",
    "Per gjest",
    "Tillegg",
    "Sum ved " + guestCount + " gjester",
    "Inkludert",
    "Ikke inkludert",
    "Medbrakt",
    "Kapasitet",
    "Eksterne tillegg",
  ]);
  for (const c of w.costs) {
    const v = effective(c);
    sheet.addRow([
      c.name,
      [categories[category(c)], c.subcategory].filter(Boolean).join(" · "),
      c.target ?? null,
      v.fixed,
      v.per,
      guestCount,
      amount(c, guestCount),
      v.booked ? "Bestilt" : "Anslag",
      v.supplier || "",
    ]);
    for (const q of quotes(c))
      vendors.addRow([
        c.name,
        q.name,
        stages[q.status],
        q.email,
        q.phone,
        q.fixed,
        q.per,
        q.extra,
        price(q, guestCount),
        q.notes,
        q.excluded,
        q.outside,
        q.capacity,
        q.supplements
          ?.map((s) => s.name + " " + s.fixed + " + " + s.per + " per gjest")
          .join(", "),
      ]);
  }
  const { total, possible } = totalsFor(w.costs, guestCount);
  for (const [title, sum] of [
    ["Totalramme", w.budget],
    ["Beregnet", total],
    ["Gjenstår", w.budget - total],
    ["Mulig besparelse", possible],
  ])
    sheet.addRow([title, sum]);
  for (const s of [sheet, vendors]) {
    s.views = [{ state: "frozen", ySplit: 1 }];
    s.columns.forEach((col) => (col.width = 24));
    s.getRow(1).eachCell((c) => {
      c.font = { bold: true, color: { argb: "FFFFFFFF" } };
      c.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF13213A" },
      };
    });
  }
  const url = URL.createObjectURL(new Blob([await file.xlsx.writeBuffer()]));
  const a = document.createElement("a");
  a.href = url;
  a.download = "Bryllupsbudsjett.xlsx";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
