import { useState } from "react";
import type { Room } from "@/lib/floor";

// Seat list per table under the drawing. Also what gets printed.
export default function TableList({
  room,
  names,
  waiting,
}: {
  room: Room;
  names: Map<string, string>;
  waiting: Set<string>;
}) {
  const [expanded, toggle] = useState(false);
  const tables = room.items.filter((t) => t.places.length);
  if (!tables.length) return null;
  return (
    <>
      <button
        className="secondary mt-3 w-full xl:hidden print:hidden"
        aria-expanded={expanded}
        aria-controls="seat-list"
        onClick={() => toggle(!expanded)}
      >
        {expanded ? "Skjul" : "Vis"} bordliste ({tables.length} bord)
      </button>
      <div
        id="seat-list"
        className={
          "mt-3 gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3 xl:grid print:grid " +
          (expanded ? "grid" : "hidden")
        }
      >
        {tables.map((t) => {
          const taken = t.places.filter((s) => names.has(s)).length;
          return (
            <div
              className="rounded-xl bg-white p-4 break-inside-avoid"
              key={t.id}
            >
              <p className="flex justify-between gap-2">
                <strong>{t.label}</strong>
                <span className="text-stone-500">
                  {taken}/{t.places.length}
                </span>
              </p>
              {t.places.map((p, i) => (
                <p key={i}>
                  {i + 1}. {names.get(p) || "Ledig"}
                  {waiting.has(p) && (
                    <span className="text-amber-800"> (venter på svar)</span>
                  )}
                </p>
              ))}
            </div>
          );
        })}
      </div>
    </>
  );
}
