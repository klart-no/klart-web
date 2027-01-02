/** Load matching requests and submit the supplier’s own offers through the marketplace functions. */
"use client";
import BidForm from "./BidForm";
import { issue } from "@/lib/diagnostics";

import { useEffect, useMemo, useState } from "react";
import { Link } from "@/i18n/navigation";
import type { Section } from "../bookings/DeskNavigation";
type Desk = {
  revision: number;
  sent: boolean;
  select: (section: Section) => void;
};
import StepAccount from "@/components/signup/StepAccount";
import { createClient } from "@/lib/supabase/client";
import { formatDate } from "@/lib/format";

import {
  services,
  Summary,
  Terms,
  type Service,
  type Brief,
  type Bid,
} from "./shared";
export type Job = Brief & { available: string[] };
export type Profile = { id: string; name: string; kind: Service };
type Feed = {
  profiles: Profile[];
  requests: Job[];
  sent: (Bid & {
    request: string;
    area: string;
    day: string;
    guests: number;
    paused?: boolean;
    closed: boolean;
  })[];
};
export default function Marketplace({ desk }: { desk?: Desk }) {
  const db = useMemo(() => createClient(), []);
  const [account, login] = useState<string | null>(null);
  useEffect(() => {
    const { data } = db.auth.onAuthStateChange((_, s) =>
      login(s?.user.email || ""),
    );
    return () => data.subscription.unsubscribe();
  }, [db]);
  if (account === null) return <p>Henter profil …</p>;
  if (!account)
    return (
      <div className="mx-auto max-w-lg space-y-4">
        <StepAccount loginFirst />
      </div>
    );
  return <Dashboard key={account} account={account} desk={desk} />;
}
function Dashboard({ account, desk }: { account: string; desk?: Desk }) {
  const db = useMemo(() => createClient(), []);
  const [feed, set] = useState<Feed>(),
    [error, show] = useState(""),
    [refresh, load] = useState(0),
    [showSent, history] = useState(false),
    [area, search] = useState(""),
    [from, start] = useState(""),
    [until, end] = useState(""),
    [kind, choose] = useState(""),
    [term, findNeed] = useState(""),
    [timing, byTime] = useState(""),
    [min, minimum] = useState(""),
    [skip, exclude] = useState<string[]>([]),
    [notice, tell] = useState("");
  useEffect(() => {
    let stale = false;
    async function fetchJobs() {
      show("");
      try {
        const { data, error } = await db.rpc("no_market_feed");
        if (error) throw error;
        if (!stale) set(data);
      } catch {
        if (!stale) {
          set(undefined);
          show(issue("OFFER-003", "unavailable"));
        }
      }
    }
    void fetchJobs();
    return () => {
      stale = true;
    };
  }, [db, refresh, desk?.revision]);
  const sent = desk?.sent ?? showSent;
  const filters = [
    area.trim(),
    from,
    until,
    kind,
    term.trim(),
    timing,
    min,
    ...skip,
  ].filter(Boolean).length;
  const jobs =
    feed?.requests.filter(
      (r) =>
        (!kind || kind === r.kind) &&
        (!timing || r.details?.time.startsWith(timing)) &&
        (!term.trim() ||
          [r.needs, ...(r.details?.requirements.map((item) => item.name) || [])]
            .join(" ")
            .toLowerCase()
            .includes(term.trim().toLowerCase())) &&
        r.area.toLowerCase().includes(area.trim().toLowerCase()) &&
        (!from || from <= r.day) &&
        (!until || until >= r.day) &&
        !skip.includes(r.day) &&
        (!min || (r.high !== null && r.high >= +min)),
    ) || [];
  return (
    <div className="space-y-4">
      {!desk && (
        <div className="flex flex-wrap items-center gap-4">
          <span className="mr-auto text-sm">{account}</span>
          <button className="minor" onClick={() => load((x) => x + 1)}>
            Oppdater
          </button>
          <button
            className="minor"
            onClick={async () => {
              try {
                const { error } = await db.auth.signOut();
                if (error) throw error;
              } catch {
                show(issue("AUTH-004"));
              }
            }}
          >
            Logg ut
          </button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {notice && (
        <p role="status" className="rounded-xl bg-emerald-50 p-4">
          {notice}{" "}
          {desk && (
            <button
              className="underline"
              onClick={() => desk.select("Mine tilbud")}
            >
              Se mine tilbud →
            </button>
          )}
        </p>
      )}
      {!feed ? (
        !error && <p>Henter oppdrag …</p>
      ) : !feed.profiles.length ? (
        <div className="panel space-y-3">
          <h2 className="text-2xl">Du trenger en godkjent profil</h2>
          <p>
            Har du sendt inn profilen din? Oppdrag blir tilgjengelige når den er
            publisert. Bruk samme konto som ved registrering.
          </p>
          {desk ? (
            <button
              className="primary"
              onClick={() => desk.select("Min profil")}
            >
              Gå til Min profil
            </button>
          ) : (
            <Link className="minor" href="/leverandor">
              Opprett en leverandørprofil →
            </Link>
          )}
        </div>
      ) : (
        <>
          {!desk && (
            <div className="flex gap-3">
              {[
                "Ledige oppdrag",
                "Sendte tilbud (" + feed.sent.length + ")",
              ].map((v, i) => (
                <button
                  key={v}
                  className={sent === !!i ? "primary" : "secondary"}
                  aria-pressed={sent === !!i}
                  onClick={() => history(!!i)}
                >
                  {v}
                </button>
              ))}
            </div>
          )}
          {sent ? (
            <>
              {!feed.sent.length && (
                <p>
                  Ingen tilbud på ledige oppdrag ennå.{" "}
                  {desk && (
                    <button
                      className="underline"
                      onClick={() => desk.select("Ledige oppdrag")}
                    >
                      Finn oppdrag →
                    </button>
                  )}
                </p>
              )}
              {feed.sent.map((b) => (
                <article key={b.id} className="panel space-y-3">
                  <p>
                    {b.area} · {formatDate(b.day)} · #{b.request.slice(0, 8)} ·{" "}
                    {b.closed
                      ? "Lukket"
                      : b.paused
                        ? "Stengt for nye tilbud"
                        : "Sendt"}
                  </p>
                  <Terms bid={b} guests={b.guests} />
                </article>
              ))}
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p>
                  {jobs.length}{" "}
                  {jobs.length === 1 ? "ledig oppdrag" : "ledige oppdrag"}
                </p>
                {filters > 0 && (
                  <button
                    className="minor"
                    onClick={() => {
                      exclude([]);
                      minimum("");
                      byTime("");
                      findNeed("");
                      choose("");
                      start("");
                      end("");
                      search("");
                    }}
                  >
                    Nullstill filtre
                  </button>
                )}
              </div>
              <details className="rounded-xl border border-stone-200 bg-white p-4">
                <summary className="cursor-pointer font-medium">
                  Filtrer oppdrag{filters > 0 && " (" + filters + ")"}
                </summary>
                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <label>
                    Område
                    <input
                      placeholder="Søk etter by eller region"
                      value={area}
                      onChange={(e) => search(e.target.value)}
                    />
                  </label>
                  <label>
                    Tjeneste
                    <select
                      value={kind}
                      onChange={(e) => choose(e.target.value)}
                    >
                      <option value="">Alle mine tjenester</option>
                      {Array.from(
                        new Set(feed.profiles.map((p) => p.kind)),
                      ).map((k) => (
                        <option key={k} value={k}>
                          {services[k]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Søk i krav og ønsker
                    <input
                      placeholder="F.eks. drone eller lydanlegg"
                      value={term}
                      onChange={(e) => findNeed(e.target.value)}
                    />
                  </label>
                  <label>
                    Tidspunkt
                    <select
                      value={timing}
                      onChange={(e) => byTime(e.target.value)}
                    >
                      <option value="">Alle tidspunkt</option>
                      <option>Fast tidspunkt</option>
                      <option>Fleksibelt</option>
                      <option>Ikke bestemt</option>
                    </select>
                  </label>
                  <label>
                    Minste oppgitte budsjettramme
                    <input
                      type="number"
                      placeholder="Vis også skjult budsjett"
                      min={0}
                      value={min}
                      onChange={(e) => minimum(e.target.value)}
                    />
                  </label>
                  <label>
                    Fra dato
                    <input
                      type="date"
                      value={from}
                      onChange={(e) => start(e.target.value)}
                    />
                  </label>
                  <label>
                    Til dato
                    <input
                      type="date"
                      value={until}
                      onChange={(e) => end(e.target.value)}
                    />
                  </label>
                  <label>
                    Skjul dato i denne visningen
                    <input
                      type="date"
                      value=""
                      onChange={(e) => {
                        if (e.target.value)
                          exclude([...new Set([...skip, e.target.value])]);
                      }}
                    />
                  </label>
                </div>
                {skip.map((day) => (
                  <button
                    className="secondary"
                    key={day}
                    onClick={() => exclude(skip.filter((d) => d !== day))}
                  >
                    {formatDate(day)} ×
                  </button>
                ))}
              </details>
              {!jobs.length && (
                <p>
                  {filters
                    ? "Ingen treff. Prøv færre filtre."
                    : "Ingen ledige oppdrag akkurat nå. Datoer markert som opptatt skjules automatisk."}
                </p>
              )}
              {jobs.map((r) => (
                <article className="panel space-y-4" key={r.id}>
                  <Summary r={r} />
                  <BidForm
                    job={r}
                    account={account}
                    profiles={feed.profiles.filter((p) =>
                      r.available.includes(p.id),
                    )}
                    done={() => {
                      set(
                        (old) =>
                          old && {
                            ...old,
                            requests: old.requests.filter(
                              (row) => row.id !== r.id,
                            ),
                          },
                      );
                      tell(
                        "Privat tilbud sendt til bryllup #" +
                          r.id.slice(0, 8) +
                          ".",
                      );
                      load((x) => x + 1);
                    }}
                  />
                </article>
              ))}
            </>
          )}
        </>
      )}
    </div>
  );
}
