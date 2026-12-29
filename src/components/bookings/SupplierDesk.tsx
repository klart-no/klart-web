"use client";
import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import Onboarding, { type Summary } from "./Onboarding";
import { Metrics } from "./Metrics";
import { Threads } from "./Inbox";
import { useInbox } from "./useInbox";
import { reserved, unread, type Thread } from "./model";
const Market = dynamic(() => import("../market/Supplier"));
const sections = [
  "Oversikt",
  "Min profil",
  "Forespørsler",
  "Ledige oppdrag",
  "Mine tilbud",
  "Bookinger",
  "Kalender",
  "Meldinger",
  "Anmeldelser",
  "Statistikk",
  "Innstillinger",
] as const;
type Section = (typeof sections)[number];

function visible(page: Section, r: Thread) {
  switch (page) {
    case "Oversikt":
      return (
        unread(r) ||
        r.stage === "requested" ||
        r.stage === "inquiry" ||
        (r.stage === "cancel_pending" && !r.myCancellation)
      );
    case "Forespørsler":
      return r.stage === "inquiry" || r.stage === "requested";
    case "Mine tilbud":
      return !!r.proposal;
    case "Bookinger":
      return reserved(r) || r.stage === "cancelled";
    case "Meldinger":
      return true;
    case "Anmeldelser":
      return r.events.some((e) => e.action === "review");
    default:
      return false;
  }
}
export default function SupplierDesk({
  children,
  summary,
  calendar,
  opportunities,
}: {
  children: ReactNode;
  summary: Summary;
  calendar: ReactNode;
  opportunities: number;
}) {
  const router = useRouter();
  const [page, setPage] = useState<Section>("Oversikt");
  const { rows, refresh, loaded, error, email, preference } = useInbox(true);
  function select(next: Section) {
    setPage(next);
    if (next === "Kalender") router.refresh();
  }
  const list = rows.filter((r) => visible(page, r));
  const count = rows.filter(unread).length;
  return (
    <div className="grid items-start gap-5 md:grid-cols-[13rem_minmax(0,1fr)]">
      <nav
        aria-label="Min bedrift"
        className="rounded-2xl bg-white p-2 shadow-sm"
      >
        <label className="md:hidden">
          Min bedrift {count > 0 && " · " + count + " nye"}
          <select
            value={page}
            onChange={(e) => select(e.target.value as Section)}
          >
            {sections.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <div className="hidden md:grid">
          {sections.map((s) => (
            <button
              key={s}
              aria-current={page === s ? "page" : undefined}
              onClick={() => select(s)}
              className={
                "rounded-xl px-4 py-3 text-left " +
                (page === s ? "bg-navy-900 text-white" : "hover:bg-stone-50")
              }
            >
              {s}
              {s === "Meldinger" && count > 0 ? " · " + count : ""}
            </button>
          ))}
        </div>
      </nav>
      <section className="min-w-0 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-3xl">{page}</h2>
          <button className="minor" onClick={() => location.reload()}>
            Oppdater siden
          </button>
        </div>
        <p className="text-sm text-stone-600">
          Privat test · Varsler i innboksen. Ingen bindende avtaler eller
          betaling.
        </p>
        {page === "Oversikt" && (
          <Onboarding summary={summary} open={() => select("Min profil")} />
        )}
        {error && <p role="alert">{error}</p>}
        {(page === "Oversikt" || page === "Statistikk") && loaded && (
          <Metrics rows={rows} />
        )}
        {page === "Oversikt" && (
          <>
            <div className="flex flex-wrap gap-2">
              <button
                className="primary"
                onClick={() => select("Ledige oppdrag")}
              >
                Ledige oppdrag · {opportunities}
              </button>
              <button
                className="secondary"
                onClick={() => select("Min profil")}
              >
                Administrer profil
              </button>
            </div>
            <h3 className="text-xl">Nytt og til oppfølging</h3>
          </>
        )}
        {page === "Min profil" && children}
        {page === "Kalender" && calendar}
        {page === "Statistikk" && (
          <p>
            {rows.length} samtaler · Summene viser testbookinger, inkludert åpne
            avbestillinger. Ingen inntekt er registrert.
          </p>
        )}
        {page === "Innstillinger" && (
          <label className="panel flex items-center gap-3">
            <input
              type="checkbox"
              checked={email}
              disabled={!loaded}
              onChange={(e) => preference(e.target.checked)}
            />
            Jeg ønsker e-post om forespørsler, meldinger og bookinger når
            varsling er aktivert.
          </label>
        )}
        {page === "Anmeldelser" && (
          <p>Private vurderinger fra brudepar etter bryllupsdatoen.</p>
        )}
        {[
          "Oversikt",
          "Forespørsler",
          "Mine tilbud",
          "Bookinger",
          "Meldinger",
          "Anmeldelser",
        ].includes(page) &&
          loaded && <Threads rows={list} seller refresh={refresh} />}
        {(page === "Ledige oppdrag" || page === "Mine tilbud") && (
          <Market key={page} initiallySent={page === "Mine tilbud"} />
        )}
      </section>
    </div>
  );
}
