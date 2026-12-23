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
import { useState } from "react";
import Link from "next/link";
import {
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
  plan: { wedding: w, guests },
  team,
  importGuests,
  busy,
  save,
  change,
  demo,
}: Props) {
  const [tab, showTab] = useState(pages[0]);
  const [dirty, markDirty] = useState(false);
  function setTab(page: string) {
    if (page === tab) return;
    if (dirty && !confirm("Forlate siden uten å lagre bordplanen?")) return;
    markDirty(false);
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
  const complete = w.tasks.filter((t) => t.done).length;
  const stats = [
    ["Inviterte", invited],
    ["Kommer", yes],
    ["Kommer ikke", no],
    ["Venter på svar", pending],
  ] as const;
  const roster = people(guests);
  const seated = new Set(w.seating?.items.flatMap((t) => t.places));
  const unseated = roster.filter((p) => !seated.has(p.id)).length;
  const unsent = guests.filter(
    (g) => g.attending === null && !g.sent_at,
  ).length;
  const waiting = guests.filter(
    (g) => g.attending === null && g.sent_at,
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
      [g.guest_name, g.phone, g.email]
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase()) &&
      (!filter ||
        (filter === "unsent"
          ? g.attending === null && !g.sent_at
          : filter === "remind"
            ? g.attending === null && !!g.sent_at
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
    <div className="panel">
      <h2 className="mb-4 text-2xl">
        Sjekkliste · {complete}/{w.tasks.length}
      </h2>
      {w.tasks.map((task, i) => (
        <div key={i} className="flex items-center justify-between gap-3 py-2">
          <label className={task.done ? "line-through text-stone-500" : ""}>
            <input
              type="checkbox"
              className="mr-3 size-5 align-middle accent-navy-800"
              checked={task.done}
              disabled={busy}
              onChange={() =>
                save({
                  ...w,
                  tasks: w.tasks.map((t, j) =>
                    i === j ? { ...t, done: !t.done } : t,
                  ),
                })
              }
            />
            {task.name}
          </label>
          {tab === pages[3] && (
            <button
              className="minor"
              disabled={busy}
              onClick={() =>
                save({ ...w, tasks: w.tasks.filter((_, j) => i !== j) })
              }
            >
              Fjern
            </button>
          )}
        </div>
      ))}
      {tab === pages[0] ? (
        <button className="minor mt-5" onClick={() => setTab(pages[3])}>
          Endre sjekkliste →
        </button>
      ) : (
        <form
          className="mt-6 flex flex-wrap items-end gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const f = e.currentTarget;
            const name = String(new FormData(f).get("task")).trim();
            if (
              name &&
              (await save({ ...w, tasks: [...w.tasks, { name, done: false }] }))
            )
              f.reset();
          }}
        >
          <label className="grow">
            Ny oppgave
            <input name="task" required maxLength={160} />
          </label>
          <button className="primary" disabled={busy}>
            Legg til
          </button>
        </form>
      )}
    </div>
  );
  return (
    <>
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
      </header>
      <nav aria-label="Bryllupsplan" className="flex flex-wrap gap-2">
        {[0, 1, 5, 6, 8, 2, 9, 7, 3, 4]
          .map((i) => pages[i])
          .map((p) => (
            <button
              key={p}
              onClick={() => setTab(p)}
              aria-pressed={tab === p}
              className={
                "rounded-full px-4 py-2.5 text-sm font-medium " +
                (tab === p
                  ? "bg-navy-900 text-white"
                  : "bg-white hover:bg-gold-100")
              }
            >
              {p}
            </button>
          ))}
      </nav>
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
              {guests.length - unsent} av {guests.length} husstander invitert ·{" "}
              {yes - unseated} av {yes} plassert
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
                    select("");
                    setTab(pages[index]);
                  }}
                >
                  {label}
                  <span>→</span>
                </button>
              ))}
          </div>
          {w.estimate && (
            <p className="text-sm">
              Ved {w.estimate} gjester er anslaget {formatNok(cost(w.estimate))}{" "}
              av {formatNok(w.budget)}.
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
      {tab === pages[7] && <Album w={w} demo={demo} save={save} busy={busy} />}
      {tab === pages[1] && (
        <Batch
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
            if (ok) setTab(pages[0]);
            return ok;
          }}
        />
      )}
    </>
  );
}
