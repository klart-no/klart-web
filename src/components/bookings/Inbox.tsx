"use client";
import { Link } from "@/i18n/navigation";
import BookingCard from "./BookingCard";
import { unread, type Thread } from "./model";
import { useInbox } from "./useInbox";
export function Threads({
  rows,
  seller,
  refresh,
}: {
  rows: Thread[];
  seller: boolean;
  refresh: () => Promise<void>;
}) {
  return (
    <div className="grid min-w-0 gap-3">
      {!rows.length && (
        <p className="py-3 text-stone-600">Her er det tomt foreløpig.</p>
      )}
      {rows.map((row) => (
        <BookingCard key={row.id} row={row} seller={seller} refresh={refresh} />
      ))}
    </div>
  );
}
export function CoupleInbox({ compact = false }: { compact?: boolean }) {
  const { rows, error, refresh, loaded, email, preference } = useInbox(false);
  const n = rows.filter(unread).length;
  if (compact)
    return n ? (
      <Link className="panel block" href="/mitt-bryllup?vis=booking#plan-13">
        Nytt fra leverandører · {n} samtaler →
      </Link>
    ) : null;
  return (
    <section className="panel mb-5 space-y-3">
      <h2 className="text-2xl">Forespørsler og bookinger</h2>
      <p>
        Test · Ingen bindende avtale eller betaling. Du får svar her. Åpne en
        samtale for å svare.
      </p>
      {error && <p role="alert">{error}</p>}
      {loaded && <Threads rows={rows} seller={false} refresh={refresh} />}
      {loaded && (
        <details>
          <summary className="cursor-pointer">Varsler</summary>
          <label className="flex items-center gap-3">
            <input
              type="checkbox"
              checked={email}
              onChange={(e) => preference(e.target.checked)}
            />
            Jeg ønsker e-post om forespørsler, meldinger og bookinger når
            varsling er aktivert.
          </label>
        </details>
      )}
      <button className="minor" onClick={refresh}>
        Oppdater innboks
      </button>
    </section>
  );
}
