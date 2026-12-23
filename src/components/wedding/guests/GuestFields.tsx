import People from "../People";
import { readMembers } from "@/lib/wedding";
import { useState } from "react";
import type { Guest } from "@/lib/wedding";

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
    seats,
    attending,
    note,
    circle: String(data.get("circle") || "").trim(),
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
}: {
  guest?: Guest;
  showReply?: boolean;
  showNote?: boolean;
}) {
  const [seats, setSeats] = useState(guest?.seats ?? 1);
  const [reply, setReply] = useState(
    guest?.attending === null || guest?.attending === undefined
      ? ""
      : String(guest.attending),
  );
  const safeReply = reply !== "" && Number(reply) > seats ? "" : reply;
  return (
    <>
      <label>
        Navn på gjest eller husstand
        <input
          name="guest"
          required
          maxLength={100}
          placeholder="Nora og Elias"
          defaultValue={guest?.guest_name}
        />
      </label>
      <label>
        Antall inviterte, inkludert følge
        <input
          name="seats"
          type="number"
          min={1}
          max={maxSeats}
          required
          value={seats}
          onChange={(e) => setSeats(Number(e.target.value) || 1)}
        />
      </label>
      <details>
        <summary className="cursor-pointer font-medium">
          Telefon og e-post (valgfritt)
        </summary>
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
          E-post
          <input
            name="email"
            type="email"
            maxLength={254}
            defaultValue={guest?.email}
          />
        </label>
      </details>
      {showReply && (
        <label>
          Svar
          <select
            name="reply"
            value={safeReply}
            onChange={(e) => setReply(e.target.value)}
          >
            <option value="">Venter på svar</option>
            {Array.from({ length: Math.min(12, seats) }, (_, i) => (
              <option key={i} value={seats - i}>
                {seats === 1 ? "Kommer" : `${seats - i} kommer`}
              </option>
            ))}
            <option value="0">Kommer ikke</option>
          </select>
        </label>
      )}
      <details>
        <summary className="cursor-pointer font-medium">
          Personer, bordgruppe og matbehov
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
          members={guest?.members}
          count={showReply && safeReply !== "" ? Number(safeReply) : seats}
        />
      </details>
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
