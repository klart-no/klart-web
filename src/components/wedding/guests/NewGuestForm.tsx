import { useState } from "react";
import type { Guest } from "@/lib/wedding";

import GuestFields, { readGuestFields } from "./GuestFields";

// "Legg til gjest": either a personal QR code from us, or a guest the couple
// invited themselves (paper, SMS, phone) whose reply they register by hand.
export default function NewGuestForm({
  guests,
  invite,
  busy,
  onAdd,
}: {
  guests: Guest[];
  invite: (id: string) => void;
  busy: boolean;
  onAdd: (guest: Guest) => Promise<boolean>;
}) {
  const [manual, setManual] = useState(false);
  const [saved, setSaved] = useState<Guest>();
  const [error, setError] = useState("");
  const [formKey, setFormKey] = useState(0);

  return (
    <form
      key={formKey}
      className="panel grid min-w-0 gap-4 lg:order-last"
      onChange={() => setSaved(undefined)}
      onSubmit={async (e) => {
        e.preventDefault();
        const fields = readGuestFields(e.currentTarget);
        if (!fields) {
          setError("Sjekk navn, antall og svar.");
          return;
        }
        const existing =
          fields.invitation_no &&
          guests.find((g) => g.invitation_no === fields.invitation_no);
        if (existing) {
          setError(
            "Invitasjon nr. " +
              fields.invitation_no +
              " tilhører " +
              existing.guest_name +
              ". Åpne den i gjestelisten og øk antallet for å legge til flere.",
          );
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
          setSaved(guest);
          setManual(false);
          setFormKey(formKey + 1);
        }
      }}
    >
      {saved && (
        <div role="status" className="rounded-xl bg-stone-50 p-3 text-sm">
          <strong>{saved.guest_name} er lagt til</strong>
          <p>
            {saved.seats} {saved.seats === 1 ? "person" : "personer"} · 1
            invitasjon
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            {!saved.sent_at && saved.phone && (
              <button
                type="button"
                className="primary"
                onClick={() => invite(saved.id)}
              >
                Send invitasjon →
              </button>
            )}
            <button
              type="button"
              className="minor"
              onClick={(e) => {
                const input =
                  e.currentTarget.form?.querySelector<HTMLInputElement>(
                    "[name=guest]",
                  );
                setSaved(undefined);
                input?.focus();
              }}
            >
              Legg til flere gjester
            </button>
          </div>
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
          Ingen meldinger sendes når dere lagrer. Lenke og QR-kode finner dere i
          gjestelisten.
        </p>
      )}
    </form>
  );
}
