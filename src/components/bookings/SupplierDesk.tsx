"use client";
import { useState, type ReactNode } from "react";
import { today } from "@/lib/wedding";
import { formatDate } from "@/lib/format";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import OfferNotices from "./OfferNotices";
import Onboarding, { type Summary } from "./Onboarding";
import { Metrics } from "./Metrics";
import { Threads } from "./Inbox";
import { useInbox } from "./useInbox";
import {
  needsReply,
  needsAttention,
  upcomingBookings,
  reserved,
  unread,
  type Thread,
} from "./model";
const Market = dynamic(() => import("../market/Supplier"));
import DeskNavigation, { type Section } from "./DeskNavigation";
function visible(page: Section, r: Thread) {
  switch (page) {
    case "Oversikt":
      return needsAttention(r);
    case "Forespørsler":
      return needsReply(r);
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
  approvals,
  children,
  summary,
  calendar,
  opportunities,
  sent,
}: {
  approvals: { name: string; href: string; date: string }[];
  children: ReactNode;
  summary: Summary;
  calendar: ReactNode;
  opportunities: number | null;
  sent: number | null;
}) {
  const router = useRouter();
  const [revision, update] = useState(0);
  const [page, setPage] = useState<Section>("Oversikt");
  const { rows, refresh, loaded, error, email, preference } = useInbox(true);
  function select(next: Section) {
    setPage(next);
    if (next === "Kalender" || next === "Oversikt" || next === "Statistikk")
      router.refresh();
  }
  const list = rows.filter((r) => visible(page, r));
  const count = rows.filter(unread).length;
  const published = summary.statuses.includes("published");
  const nextBooking = upcomingBookings(rows, today())[0];
  const active = published || rows.length > 0;
  return (
    <div className="grid items-start gap-5 md:grid-cols-[13rem_minmax(0,1fr)]">
      <DeskNavigation
        active={active}
        page={page}
        select={select}
        unread={count}
      />
      <section className="min-w-0 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-3xl">{page}</h2>
          <button
            className="minor"
            onClick={() => {
              router.refresh();
              update((n) => n + 1);
              void refresh();
            }}
          >
            Oppdater
          </button>
        </div>
        <p className="text-sm text-stone-600">
          Testmodus · Ingen betaling eller bindende avtaler.
        </p>
        {(page === "Oversikt" || page === "Mine tilbud") && (
          <OfferNotices key={page} history={page === "Mine tilbud"} />
        )}
        {page === "Oversikt" && (
          <>
            {approvals.map((item) => (
              <article
                key={item.href}
                className="rounded-2xl bg-emerald-50 p-5 text-emerald-950"
              >
                <h3 className="text-xl">Profilen din er godkjent</h3>
                <p className="my-2">
                  {item.name} ble publisert{" "}
                  {new Date(item.date).toLocaleDateString("nb-NO", {
                    timeZone: "Europe/Oslo",
                  })}
                  .
                </p>
                <div className="flex flex-wrap gap-4 text-sm font-medium underline">
                  <a href={item.href}>Se publisert profil</a>
                  <button onClick={() => select("Kalender")}>
                    Oppdater kalenderen
                  </button>
                </div>
              </article>
            ))}
            <Onboarding summary={summary} open={() => select("Min profil")} />
          </>
        )}
        {error && <p role="alert">{error}</p>}
        {((page === "Oversikt" && active) || page === "Statistikk") &&
          loaded && (
            <Metrics
              overview={page === "Oversikt"}
              rows={rows}
              opportunities={opportunities}
              sent={sent}
              select={select}
            />
          )}
        {page === "Oversikt" && loaded && active && (
          <>
            {!list.length && !nextBooking && opportunities === 0 && (
              <div className="panel flex flex-wrap items-center justify-between gap-3">
                <p>Ingen oppdrag å følge opp nå.</p>
                <button
                  className="secondary"
                  onClick={() => select("Kalender")}
                >
                  Sjekk ledige datoer
                </button>
              </div>
            )}
            {list.length > 0 && (
              <section className="space-y-3">
                <h3 className="text-xl">Til oppfølging · {list.length}</h3>
                <Threads rows={list} seller refresh={refresh} />
              </section>
            )}
            {nextBooking && (
              <div className="panel flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-xl">Neste booking</h3>
                  <p className="break-words">
                    {formatDate(nextBooking.day)}
                    {nextBooking.agreement?.start &&
                      " kl. " + nextBooking.agreement.start}{" "}
                    · {nextBooking.name}
                    {nextBooking.stage === "cancel_pending" &&
                      " · Avbestilling foreslått"}
                  </p>
                </div>
                <button
                  className="secondary"
                  onClick={() => select("Kalender")}
                >
                  Åpne kalender
                </button>
              </div>
            )}
          </>
        )}
        {page === "Min profil" && children}
        {page === "Kalender" && calendar}
        {page === "Statistikk" && (
          <p>
            {rows.length} samtaler · {rows.filter((r) => r.proposal).length}{" "}
            samtaler med tilbud · {count} uleste samtaler. Summene viser
            testbookinger, inkludert åpne avbestillinger. Ingen inntekt er
            registrert.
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
          "Forespørsler",
          "Mine tilbud",
          "Bookinger",
          "Meldinger",
          "Anmeldelser",
        ].includes(page) &&
          loaded &&
          (page !== "Mine tilbud" || list.length > 0) && (
            <Threads rows={list} seller refresh={refresh} />
          )}
        {(page === "Ledige oppdrag" || page === "Mine tilbud") && (
          <Market
            key={page}
            desk={{ revision, sent: page === "Mine tilbud", select }}
          />
        )}
      </section>
    </div>
  );
}
