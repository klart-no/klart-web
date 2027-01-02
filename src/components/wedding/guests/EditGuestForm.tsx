import { useState } from "react";
import { keepInvitees, type Guest } from "@/lib/wedding";
import GuestFields, { readGuestFields } from "./GuestFields";

// Change a guest's name, number invited and reply by hand,
// for example when someone answers by phone instead of through the QR code.
export default function EditGuestForm({
  guest,
  busy,
  onSave,
  onCancel,
}: {
  guest: Guest;
  busy: boolean;
  onSave: (guest: Guest) => Promise<boolean>;
  onCancel: () => void;
}) {
  const [original] = useState(guest);
  const conflict = original.revision !== guest.revision;
  const [error, setError] = useState("");
  return (
    <form
      className="mx-auto grid max-w-md gap-4 text-left"
      onSubmit={async (e) => {
        e.preventDefault();
        if (conflict) return;
        const fields = readGuestFields(e.currentTarget);
        if (!fields) {
          setError("Sjekk navn, antall og svar.");
          return;
        }
        if (fields.attending !== null)
          fields.members = keepInvitees(original, fields.members, fields.seats);
        if (await onSave({ ...guest, ...fields })) onCancel();
      }}
    >
      <h4 className="font-serif text-xl">Rediger gjest og svar</h4>
      {conflict && (
        <p role="alert">
          Svaret er endret mens du redigerte. Avbryt og åpne på nytt for å se
          siste svar.
        </p>
      )}
      <GuestFields guest={original} showNote />
      {error && <p role="alert">{error}</p>}
      <div className="flex flex-wrap gap-3">
        <button className="primary" disabled={busy || conflict}>
          Lagre
        </button>
        <button type="button" className="minor" onClick={onCancel}>
          Avbryt
        </button>
      </div>
    </form>
  );
}
