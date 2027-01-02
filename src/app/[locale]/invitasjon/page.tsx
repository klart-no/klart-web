"use client";
import { guestView } from "@/lib/guestAccess";
import { DisplayError, explain, responseIssue } from "@/lib/diagnostics";
import People from "@/components/wedding/People";
import {
  preservePeople,
  keepInvitees,
  chairsFor,
  readRsvpMembers,
  type Member,
  validMembers,
} from "@/lib/wedding";
import { Stationery, themes } from "@/components/wedding/Stationery";
import { useState, useEffect } from "react";
import { demoKey, type Plan, type Invite, today } from "@/lib/wedding";
import { formatDate } from "@/lib/format";

import Envelope from "./Envelope";
import { englishDate } from "@/lib/invitations";
async function request(
  en: boolean,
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
      guest_name: en ? "Hansen family" : "Familien Hansen",
      seats: 4,
      closed: false,
      attending: count ?? null,
      note,
      invitation: { theme: themes[Number(test[1])] },
      members: keepInvitees(
        {
          members: ["Ada", "Jon", "Ola", "Mia"].map((name, i) => ({
            name,
            slot: String(i),
            allergy: "",
            diet: "",
            consent: false,
          })),
          seats: 4,
        },
        members,
      ),
    };
  }
  if (token.startsWith("demo-")) {
    const raw = localStorage.getItem(demoKey);
    if (!raw)
      throw new DisplayError(
        en
          ? "Open this demo invitation in the browser where it was created."
          : "Demoinvitasjonen kan bare åpnes i nettleseren der den ble laget.",
      );
    const { wedding, guests }: Plan = JSON.parse(raw);
    const guest = guests.find((g) => g.token === token.slice(5));
    if (!guest)
      throw new DisplayError(
        en ? "Invalid invitation." : "Ugyldig invitasjon.",
      );
    const deadline = wedding.deadline || wedding.event_date;
    if (!wedding.event_date || today() > wedding.event_date)
      throw new DisplayError(
        en ? "This invitation has expired." : "Invitasjonen er utløpt.",
      );
    const closed = today() > deadline;
    if (count !== undefined) {
      if (closed || count < 0 || count > guest.seats)
        throw new DisplayError(
          en ? "Unable to save your reply." : "Svaret kunne ikke registreres.",
        );
      if (revision !== (guest.revision || 0))
        throw new DisplayError(
          en
            ? "The details have changed. Please reload the page."
            : "Opplysningene er endret. Last inn siden på nytt.",
        );
      guest.revision = revision + 1;
      guest.members = preservePeople(guest, keepInvitees(guest, members));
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
    if (!view)
      throw new DisplayError(
        en ? "This invitation has expired." : "Invitasjonen er utløpt.",
      );
    return view;
  }
  if (!token)
    throw new DisplayError(
      en
        ? "Please open the full invitation link."
        : "Åpne hele lenken fra invitasjonen.",
    );
  const r = await fetch("/api/invitasjon", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, count, note, members, revision }),
    cache: "no-store",
  });
  if (!r.ok)
    throw new DisplayError(
      en
        ? r.status === 409
          ? "The reply changed or the deadline passed. Please reload the page."
          : r.status >= 500
            ? "The service is temporarily unavailable. Please try again."
            : "The invitation link is invalid or has expired."
        : responseIssue(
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
  const [en, setEn] = useState<boolean | null>(null);
  const [info, setInfo] = useState<Invite | null>(null);
  const [count, setCount] = useState<number | null>(null);
  const [saved, setSaved] = useState(false);
  const [opened, open] = useState(false);
  const [picks, pick] = useState<number[]>([]);
  useEffect(() => {
    if (opened)
      document.getElementById(saved ? "reply" : "invitation")?.focus();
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
    const english = new URLSearchParams(location.search).get("lang") === "en";
    setEn(english);
    document.documentElement.lang = english ? "en" : "nb";
    request(english)
      .then((data) => {
        if (live) {
          setInfo(data);
          setCount(data.attending);
          pick(Array.from({ length: data.attending ?? 0 }, (_, i) => i));
        }
      })
      .catch((e) => {
        if (live)
          setError(
            english && !(e instanceof DisplayError)
              ? "Unable to load the invitation. Please try again."
              : explain(e, "RSVP-002"),
          );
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
  if (en === null) return null;
  if (!info)
    return (
      <p role="status" className="p-10 text-center">
        {error || (en ? "Loading invitation…" : "Henter invitasjonen …")}
      </p>
    );
  const guestName = info.closed && en ? "guests" : info.guest_name;
  if (!opened)
    return (
      <Envelope
        en={en}
        guest={guestName}
        couple={info.couple}
        onOpen={() => open(true)}
      />
    );
  const slots = Array.from({ length: info.seats }, (_, i) => i);
  function select(indices: number[]) {
    pick(indices);
    setCount(indices.length || null);
    setConfirmed(false);
  }
  const test = location.hash.startsWith("#test-");
  return (
    <section
      id="invitation"
      tabIndex={-1}
      className="outline-none planner min-h-svh mx-auto max-w-2xl overflow-hidden rounded-3xl bg-white text-center shadow-sm"
    >
      {test && (
        <p className="bg-gold-100 p-2">
          {en
            ? "Test invitation · Replies are not saved"
            : "Testinvitasjon · Svar lagres ikke"}
        </p>
      )}
      <div className="motion-safe:animate-[reveal_650ms_ease-out]">
        <Stationery language={en ? "en" : "nb"} w={info} guest={guestName} />
      </div>
      <div className="p-6 sm:p-10">
        {!!info.program?.length && (
          <div className="mb-7 space-y-2 text-left">
            <h2 className="text-2xl">
              {en ? "Wedding programme" : "Program for dagen"}
            </h2>
            {info.program.map((s, i) => (
              <p className="flex gap-5 border-b border-stone-200 py-2" key={i}>
                <b>{s.time}</b>
                {en ? s.titleEn || s.title : s.title}
              </p>
            ))}
          </div>
        )}
        {!!info.chairs?.length && (
          <div className="mb-5 rounded-xl bg-gold-100 p-4">
            <h2 className="text-2xl">
              {en ? "Your seats" : "Her sitter dere"}
            </h2>
            {info.chairs.map((s, i) => (
              <p key={i}>
                {info.members?.[s.person]?.name ||
                  (en ? "Guest " : "Gjest ") + (s.person + 1)}{" "}
                · {s.table} · {en ? "seat" : "plass"} {s.seat}
              </p>
            ))}
          </div>
        )}
        <div id="reply" tabIndex={-1} className="outline-none">
          {info.closed ? (
            <p>
              {en
                ? "The RSVP deadline has passed. Previous replies are hidden. Please contact the couple for changes."
                : "Svarfristen er utløpt. Tidligere svar er skjult. Kontakt brudeparet for endringer."}
            </p>
          ) : saved ? (
            <div role="status">
              <h2 className="my-4 text-2xl">
                {en ? "Thank you for replying, " : "Takk for svaret, "}
                {info.guest_name}!
              </h2>
              <p>
                {en
                  ? count
                    ? count + " attending"
                    : "Unable to attend"
                  : count
                    ? count + " kommer"
                    : "Kommer ikke"}
              </p>
              <button className="minor mt-4" onClick={() => setSaved(false)}>
                {en ? "Edit reply" : "Endre svar"}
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
                      en
                        ? "Check the names and permission to share dietary information."
                        : "Sjekk navn og tillatelse til å dele matopplysninger.",
                    );
                  setInfo(
                    await request(en, count, note, members, info.revision),
                  );
                  setConfirmed(false);
                  pick(Array.from({ length: count }, (_, i) => i));
                  setSaved(true);
                } catch (e) {
                  setError(
                    en && !(e instanceof DisplayError)
                      ? "Could not save your reply. Please try again."
                      : explain(e, "RSVP-001"),
                  );
                } finally {
                  setBusy(false);
                }
              }}
            >
              <fieldset disabled={busy} className="space-y-4">
                <legend className="mb-3 font-medium">
                  {info.seats === 1
                    ? en
                      ? "Will you attend?"
                      : "Kommer du?"
                    : en
                      ? "Who will attend?"
                      : "Hvem kommer?"}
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
                      {info.members?.[i]?.name ||
                        (en ? "Guest " : "Gjest ") + (i + 1)}
                    </label>
                  ))}
                <div className="grid grid-cols-2 gap-2">
                  {(info.seats === 1
                    ? [
                        en ? "Yes, gladly" : "Ja, gjerne",
                        en ? "Unable to attend" : "Kan ikke komme",
                      ]
                    : [
                        en ? "Everyone will attend" : "Alle kommer",
                        en ? "No one can attend" : "Ingen kan komme",
                      ]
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
                      en={en}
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
                  {en
                    ? "Message to the couple (optional)"
                    : "Hilsen til brudeparet (valgfritt)"}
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
                      {en ? (
                        <>
                          {info.seats > 1 &&
                            "I have permission to reply on behalf of everyone on this invitation and share their information. "}
                          I consent to sharing names, dietary information and
                          seating arrangements with the couple and their
                          caterer.
                        </>
                      ) : (
                        <>
                          {info.seats > 1 &&
                            "Jeg bekrefter at jeg har tillatelse til å svare på vegne av alle i invitasjonen og dele opplysningene deres. "}
                          Jeg samtykker til at navn, matopplysninger og
                          eventuell bordplassering deles med brudeparet og
                          cateringfirmaet deres.
                        </>
                      )}
                    </span>
                  </label>
                )}
                <button
                  disabled={count === null || busy}
                  className="primary w-full"
                >
                  {busy
                    ? en
                      ? "Saving…"
                      : "Lagrer …"
                    : info.attending === null
                      ? en
                        ? "Confirm RSVP"
                        : "Bekreft svar"
                      : en
                        ? "Update RSVP"
                        : "Oppdater svar"}
                </button>
              </fieldset>
              <p className="text-center text-sm">
                {en
                  ? "Please RSVP by " + englishDate(info.deadline)
                  : "Svar innen " + formatDate(info.deadline)}
              </p>
              {error && <p role="alert">{error}</p>}
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
