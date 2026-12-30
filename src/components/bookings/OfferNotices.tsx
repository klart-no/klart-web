import { useEffect, useState } from "react";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
type Notice = {
  bid: string;
  day: string;
  accepted: boolean;
  message: string;
  seen: boolean;
};
export default function OfferNotices({ history }: { history: boolean }) {
  const [rows, set] = useState<Notice[]>([]);
  const [error, fail] = useState(false);
  useEffect(() => {
    let active = true;
    async function refresh() {
      if (document.hidden) return;
      const query = createClient()
        .from("no_offer_notices")
        .select("bid,day,accepted,message,seen,created_at")
        .order("created_at", { ascending: false });
      const { data, error } = await (
        history ? query : query.eq("seen", false)
      ).limit(100);
      if (active) {
        fail(!!error);
        if (data) set(data);
      }
    }
    void refresh();
    const timer = setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [history]);
  if (error)
    return (
      <p role="alert">
        Kunne ikke hente svar på tilbud. Prøv å oppdatere siden.
      </p>
    );
  if (!rows.length) return null;
  return (
    <section className="space-y-2">
      <h3 className="text-xl">Svar på tilbud</h3>
      {rows.map((row) => (
        <article
          key={row.bid}
          className={
            "rounded-xl p-4 text-sm " +
            (row.accepted ? "bg-emerald-50" : "bg-stone-100")
          }
        >
          <strong>
            {formatDate(row.day)} · {row.message}
          </strong>
          {!row.seen && (
            <button
              className="minor ml-3"
              onClick={async () => {
                const { error } = await createClient()
                  .from("no_offer_notices")
                  .update({ seen: true })
                  .eq("bid", row.bid);
                if (error) fail(true);
                else
                  set((old) =>
                    history
                      ? old.map((v) =>
                          v.bid === row.bid ? { ...v, seen: true } : v,
                        )
                      : old.filter((v) => v.bid !== row.bid),
                  );
              }}
            >
              Merk som lest
            </button>
          )}
        </article>
      ))}
    </section>
  );
}
