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
import { Stationery } from "@/components/wedding/Stationery";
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
  const [selected, choose] = useState(false);
  const [error, setError] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [saved, setSaved] = useState(false);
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
          choose(data.attending !== null);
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
  return (
    <section className="planner mx-auto max-w-2xl overflow-hidden rounded-3xl bg-white text-center shadow-sm">
      <Stationery w={info} guest={info.guest_name} />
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
        {info.closed ? (
          <p>
            Svarfristen er utløpt. Tidligere svar er skjult. Kontakt brudeparet
            for endringer.
          </p>
        ) : saved ? (
          <div role="status">
            <h2 className="my-4 text-2xl">Takk for svaret!</h2>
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
                setSaved(true);
              } catch (e) {
                setError(explain(e, "RSVP-001"));
              } finally {
                setBusy(false);
              }
            }}
          >
            <fieldset disabled={busy} className="space-y-4">
              <legend className="mb-3 font-medium">Kommer du?</legend>
              <div className="grid grid-cols-2 gap-2">
                {["Ja, gjerne", "Kan ikke komme"].map((choice, i) => (
                  <button
                    key={choice}
                    type="button"
                    className="rounded-xl border border-gold-300 p-3 aria-pressed:bg-navy-900 aria-pressed:text-white"
                    aria-pressed={i ? count === 0 : selected && count !== 0}
                    onClick={() => {
                      choose(true);
                      setConfirmed(false);
                      setCount(i ? 0 : count || (info.seats === 1 ? 1 : null));
                    }}
                  >
                    {choice}
                  </button>
                ))}
              </div>
              {selected && count !== 0 && info.seats > 1 && (
                <label>
                  Antall som kommer
                  <select
                    value={count ?? ""}
                    onChange={(e) => {
                      setConfirmed(false);
                      setCount(Number(e.target.value));
                    }}
                  >
                    <option value="" disabled>
                      Velg antall
                    </option>
                    {Array.from({ length: info.seats }, (_, i) => (
                      <option key={i}>{i + 1}</option>
                    ))}
                  </select>
                </label>
              )}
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
                    members={
                      info.members?.length &&
                      (info.seats !== 1 || info.members[0].name)
                        ? info.members
                        : info.seats === 1
                          ? [
                              {
                                name: info.guest_name,
                                diet: "",
                                allergy: "",
                                consent: false,
                              },
                            ]
                          : []
                    }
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
    </section>
  );
}
