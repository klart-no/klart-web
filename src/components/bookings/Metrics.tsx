import { formatNok } from "@/lib/format";
import { reserved, type Thread } from "./model";
import type { Section } from "./DeskNavigation";
export function Metrics({
  rows,
  opportunities,
  sent,
  select,
}: {
  rows: Thread[];
  opportunities: number | null;
  sent: number | null;
  select: (section: Section) => void;
}) {
  const bookings = rows.filter(reserved);
  const value = bookings.reduce((sum, r) => sum + (r.agreement?.price || 0), 0);
  const cards: [string, number | string | null, Section][] = [
    ["Ledige oppdrag", opportunities, "Ledige oppdrag"],
    ["Tilbud på oppdrag", sent, "Mine tilbud"],
    ["Bookinger", bookings.length, "Bookinger"],
    ["Bookingverdi", formatNok(value), "Statistikk"],
  ];
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {cards.map(([label, v, page]) => (
        <button
          type="button"
          key={label}
          onClick={() => select(page)}
          className="rounded-2xl border border-stone-200 bg-white p-4 text-left transition hover:border-gold-500 hover:shadow-sm"
        >
          <span className="text-sm text-stone-600">{label} →</span>
          <span className="mt-1 block break-words text-xl font-semibold">
            {v ?? "Ukjent"}
          </span>
        </button>
      ))}
    </div>
  );
}
