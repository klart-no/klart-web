"use client";
import { guestView } from "@/lib/guestAccess";
import { DisplayError, explain, responseIssue } from "@/lib/diagnostics";
import People from "@/components/wedding/People";
import {
  preservePeople,
  chairsFor,
  readRsvpMembers,
  type Member,
  validMembers,
} from "@/lib/wedding";
import { Stationery, themes } from "@/components/wedding/Stationery";
import { useState, useEffect } from "react";
import { demoKey, type Plan, type Invite, today } from "@/lib/wedding";
import { formatDate } from "@/lib/format";

async function request(
  count?: number,
  note = "",
  members: Member[] = [],
  revision = 0,
): Promise<Invite> {
  const token = window.location.hash.slice(1);
  const test = /^test-(\d|1[0-5])$/.exec(token);
  if (test) {
    const year = new Date().getFullYear() + 1;
    return {
      couple: "Emilie & Alexander",
      event_date: year + "-08-14",
      deadline: year + "-06-01",
      venue: "Fjordstuen",
      greeting: "Vi håper dere vil feire dagen sammen med oss!",
      guest_name: "Familien Hansen",
      seats: 4,
      closed: false,
      attending: count ?? null,
      note,
      invitation: { theme: themes[Number(test[1])] },
      members:
        count === undefined
          ? ["Ada", "Jon", "Ola", "Mia"].map((name, i) => ({
              name,
              slot: String(i),
              allergy: "",
              diet: "",
              consent: false,
            }))
          : members,
    };
  }
  if (token.startsWith("demo-")) {
    const raw = localStorage.getItem(demoKey);
    if (!raw)
      throw new DisplayError(
        "Demoinvitasjonen kan bare åpnes i nettleseren der den ble laget.",
      );
    const { wedding, guests }: Plan = JSON.parse(raw);
    const guest = guests.find((g) => g.token === token.slice(5));
    if (!guest) throw new DisplayError("Ugyldig invitasjon.");
    const deadline = wedding.deadline || wedding.event_date;
    if (!wedding.event_date || today() > wedding.event_date)
      throw new DisplayError("Invitasjonen er utløpt.");
    const closed = today() > deadline;
    if (count !== undefined) {
      if (closed || count < 0 || count > guest.seats)
        throw new DisplayError("Svaret kunne ikke registreres.");
      if (revision !== (guest.revision || 0))
        throw new DisplayError(
          "Opplysningene er endret. Last inn siden på nytt.",
        );
      guest.revision = revision + 1;
      guest.members = preservePeople(guest, members);
      guest.replied_at = new Date().toISOString();
      guest.attending = count;
      guest.message = note;
      localStorage.setItem(demoKey, JSON.stringify({ wedding, guests }));
    }
    const view = guestView({
      ...wedding,
      ...guest,
      note: guest.message || "",
      chairs: chairsFor(wedding, guest),
      deadline,
      closed,
    });
    if (!view) throw new DisplayError("Invitasjonen er utløpt.");
    return view;
  }
  if (!token) throw new DisplayError("Åpne hele lenken fra invitasjonen.");
  const r = await fetch("/api/invitasjon", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, count, note, members, revision }),
    cache: "no-store",
  });
  if (!r.ok)
    throw new DisplayError(
      responseIssue(
        r,
        count === undefined ? "RSVP-002" : "RSVP-001",
        r.status === 409
          ? "Opplysningene er endret eller svarfristen er utløpt. Last inn siden på nytt."
          : r.status === 401
            ? "Last inn siden på nytt og skriv inn nettstedets passord."
            : r.status === 503
              ? "Tjenesten er midlertidig utilgjengelig. Prøv igjen."
              : r.status >= 500
                ? undefined
                : "Lenken er ugyldig eller svarfristen er utløpt.",
      ),
    );
  return r.json();
}
export default function Invitation() {
  const [info, setInfo] = useState<Invite | null>(null);
  const [count, setCount] = useState<number | null>(null);
  const [saved, setSaved] = useState(false);
  const [opened, open] = useState(false);
  const [picks, pick] = useState<number[]>([]);
  useEffect(() => {
    if (opened) document.getElementById("reply")?.focus();
  }, [opened, saved]);
  const [error, setError] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    function reload() {
      location.reload();
    }
    window.addEventListener("hashchange", reload);
    request()
      .then((data) => {
        if (live) {
          setInfo(data);
          setCount(data.attending);
          pick(Array.from({ length: data.attending ?? 0 }, (_, i) => i));
        }
      })
      .catch((e) => {
        if (live) setError(explain(e, "RSVP-002"));
      });
    return () => {
      live = false;
      window.removeEventListener("hashchange", reload);
    };
  }, []);
  // Recheck an open invitation across midnight and when restored from the back cache.
  useEffect(() => {
    if (!info) return;
    function check(event?: PageTransitionEvent) {
      if (!info) return;
      const day = today();
      if (
        event?.persisted ||
        day > info.event_date ||
        (!info.closed && day > info.deadline)
      )
        location.reload();
    }
    const timer = setInterval(check, 15000);
    window.addEventListener("pageshow", check);
    window.addEventListener("focus", checkDate);
    function checkDate() {
      check();
    }
    return () => {
      clearInterval(timer);
      window.removeEventListener("pageshow", check);
      window.removeEventListener("focus", checkDate);
    };
  }, [info]);
  if (!info)
    return (
      <p role="status" className="p-10 text-center">
        {error || "Henter invitasjonen …"}
      </p>
    );
  const slots = Array.from({ length: info.seats }, (_, i) => i);
  function select(indices: number[]) {
    pick(indices);
    setCount(indices.length || null);
    setConfirmed(false);
  }
  const test = location.hash.startsWith("#test-");
  return (
    <section className="planner min-h-svh mx-auto max-w-2xl overflow-hidden rounded-3xl bg-white text-center shadow-sm">
      {test && (
        <p className="bg-gold-100 p-2">Testinvitasjon · Svar lagres ikke</p>
      )}
      <div className="motion-safe:animate-[reveal_650ms_ease-out]">
        <Stationery w={info} guest={info.guest_name} />
      </div>
      {!opened && !info.closed && (
        <button className="primary my-5" onClick={() => open(true)}>
          {info.attending === null ? "Svar på invitasjonen" : "Endre svar"}
        </button>
      )}
      <div className="p-6 sm:p-10">
        {!!info.program?.length && (
          <div className="mb-7 space-y-2 text-left">
            <h2 className="text-2xl">Program for dagen</h2>
            {info.program.map((s, i) => (
              <p className="flex gap-5 border-b border-stone-200 py-2" key={i}>
                <b>{s.time}</b>
                {s.title}
              </p>
            ))}
          </div>
        )}
        {!!info.chairs?.length && (
          <div className="mb-5 rounded-xl bg-gold-100 p-4">
            <h2 className="text-2xl">Her sitter dere</h2>
            {info.chairs.map((s, i) => (
              <p key={i}>
                {info.members?.[s.person]?.name || "Gjest " + (s.person + 1)} ·{" "}
                {s.table} · plass {s.seat}
              </p>
            ))}
          </div>
        )}
        <div id="reply" tabIndex={-1} className="outline-none">
          {info.closed ? (
            <p>
              Svarfristen er utløpt. Tidligere svar er skjult. Kontakt
              brudeparet for endringer.
            </p>
          ) : !opened ? null : saved ? (
            <div role="status">
              <h2 className="my-4 text-2xl">
                Takk for svaret, {info.guest_name}!
              </h2>
              <p>{count ? count + " kommer" : "Kommer ikke"}</p>
              <button className="minor mt-4" onClick={() => setSaved(false)}>
                Endre svar
              </button>
            </div>
          ) : (
            <form
              className="grid gap-5 text-left"
              onSubmit={async (e) => {
                e.preventDefault();
                if (count === null) return;
                const note = String(
                  new FormData(e.currentTarget).get("note") ?? "",
                ).trim();
                setBusy(true);
                setError("");
                try {
                  const members = readRsvpMembers(
                    new FormData(e.currentTarget),
                    count,
                  );
                  if (!members || !validMembers(members, count))
                    throw new DisplayError(
                      "Sjekk navn og tillatelse til å dele matopplysninger.",
                    );
                  setInfo(await request(count, note, members, info.revision));
                  setConfirmed(false);
                  pick(Array.from({ length: count }, (_, i) => i));
                  setSaved(true);
                } catch (e) {
                  setError(explain(e, "RSVP-001"));
                } finally {
                  setBusy(false);
                }
              }}
            >
              <fieldset disabled={busy} className="space-y-4">
                <legend className="mb-3 font-medium">
                  {info.seats === 1 ? "Kommer du?" : "Hvem kommer?"}
                </legend>
                {info.seats > 1 &&
                  slots.map((i) => (
                    <label
                      key={i}
                      className="choice rounded-xl border border-gold-300 p-3"
                    >
                      <input
                        type="checkbox"
                        checked={picks.includes(i)}
                        onChange={(e) =>
                          select(
                            e.target.checked
                              ? [...picks, i].sort((a, b) => a - b)
                              : picks.filter((j) => j !== i),
                          )
                        }
                      />
                      {info.members?.[i]?.name || "Gjest " + (i + 1)}
                    </label>
                  ))}
                <div className="grid grid-cols-2 gap-2">
                  {(info.seats === 1
                    ? ["Ja, gjerne", "Kan ikke komme"]
                    : ["Alle kommer", "Ingen kan komme"]
                  ).map((label, i) => (
                    <button
                      key={label}
                      type="button"
                      className="rounded-xl border border-gold-300 p-3 aria-pressed:bg-navy-900 aria-pressed:text-white"
                      aria-pressed={i ? count === 0 : count === info.seats}
                      onClick={() => {
                        select(i ? [] : slots);
                        if (i) setCount(0);
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {!!count && (
                  <div
                    onChange={() => setConfirmed(false)}
                    onClick={(e) => {
                      if (
                        e.target instanceof Element &&
                        e.target.closest("button")
                      )
                        setConfirmed(false);
                    }}
                  >
                    <People
                      guest
                      count={count}
                      members={picks.map((i) => {
                        const m = info.members?.[i];
                        return {
                          diet: "",
                          allergy: "",
                          consent: false,
                          ...m,
                          name:
                            m?.name ||
                            (info.seats === 1 ? info.guest_name : ""),
                          slot: m?.slot ?? String(i),
                        };
                      })}
                    />
                  </div>
                )}
                <label>
                  Hilsen til brudeparet (valgfritt)
                  <textarea
                    rows={3}
                    name="note"
                    maxLength={500}
                    defaultValue={info.note}
                  />
                </label>
                {!!count && (
                  <label className="choice items-start rounded-xl bg-stone-50 p-4 text-sm">
                    <input
                      type="checkbox"
                      required
                      name="householdConsent"
                      value="yes"
                      checked={confirmed}
                      onChange={(e) => setConfirmed(e.target.checked)}
                    />
                    <span>
                      {info.seats > 1 &&
                        "Jeg bekrefter at jeg har tillatelse til å svare på vegne av alle i invitasjonen og dele opplysningene deres. "}
                      Jeg samtykker til at navn, matopplysninger og eventuell
                      bordplassering deles med brudeparet og cateringfirmaet
                      deres.
                    </span>
                  </label>
                )}
                <button
                  disabled={count === null || busy}
                  className="primary w-full"
                >
                  {busy
                    ? "Lagrer …"
                    : info.attending === null
                      ? "Bekreft svar"
                      : "Oppdater svar"}
                </button>
              </fieldset>
              <p className="text-center text-sm">
                Svar innen {formatDate(info.deadline)}
              </p>
              {error && <p role="alert">{error}</p>}
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
