import Couple from "@/components/market/Couple";
import type { Service } from "@/components/market/shared";
import RunSheet from "./RunSheet";
import Timeline from "./Timeline";
import { people } from "@/lib/floor";
import Kitchen from "./Kitchen";
import Day from "./Day";
import Budget from "./Budget";
import { totalsFor } from "@/lib/budget";
import { Designer } from "./Stationery";
import Batch from "./Batch";
import GuestExcel from "./GuestExcel";
import Album from "./Album";
import FloorPlanner from "./floor/FloorPlanner";
import NewGuestForm from "./guests/NewGuestForm";
import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  chairsFor,
  taskDone,
  today,
  totals,
  type Plan,
  type Wedding,
  type Guest,
  type GuestAction,
} from "@/lib/wedding";
import { formatDate, formatNok } from "@/lib/format";
import Settings from "./Settings";
import InviteCard from "./InviteCard";

type Props = {
  actor: string;
  team: React.ReactNode;
  importGuests: (rows: Guest[]) => Promise<boolean>;
  plan: Plan;
  busy: boolean;
  save: (w: Wedding) => Promise<boolean>;
  change: (g: Guest, action: GuestAction) => Promise<boolean>;
  demo: boolean;
};
import { Navigation, Subnav, pages } from "./Navigation";
import { supplierRows, alreadyPlanned, bookingTasks } from "@/lib/planning";
import { createClient } from "@/lib/supabase/client";
export default function Board({
  actor,
  plan: { wedding: w, guests },
  team,
  importGuests,
  busy,
  save,
  change,
  demo,
}: Props) {
  const [tab, showTab] = useState(
    () => pages.find((_, i) => location.hash === "#plan-" + i) || pages[0],
  );
  const [service, setService] = useState<Service>();
  const [offers, countOffers] = useState(0);
  const canPublish = demo || w.owner_id === actor;
  useEffect(() => {
    if (
      !canPublish ||
      !w.event_date ||
      ![pages[0], pages[10], pages[14]].includes(tab)
    )
      return;
    let active = true;
    async function load() {
      try {
        const rows = demo
          ? JSON.parse(localStorage.getItem("no-market-demo") || "[]")
          : (
              await createClient().rpc("no_market_manage", {
                action: "list",
                payload: {},
              })
            ).data;
        if (active && Array.isArray(rows))
          countOffers(
            rows.reduce((n, r) => n + (r.active ? r.bids.length : 0), 0),
          );
      } catch {
        /* Keep the overview usable if offers are unavailable. */
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [tab, canPublish, w.event_date, demo]);
  const suppliers = supplierRows(w.costs, w.skipped_suppliers);
  const relevant = suppliers.filter((r) => !r.omitted);
  const booked = relevant.filter((r) => r.booked.length);
  const missing = booked.filter((r) => r.total === null);
  const [remind, reminder] = useState(false);

  const [group, groupBy] = useState("");
  const groups = [
    ...new Set(guests.map((g) => g.circle).filter((c): c is string => !!c)),
  ].sort();
  // Each mounted form owns its own draft. Failed submissions leave the marker intact.
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function warn(e: BeforeUnloadEvent) {
      if (!panel.current?.querySelector("form[data-draft]")) return;
      e.preventDefault();
      e.returnValue = "";
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);
  const [dirty, markDirty] = useState(false);
  function setTab(page: string, request?: Service, follow = false) {
    if (busy || page === tab) return;
    if (dirty && !confirm("Forlate siden uten å lagre bordplanen?")) return;
    if (
      panel.current?.querySelector("form[data-draft]") &&
      !confirm("Forlate siden uten å lagre skjemaet?")
    )
      return;

    setService(request);
    reminder(follow);
    markDirty(false);
    history.replaceState(null, "", "#plan-" + pages.indexOf(page));
    window.scrollTo({ top: 0, behavior: "instant" });

    showTab(page);
  }
  const [selected, select] = useState("");
  const [filter, filterBy] = useState("");
  const [search, searchFor] = useState("");
  const guest = guests.find((g) => g.id === selected);
  const { invited, yes, no, pending } = totals(guests);
  const forecast = Math.max(yes, w.estimate || yes + pending);
  const days = Math.round(
    (Date.parse(w.event_date) - Date.parse(today())) / 86400000,
  );

  const stats = [
    ["Inviterte", invited],
    ["Kommer", yes],
    ["Kommer ikke", no],
    ["Venter på svar", pending],
  ] as const;
  const roster = people(guests);
  const seated = new Set(w.seating?.items.flatMap((t) => t.places));
  const unseated = roster.filter((p) => !seated.has(p.id)).length;
  const entries = w.tasks
    .map((task, index) => ({
      task,
      index,
      finished:
        taskDone(task, w, guests, unseated) || alreadyPlanned(w, task.name),
    }))
    .filter(
      ({ task }) =>
        !suppliers.some(
          (row) => row.omitted && row.kind === bookingTasks[task.name],
        ),
    )
    .sort(
      (a, b) =>
        Number(a.finished) - Number(b.finished) ||
        (a.task.due || "9999").localeCompare(b.task.due || "9999") ||
        Number(!!b.task.priority) - Number(!!a.task.priority),
    );
  const complete = entries.filter((e) => e.finished).length;
  const progress = entries.length
    ? Math.round((100 * complete) / entries.length)
    : 0;
  const dueSoon = entries.filter(
    (e) =>
      !e.finished &&
      e.task.due &&
      Date.parse(e.task.due) <= Date.parse(today()) + 7 * 86400000,
  );
  const activity = guests
    .flatMap((g) => [
      g.replied_at && {
        time: g.replied_at,
        text:
          g.guest_name +
          " · " +
          (g.attending
            ? g.attending +
              " kommer" +
              (g.attending < g.seats
                ? " · " + (g.seats - g.attending) + " kommer ikke"
                : "")
            : "Kommer ikke"),
      },
      g.reminded_at && {
        time: g.reminded_at,
        text: "Påminnelse · " + g.guest_name,
      },
      g.sent_at && { time: g.sent_at, text: "Invitasjon · " + g.guest_name },
    ])
    .filter((e): e is { time: string; text: string } => !!e)
    .sort((a, b) => b.time.localeCompare(a.time))
    .slice(0, 4);
  const unsent = guests.filter(
    (g) => g.attending === null && !g.sent_at,
  ).length;
  const waiting = guests.filter(
    (g) => g.attending === null && g.sent_at && !g.reminded_at,
  ).length;
  const summary = totalsFor(w.costs, forecast);
  const designed = !!Object.keys(w.invitation || {}).length;
  const actions: [string, number, boolean?][] = [];
  if (!w.event_date) actions.push(["Velg bryllupsdato", 4]);
  if (!guests.length)
    actions.push(["Legg til gjester eller importer Excel", 1]);
  if (offers && canPublish)
    actions.push(["Se mottatte tilbud (" + offers + ")", 13]);
  if (!w.budget) actions.push(["Sett totalbudsjett", 2]);
  if (waiting && w.event_date)
    actions.push(["Følg opp " + waiting + " husstander", 12, true]);
  if (unsent && w.event_date)
    actions.push(
      designed
        ? ["Velg mottakere til invitasjonen", 12]
        : ["Utform invitasjonen", 5],
    );
  if (missing.length) actions.push(["Fyll inn manglende avtalepriser", 10]);
  if (unseated) actions.push(["Finn plass til " + unseated + " gjester", 6]);
  if (
    !w.venue &&
    !booked.some((r) => r.kind === "venue") &&
    !w.skipped_suppliers?.includes("venue")
  )
    actions.push(["Finn lokale", 14]);
  if (
    guests.some(
      (g) => g.attending && g.members?.some((m) => m.allergy || m.diet),
    )
  )
    actions.push(["Gå gjennom matbehov", 8]);
  if (summary.possible > 0)
    actions.push([
      "Undersøk mulig besparelse på " + formatNok(summary.possible),
      2,
    ]);
  if (w.event_date && !w.program?.length)
    actions.push(["Lag program for gjestene", 9]);
  if (complete < entries.length) actions.push(["Fortsett med sjekklisten", 3]);
  if (!actions.length) actions.push(["Se planen for bryllupsdagen", 9]);
  const cards: [string, string, string, number][] = [
    ["Gjester", yes + " av " + invited, "kommer · " + pending + " venter", 1],
    [
      "Budsjett",
      missing.length && !summary.total
        ? "Pris mangler"
        : w.costs.length
          ? formatNok(summary.total)
          : "Ingen kostnader",
      missing.length
        ? "Mangler avtalepris i " + missing.length + " kategorier"
        : w.budget
          ? "av " + formatNok(w.budget)
          : "Ramme ikke satt",
      2,
    ],
    [
      "Leverandører",
      booked.length + " av " + relevant.length,
      "kategorier bestilt",
      10,
    ],
    ["Sjekkliste", complete + " av " + entries.length, "oppgaver fullført", 3],
  ];
  function go(i: number) {
    setTab(pages[i]);
  }
  const nav = { tab, go, due: dueSoon.length, offers: canPublish ? offers : 0 };
  const datePrompt = (
    <div className="panel space-y-3">
      <h2 className="text-2xl">Når skal dere gifte dere?</h2>
      <p>
        Velg en dato før dere deler invitasjoner eller ber om tilbud. Dere kan
        fortsatt planlegge resten.
      </p>
      <button className="primary" onClick={() => go(4)}>
        Velg dato →
      </button>
    </div>
  );
  const rank = (g: Guest) => (g.attending === null ? 1 : g.attending ? 0 : 2);
  const visible = guests
    .filter(
      (g) =>
        (!group || group === g.circle) &&
        [
          g.guest_name,
          g.phone,
          g.email,
          g.circle,
          ...(g.members || []).map((m) => m.name),
        ]
          .join(" ")
          .toLowerCase()
          .includes(search.trim().toLowerCase()) &&
        (!filter ||
          (filter === "unsent"
            ? g.attending === null && !g.sent_at
            : filter === "remind"
              ? g.attending === null && !!g.sent_at && !g.reminded_at
              : filter === "waiting"
                ? g.attending === null
                : filter === "yes"
                  ? (g.attending ?? 0) > 0
                  : g.attending !== null && g.attending < g.seats)),
    )
    .sort(
      (a, b) =>
        rank(a) - rank(b) || a.guest_name.localeCompare(b.guest_name, "nb"),
    );
  function openGuest(id: string) {
    select(id);
    setTab(pages[1]);
  }
  const list = (
    <div className="panel min-w-0">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl">Gjesteliste</h2>
      </div>
      {tab === pages[1] && (
        <div className="mb-4 grid gap-3 sm:grid-cols-2">
          <input
            placeholder="Søk etter navn, telefon eller e-post"
            aria-label="Søk etter navn, telefon eller e-post"
            value={search}
            onChange={(e) => searchFor(e.target.value)}
          />
          <select
            aria-label="Filtrer etter svar"
            value={filter}
            onChange={(e) => filterBy(e.target.value)}
          >
            <option value="">Alle svar</option>
            <option value="unsent">Ikke sendt</option>
            <option value="remind">Sendt · venter på svar</option>
            <option value="waiting">Venter</option>
            <option value="yes">Kommer</option>
            <option value="no">Kommer ikke</option>
          </select>
          {(groups.length > 0 || group) && (
            <select
              aria-label="Filtrer etter gruppe"
              value={group}
              onChange={(e) => groupBy(e.target.value)}
            >
              <option value="">Alle grupper</option>
              {groups.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          )}
          <p className="self-center text-sm text-stone-600">
            {visible.length} av {guests.length} husstander
          </p>
        </div>
      )}
      {tab === pages[1] && (
        <div className="hidden sm:grid sm:grid-cols-[1.2fr_1fr_1.6fr] gap-2 text-xs font-semibold text-stone-600 px-3 py-2 bg-stone-50 rounded-lg">
          <span>Fullt navn</span>
          <span>Telefonnummer</span>
          <span>E-post</span>
        </div>
      )}
      <ul className="divide-y divide-stone-100">
        {visible.map((g) => (
          <li key={g.id}>
            <button
              type="button"
              className="flex w-full flex-wrap items-center gap-3 rounded-xl p-3 text-left hover:bg-gold-50"
              aria-expanded={selected === g.id && tab === pages[1]}
              onClick={() => openGuest(g.id)}
            >
              <span
                className={
                  tab === pages[1]
                    ? "grid w-full gap-2 text-sm sm:grid-cols-[1.2fr_1fr_1.6fr]"
                    : "contents"
                }
              >
                <span className="min-w-0 flex-1 wrap-anywhere font-medium">
                  {g.guest_name}
                  <small className="block font-normal text-stone-500">
                    {g.seats} invitert
                    {g.attending === null
                      ? g.reminded_at
                        ? " · Påminnet " +
                          formatDate(g.reminded_at.slice(0, 10))
                        : g.sent_at
                          ? " · Sendt " + formatDate(g.sent_at.slice(0, 10))
                          : " · Ikke sendt"
                      : ""}
                  </small>
                </span>
                {tab === pages[1] && (
                  <>
                    <span>{g.phone || "—"}</span>
                    <span className="break-all">{g.email || "—"}</span>
                  </>
                )}
              </span>
              <span
                className={
                  "rounded-full px-3 py-1.5 text-xs " +
                  (g.attending === null
                    ? "bg-amber-50 text-amber-900"
                    : g.attending
                      ? "bg-emerald-50 text-emerald-900"
                      : "bg-rose-50 text-rose-900")
                }
              >
                {g.attending === null
                  ? "Venter"
                  : g.attending
                    ? g.attending +
                      " kommer" +
                      (g.attending < g.seats
                        ? " · " + (g.seats - g.attending) + " kommer ikke"
                        : "")
                    : "Avslått"}
              </span>
              <span className="text-sm text-gold-700">Åpne →</span>
              {tab === pages[1] && g.circle && (
                <span className="rounded-full bg-stone-100 px-3 py-1 text-xs">
                  {g.circle}
                </span>
              )}
              {tab === pages[1] && !!g.attending && (
                <span className="basis-full text-xs text-stone-600">
                  {Array.from({ length: g.attending }, (_, i) => {
                    const chair = chairsFor({ ...w, show_seats: true }, g).find(
                      (c) => c.person === i,
                    );
                    return (
                      <span className="mr-4 inline-block" key={i}>
                        {g.members?.[i]?.name ||
                          (g.attending === 1
                            ? g.guest_name
                            : "Gjest " + (i + 1))}{" "}
                        ·{" "}
                        {chair
                          ? chair.table + " / " + chair.seat
                          : "Ingen plass"}
                      </span>
                    );
                  })}
                </span>
              )}
              {tab === pages[1] && g.message && (
                <span className="basis-full text-sm italic text-stone-600 wrap-anywhere">
                  «{g.message}»
                </span>
              )}
              {tab === pages[1] &&
                !!g.attending &&
                g.members
                  ?.slice(0, g.attending)
                  .some((m) => m.allergy || m.diet) && (
                  <span className="basis-full text-sm font-medium text-amber-900">
                    Se Mat og allergier
                  </span>
                )}
            </button>
            {guest?.id === g.id && tab === pages[1] && (
              <InviteCard
                key={guest.token}
                guest={guest}
                wedding={w}
                demo={demo}
                busy={busy}
                change={change}
                close={() => select("")}
              />
            )}
          </li>
        ))}
      </ul>
      {!guests.length ? (
        <p>Legg til den første gjesten for å lage en invitasjon.</p>
      ) : (
        tab === pages[1] &&
        !visible.length && <p>Ingen gjester passer søket.</p>
      )}
    </div>
  );
  const tasks = (
    <Timeline
      compact={tab === pages[0]}
      entries={entries}
      w={w}
      save={async (next) => {
        const ok = await save(next);
        return ok;
      }}
      busy={busy}
      go={(i) => setTab(pages[i])}
    />
  );
  return (
    <div className="grid min-w-0 items-start gap-5 pb-24 lg:grid-cols-[215px_minmax(0,1fr)] lg:pb-0">
      <Navigation {...nav} />
      <div
        className="min-w-0 space-y-5"
        ref={panel}
        data-room-dirty={dirty}
        onChangeCapture={(e) => {
          const form = (e.target as HTMLElement).closest("form");
          if (form)
            form.dataset.draft = String(Number(form.dataset.draft || 0) + 1);
        }}
        onResetCapture={(e) => {
          delete (e.target as HTMLFormElement).dataset.draft;
        }}
      >
        {tab === pages[0] && (
          <header className="wedding-photo rounded-3xl p-7 text-white sm:p-12">
            <p className="eyebrow">
              {!w.event_date
                ? "Vår bryllupsplan"
                : days > 0
                  ? days + " dager igjen"
                  : days === 0
                    ? "I dag er dagen!"
                    : "Bryllupsdagen"}
            </p>
            <h1 className="my-4 break-words text-4xl sm:text-6xl">
              {w.couple}
            </h1>
            <p>
              {formatDate(w.event_date)}
              {w.venue && " · " + w.venue}
            </p>
            <div className="mt-6 max-w-md">
              <div className="mb-2 flex justify-between text-sm">
                <span>
                  {complete} av {entries.length} oppgaver
                </span>
                <b>{progress} %</b>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-white/25">
                <div
                  className="h-full rounded-full bg-gold-200"
                  style={{ width: progress + "%" }}
                />
              </div>
            </div>
          </header>
        )}
        {tab !== pages[0] && <Subnav {...nav} />}
        {tab === pages[0] && (
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            {cards.map(([title, value, note, index]) => (
              <button
                className="rounded-2xl border border-stone-200 bg-white p-4 text-left hover:border-gold-500"
                key={title}
                onClick={() => {
                  if (index === 1) {
                    filterBy("");
                    searchFor("");
                    groupBy("");
                    select("");
                  }
                  go(index);
                }}
              >
                <span className="flex justify-between text-sm">
                  {title}
                  <span aria-hidden="true">↗</span>
                </span>
                <strong className="my-2 block font-serif text-2xl font-normal">
                  {value}
                </strong>
                <span className="text-xs text-stone-600">{note}</span>
              </button>
            ))}
          </div>
        )}
        {tab === pages[1] && (
          <div
            className="grid grid-cols-2 gap-3 sm:grid-cols-4"
            aria-live="polite"
          >
            {stats.map(([label, n], i) => (
              <button
                key={label}
                onClick={() => {
                  filterBy(["", "yes", "no", "waiting"][i]);
                  searchFor("");
                  groupBy("");
                  openGuest("");
                }}
                aria-pressed={
                  tab === pages[1] && filter === ["", "yes", "no", "waiting"][i]
                }
                className="rounded-2xl border border-stone-200 bg-white p-5 text-left hover:border-gold-400 aria-pressed:ring-2 aria-pressed:ring-gold-500"
              >
                <span className="text-sm text-stone-600">{label}</span>
                <strong className="mt-1 block font-serif text-4xl font-normal">
                  {n}
                </strong>
              </button>
            ))}
          </div>
        )}
        {tab === pages[0] && (
          <section className="panel space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-3xl">Neste steg</h2>
            </div>
            <div className="grid gap-3 md:grid-cols-3">
              {actions.slice(0, 3).map(([name, i, follow], n) => (
                <button
                  key={name}
                  className={
                    "flex items-center justify-between gap-2 rounded-xl p-4 text-left font-medium " +
                    (n ? "bg-gold-50" : "bg-navy-900 text-white")
                  }
                  onClick={() => setTab(pages[i], undefined, follow)}
                >
                  {name}
                  <span>→</span>
                </button>
              ))}
            </div>
            <div className="grid gap-5 border-t border-stone-100 pt-5 sm:grid-cols-2">
              <div>
                <h3 className="mb-3 text-xl">Varsler og frister</h3>
                <button
                  className="block text-left text-sm text-gold-800"
                  onClick={() => setTab(pages[3])}
                >
                  {dueSoon.length} oppgaver forfalt eller med frist innen en uke
                  →
                </button>
                {dueSoon.slice(0, 3).map(({ task, index }) => (
                  <p className="mt-2 text-sm" key={index}>
                    {task.name} ·{" "}
                    <span
                      className={
                        task.due! < today() ? "text-red-800" : "text-stone-600"
                      }
                    >
                      {formatDate(task.due!)}
                    </span>
                  </p>
                ))}
                {w.deadline && (
                  <p className="mt-3 text-sm">
                    Svarfrist · {formatDate(w.deadline)}
                  </p>
                )}
                {!!unseated && (
                  <p className="mt-2 text-sm">
                    {unseated} gjester trenger plass. Kontroller endrede svar
                    før servering.
                  </p>
                )}
              </div>
              <div>
                <h3 className="mb-3 text-xl">Siste aktivitet</h3>
                {activity.length ? (
                  activity.map((a, i) => (
                    <p key={i} className="mb-2 text-sm">
                      {a.text}{" "}
                      <span className="text-stone-500">
                        · {formatDate(a.time.slice(0, 10))}
                      </span>
                    </p>
                  ))
                ) : (
                  <p className="text-sm text-stone-600">
                    Her ser dere de siste invitasjonene, påminnelsene og
                    svarene.
                  </p>
                )}
              </div>
            </div>
            <div className="flex flex-wrap gap-5 border-t border-stone-100 pt-4 text-sm">
              <Link className="minor" href="/favoritter">
                Lagrede lokaler →
              </Link>
              <button className="minor" onClick={() => go(4)}>
                Endre bryllup eller del med partner →
              </button>
            </div>
          </section>
        )}
        {tab === pages[8] && (
          <Kitchen w={w} guests={guests} demo={demo} save={save} busy={busy} />
        )}
        {tab === pages[9] && <Day w={w} save={save} busy={busy} />}
        {tab === pages[4] && team}
        {tab === pages[5] && (
          <Designer w={w} guests={guests} save={save} busy={busy} demo={demo} />
        )}
        {tab === pages[6] && (
          <FloorPlanner
            wedding={w}
            guests={guests}
            save={save}
            busy={busy}
            onDirty={markDirty}
          />
        )}
        {tab === pages[7] && (
          <Album w={w} demo={demo} save={save} busy={busy} />
        )}
        {tab === pages[11] && <RunSheet w={w} save={save} busy={busy} />}
        {tab === pages[12] &&
          (!w.event_date ? (
            datePrompt
          ) : (
            <Batch
              follow={remind}
              actor={actor}
              w={w}
              guests={guests}
              demo={demo}
              add={importGuests}
              busy={busy}
            />
          ))}
        {tab === pages[1] && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-start gap-3">
              <details className="flex-auto rounded-xl bg-white p-4">
                <summary className="cursor-pointer font-medium">
                  + Legg til gjest
                </summary>
                <NewGuestForm
                  deadline={w.deadline || w.event_date}
                  busy={busy}
                  onAdd={async (newGuest, openCard) => {
                    const ok = await change(newGuest, "add");
                    if (ok) {
                      filterBy("");
                      searchFor("");
                      groupBy("");
                      select(openCard ? newGuest.id : "");
                      if (openCard)
                        requestAnimationFrame(() =>
                          document
                            .getElementById("invite-card")
                            ?.scrollIntoView({ block: "center" }),
                        );
                    }
                    return ok;
                  }}
                />
              </details>
              <details className="flex-auto rounded-xl bg-white p-4">
                <summary className="cursor-pointer font-medium">
                  Excel · importer eller eksporter
                </summary>
                <GuestExcel
                  guests={guests}
                  room={w.seating}
                  busy={busy}
                  add={importGuests}
                />
              </details>
              <button className="secondary" onClick={() => setTab(pages[12])}>
                Send SMS eller e-post →
              </button>
            </div>
            {list}
          </div>
        )}
        {tab === pages[13] &&
          (!w.event_date ? (
            datePrompt
          ) : canPublish ? (
            <Couple
              key={w.owner_id || "demo"}
              initial={service}
              report={countOffers}
              w={w}
              demo={demo}
              busy={busy}
              save={save}
              forecast={forecast}
              budget={() => setTab(pages[2])}
            />
          ) : (
            <p className="panel">
              Bare eieren av bryllupet kan publisere og administrere
              forespørsler. Tilbud som er lagt til i budsjettet, er synlige for
              begge.
            </p>
          ))}
        {[pages[2], pages[10], pages[14]].includes(tab) && (
          <Budget
            key={tab}
            w={w}
            demo={demo}
            busy={busy}
            yes={yes}
            pending={pending}
            save={save}
            market={canPublish ? (kind) => setTab(pages[13], kind) : undefined}
            suppliers={tab !== pages[2]}
            finding={tab === pages[14]}
            findPage={() => go(14)}
            go={() => setTab(tab === pages[2] ? pages[10] : pages[2])}
          />
        )}
        {tab === pages[3] && tasks}
        {tab === pages[4] && (
          <Settings
            busy={busy}
            wedding={w}
            save={async (wedding) => {
              const ok = await save(wedding);
              if (ok) {
                showTab(pages[0]);
                history.replaceState(null, "", "#plan-0");
                window.scrollTo(0, 0);
              }
              return ok;
            }}
          />
        )}
      </div>
    </div>
  );
}
