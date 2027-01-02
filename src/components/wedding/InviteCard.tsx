import HouseholdNames from "@/components/wedding/guests/HouseholdNames";
import LanguageChoice from "./invitations/LanguageChoice";
import { invitationPath, type Language } from "@/lib/invitations";
import Share from "./Share";
import { QRCodeCanvas } from "qrcode.react";
import { useState, useRef } from "react";
import { formatDate } from "@/lib/format";
import type { Wedding, Guest, GuestAction } from "@/lib/wedding";
import EditGuestForm from "./guests/EditGuestForm";
type Props = {
  guest: Guest;
  wedding: Wedding;
  demo: boolean;
  busy: boolean;
  change: (g: Guest, action: GuestAction) => Promise<boolean>;
  close: () => void;
};
export default function InviteCard({
  guest: g,
  wedding: w,
  demo,
  busy,
  change,
  close,
}: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [copied, setCopied] = useState("");
  const [editing, setEditing] = useState(false);
  const [language, setLanguage] = useState<Language>(g.language ?? "nb");
  const url =
    location.origin + invitationPath(language, (demo ? "demo-" : "") + g.token);
  function download() {
    if (!canvas.current) return;
    const a = document.createElement("a");
    a.href = canvas.current.toDataURL("image/png");
    a.download = "Invitasjon-" + g.guest_name + ".png";
    a.click();
  }
  return (
    <div id="invite-card" className="my-4 rounded-2xl bg-ivory p-4 text-center">
      <div className="flex justify-end">
        <button onClick={close} className="minor">
          Lukk
        </button>
      </div>
      <p className="text-sm wrap-anywhere">
        {[g.phone, g.email].filter(Boolean).join(" · ") ||
          "Ingen kontaktinformasjon"}
      </p>
      <HouseholdNames guest={g} />
      {editing ? (
        <EditGuestForm
          guest={g}
          busy={busy}
          onSave={(next) => change(next, "edit")}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <button className="secondary mb-4" onClick={() => setEditing(true)}>
          Rediger gjest eller registrer svar
        </button>
      )}
      <h3 className="font-serif text-2xl">{w.couple}</h3>
      <p className="mt-2 text-sm">
        {formatDate(w.event_date)} · {g.guest_name}
      </p>
      {!w.event_date ? (
        <p>Velg bryllupsdato i Innstillinger for å dele invitasjonen.</p>
      ) : (
        <>
          <LanguageChoice value={language} change={setLanguage} />
          <QRCodeCanvas
            ref={canvas}
            size={900}
            marginSize={4}
            level="M"
            value={url}
            title={"Invitasjon til " + g.guest_name}
            style={{
              width: "min(100%,210px)",
              height: "auto",
              margin: "16px auto",
            }}
          />
          <p className="mx-auto max-w-md text-sm">
            {demo
              ? "Testlenken virker bare i denne nettleseren."
              : "Del kun med denne husstanden. Alle med lenken kan lese og endre svaret til og med svarfristen. Deretter vises invitasjonen og eventuelle plassnumre ut bryllupsdagen."}
          </p>
          <div className="my-4 flex flex-wrap justify-center gap-3">
            <a href={url} target="_blank" rel="noreferrer" className="primary">
              Åpne invitasjon
            </a>
            <button className="minor" onClick={download}>
              Last ned PNG
            </button>
            <button
              className="minor"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(url);
                  setCopied("Lenken er kopiert");
                } catch {
                  setCopied("Åpne invitasjonen og kopier adressen.");
                }
              }}
            >
              Kopier lenke
            </button>
          </div>
          <p role="status">{copied}</p>
          <Share
            language={language}
            g={g}
            w={w}
            busy={busy}
            demo={demo}
            change={change}
            url={url}
          />
        </>
      )}
      {g.message && <p>Hilsen · {g.message}</p>}
      {g.note && (
        <p className="mb-4 whitespace-pre-wrap text-sm">Internt · {g.note}</p>
      )}
      <div className="flex flex-wrap justify-center gap-4 text-xs">
        <button
          disabled={busy}
          onClick={() => {
            if (
              confirm(
                "Den gamle lenken og QR-koden slutter å virke for denne husstanden. Svaret beholdes. Du kan dele den nye lenken selv. Fortsette?",
              )
            )
              void change(
                {
                  ...g,
                  sent_at: null,
                  reminded_at: null,
                  token: crypto.randomUUID(),
                },
                "renew",
              );
          }}
        >
          Deaktiver gammel lenke og lag ny QR-kode
        </button>
        <button
          className="text-red-800"
          disabled={busy || !w.event_date}
          onClick={() => {
            if (
              confirm("Slette invitasjonen og svaret til " + g.guest_name + "?")
            )
              void change(g, "remove");
          }}
        >
          Slett invitasjon
        </button>
      </div>
    </div>
  );
}
