import { useState } from "react";
import type { Guest } from "@/lib/wedding";
import { formatDate } from "@/lib/format";
import GuestFields, { readGuestFields } from "./GuestFields";

type Method = "qr" | "manual";

// "Legg til gjest": either a personal QR code from us, or a guest the couple
// invited themselves (paper, SMS, phone) whose reply they register by hand.
export default function NewGuestForm({
  deadline,
  busy,
  onAdd,
}: {
  deadline: string;
  busy: boolean;
  /** Returns true when saved. openCard says whether to show the QR code afterwards. */
  onAdd: (guest: Guest, openCard: boolean) => Promise<boolean>;
}) {
  const [method, setMethod] = useState<Method>("qr");
  const [error, setError] = useState("");
  const [formKey, setFormKey] = useState(0);
  const manual = method === "manual";
  return (
    <form
      key={formKey}
      className="panel grid gap-4 lg:order-last"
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
        if (await onAdd(guest, !manual)) setFormKey(formKey + 1);
      }}
    >
      <h2 className="text-2xl">Legg til gjest</h2>
      <fieldset className="grid gap-2">
        <legend className="mb-1 font-medium">Hvordan inviterer dere?</legend>
        {(
          [
            ["qr", "Personlig lenke, SMS, e-post eller QR-kode"],
            ["manual", "Vi har invitert selv (papir, SMS, telefon)"],
          ] as const
        ).map(([value, label]) => (
          <label key={value} className="choice">
            <input
              type="radio"
              name="method"
              className="size-4 accent-navy-800"
              checked={method === value}
              onChange={() => setMethod(value)}
            />
            {label}
          </label>
        ))}
      </fieldset>
      <GuestFields showReply={manual} showNote={manual} />
      <button className="primary" disabled={busy}>
        {manual || !deadline ? "Legg til gjest" : "Lag personlig QR-kode"}
      </button>
      {error && <p role="alert">{error}</p>}
      <p className="text-sm text-stone-600">
        {manual
          ? "Gjesten kommer med i gjestelisten, budsjettet og bordplanen. Dere kan endre svaret senere, og lage QR-kode om dere vil."
          : `Svarfrist ${formatDate(deadline)}. Svar oppdateres hvert 15. sekund.`}
      </p>
    </form>
  );
}
