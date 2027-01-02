import { useState } from "react";
import {
  fields,
  reviewRows,
  type Field,
  type SheetRow,
} from "@/lib/guestExcel";
import type { Guest } from "@/lib/wedding";

export default function GuestPreview({
  rows,
  guests,
  busy,
  change,
  save,
}: {
  rows: SheetRow[];
  guests: Guest[];
  busy: boolean;
  change: (rows: SheetRow[]) => void;
  save: (ready: Guest[], remaining: SheetRow[]) => Promise<void>;
}) {
  const [editing, edit] = useState<number | null>(null);
  const [recipients, setRecipients] = useState<Record<number, number>>({});
  const reviewed = reviewRows(rows, guests, recipients);
  const ready = reviewed.flatMap((item) => (item.guest ? [item.guest] : []));
  const remaining = reviewed
    .filter((item) => !item.guest)
    .flatMap((item) => item.group);
  const duplicates = reviewed.filter((item) => item.duplicate).length;
  const errors = reviewed.length - ready.length - duplicates;
  const people = ready.reduce((sum, g) => sum + g.seats, 0);
  const full = ready.length + guests.length > 1000;
  const [legacy] = useState(() => rows.some((row) => row.reply || row.note));
  const [onlyIssues, filter] = useState(false);
  return (
    <div className="space-y-3">
      <div
        className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm"
        role="status"
      >
        <strong className="text-emerald-900">
          {people} {people === 1 ? "gjest klar" : "gjester klare"} for import ·{" "}
          {ready.length} {ready.length === 1 ? "invitasjon" : "invitasjoner"}
        </strong>
        {duplicates > 0 && (
          <span className="text-amber-900">
            Mulige duplikater · {duplicates}
          </span>
        )}
        {errors > 0 && (
          <span className="text-red-800">Må rettes · {errors}</span>
        )}
        {remaining.length > 0 && (
          <button
            type="button"
            className="minor"
            onClick={() => filter(!onlyIssues)}
          >
            {onlyIssues ? "Vis alle" : "Vis bare rader med feil og duplikater"}
          </button>
        )}
      </div>
      {legacy && (
        <p className="text-sm">
          Svar fra arket blir lagret. Hilsener blir interne notater.
          Bordplassering importeres ikke.
        </p>
      )}
      <ul className="max-h-80 overflow-y-auto divide-y divide-stone-200 rounded-xl border border-stone-200">
        {reviewed.map(
          ({ row, group, options, contact, guest, errors, duplicate }) => {
            const open = editing === row.line;
            if (onlyIssues && remaining.length && guest && !open) return null;
            return (
              <li key={row.line} className="p-3 text-sm">
                <div className="flex items-center gap-3">
                  <span className="shrink-0 text-stone-500">
                    {row.number ? "Nr. " + row.number : "Rad " + row.line}
                  </span>
                  <div className="min-w-0 flex-1">
                    <strong>
                      {guest?.guest_name ||
                        row.label ||
                        contact.name ||
                        "Mangler navn"}
                    </strong>
                    <p className="text-stone-600">
                      {[
                        guest?.phone || contact.phone,
                        guest?.email || contact.email,
                        row.circle,
                        (row.number ? group.length : row.seats || 1) +
                          " invitert" +
                          ((row.number
                            ? group.length
                            : Number(row.seats || 1)) === 1
                            ? ""
                            : "e"),
                        row.reply && "Svar " + row.reply,
                        row.note,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    {row.number && (
                      <p>
                        {group.map((r) => r.name || "Mangler navn").join(" · ")}
                      </p>
                    )}
                    {options.length > 1 && (
                      <label>
                        Mottaker · kun valgt kontakt lagres
                        <select
                          disabled={busy}
                          value={recipients[row.line] || ""}
                          onChange={(e) =>
                            setRecipients({
                              ...recipients,
                              [row.line]: Number(e.target.value),
                            })
                          }
                        >
                          <option value="">Velg mottaker</option>
                          {options.map((r) => (
                            <option key={r.line} value={r.line}>
                              {r.name} · {r.phone} {r.email}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    {row.number && (
                      <label className="mt-2">
                        Navn på invitasjonen
                        <input
                          disabled={busy}
                          maxLength={100}
                          value={group.find((r) => r.label)?.label || ""}
                          placeholder={contact.name}
                          onChange={(e) =>
                            change(
                              rows.map((r) =>
                                group.includes(r)
                                  ? {
                                      ...r,
                                      label: r === row ? e.target.value : "",
                                    }
                                  : r,
                              ),
                            )
                          }
                        />
                      </label>
                    )}

                    {Object.entries(errors).map(([key, error]) => (
                      <p
                        className={
                          duplicate ? "text-amber-900" : "text-red-800"
                        }
                        key={key}
                      >
                        {fields[key as Field]} · {error}
                      </p>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    aria-expanded={open}
                    className="minor"
                    onClick={() => edit(open ? null : row.line)}
                  >
                    {open ? "Ferdig" : "Endre"}
                  </button>
                </div>
                {open &&
                  group.map((row) => (
                    <div
                      key={row.line}
                      className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
                    >
                      <strong>Rad {row.line}</strong>
                      {(Object.keys(fields) as Field[]).map((key) => {
                        if ((key === "reply" || key === "note") && !legacy)
                          return null;
                        return (
                          <label key={key}>
                            {fields[key]}
                            <input
                              disabled={busy}
                              value={row[key]}
                              placeholder={key === "seats" ? "1" : undefined}
                              aria-invalid={!!errors[key]}
                              onChange={(e) =>
                                change(
                                  rows.map((item) =>
                                    item === row
                                      ? { ...row, [key]: e.target.value }
                                      : item,
                                  ),
                                )
                              }
                            />
                            {errors[key] && (
                              <span className="text-sm text-red-800">
                                {errors[key]}
                              </span>
                            )}
                          </label>
                        );
                      })}
                      <button
                        type="button"
                        className="minor justify-self-start"
                        disabled={busy}
                        onClick={() => {
                          edit(null);
                          change(rows.filter((item) => item !== row));
                        }}
                      >
                        Fjern rad fra importen
                      </button>
                    </div>
                  ))}
              </li>
            );
          },
        )}
      </ul>
      {remaining.length > 0 && (
        <p className="text-sm">
          Rader med feil eller duplikater blir igjen her. Du kan rette dem etter
          import.
        </p>
      )}
      {full && (
        <p role="alert">
          Maks 1 000 husstander. Du har plass til {1000 - guests.length} til.
        </p>
      )}
      <div className="flex flex-wrap items-center gap-4">
        <button
          type="button"
          disabled={busy || full || !ready.length}
          className="primary"
          onClick={() =>
            save(
              ready.map((g) => ({
                ...g,
                id: crypto.randomUUID(),
                token: crypto.randomUUID(),
              })),
              remaining,
            )
          }
        >
          Importer {people} {people === 1 ? "gjest" : "gjester"}
        </button>
        <button
          type="button"
          disabled={busy}
          className="minor"
          onClick={() => change([])}
        >
          Avbryt
        </button>
      </div>
    </div>
  );
}
