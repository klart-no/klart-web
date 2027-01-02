import People from "../People";
import { readMembers } from "@/lib/wedding";
import { useState } from "react";
import type { Guest } from "@/lib/wedding";
import {
  guestLanguageOf,
  guestLanguages,
  readyGuestLanguages,
} from "@/i18n/languages";

export const maxSeats = 12;

/** Reads the fields below from a submitted form. Returns null if something is wrong. */
export function readGuestFields(form: HTMLFormElement) {
  const data = new FormData(form);
  const name = String(data.get("guest") ?? "").trim();
  const seats = Number(data.get("seats"));
  const reply = String(data.get("reply") ?? "");
  const attending = reply === "" ? null : Number(reply);
  const note = String(data.get("note") ?? "").trim();
  if (!name || !Number.isInteger(seats) || seats < 1 || seats > maxSeats)
    return null;
  if (attending !== null && (attending < 0 || attending > seats)) return null;
  const members = readMembers(data, attending ?? seats);
  if (
    members.some(
      (m) =>
        m.allergy.length > 250 ||
        ((m.allergy || m.diet) && (!m.name || !m.consent)),
    )
  )
    return null;
  return {
    guest_name: name,
    invitation_no: Number(data.get("invitation_no")) || null,
    seats,
    attending,
    note,
    circle: String(data.get("circle") || "").trim(),
    language: guestLanguageOf(String(data.get("language") ?? "")),
    phone: String(data.get("phone") || "").trim(),
    email: String(data.get("email") || "").trim(),
    members,
  };
}

// Name, number invited and reply. Shared by "add guest" and "edit guest".
export default function GuestFields({
  guest,
  showReply = true,
  showNote = false,
  children,
}: {
  guest?: Guest;
  showReply?: boolean;
  showNote?: boolean;
  children?: React.ReactNode;
}) {
  const [seats, setSeats] = useState<number | "">(guest?.seats ?? 1);
  const [later, setLater] = useState(false);
  const [names, setNames] = useState<string[]>([]);
  const count = Math.max(0, Math.min(maxSeats, Math.floor(Number(seats))));
  const [reply, setReply] = useState(
    guest?.attending === null || guest?.attending === undefined
      ? ""
      : String(guest.attending),
  );
  const safeReply = reply !== "" && Number(reply) > count ? "" : reply;
  return (
    <>
      <label>
        Navn på gjest eller husstand
        <input
          name="guest"
          required
          maxLength={100}
          placeholder="F.eks. Nora eller Familien Hansen"
          defaultValue={guest?.guest_name}
        />
      </label>
      <label>
        Antall inviterte, inkludert følge
        <input
          name="seats"
          inputMode="numeric"
          type="number"
          min={1}
          max={maxSeats}
          required
          value={seats}
          onChange={(e) =>
            setSeats(e.target.value === "" ? "" : Number(e.target.value))
          }
        />
      </label>
      <label>
        Mobilnummer
        <input
          type="tel"
          name="phone"
          maxLength={30}
          pattern="[+]?[0-9 ]{8,25}"
          placeholder="+47 000 00 000"
          defaultValue={guest?.phone}
        />
      </label>
      <label>
        Språk for invitasjonen
        <select
          name="language"
          defaultValue={guestLanguageOf(guest?.language)}
        >
          {readyGuestLanguages.map((l) => (
            <option key={l} value={l}>
              {guestLanguages[l].name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Invitasjonsnr. (valgfritt)
        <input
          name="invitation_no"
          type="number"
          min={1}
          max={999999}
          defaultValue={guest?.invitation_no ?? ""}
          placeholder="Ett nummer per husstand"
        />
      </label>
      {!showReply && count > 1 && (
        <fieldset className="grid min-w-0 gap-2">
          <legend className="font-medium">Hvem inviterer dere?</legend>
          <p className="mb-1 text-sm text-stone-600">
            Én invitasjon til nummeret over. Skriv ett navn per person, også
            mottakeren. Navnene vises i svarskjemaet.
          </p>
          {Array.from({ length: count }, (_, i) => (
            <input
              key={i}
              required={!later}
              pattern={String.raw`.*\S.*`}
              name={"person" + i}
              aria-label={"Navn på gjest " + (i + 1)}
              placeholder={"Gjest " + (i + 1) + " · Fullt navn"}
              autoComplete="off"
              maxLength={100}
              value={names[i] ?? ""}
              onChange={(e) => {
                const next = names.slice();
                next[i] = e.target.value;
                setNames(next);
              }}
            />
          ))}
          <label className="choice text-sm">
            <input
              type="checkbox"
              checked={later}
              onChange={(e) => setLater(e.target.checked)}
            />
            La gjestene fylle inn manglende navn selv
          </label>
        </fieldset>
      )}
      <details>
        <summary className="cursor-pointer font-medium">
          E-post (valgfritt)
        </summary>
        <label>
          E-post
          <input
            name="email"
            type="email"
            maxLength={254}
            defaultValue={guest?.email}
          />
        </label>
      </details>
      {children}
      {showReply && (
        <label>
          Svar
          <select
            name="reply"
            value={safeReply}
            onChange={(e) => setReply(e.target.value)}
          >
            <option value="">Venter på svar</option>
            {Array.from({ length: count }, (_, i) => (
              <option key={i} value={count - i}>
                {seats === 1 ? "Kommer" : `${count - i} kommer`}
              </option>
            ))}
            <option value="0">Kommer ikke</option>
          </select>
        </label>
      )}
      {showReply && (
        <details open={!!guest && count > 1 && safeReply === ""}>
          <summary className="cursor-pointer font-medium">
            Rediger navn, bordgruppe og matbehov
          </summary>
          <label>
            Bordgruppe (valgfritt)
            <input
              name="circle"
              defaultValue={guest?.circle}
              maxLength={60}
              placeholder="F.eks. studievenner"
            />
          </label>
          <p className="text-sm">
            Bruk samme gruppe på flere husstander for å prioritere samme bord.
          </p>
          <People
            members={
              guest?.members ??
              names.map((name) => ({
                name,
                allergy: "",
                diet: "",
                consent: false,
              }))
            }
            count={safeReply !== "" ? Number(safeReply) : count}
          />
        </details>
      )}
      {showNote && (
        <label>
          Internt notat · kun for dere
          <textarea
            name="note"
            rows={2}
            maxLength={500}
            defaultValue={guest?.note}
          />
        </label>
      )}
    </>
  );
}
