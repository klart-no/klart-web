import { useRef, useState } from "react";
import {
  alignContacts,
  clipboardRows,
  headers,
  type Contact,
} from "@/lib/invitations";

export const blank = (): Contact => ["", "", ""];
export default function ContactGrid({
  cells,
  update,
  errors,
  busy,
  loading,
}: {
  cells: Contact[];
  update: (rows: Contact[]) => void;
  errors: string[];
  busy: boolean;
  loading: boolean;
}) {
  const [notice, tell] = useState("");
  const table = useRef<HTMLTableElement>(null);
  function fill(input: string[][], row: number, col: number) {
    const data = alignContacts(input, col);
    if (data.length + row > 1000)
      throw Error("Det er plass til 1 000 rader. Del opp listen.");
    const next: Contact[] = Array.from(
      { length: Math.max(cells.length, row + data.length) },
      (_, i) => (cells[i] ? ([...cells[i]] as Contact) : blank()),
    );
    let overwrite = false;
    data.forEach((line, i) =>
      line.forEach((value, j) => {
        if (next[row + i][col + j] && next[row + i][col + j] !== value)
          overwrite = true;
        next[row + i][col + j] = value;
      }),
    );
    if (overwrite && !confirm("Erstatte utfylte celler i dette området?"))
      return;
    update(next);
    tell(
      data.filter((r) => r.some(Boolean)).length +
        " rader fylt ut. Kontroller listen før du legger til gjestene.",
    );
  }
  function append() {
    update([...cells, blank()]);
    requestAnimationFrame(() =>
      table.current
        ?.querySelector<HTMLInputElement>("tbody tr:last-child input")
        ?.focus(),
    );
  }
  return (
    <div className="grid min-w-0 gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-sm">
          Kopier fra Excel og lim inn i første celle med Ctrl+V eller ⌘V. Ta
          gjerne med overskrifter. Telefon eller e-post er nok.
        </p>
      </div>
      <p className="text-xs text-stone-600">
        Én person per rad. Bruk Excel-importen ovenfor for husstander, antall og
        tidligere svar.
      </p>
      {(notice || loading) && (
        <p role="status" className="text-sm">
          {loading ? "Leser Excel …" : notice}
        </p>
      )}
      <div className="max-h-[26rem] overflow-auto rounded-xl border border-stone-200">
        <table
          ref={table}
          className="w-full min-w-[590px] table-fixed text-left text-sm"
        >
          <thead className="sticky top-0 z-10 bg-navy-900 text-white">
            <tr>
              <th className="w-10 p-2 text-center">#</th>
              {headers.map((h, i) => (
                <th className={i === 1 ? "w-[26%] p-3" : "p-3"} key={h}>
                  {h}
                </th>
              ))}
              <th className="w-10">
                <span className="sr-only">Fjern</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {cells.map((line, i) => (
              <tr
                key={i}
                className={
                  "border-b border-stone-100 " +
                  (errors[i] ? "bg-amber-50" : "")
                }
              >
                <th className="text-center font-normal text-stone-500">
                  {i + 1}
                </th>
                {line.map((value, j) => (
                  <td key={j} className="p-1 align-top">
                    <input
                      aria-label={headers[j] + " rad " + (i + 1)}
                      disabled={busy || loading}
                      autoComplete="off"
                      inputMode={j === 1 ? "tel" : j === 2 ? "email" : "text"}
                      style={{ margin: 0, fontSize: 15, padding: "10px 8px" }}
                      value={value}
                      placeholder={
                        i
                          ? ""
                          : ["Kari Nordmann", "900 00 001", "kari@example.no"][
                              j
                            ]
                      }
                      onChange={(e) => {
                        const next = cells.slice();
                        next[i] = [...line];
                        next[i][j] = e.target.value;
                        update(next);
                        tell("");
                      }}
                      onPaste={(e) => {
                        const raw = e.clipboardData.getData("text/plain");
                        if (
                          !/[\n\t;]/.test(raw) &&
                          !(j === 0 && raw.includes(",") && /[@0-9]/.test(raw))
                        )
                          return;
                        e.preventDefault();
                        try {
                          fill(clipboardRows(raw), i, j);
                        } catch (err) {
                          tell((err as Error).message);
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          if (i === cells.length - 1 && cells.length < 1000)
                            append();
                          else
                            table.current?.rows[i + 2]?.cells[j + 1]
                              ?.querySelector("input")
                              ?.focus();
                        }
                      }}
                    />
                    {!j && errors[i] && (
                      <small className="block px-1 py-1 text-red-800">
                        {errors[i]}
                      </small>
                    )}
                  </td>
                ))}
                <td>
                  <button
                    className="p-2 text-lg"
                    aria-label={"Fjern rad " + (i + 1)}
                    disabled={busy || loading}
                    onClick={() => {
                      update(
                        cells.length === 1
                          ? [blank()]
                          : cells.filter((_, idx) => idx !== i),
                      );
                      tell("");
                    }}
                  >
                    ×
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex justify-between">
        <button
          className="minor"
          disabled={loading || busy || cells.length >= 1000}
          onClick={append}
        >
          + Ny rad
        </button>
        <button
          className="minor"
          disabled={loading || busy}
          onClick={() => {
            if (confirm("Tømme skjemaet? Lagrede gjester beholdes.")) {
              update(Array.from({ length: 3 }, blank));
              tell("");
            }
          }}
        >
          Tøm skjema
        </button>
      </div>
      {errors.length > 0 && (
        <p role="alert">
          {errors.filter(Boolean).length} rader må rettes.{" "}
          <button
            className="minor"
            onClick={() =>
              table.current?.rows[
                errors.findIndex(Boolean) + 1
              ]?.scrollIntoView({ block: "center" })
            }
          >
            Se første feil
          </button>
        </p>
      )}
    </div>
  );
}
