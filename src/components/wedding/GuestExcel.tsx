/** Read guest spreadsheets for review before import and export the current guest list with seating. */
import { issue } from "@/lib/diagnostics";
import { readSheet, setupTemplate, type SheetRow } from "@/lib/guestExcel";
import TemplateGuide from "./guests/TemplateGuide";
import GuestPreview from "./guests/GuestPreview";
import { useId, useState } from "react";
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
  add: (rows: Guest[], partial: boolean) => Promise<boolean>;
  busy: boolean;
}) {
  const guideId = useId();
  const [showGuide, setShowGuide] = useState(false);
  const [rows, preview] = useState<SheetRow[]>([]);
  const [message, tell] = useState("");
  const [working, wait] = useState(false);

  async function download(template: boolean) {
    wait(true);
    try {
      const { Workbook } = await import("exceljs");
      const wb = new Workbook(),
        ws = wb.addWorksheet("Gjesteliste", {
          views: [{ state: "frozen", ySplit: 1 }],
        });
      if (template) setupTemplate(ws);
      else {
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
          "Invitasjonsnr.",
          "Navn på invitasjonen",
        ].map((header, i) => ({
          header,
          width: [34, 15, 14, 20, 45, 46, 22, 34, 22, 20, 35][i],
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
        for (const g of guests) {
          const numbered =
            !!g.invitation_no &&
            g.members?.length === g.seats &&
            g.members.every((m) => m.name.trim());
          const rows = numbered
            ? g.members!.map((m) => m.name)
            : [g.guest_name];
          rows.forEach((name, i) => {
            const reply =
              g.attending === null
                ? null
                : numbered
                  ? Number(i < g.attending)
                  : g.attending;
            ws.addRow([
              name,
              numbered ? 1 : g.seats,
              reply,
              reply === null ? "Venter" : reply ? "Kommer" : "Kommer ikke",
              i ? "" : g.message || "",
              i ? "" : places.get(g.id)?.join(", ") || "",
              i ? "" : g.phone || "",
              i ? "" : g.email || "",
              g.circle || "",
              numbered ? g.invitation_no : "",
              numbered ? g.guest_name : "",
            ]);
          });
        }
        ws.autoFilter = "A1:K1";
      }
      ws.getRow(1).eachCell((cell) => {
        cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FF13213A" },
        };
      });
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
    tell("");
    if (!file.name.toLowerCase().endsWith(".xlsx"))
      return tell("Lagre filen som Excel-arbeidsbok (.xlsx).");
    if (file.size > 3000000)
      return tell("Filen er for stor. Velg en fil på maks 3 MB.");
    wait(true);
    try {
      const { Workbook } = await import("exceljs");
      const wb = new Workbook();
      await wb.xlsx.load(await file.arrayBuffer());
      const ws = wb.worksheets[0];
      if (!ws) return tell("Filen mangler et regneark.");
      try {
        const data = readSheet(ws);
        if (!data.length)
          tell(
            "Ingen gjester funnet. Fyll inn navn under overskriften Navn på første ark.",
          );
        preview(data);
      } catch (error) {
        tell(
          error instanceof Error
            ? error.message
            : "Sjekk kolonnene i første ark.",
        );
      }
    } catch {
      tell(
        "Kunne ikke åpne filen. Lagre en ny kopi som .xlsx uten passord og prøv igjen.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <details className="panel">
      <summary className="font-semibold cursor-pointer">
        Importer eller eksporter Excel
      </summary>
      <div className="mt-4 space-y-4">
        <p className="text-sm">
          Bare navn er påkrevd. Dere kan sjekke og rette listen før import.
        </p>
        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            className="secondary"
            disabled={working}
            onClick={() => download(true)}
          >
            Last ned mal
          </button>
          <button
            type="button"
            className="minor inline-flex items-center gap-2 py-2"
            aria-expanded={showGuide}
            aria-controls={guideId}
            onClick={() => setShowGuide((open) => !open)}
          >
            <svg
              aria-hidden="true"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
            >
              <circle cx="12" cy="12" r="10" />
              <path d="M12 11v5M12 7.5v.2" />
            </svg>
            {showGuide ? "Skjul veiledningen" : "Slik fyller dere ut malen"}
          </button>
          <button
            type="button"
            className="minor"
            disabled={working}
            onClick={() => download(false)}
          >
            Eksporter gjesteliste
          </button>
        </div>
        <div id={guideId} hidden={!showGuide}>
          <TemplateGuide />
        </div>
        <label>
          Velg Excel-fil (.xlsx)
          <input
            type="file"
            accept=".xlsx"
            disabled={working || busy}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void read(file);
              e.target.value = "";
            }}
          />
        </label>
        <p role="status">{working ? "Behandler fil …" : message}</p>
        {rows.length > 0 && (
          <GuestPreview
            rows={rows}
            guests={guests}
            busy={busy || working}
            change={(next) => {
              preview(next);
              tell("");
            }}
            save={async (ready, remaining) => {
              if (!(await add(ready, remaining.length > 0))) {
                tell(
                  "Kunne ikke lagre gjestene. Sjekk gjestelisten før du prøver igjen.",
                );
                return;
              }
              preview(remaining);
              tell(
                ready.length === 1
                  ? "Én husstand lagt til."
                  : ready.length + " husstander lagt til.",
              );
            }}
          />
        )}
      </div>
    </details>
  );
}
