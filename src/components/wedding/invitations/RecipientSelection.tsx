import HouseholdNames from "@/components/wedding/guests/HouseholdNames";
/** The wedding's guest list is the only address book. A search only narrows the visible rows. */
import MessageEditor from "./MessageEditor";
import { useState } from "react";
import { recipient } from "@/lib/invitations";
import type { InvitationFlow, InvitationProps } from "./useInvitationFlow";
type Props = Pick<InvitationProps, "guests" | "openGuests"> & {
  flow: InvitationFlow;
};
export default function RecipientSelection({
  flow,
  guests,
  openGuests,
}: Props) {
  const [query, search] = useState("");
  const {
    reset,
    reminder,
    setReminder,
    groups,
    group,
    setGroup,
    setSelected,
    eligible,
    chosen,
    capacity,
    allowed,
    selected,
    setPreviewVersion,
    version,
    setStep,
    setNotice,
    setResults,
  } = flow;
  const term = query.trim().toLowerCase().replace(/\s/g, "");
  const visible = eligible.filter((g) =>
    (
      [
        g.invitation_no,
        g.guest_name,
        ...(g.members || []).map((m) => m.name),
      ].join(" ") +
      " " +
      (g.phone || "") +
      " " +
      recipient(g, "sms")
    )
      .toLowerCase()
      .replace(/\s/g, "")
      .includes(term),
  );
  const available = visible
    .filter((g) => allowed(g) && !selected.includes(g.id))
    .slice(0, Math.max(0, capacity - chosen.length));
  return (
    <div className="space-y-4">
      <fieldset>
        <legend className="mb-2 font-medium">Hvordan vil dere sende?</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {(
            ["phone", "whatsapp", flow.canBatch ? "batch" : "practice"] as const
          ).map((method) => (
            <button
              type="button"
              key={method}
              aria-pressed={flow.method === method}
              className="rounded-xl border border-stone-200 p-4 text-left text-sm aria-pressed:border-navy-900 aria-pressed:bg-navy-900 aria-pressed:text-white"
              onClick={() => {
                setPreviewVersion("");
                setNotice("");
                setResults([]);
                flow.setMethod(method);
              }}
            >
              <strong className="mb-1 block text-base">
                {method === "phone"
                  ? "SMS fra egen mobil"
                  : method === "whatsapp"
                    ? "WhatsApp"
                    : "Samlet SMS"}
              </strong>
              {method === "phone"
                ? "Én om gangen i Meldinger."
                : method === "whatsapp"
                  ? "Velg flere og send én privat melding om gangen."
                  : method === "batch"
                    ? "NordicOccasions sender én privat SMS til hver husstand."
                    : "Prøv med flere gjester. Ingen SMS sendes."}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="rounded-xl bg-stone-50 p-4 text-sm">
        <p>
          Velg mottakere fra gjestelisten. Hver husstand får én personlig
          svarlenke.
        </p>
        <button className="minor mt-2" onClick={openGuests}>
          {guests.length
            ? "Endre gjester eller mobilnummer"
            : "Legg til gjester i gjestelisten"}{" "}
          →
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        {["Ny invitasjon", "Påminnelse"].map((label, i) => (
          <button
            key={label}
            className="rounded-full border border-stone-200 px-4 py-2 text-sm aria-pressed:bg-navy-900 aria-pressed:text-white"
            aria-pressed={reminder === !!i}
            onClick={() => {
              reset();
              setReminder(!!i);
              search("");
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="text-sm text-stone-600">
        {reminder
          ? "Viser inviterte som ikke har svart eller fått en påminnelse."
          : "Viser gjester uten registrert svar eller utsendt invitasjon."}
      </p>
      <div className="flex flex-wrap gap-3">
        <label className="min-w-0 flex-1">
          Søk i listen
          <input
            type="search"
            placeholder="Navn eller mobilnummer"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        {!!groups.length && (
          <label>
            Gruppe
            <select
              value={group}
              onChange={(e) => {
                setGroup(e.target.value);
                reset();
              }}
            >
              <option value="">Alle grupper</option>
              {groups.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <strong role="status">
          {chosen.length} {chosen.length === 1 ? "husstand" : "husstander"} ·{" "}
          {chosen.reduce((n, g) => n + g.seats, 0)} personer · {chosen.length}{" "}
          {flow.whatsapp ? "WhatsApp" : "SMS"}
        </strong>
        {flow.completed > 0 && chosen.length > 0 && (
          <p>Fortsett der dere slapp. {flow.completed} er merket sendt.</p>
        )}
        <button
          className="minor"
          disabled={!available.length}
          onClick={() =>
            setSelected([...selected, ...available.map((g) => g.id)])
          }
        >
          {available.length
            ? "Velg " + available.length + " til"
            : "Ingen flere tilgjengelige"}
        </button>
        {!!selected.length && (
          <button className="minor" onClick={reset}>
            Fjern alle valg
          </button>
        )}
      </div>
      <div className="max-h-72 divide-y divide-stone-200 overflow-auto rounded-xl border border-stone-200">
        {!visible.length && (
          <p className="p-4">
            {term
              ? "Ingen treff."
              : reminder
                ? "Ingen å minne på i dette utvalget."
                : "Ingen nye mottakere i dette utvalget."}
          </p>
        )}
        {visible.map((g) => {
          const phone = recipient(g, "sms"),
            ok = allowed(g),
            checked = ok && selected.includes(g.id);
          return (
            <label
              key={g.id}
              className="choice cursor-pointer p-3 has-checked:bg-gold-50"
            >
              <input
                type="checkbox"
                checked={checked}
                disabled={!ok || (!checked && chosen.length >= capacity)}
                onChange={() =>
                  setSelected(
                    checked
                      ? selected.filter((id) => id !== g.id)
                      : [...selected, g.id],
                  )
                }
              />
              <span className="flex min-w-0 flex-1 flex-wrap justify-between gap-x-4 wrap-anywhere">
                <span>
                  {g.invitation_no && "Nr. " + g.invitation_no + " · "}
                  {g.guest_name}
                </span>
                <span className="text-sm">{phone || g.phone}</span>
                <HouseholdNames guest={g} />
                {!ok && (
                  <small className="w-full text-amber-900">
                    {phone
                      ? "Nummeret brukes av flere husstander. Rett det i gjestelisten."
                      : "Legg inn et gyldig mobilnummer i gjestelisten."}
                  </small>
                )}
              </span>
            </label>
          );
        })}
      </div>
      {flow.bulk && <MessageEditor flow={flow} />}
      {flow.live && chosen.length > capacity && (
        <p role="alert">
          Velg færre mottakere. Dere har {capacity} forsøk igjen.
        </p>
      )}
      <button
        className="primary"
        disabled={!chosen.length || chosen.length > capacity}
        onClick={() => {
          setPreviewVersion(version);
          setStep("preview");
          setNotice("");
          setResults([]);
          document.getElementById("invitation-flow")?.scrollIntoView();
        }}
      >
        {flow.whatsapp
          ? "Klargjør WhatsApp-meldinger"
          : flow.bulk
            ? "Se personlige SMS-er"
            : "Skriv og del SMS"}{" "}
        {chosen.length ? "(" + chosen.length + ")" : ""} →
      </button>
    </div>
  );
}
