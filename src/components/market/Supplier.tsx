/** Load matching requests and submit the supplier’s own offers through the marketplace functions. */
"use client";
import Inclusions from "./Inclusions";
import { issue } from "@/lib/diagnostics";
import { Breakdown, readLines } from "./Breakdown";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import StepAccount from "@/components/signup/StepAccount";
import { createClient } from "@/lib/supabase/client";
import { formatDate, formatNok } from "@/lib/format";
import { today } from "@/lib/wedding";
import {
  services,
  Summary,
  Terms,
  type Service,
  type Brief,
  type Bid,
} from "./shared";
type Job = Brief & { available: string[] };
type Profile = { id: string; name: string; kind: Service };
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
export default function Marketplace({
  initiallySent = false,
}: {
  initiallySent?: boolean;
}) {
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
        <Link href="/leverandor" className="minor">
          Registrer DJ- eller fotografprofil →
        </Link>
      </div>
    );
  return (
    <Dashboard key={account} account={account} initiallySent={initiallySent} />
  );
}
function Dashboard({
  account,
  initiallySent,
}: {
  account: string;
  initiallySent: boolean;
}) {
  const db = useMemo(() => createClient(), []);
  const [feed, set] = useState<Feed>(),
    [error, show] = useState(""),
    [refresh, load] = useState(0),
    [sent, history] = useState(initiallySent),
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
  }, [db, refresh]);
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
      {error && <p role="alert">{error}</p>}
      {notice && (
        <p role="status" className="rounded-xl bg-emerald-50 p-4">
          {notice}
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
          <Link className="minor" href="/leverandor">
            Opprett en leverandørprofil →
          </Link>
        </div>
      ) : (
        <>
          <div className="flex gap-3">
            {["Ledige oppdrag", "Sendte tilbud (" + feed.sent.length + ")"].map(
              (v, i) => (
                <button
                  key={v}
                  className={sent === !!i ? "primary" : "secondary"}
                  aria-pressed={sent === !!i}
                  onClick={() => history(!!i)}
                >
                  {v}
                </button>
              ),
            )}
          </div>
          {sent ? (
            <>
              {!feed.sent.length && <p>Ingen tilbud sendt ennå.</p>}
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
              <div className="panel space-y-4">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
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
                <div className="flex justify-between">
                  <b>{jobs.length} ledige oppdrag</b>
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
                </div>
              </div>
              {!jobs.length && (
                <p>
                  Ingen åpne forespørsler passer akkurat nå. Datoer som allerede
                  er registrert som opptatt på profilen, skjules automatisk.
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
                          ". Paret tar selv kontakt ved interesse.",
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
function BidForm({
  job,
  account,
  profiles,
  done,
}: {
  job: Job;
  account: string;
  profiles: Profile[];
  done: () => void;
}) {
  const [fixed, base] = useState(""),
    [per, rate] = useState("0"),
    [busy, wait] = useState(false),
    [error, show] = useState("");
  const bookable =
    job.kind === "dj" || job.kind === "photographer" || job.kind === "rental";
  const times = job.details?.time.match(/(\d{2}:\d{2})–(\d{2}:\d{2})/);
  const total = Number(fixed) + job.guests * Number(per);
  return (
    <details className="border-t border-stone-200 pt-4">
      <summary className="cursor-pointer font-semibold text-gold-700">
        Gi privat tilbud →
      </summary>
      <form
        className="mt-4 space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy || !total) return;
          const fields = new FormData(e.currentTarget);
          const values = Object.fromEntries(fields);
          if (
            String(values.included).trim().length < 3 ||
            String(values.included).length > 600
          ) {
            show(
              "Velg hva som er inkludert, eller skriv 3–600 tegn under Annet.",
            );
            return;
          }
          if (bookable && values.start === values.finish) {
            show("Velg ulike klokkeslett for start og slutt.");
            return;
          }
          const lines = readLines(fields, job.details?.requirements || []);
          if (
            new Set(lines.map((l) => l.name.toLowerCase())).size !==
            lines.length
          ) {
            show("Bruk et unikt navn for hvert tillegg.");
            return;
          }
          if (
            !confirm(
              "Sende tilbud med grunnpris på " +
                formatNok(total) +
                " til bryllup #" +
                job.id.slice(0, 8) +
                "? Du kan sende ett tilbud per forespørsel.",
            )
          )
            return;
          wait(true);
          show("");
          try {
            const { error } = await createClient().rpc(
              bookable ? "no_market_offer" : "no_market_bid",
              {
                payload: { ...values, lines, request: job.id },
              },
            );
            if (error) throw error;
            done();
          } catch {
            show(
              issue(
                "OFFER-004",
                "unknown",
                "Kunne ikke sende. Oppdater listen og sjekk om forespørselen fortsatt er åpen, eller om tilbudet allerede er sendt.",
              ),
            );
          } finally {
            wait(false);
          }
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <label>
            Profil
            <select required name="listing">
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Tilbudet gjelder til
            <input
              name="valid_until"
              type="date"
              min={today()}
              max={job.day}
              required
            />
          </label>
          <label>
            Fast pris inkl. avgifter (kr)
            <input
              name="fixed"
              type="number"
              required
              min={0}
              max={100000000}
              value={fixed}
              onChange={(e) => base(e.target.value)}
            />
          </label>
          <label>
            Per gjest inkl. avgifter (kr)
            <input
              name="per"
              type="number"
              required
              min={0}
              max={1000000}
              value={per}
              onChange={(e) => rate(e.target.value)}
            />
          </label>
        </div>
        <Inclusions kind={job.kind} />
        <label>
          Ikke inkludert
          <textarea
            name="excluded"
            required
            maxLength={400}
            defaultValue="Ingen"
          />
        </label>
        {bookable && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label>
              Fra
              <input
                type="time"
                required
                name="start"
                defaultValue={times?.[1]}
              />
            </label>
            <label>
              Til
              <input
                type="time"
                required
                name="finish"
                defaultValue={times?.[2]}
              />
            </label>
            <label className="sm:col-span-2">
              Vilkår
              <textarea
                name="terms"
                required
                minLength={3}
                maxLength={900}
                defaultValue="Privat testbooking uten betaling eller bindende avtale."
              />
            </label>
            <input type="hidden" name="bookable" value="yes" />
          </div>
        )}
        <Breakdown requirements={job.details?.requirements || []} />
        <p className="rounded-xl bg-gold-50 p-4 font-semibold">
          Grunnpris uten tillegg ·{formatNok(total)} for {job.guests} gjester
        </p>
        <label className="choice">
          <input type="checkbox" required name="consent" value="yes" />
          Jeg deler tilbudet, profilnavnet og {account} med paret. Dette er{" "}
          {bookable
            ? "en test. Ved aksept blir datoen automatisk reservert i kalenderen min. Ingen betaling eller bindende avtale."
            : "ingen bestilling."}
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy || total <= 0}>
          Send privat tilbud
        </button>
      </form>
    </details>
  );
}
