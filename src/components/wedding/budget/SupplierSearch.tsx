/** Look up profiles for manual quote entry. Demo results come from the example directory. */
import { issue } from "@/lib/diagnostics";
import { services, type Service } from "@/components/market/shared";
import { useSaved } from "@/components/venues/Saved";
import { getAllDjs } from "@/lib/djs";
import { formatDate, formatNok as nok } from "@/lib/format";
import { getAllRentalItems } from "@/lib/rentals";
import { getAllPhotographers } from "@/lib/photographers";
import { createClient } from "@/lib/supabase/client";
import { getAllVenues } from "@/lib/venues";
import { useState } from "react";

import type { BudgetModel, BudgetProps, SupplierCandidate } from "./useBudget";
type Props = Pick<BudgetProps, "demo" | "w" | "market" | "requests"> &
  Pick<
    BudgetModel,
    "setNotice" | "guestCount" | "openEditor" | "forecast" | "add"
  >;
export default function SupplierSearch({
  demo,
  w,
  market,
  requests,
  setNotice,
  guestCount,
  openEditor,
  forecast,
  add,
}: Props) {
  const [matches, list] = useState<SupplierCandidate[]>([]);

  const { ids } = useSaved();
  async function find(kind: string) {
    list([]);
    setNotice("Henter leverandører …");
    if (demo) {
      if (kind === "rental") {
        list(
          getAllRentalItems()
            .slice(0, 12)
            .map((item) => ({
              kind,
              name: item.name,
              source: "Eksempelprodukt",
              notes: "Eksempelpris " + nok(item.price),
            })),
        );
        setNotice("Demo · eksempelprodukter og priser");
        return;
      }
      const items =
        kind === "venue"
          ? getAllVenues()
          : kind === "dj"
            ? getAllDjs()
            : getAllPhotographers();
      list(
        items
          .filter((x) => !x.bookedDates.includes(w.event_date))
          .slice(0, 12)
          .map((x) => ({
            name: x.name,
            source: "Eksempelprofil",
            kind,
            notes: "Eksempelpris " + nok(x.priceMin) + " – " + nok(x.priceMax),
          })),
      );
      setNotice("Demo · fiktive profiler og priser");
      return;
    }
    try {
      const { data, error } = await createClient().rpc("search_listings", {
        p_kind: kind,
        p_region: w.region || null,
        p_date: w.event_date || null,
        p_guests: kind === "venue" ? guestCount || null : null,
      });
      if (error) throw error;
      const found: SupplierCandidate[] = data
        .filter((x: { owner_user_id?: string }) => x.owner_user_id)
        .map((x: { name: string; contact_email?: string }) => ({
          kind,
          name: x.name,
          email: x.contact_email || "",
          source: "NordicOccasions",
        }));
      list(found);
      setNotice(
        found.length
          ? "Bekreft pris og ledighet med leverandøren."
          : "Ingen registrerte treff. Legg til en leverandør selv.",
      );
    } catch {
      setNotice(issue("SUP-003"));
    }
  }

  return (
    <>
      <section className="panel space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm">
            {w.region || "Alle regioner"} · {formatDate(w.event_date)} ·{" "}
            {forecast} gjester
          </p>
          <button
            className="secondary"
            onClick={() => openEditor({ mode: "quote", index: -1 })}
          >
            + Legg til egen leverandør
          </button>
        </div>
        {market && (
          <section className="rounded-2xl bg-navy-900 p-6 text-white space-y-4">
            <h2 className="text-3xl">Motta tilbud</h2>
            <p>
              Én forespørsel gir opptil fem private tilbud. Velg tjeneste for å
              starte.
            </p>
            <div className="flex flex-wrap gap-3">
              {(Object.keys(services) as Service[]).map((k) => (
                <button
                  key={k}
                  className="rounded-xl bg-gold-100 px-5 py-3 text-navy-950 font-semibold"
                  onClick={() => market(k)}
                >
                  {services[k]}
                  {requests[k] !== undefined
                    ? requests[k]
                      ? " · Se tilbud"
                      : " · Se forespørsel"
                    : ""}{" "}
                  →
                </button>
              ))}
            </div>
          </section>
        )}
        <h2 className="text-2xl">Finn selv</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {(Object.keys(services) as Service[]).map((k) => (
            <section key={k} className="space-y-3 rounded-2xl bg-stone-50 p-4">
              <h3 className="text-2xl">{services[k]}</h3>
              <button className="minor block" onClick={() => find(k)}>
                Vis treff her
              </button>
              <a
                className="minor block"
                target="_blank"
                rel="noreferrer"
                href={
                  {
                    dj: "/dj",
                    rental: "/utstyr/utleiere",
                    photographer: "/fotograf",
                    venue: "/selskapslokaler",
                  }[k] +
                  "?" +
                  new URLSearchParams({
                    region: w.region || "",
                    date: w.event_date,
                  })
                }
              >
                Utforsk profiler ↗
              </a>
              <button
                className="minor block"
                onClick={() => add({ name: "", kind: k })}
              >
                Legg til selv
              </button>
            </section>
          ))}
        </div>
        {getAllVenues()
          .filter((v) => ids?.includes(v.slug))
          .map((v) => (
            <button
              key={v.slug}
              className="minor block"
              onClick={() =>
                add({
                  name: v.name,
                  kind: "venue",
                  source: "Lagret eksempelprofil",
                })
              }
            >
              + {v.name} · lagret eksempelprofil
            </button>
          ))}
        {matches.map((m, i) => (
          <button className="minor block" key={i} onClick={() => add(m)}>
            + {m.name} · {m.notes || m.source}
          </button>
        ))}
      </section>
    </>
  );
}
