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
import { upcomingBookings, reserved, unread, type Thread } from "./model";
const Market = dynamic(() => import("../market/Supplier"));
import DeskNavigation, { type Section } from "./DeskNavigation";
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
  sent,
}: {
  children: ReactNode;
  summary: Summary;
  calendar: ReactNode;
  opportunities: number | null;
  sent: number | null;
}) {
  const router = useRouter();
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
      <DeskNavigation page={page} select={select} unread={count} />
      <section className="min-w-0 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-3xl">{page}</h2>
          <div className="flex gap-2">
            {" "}
            {page === "Oversikt" && published && (
              <button className="minor" onClick={() => select("Min profil")}>
                Administrer profil
              </button>
            )}
            <button
              className="minor"
              onClick={() => {
                router.refresh();
                void refresh();
              }}
            >
              Oppdater
            </button>
          </div>
        </div>
        <p className="text-sm text-stone-600">
          Privat test · Varsler i innboksen. Ingen bindende avtaler eller
          betaling.
        </p>
        {(page === "Oversikt" || page === "Mine tilbud") && (
          <OfferNotices key={page} history={page === "Mine tilbud"} />
        )}
        {page === "Oversikt" && (
          <Onboarding summary={summary} open={() => select("Min profil")} />
        )}
        {error && <p role="alert">{error}</p>}
        {((page === "Oversikt" && active) || page === "Statistikk") &&
          loaded && (
            <Metrics
              rows={rows}
              opportunities={opportunities}
              sent={sent}
              select={select}
            />
          )}
        {page === "Oversikt" && active && (
          <>
            {loaded && (
              <div className="panel flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-xl">Neste booking</h3>
                  {nextBooking ? (
                    <p className="break-words">
                      {formatDate(nextBooking.day)}
                      {nextBooking.agreement?.start &&
                        " kl. " + nextBooking.agreement.start}{" "}
                      · {nextBooking.name}
                      {nextBooking.stage === "cancel_pending" &&
                        " · Avbestilling foreslått"}
                    </p>
                  ) : (
                    <p className="text-stone-600">Ingen kommende bookinger.</p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {!nextBooking && published && (
                    <button
                      className="primary"
                      onClick={() => select("Ledige oppdrag")}
                    >
                      Finn oppdrag
                    </button>
                  )}
                  <button
                    className="secondary"
                    onClick={() => select("Kalender")}
                  >
                    Åpne kalender
                  </button>
                </div>
              </div>
            )}
            {loaded &&
              (list.length ? (
                <h3 className="text-xl">Til oppfølging · {list.length}</h3>
              ) : (
                <p className="text-stone-600">
                  Ingen nye meldinger eller forespørsler å følge opp.
                </p>
              ))}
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
          "Oversikt",
          "Forespørsler",
          "Mine tilbud",
          "Bookinger",
          "Meldinger",
          "Anmeldelser",
        ].includes(page) &&
          loaded &&
          (!["Oversikt", "Mine tilbud"].includes(page) || list.length > 0) && (
            <Threads rows={list} seller refresh={refresh} />
          )}
        {(page === "Ledige oppdrag" || page === "Mine tilbud") && (
          <Market key={page} initiallySent={page === "Mine tilbud"} />
        )}
      </section>
    </div>
  );
}
