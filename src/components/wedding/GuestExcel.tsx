/** Read guest spreadsheets for review before import and export the current guest list with seating. */
import { issue } from "@/lib/diagnostics";
import { contactHeader, recipient } from "@/lib/invitations";
import { useState } from "react";
import type { Guest } from "@/lib/wedding";
import { people, type Room } from "@/lib/floor";
export default function GuestExcel({
  guests,
  room,
  add,
  busy,
}: {
  guests: Guest[];
  room?: Room | null;
  add: (rows: Guest[]) => Promise<boolean>;
  busy: boolean;
}) {
  const [rows, preview] = useState<Guest[]>([]);
  const [message, tell] = useState("");
  const [working, wait] = useState(false);
  const [errors, report] = useState<string[]>([]);
  async function download(template: boolean) {
    wait(true);
    try {
      const { Workbook } = await import("exceljs");
      const wb = new Workbook(),
        ws = wb.addWorksheet("Gjesteliste", {
          views: [{ state: "frozen", ySplit: 1 }],
        });
      ws.columns = [
        "Navn",
        "Inviterte",
        "Kommer",
        "Status",
        "Hilsen",
        "Bord og plass",
        "Telefon",
        "E-post",
        "Gruppe",
      ].map((header, i) => ({
        header,
        width: [34, 15, 14, 20, 45, 46, 22, 34, 22][i],
      }));
      // Export each seat once, in table order, including pending guests when enabled.
      const household = new Map(
        people(guests, room?.includePending).map((person) => [
          person.id,
          person.house,
        ]),
      );
      const places = new Map<string, string[]>();
      for (const table of room?.items ?? []) {
        table.places.forEach((id, i) => {
          const owner = household.get(id);
          if (!owner) return;
          const positions = places.get(owner) ?? [];
          positions.push(table.label + " · " + (i + 1));
          places.set(owner, positions);
        });
      }
      if (!template)
        for (const g of guests)
          ws.addRow([
            g.guest_name,
            g.seats,
            g.attending,
            g.attending === null
              ? "Venter"
              : g.attending
                ? "Kommer"
                : "Kommer ikke",
            g.message || "",
            places.get(g.id)?.join(", ") || "",
            g.phone || "",
            g.email || "",
            g.circle || "",
          ]);
      ws.getRow(1).eachCell((cell) => {
        cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FF13213A" },
        };
      });
      ws.autoFilter = "A1:I1";
      const file = new Blob([await wb.xlsx.writeBuffer()], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const a = document.createElement("a");
      a.download = template ? "Gjestemal.xlsx" : "Gjesteliste.xlsx";
      a.href = URL.createObjectURL(file);
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    } catch {
      tell(issue("GUEST-004"));
    } finally {
      wait(false);
    }
  }
  async function read(file: File) {
    preview([]);
    report([]);
    tell("");
    wait(true);
    try {
      if (file.size > 3000000 || !file.name.toLowerCase().endsWith(".xlsx"))
        throw Error();
      const { Workbook } = await import("exceljs");
      const wb = new Workbook();
      await wb.xlsx.load(await file.arrayBuffer());
      const ws = wb.worksheets[0];
      if (!ws || ws.rowCount > 1001) throw Error();
      const headings = Array.from(
        { length: Math.min(ws.columnCount, 40) },
        (_, i) =>
          ws
            .getCell(1, i + 1)
            .text.trim()
            .toLowerCase(),
      );
      const col = (...options: string[]) =>
        headings.findIndex((x) => options.includes(x)) + 1;
      const name = headings.findIndex((x) => contactHeader(x) === 0) + 1,
        seats = col("inviterte", "antall", "seats"),
        attending = col("kommer", "attending"),
        phone = headings.findIndex((x) => contactHeader(x) === 1) + 1,
        email = headings.findIndex((x) => contactHeader(x) === 2) + 1,
        note = col("hilsen", "note"),
        group = col("gruppe", "bordgruppe", "group");
      if (!name) {
        tell("Mangler kolonnen Navn på første rad.");
        return;
      }
      const key = (x: string) =>
        x.trim().replace(/\s+/g, " ").toLocaleLowerCase("nb-NO");
      const seen = new Set(guests.map((g) => key(g.guest_name)));
      const used = new Set(
        guests
          .flatMap((g) => [recipient(g, "sms"), recipient(g, "email")])
          .filter(Boolean),
      );
      const result: Guest[] = [],
        warnings: string[] = [];
      ws.eachRow((row, index) => {
        if (index === 1) return;
        function val(i: number) {
          if (!i) return "";
          const cell = row.getCell(i);
          if (cell.hyperlink) return cell.text.trim();
          const v = cell.value;
          return v === null
            ? ""
            : typeof v === "number" || typeof v === "string"
              ? String(v).trim()
              : null;
        }
        const n = val(name),
          s = val(seats),
          a = val(attending),
          message = val(note);
        const rawPhone = val(phone),
          rawEmail = val(email),
          circle = val(group);
        const mobile = recipient({ phone: rawPhone || "" }, "sms"),
          mail = recipient({ email: rawEmail || "" }, "email");
        const count = s === "" ? 1 : Number(s),
          reply = a === "" ? null : Number(a);
        if (
          !n ||
          circle === null ||
          circle.length > 60 ||
          rawPhone === null ||
          rawEmail === null ||
          (rawPhone && !mobile) ||
          (rawEmail && !mail) ||
          n.length > 100 ||
          message === null ||
          message.length > 500 ||
          a === null ||
          !Number.isInteger(count) ||
          count < 1 ||
          count > 12 ||
          (reply !== null &&
            (!Number.isInteger(reply) || reply < 0 || reply > count))
        ) {
          warnings.push(
            "Rad " +
              index +
              " · Sjekk navn, antall og kontaktinfo. Bruk vanlig tekst og heltall.",
          );
          return;
        }
        if (
          used.has(mobile) ||
          used.has(mail) ||
          (!mobile && !mail && seen.has(key(n)))
        ) {
          warnings.push("Rad " + index + " · " + n + " finnes allerede.");
          return;
        }
        seen.add(key(n));
        if (mobile) used.add(mobile);
        if (mail) used.add(mail);
        result.push({
          guest_name: n,
          seats: count,
          attending: reply,
          note: message,
          phone: mobile,
          circle,
          email: mail,
          id: crypto.randomUUID(),
          token: crypto.randomUUID(),
        });
      });
      report(warnings);
      preview(result);
      tell(
        result.length +
          " nye invitasjoner · " +
          warnings.length +
          " rader hoppet over",
      );
    } catch {
      tell(
        "Bruk en .xlsx-fil på maks 3 MB med opptil 1 000 rader. Last ned malen for å se formatet.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <details className="panel">
      <summary className="font-semibold">
        Importer eller eksporter Excel
      </summary>
      <div className="mt-4 space-y-4">
        <div className="flex flex-wrap gap-4">
          <button
            className="secondary"
            disabled={working}
            onClick={() => download(true)}
          >
            Last ned mal
          </button>
          <button
            className="secondary"
            disabled={working}
            onClick={() => download(false)}
          >
            Eksporter gjesteliste
          </button>
        </div>
        <p className="text-sm">
          Én rad per husstand. Telefon og e-post er valgfrie. Importerte
          hilsener blir interne notater. Skriv navn, antall inviterte (1–12) og
          eventuelt antall som kommer. Tomt svar betyr «Ikke sendt». Bruk
          kolonnen Gruppe for å samle husstander. Like navn godtas med ulik
          kontaktinfo. Duplikater hoppes over.
        </p>
        <label>
          Velg Excel-fil
          <input
            type="file"
            accept=".xlsx"
            disabled={working || busy}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void read(f);
              e.target.value = "";
            }}
          />
        </label>
        <p role="status">{working ? "Behandler fil …" : message}</p>
        {errors.length > 0 && (
          <ul className="max-h-36 overflow-auto text-sm text-red-800">
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        )}
        {rows.length > 0 && (
          <>
            <ul className="max-h-44 overflow-auto">
              {rows.map((g) => (
                <li key={g.id}>
                  {g.guest_name} · {g.phone || "—"} · {g.email || "—"} ·{" "}
                  {g.circle || "Uten gruppe"} · {g.seats} invitert ·{" "}
                  {g.attending ?? "Venter"}
                </li>
              ))}
            </ul>
            <button
              disabled={busy || rows.length + guests.length > 1000}
              className="primary"
              onClick={async () => {
                if (await add(rows)) {
                  tell(rows.length + " invitasjoner lagt til.");
                  preview([]);
                  report([]);
                }
              }}
            >
              Importer {rows.length} invitasjoner
            </button>
            {rows.length + guests.length > 1000 && (
              <p>Maks 1 000 husstander per bryllup.</p>
            )}{" "}
            <button
              className="minor"
              onClick={() => {
                preview([]);
                report([]);
                tell("");
              }}
            >
              Avbryt
            </button>
          </>
        )}
      </div>
    </details>
  );
}
