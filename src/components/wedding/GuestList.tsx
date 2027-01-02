/** Household search, RSVP filters and seat details. The board keeps the filters when switching pages. */

import { formatDate } from "@/lib/format";
import {
  chairsFor,
  chairIndex,
  totals,
  type Guest,
  type GuestAction,
  type Wedding,
} from "@/lib/wedding";
import { useMemo, useState } from "react";
import GuestExcel from "./GuestExcel";
import NewGuestForm from "./guests/NewGuestForm";
import InviteCard from "./InviteCard";
export function useGuestFilters() {
  const [group, groupBy] = useState("");
  const [selected, select] = useState("");
  const [filter, filterBy] = useState("");
  const [search, searchFor] = useState("");
  function resetGuests() {
    filterBy("");
    searchFor("");
    groupBy("");
    select("");
  }
  return {
    selected,
    select,
    group,
    groupBy,
    search,
    searchFor,
    filter,
    filterBy,
    resetGuests,
  };
}
export default function GuestList({
  w,
  guests,
  change,
  importGuests,
  demo,
  busy,
  filters,
  invite,
}: {
  w: Wedding;
  guests: Guest[];
  change: (g: Guest, action: GuestAction) => Promise<boolean>;
  importGuests: (rows: Guest[]) => Promise<boolean>;
  demo: boolean;
  busy: boolean;
  filters: ReturnType<typeof useGuestFilters>;
  invite: (id?: string) => void;
}) {
  const {
    selected,
    select,
    group,
    groupBy,
    search,
    searchFor,
    filter,
    filterBy,
  } = filters;
  const positions = useMemo(() => chairIndex(w.seating), [w.seating]);
  const groups = [
    ...new Set(guests.map((g) => g.circle).filter((c): c is string => !!c)),
  ].sort();
  const guest = guests.find((g) => g.id === selected);
  const { invited, yes, no, pending } = totals(guests);
  const unsent = guests.reduce(
    (sum, g) => sum + (g.attending === null && !g.sent_at ? g.seats : 0),
    0,
  );
  const stats = [
    ["Inviterte", invited, ""],
    ["Kommer", yes, "yes"],
    ["Kommer ikke", no, "no"],
    ["Ikke sendt", unsent, "unsent"],
    ["Venter på svar", pending - unsent, "waiting"],
  ] as const;
  const rank = (g: Guest) => (g.attending === null ? 1 : g.attending ? 0 : 2);
  const visible = guests
    .filter(
      (g) =>
        (!group || group === g.circle) &&
        [
          g.guest_name,
          String(g.invitation_no || ""),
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
                ? g.attending === null && !!g.sent_at
                : filter === "yes"
                  ? (g.attending ?? 0) > 0
                  : g.attending !== null && g.attending < g.seats)),
    )
    .sort(
      (a, b) =>
        rank(a) - rank(b) || a.guest_name.localeCompare(b.guest_name, "nb"),
    );
  function openGuest(id: string) {
    select(selected === id ? "" : id);
  }
  const list = (
    <div className="panel min-w-0">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl">Gjesteliste</h2>
      </div>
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
          <option value="remind">Kan påminnes</option>
          <option value="waiting">Sendt · venter på svar</option>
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
          {visible.length} av {guests.length} husstander · Tallene over viser
          personer. Trykk på et navn for detaljer.
        </p>
      </div>
      <div className="hidden md:grid md:grid-cols-[1.2fr_1fr_2fr] gap-3 text-xs font-semibold text-stone-600 px-3 py-2 bg-stone-50 rounded-lg">
        <span>Navn</span>
        <span>Svar</span>
        <span className="grid grid-cols-2">
          <span>Bord og plass</span>
          <span>Mat og allergier</span>
        </span>
      </div>
      <ul className="divide-y divide-stone-100">
        {visible.map((g) => {
          const seats = chairsFor({ ...w, show_seats: true }, g, positions);
          return (
            <li key={g.id}>
              <button
                type="button"
                className="grid grid-cols-[1fr_auto] md:grid-cols-[1.2fr_1fr_2fr] w-full items-start gap-3 rounded-xl p-3 text-left hover:bg-gold-50 text-sm"
                aria-expanded={selected === g.id}
                onClick={() => openGuest(g.id)}
              >
                <span className="wrap-anywhere font-medium">
                  {selected === g.id ? "▾ " : "▸ "}
                  {g.guest_name}
                  <small className="block font-normal text-stone-600">
                    {g.invitation_no && "Nr. " + g.invitation_no + " · "}
                    {g.seats} invitert {g.circle && " · " + g.circle}
                    {g.attending === null &&
                      (g.reminded_at
                        ? " · Påminnet " +
                          formatDate(g.reminded_at.slice(0, 10))
                        : g.sent_at
                          ? " · Sendt " + formatDate(g.sent_at.slice(0, 10))
                          : "")}
                  </small>
                </span>
                <span
                  className={
                    "justify-self-start rounded-xl px-2 py-1 text-xs " +
                    (g.attending === null
                      ? "bg-amber-50 text-amber-900"
                      : g.attending
                        ? "bg-emerald-50 text-emerald-900"
                        : "bg-rose-50 text-rose-900")
                  }
                >
                  {g.attending === null
                    ? g.sent_at
                      ? "Venter på svar"
                      : "Ikke sendt"
                    : g.attending
                      ? g.attending +
                        " kommer" +
                        (g.attending < g.seats
                          ? " · " + (g.seats - g.attending) + " kommer ikke"
                          : "")
                      : "Kommer ikke"}
                </span>
                <span className="col-span-full md:col-span-1 text-xs text-stone-700 space-y-2">
                  {g.attending ? (
                    Array.from({ length: g.attending }, (_, i) => {
                      const chair = seats.find((c) => c.person === i),
                        m = g.members?.[i];
                      return (
                        <span
                          key={i}
                          className="grid grid-cols-2 wrap-anywhere"
                        >
                          {(g.attending! > 1 ||
                            (m?.name && m.name !== g.guest_name)) && (
                            <strong className="col-span-full">
                              {m?.name || "Gjest " + (i + 1)}
                            </strong>
                          )}
                          <span>
                            {chair
                              ? chair.table + " · plass " + chair.seat
                              : "Ikke plassert"}
                          </span>
                          <span>
                            <span className="md:hidden">Mat · </span>
                            {m?.consent && (m.allergy || m.diet)
                              ? [m.allergy, m.diet].filter(Boolean).join(", ")
                              : "Ingen behov oppgitt"}
                          </span>
                        </span>
                      );
                    })
                  ) : (
                    <span className="hidden md:block">—</span>
                  )}
                </span>
              </button>
              {g.attending === null && !g.reminded_at && g.phone && (
                <button
                  className="minor mb-3 ml-3"
                  disabled={busy}
                  onClick={() => invite(g.id)}
                >
                  {g.sent_at ? "Send påminnelse" : "Inviter"} · {g.guest_name} →
                </button>
              )}
              {guest?.id === g.id && (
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
          );
        })}
      </ul>
      {!guests.length ? (
        <p>Legg til den første gjesten for å lage en invitasjon.</p>
      ) : (
        !visible.length && <p>Ingen gjester passer søket.</p>
      )}
    </div>
  );
  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5" aria-live="polite">
        {stats.map(([label, n, status]) => (
          <button
            key={label}
            onClick={() => {
              filterBy(status);
              searchFor("");
              groupBy("");
              openGuest("");
            }}
            aria-pressed={filter === status}
            className="rounded-2xl border border-stone-200 bg-white p-5 text-left hover:border-gold-400 aria-pressed:ring-2 aria-pressed:ring-gold-500"
          >
            <span className="text-sm text-stone-600">{label}</span>
            <strong className="mt-1 block font-serif text-4xl font-normal">
              {n}
            </strong>
          </button>
        ))}
      </div>
      <div className="space-y-4">
        <div className="flex flex-wrap items-start gap-3">
          <details className="flex-auto rounded-xl bg-white p-4">
            <summary className="cursor-pointer font-medium">
              + Legg til gjest
            </summary>
            <NewGuestForm
              guests={guests}
              invite={invite}
              busy={busy}
              onAdd={async (newGuest) => {
                const ok = await change(newGuest, "add");
                if (ok) {
                  filterBy("");
                  searchFor("");
                  groupBy("");
                  select("");
                }
                return ok;
              }}
            />
          </details>
          <div className="min-w-0 flex-auto">
            <GuestExcel
              guests={guests}
              room={w.seating}
              busy={busy}
              add={async (rows) => {
                const ok = await importGuests(rows);
                if (ok) filters.resetGuests();
                return ok;
              }}
            />
          </div>
          <button className="secondary" onClick={() => invite()}>
            Velg gjester til SMS eller WhatsApp →
          </button>
        </div>
        <p className="text-sm text-stone-600">
          Invitasjoner bruker navn og mobilnummer fra denne listen. Svar via den
          personlige lenken vises her.
        </p>
        {list}
      </div>
    </>
  );
}
