import { useState } from "react";
import type { Guest } from "@/lib/wedding";

import GuestFields, { readGuestFields } from "./GuestFields";

// "Legg til gjest": either a personal QR code from us, or a guest the couple
// invited themselves (paper, SMS, phone) whose reply they register by hand.
export default function NewGuestForm({
  invite,
  busy,
  onAdd,
}: {
  invite: () => void;
  busy: boolean;
  onAdd: (guest: Guest) => Promise<boolean>;
}) {
  const [manual, setManual] = useState(false);
  const [saved, setSaved] = useState("");
  const [error, setError] = useState("");
  const [formKey, setFormKey] = useState(0);

  return (
    <form
      key={formKey}
      className="panel grid min-w-0 gap-4 lg:order-last"
      onChange={() => setSaved("")}
      onSubmit={async (e) => {
        e.preventDefault();
        const fields = readGuestFields(e.currentTarget);
        if (!fields) {
          setError("Sjekk navn, antall og svar.");
          return;
        }
        setError("");
        const guest: Guest = {
          ...fields,
          sent_at: manual ? new Date().toISOString() : null,
          attending: manual ? fields.attending : null,
          id: crypto.randomUUID(),
          token: crypto.randomUUID(),
        };
        if (await onAdd(guest)) {
          setSaved(guest.guest_name);
          setManual(false);
          setFormKey(formKey + 1);
        }
      }}
    >
      {saved && (
        <div role="status" className="rounded-xl bg-stone-50 p-3 text-sm">
          {saved} er lagt til i gjestelisten.{" "}
          <button type="button" className="minor" onClick={invite}>
            Velg gjester til SMS →
          </button>
        </div>
      )}
      <GuestFields showReply={manual} showNote={manual}>
        <label className="choice text-sm">
          <input
            type="checkbox"
            checked={manual}
            onChange={(e) => setManual(e.target.checked)}
          />
          Vi har allerede sendt invitasjonen selv
        </label>
      </GuestFields>
      {manual && (
        <p className="text-sm">
          Registrer svaret ovenfor, eller la det stå på «Venter på svar».
        </p>
      )}
      <button className="primary" disabled={busy}>
        Legg til gjest
      </button>
      {error && <p role="alert">{error}</p>}
      {!manual && (
        <p className="text-sm text-stone-600">
          Ingen SMS sendes når dere lagrer. Lenke og QR-kode finner dere i
          gjestelisten.
        </p>
      )}
    </form>
  );
}
