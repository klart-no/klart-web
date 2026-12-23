import Timeline from "./Timeline";
import { people } from "@/lib/floor";
import Kitchen from "./Kitchen";
import Day from "./Day";
import Savings from "./Savings";
import { Designer } from "./Stationery";
import Batch from "./Batch";
import GuestExcel from "./GuestExcel";
import Album from "./Album";
import FloorPlanner from "./floor/FloorPlanner";
import NewGuestForm from "./guests/NewGuestForm";
import { useState, useEffect } from "react";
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
const pages = [
  "Oversikt",
  "Gjester og QR",
  "Budsjett",
  "Sjekkliste",
  "Innstillinger",
  "Invitasjoner",
  "Bordplan",
  "Fotoalbum",
  "Catering",
  "Program",
];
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
  const [group, groupBy] = useState("");
  const groups = [
    ...new Set(guests.map((g) => g.circle).filter((c): c is string => !!c)),
  ].sort();
  const [formDirty, markForm] = useState(false);
  useEffect(() => {
    if (!formDirty) return;
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = "";
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [formDirty]);

  const [dirty, markDirty] = useState(false);
  function setTab(page: string) {
    if (page === tab) return;
    if (dirty && !confirm("Forlate siden uten å lagre bordplanen?")) return;
    if (formDirty && !confirm("Forlate siden uten å lagre skjemaet?")) return;
    markForm(false);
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
  const cost = (n: number) =>
    w.costs.reduce((sum, x) => sum + x.fixed + n * x.per, 0);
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
      finished: taskDone(task, w, guests, unseated),
    }))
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
          (g.attending ? g.attending + " kommer" : "Kommer ikke"),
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
  const nextSteps: [string, number, string][] = [
    ...(!guests.length
      ? [
          ["Legg til gjester eller importer Excel", 1, ""] as [
            string,
            number,
            string,
          ],
        ]
      : []),
    ...(!w.invitation
      ? [["Utform invitasjonen", 5, ""] as [string, number, string]]
      : []),
    [unsent ? "Send til " + unsent + " husstander" : "", 1, "unsent"],
    [waiting ? "Følg opp " + waiting + " husstander" : "", 1, "remind"],
    [unseated ? "Finn plass til " + unseated + " gjester" : "", 6, ""],
    [!w.program?.length ? "Lag dagens program" : "", 9, ""],
    ["Se etter besparelser", 2, ""],
    ["Sjekk matbehov", 8, ""],
  ];
  const visible = guests.filter(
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
  );
  function openGuest(id: string) {
    select(id);
    setTab(pages[1]);
  }
  const list = (
    <div className="panel min-w-0">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl">Gjesteliste</h2>
        {tab === pages[0] && (
          <button className="minor" onClick={() => openGuest("")}>
            Legg til gjester →
          </button>
        )}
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
        {(tab === pages[0] ? guests.slice(-5).reverse() : visible).map((g) => (
          <li key={g.id}>
            <button
              type="button"
              className="flex w-full flex-wrap items-center gap-3 rounded-xl p-3 text-left hover:bg-gold-50"
              aria-expanded={selected === g.id && tab === pages[1]}
              onClick={() => openGuest(g.id)}
            >
              {tab === pages[0] && (
                <span className="grid size-10 place-items-center rounded-full bg-gold-100 font-serif text-lg">
                  {g.guest_name[0]}
                </span>
              )}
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
                      : "bg-stone-100")
                }
              >
                {g.attending === null
                  ? "Venter"
                  : g.attending
                    ? g.attending + " kommer"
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
                        {g.members?.[i]?.name || "Gjest " + (i + 1)} ·{" "}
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
                    Matbehov registrert · se Catering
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
  const budget = (
    <div className="panel">
      <h2 className="text-2xl">Budsjett</h2>
      <p className="my-3 text-2xl font-semibold">
        {formatNok(cost(yes))}{" "}
        <span className="text-sm font-normal text-stone-600">
          av {formatNok(w.budget)}
        </span>
      </p>
      <progress
        className="w-full accent-navy-800"
        max={w.budget || 1}
        value={cost(yes)}
      />
      <p className="my-2">
        {formatNok(Math.abs(w.budget - cost(yes)))}{" "}
        {cost(yes) > w.budget ? "over budsjett" : "igjen"}
      </p>
      <p className="text-sm text-stone-600">
        Basert på {yes} bekreftede gjester. Hvis alle som ikke har svart kommer,
        blir summen {formatNok(cost(yes + pending))}.
      </p>
      {tab === pages[0] ? (
        <button className="minor mt-5" onClick={() => setTab(pages[2])}>
          Åpne budsjett →
        </button>
      ) : (
        <>
          <button className="minor mt-4" onClick={() => setTab(pages[4])}>
            Endre totalbudsjett
          </button>
          {w.costs.map((c, i) => (
            <div
              key={i}
              className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 pt-4"
            >
              <p>
                {c.name}
                <small className="block">
                  {formatNok(c.fixed)} fast + {formatNok(c.per)} per gjest
                </small>
              </p>
              <b>{formatNok(c.fixed + c.per * yes)}</b>
              <button
                disabled={busy}
                className="minor"
                onClick={() => {
                  if (confirm("Fjerne " + c.name + "?"))
                    void save({
                      ...w,
                      costs: w.costs.filter((_, j) => i !== j),
                    });
                }}
              >
                Fjern
              </button>
              <div className="w-full">
                <Savings cost={c} w={w} guests={yes} demo={demo} />
              </div>
            </div>
          ))}
        </>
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
        if (ok) markForm(false);
        return ok;
      }}
      busy={busy}
      go={(i) => setTab(pages[i])}
    />
  );
  const sections: [string, number[]][] = [
    ["Planlegging", [0, 3, 9]],
    ["Gjester", [1, 5, 6, 8]],
    ["Bryllupet", [2, 7, 4]],
  ];
  return (
    <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[192px_minmax(0,1fr)]">
      <nav
        aria-label="Bryllupsplan"
        className="flex flex-wrap gap-1 overflow-auto rounded-2xl bg-white p-2 xl:sticky xl:top-24 xl:block xl:max-h-[80vh] xl:p-3 print:hidden"
      >
        {sections.map(([section, ids]) => (
          <div className="contents xl:block" key={section}>
            <p className="eyebrow hidden px-3 pt-5 pb-2 text-gold-700 xl:block">
              {section}
            </p>
            {ids.map((i) => (
              <button
                key={i}
                aria-pressed={tab === pages[i]}
                onClick={() => setTab(pages[i])}
                className="shrink-0 rounded-xl px-2 py-2 text-left text-xs sm:text-sm xl:px-3 xl:py-3 font-medium whitespace-nowrap hover:bg-gold-50 aria-pressed:bg-navy-900 aria-pressed:text-white xl:block xl:w-full"
              >
                {pages[i]}
                {i === 3 && !!dueSoon.length && (
                  <span
                    aria-hidden="true"
                    className="ml-2 rounded-full bg-gold-200 px-2 py-0.5 text-xs text-navy-900"
                  >
                    {dueSoon.length}
                  </span>
                )}
              </button>
            ))}
          </div>
        ))}
      </nav>
      <div
        className="min-w-0 space-y-5"
        onChangeCapture={(e) => {
          const el = e.target as HTMLElement;
          if (el.closest("form") && !el.closest("[data-auto]")) markForm(true);
        }}
        onSubmitCapture={() => markForm(false)}
      >
        {tab === pages[0] && (
          <header className="wedding-photo rounded-3xl p-7 text-white sm:p-12">
            <p className="eyebrow">
              {days > 0
                ? days + " dager igjen"
                : days === 0
                  ? "I dag er dagen!"
                  : "Bryllupsdagen"}
            </p>
            <h1 className="my-4 text-4xl sm:text-6xl">{w.couple}</h1>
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
        {tab !== pages[0] && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-4xl">{tab}</h1>
            <button className="minor" onClick={() => setTab(pages[0])}>
              ← Til oversikten
            </button>
          </div>
        )}
        {(tab === pages[0] || tab === pages[1]) && (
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
                className="rounded-2xl border border-stone-200 bg-white p-5 text-left hover:border-gold-400"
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
              <p className="text-sm">
                {guests.length - unsent} av {guests.length} husstander invitert
                · {yes - unseated} av {yes} plassert
              </p>
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              {nextSteps
                .filter(([label]) => label)
                .map(([label, index, key]) => (
                  <button
                    className="flex items-center justify-between gap-2 rounded-xl bg-gold-100 p-4 text-left text-sm font-medium hover:bg-gold-200"
                    key={label}
                    onClick={() => {
                      filterBy(key);
                      searchFor("");
                      groupBy("");
                      select("");
                      setTab(pages[index]);
                    }}
                  >
                    {label}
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
            {w.estimate && (
              <p className="text-sm">
                Ved {w.estimate} gjester er anslaget{" "}
                {formatNok(cost(w.estimate))} av {formatNok(w.budget)}.
              </p>
            )}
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
        {tab === pages[1] && (
          <Batch
            actor={actor}
            w={w}
            guests={guests}
            demo={demo}
            add={importGuests}
            busy={busy}
          />
        )}
        {tab === pages[1] && (
          <GuestExcel
            guests={guests}
            room={w.seating}
            busy={busy}
            add={importGuests}
          />
        )}
        {tab === pages[0] && (
          <div className="grid items-start gap-6 lg:grid-cols-[1.4fr_1fr]">
            <div className="space-y-5">
              {list}
              <Link
                className="block rounded-2xl bg-gold-100 p-6 font-medium"
                href="/favoritter"
              >
                Sammenlign lagrede lokaler →
              </Link>
            </div>
            <div className="space-y-5">
              {budget}
              {tasks}
            </div>
          </div>
        )}
        {tab === pages[1] && (
          <div className="grid items-start gap-6 lg:grid-cols-[1.5fr_1fr]">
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
            {list}
          </div>
        )}
        {tab === pages[2] && (
          <div className="grid items-start gap-6 lg:grid-cols-2">
            {budget}
            <form
              className="panel grid gap-4"
              onSubmit={async (e) => {
                e.preventDefault();
                const f = e.currentTarget;
                const data = new FormData(f);
                const name = String(data.get("name")).trim();
                if (
                  name &&
                  (await save({
                    ...w,
                    costs: [
                      ...w.costs,
                      {
                        name,
                        kind: String(data.get("kind") || ""),
                        supplier: String(data.get("supplier") || "").trim(),
                        booked: data.has("booked"),
                        fixed: Number(data.get("fixed")),
                        per: Number(data.get("per")),
                      },
                    ],
                  }))
                )
                  f.reset();
              }}
            >
              <h2 className="text-2xl">Ny kostnad</h2>
              <label>
                Hva gjelder det?
                <input
                  name="name"
                  maxLength={100}
                  required
                  placeholder="Middag"
                />
              </label>
              <label>
                Sammenlign priser
                <select name="kind">
                  <option value="">Velg automatisk</option>
                  <option value="dj">DJ</option>
                  <option value="photographer">Fotograf</option>
                  <option value="venue">Lokale</option>
                  <option value="other">Ingen sammenligning</option>
                </select>
              </label>
              <label>
                Leverandør (valgfritt)
                <input name="supplier" maxLength={100} />
              </label>
              <label className="choice">
                <input type="checkbox" name="booked" />
                Allerede bestilt
              </label>
              <label>
                Fast pris (kr)
                <input
                  type="number"
                  name="fixed"
                  max={100000000}
                  min={0}
                  defaultValue={0}
                  required
                />
              </label>
              <label>
                Pris per gjest (kr)
                <input
                  type="number"
                  name="per"
                  max={10000000}
                  min={0}
                  defaultValue={0}
                  required
                />
              </label>
              <button disabled={busy} className="primary">
                Legg til kostnad
              </button>
            </form>
          </div>
        )}
        {tab === pages[3] && tasks}
        {tab === pages[4] && (
          <Settings
            busy={busy}
            wedding={w}
            save={async (wedding) => {
              const ok = await save(wedding);
              if (ok) {
                markForm(false);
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
