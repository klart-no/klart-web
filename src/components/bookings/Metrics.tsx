import { formatNok } from "@/lib/format";
import { reserved, unread, type Thread } from "./model";
export function Metrics({ rows }: { rows: Thread[] }) {
  const bookings = rows.filter(reserved);
  const value = bookings.reduce((sum, r) => sum + (r.agreement?.price || 0), 0);
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {[
        ["Nye samtaler", rows.filter(unread).length],
        ["Tilbud gitt", rows.filter((r) => r.proposal).length],
        ["Bookinger", bookings.length],
        ["Bookingverdi", formatNok(value)],
      ].map(([label, v]) => (
        <div
          key={label}
          className="rounded-2xl border border-stone-200 bg-white p-4"
        >
          <dt className="text-sm text-stone-600">{label}</dt>
          <dd className="mt-1 break-words text-xl font-semibold">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
