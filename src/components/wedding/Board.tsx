import { Designer } from "./Stationery";
import GuestExcel from "./GuestExcel";
import Album from "./Album";
import Floor from "./Floor";
import { useState } from "react";
import Link from "next/link";
import {
  today,
  totals,
  type Plan,
  type Wedding,
  type Guest,
} from "@/lib/wedding";
import { formatDate, formatNok } from "@/lib/format";
import Settings from "./Settings";
import InviteCard from "./InviteCard";

type Props = {
  importGuests: (rows: Guest[]) => Promise<boolean>;
  plan: Plan;
  busy: boolean;
  save: (w: Wedding) => Promise<boolean>;
  change: (g: Guest, action: "add" | "remove" | "renew") => Promise<boolean>;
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
];
export default function Board({
  plan: { wedding: w, guests },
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
  const visible = guests.filter(
    (g) =>
      g.guest_name.toLowerCase().includes(search.trim().toLowerCase()) &&
      (!filter ||
        (filter === "waiting"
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
            placeholder="Søk etter navn"
            aria-label="Søk etter navn"
            value={search}
            onChange={(e) => searchFor(e.target.value)}
          />
          <select
            aria-label="Filtrer etter svar"
            value={filter}
            onChange={(e) => filterBy(e.target.value)}
          >
            <option value="">Alle svar</option>
            <option value="waiting">Venter</option>
            <option value="yes">Kommer</option>
            <option value="no">Kommer ikke</option>
          </select>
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
              <span className="grid size-10 place-items-center rounded-full bg-gold-100 font-serif text-lg">
                {g.guest_name[0]}
              </span>
              <span className="min-w-24 flex-1 wrap-anywhere font-medium">
                {g.guest_name}
                <small className="block font-normal text-stone-500">
                  {g.seats} invitert
                </small>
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
              <span className="text-sm text-gold-700">QR →</span>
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
        {[0, 5, 1, 6, 7, 2, 3, 4]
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
      {tab === pages[5] && (
        <Designer w={w} guests={guests} save={save} busy={busy} demo={demo} />
      )}
      {tab === pages[6] && (
        <Floor
          w={w}
          guests={guests}
          save={save}
          busy={busy}
          dirty={markDirty}
        />
      )}
      {tab === pages[7] && <Album w={w} demo={demo} save={save} busy={busy} />}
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
          <form
            className="panel grid gap-4 lg:order-last"
            onSubmit={async (e) => {
              e.preventDefault();
              const f = e.currentTarget;
              const data = new FormData(f);
              const name = String(data.get("guest")).trim();
              if (!name) return;
              const id = crypto.randomUUID();
              if (
                await change(
                  {
                    id,
                    guest_name: name,
                    seats: Number(data.get("seats")),
                    attending: null,
                    note: "",
                    token: crypto.randomUUID(),
                  },
                  "add",
                )
              ) {
                f.reset();
                filterBy("");
                searchFor("");
                select(id);
                requestAnimationFrame(() =>
                  document
                    .getElementById("invite-card")
                    ?.scrollIntoView({ block: "center" }),
                );
              }
            }}
          >
            <h2 className="text-2xl">Ny invitasjon</h2>
            <label>
              Navn på gjest eller husstand
              <input
                name="guest"
                required
                maxLength={100}
                placeholder="Nora og Elias"
              />
            </label>
            <label>
              Antall inviterte, inkludert følge
              <input
                name="seats"
                type="number"
                min={1}
                max={12}
                required
                defaultValue={1}
              />
            </label>
            <button className="primary" disabled={busy}>
              Lag personlig QR-kode
            </button>
            <p className="text-sm text-stone-600">
              Svarfrist {formatDate(w.deadline || w.event_date)}. Klikk på et
              navn for å åpne invitasjonen. Svar oppdateres hvert 15. sekund.
            </p>
          </form>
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
