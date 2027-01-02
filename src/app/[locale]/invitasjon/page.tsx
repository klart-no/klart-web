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

import Envelope from "./Envelope";
import { displayDate, fill, guestPage } from "@/lib/guestMessages";
import {
  directionOf,
  guestLanguageOf,
  type GuestLanguage,
} from "@/i18n/languages";
async function request(
  lang: GuestLanguage,
  count?: number,
  note = "",
  members: Member[] = [],
  revision = 0,
): Promise<Invite> {
  const t = guestPage(lang);
  const plain = lang !== "nb";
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
      guest_name:
        lang === "nb"
          ? "Familien Hansen"
          : lang === "en"
            ? "Hansen family"
            : "Hansen",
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
    if (!raw) throw new DisplayError(t.demoElsewhere);
    const { wedding, guests }: Plan = JSON.parse(raw);
    const guest = guests.find((g) => g.token === token.slice(5));
    if (!guest) throw new DisplayError(t.invalidInvitation);
    const deadline = wedding.deadline || wedding.event_date;
    if (!wedding.event_date || today() > wedding.event_date)
      throw new DisplayError(t.expired);
    const closed = today() > deadline;
    if (count !== undefined) {
      if (closed || count < 0 || count > guest.seats)
        throw new DisplayError(t.replyNotSaved);
      if (revision !== (guest.revision || 0))
        throw new DisplayError(t.detailsChanged);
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
    if (!view) throw new DisplayError(t.expired);
    return view;
  }
  if (!token) throw new DisplayError(t.openFull);
  const r = await fetch("/api/invitasjon", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, count, note, members, revision }),
    cache: "no-store",
  });
  if (!r.ok)
    throw new DisplayError(
      plain
        ? r.status === 409
          ? t.changedOrDeadline
          : r.status >= 500
            ? t.unavailable
            : t.linkInvalid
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
  const [lang, setLang] = useState<GuestLanguage | null>(null);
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
    const chosen = guestLanguageOf(
      new URLSearchParams(location.search).get("lang"),
    );
    setLang(chosen);
    const root = document.documentElement;
    const before = { lang: root.lang, dir: root.dir };
    root.lang = chosen;
    root.dir = directionOf(chosen);
    request(chosen)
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
            chosen !== "nb" && !(e instanceof DisplayError)
              ? guestPage(chosen).loadFailed
              : explain(e, "RSVP-002"),
          );
      });
    return () => {
      live = false;
      root.lang = before.lang;
      root.dir = before.dir;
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
  if (lang === null) return null;
  const t = guestPage(lang);
  if (!info)
    return (
      <p role="status" className="p-10 text-center">
        {error || t.loading}
      </p>
    );
  const guestName =
    info.closed && lang !== "nb" ? t.guestsWord : info.guest_name;
  if (!opened)
    return (
      <Envelope
        language={lang}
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
      {test && <p className="bg-gold-100 p-2">{t.testBanner}</p>}
      <div className="motion-safe:animate-[reveal_650ms_ease-out]">
        <Stationery language={lang} w={info} guest={guestName} />
      </div>
      <div className="p-6 sm:p-10">
        {!!info.program?.length && (
          <div className="mb-7 space-y-2 text-start">
            <h2 className="text-2xl">{t.programme}</h2>
            {info.program.map((s, i) => (
              <p className="flex gap-5 border-b border-stone-200 py-2" key={i}>
                <b>{s.time}</b>
                {lang === "nb" ? s.title : s.titleEn || s.title}
              </p>
            ))}
          </div>
        )}
        {!!info.chairs?.length && (
          <div className="mb-5 rounded-xl bg-gold-100 p-4">
            <h2 className="text-2xl">{t.yourSeats}</h2>
            {info.chairs.map((s, i) => (
              <p key={i}>
                {info.members?.[s.person]?.name ||
                  fill(t.guestN, { n: String(s.person + 1) })}{" "}
                · {fill(t.seatOf, { table: s.table, seat: String(s.seat) })}
              </p>
            ))}
          </div>
        )}
        <div id="reply" tabIndex={-1} className="outline-none">
          {info.closed ? (
            <p>{t.closed}</p>
          ) : saved ? (
            <div role="status">
              <h2 className="my-4 text-2xl">
                {fill(t.thanks, { name: info.guest_name })}
              </h2>
              <p>
                {count
                  ? fill(t.attendingN, { n: String(count) })
                  : t.notAttending}
              </p>
              <button className="minor mt-4" onClick={() => setSaved(false)}>
                {t.editReply}
              </button>
            </div>
          ) : (
            <form
              className="grid gap-5 text-start"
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
                    throw new DisplayError(t.checkNames);
                  setInfo(
                    await request(lang, count, note, members, info.revision),
                  );
                  setConfirmed(false);
                  pick(Array.from({ length: count }, (_, i) => i));
                  setSaved(true);
                } catch (e) {
                  setError(
                    lang !== "nb" && !(e instanceof DisplayError)
                      ? t.saveError
                      : explain(e, "RSVP-001"),
                  );
                } finally {
                  setBusy(false);
                }
              }}
            >
              <fieldset disabled={busy} className="space-y-4">
                <legend className="mb-3 font-medium">
                  {info.seats === 1 ? t.askSingle : t.askMany}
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
                        fill(t.guestN, { n: String(i + 1) })}
                    </label>
                  ))}
                <div className="grid grid-cols-2 gap-2">
                  {(info.seats === 1
                    ? [t.yesGladly, t.cannotAttend]
                    : [t.everyone, t.nobody]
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
                      language={lang}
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
                  {t.message}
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
                      {info.seats > 1 && t.consentAll + " "}
                      {t.consent}
                    </span>
                  </label>
                )}
                <button
                  disabled={count === null || busy}
                  className="primary w-full"
                >
                  {busy
                    ? t.saving
                    : info.attending === null
                      ? t.confirm
                      : t.update}
                </button>
              </fieldset>
              <p className="text-center text-sm">
                {fill(t.rsvpBy, { date: displayDate(info.deadline, lang) })}
              </p>
              {error && <p role="alert">{error}</p>}
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
