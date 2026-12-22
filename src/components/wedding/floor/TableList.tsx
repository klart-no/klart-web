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
  const tables = room.items.filter((t) => t.places.length);
  if (!tables.length) return null;
  return (
    <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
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
  );
}
