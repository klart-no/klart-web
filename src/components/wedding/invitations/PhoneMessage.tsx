/** Hand off exactly one message. Opening the app is never proof of delivery. */
import { useState } from "react";
import { smsDraft, whatsappDraft } from "@/lib/invitations";
type Props = {
  whatsapp: boolean;
  phone: string;
  text: string;
  busy: boolean;
  mark: () => Promise<boolean>;
};
export default function PhoneMessage({
  whatsapp,
  phone,
  text,
  busy,
  mark,
}: Props) {
  const [opened, setOpened] = useState(false);
  const [feedback, notify] = useState("");
  return (
    <div className="space-y-3">
      <p className="text-sm">
        {whatsapp ? (
          "Sjekk mottakeren i WhatsApp og trykk Send. Gå tilbake hit for å merke meldingen som sendt."
        ) : (
          <>
            Åpne Meldinger på telefonen, sjekk nummer og tekst, og trykk Send
            der. Hvis teksten mangler, kopier den her og lim den inn.
          </>
        )}
      </p>
      <div className="flex flex-wrap gap-3">
        <button
          className="primary"
          disabled={busy}
          onClick={() => {
            if (whatsapp) {
              window.open(
                whatsappDraft(phone, text),
                "_blank",
                "noopener,noreferrer",
              );
              setOpened(true);
              return;
            }
            const apple =
              /iPhone|iPad|iPod/.test(navigator.userAgent) ||
              (navigator.platform === "MacIntel" &&
                navigator.maxTouchPoints > 1);
            setOpened(true);
            window.location.href = smsDraft(phone, text, apple);
          }}
        >
          {whatsapp ? "Åpne WhatsApp" : "Åpne Meldinger"}
        </button>
        <button
          className="secondary"
          disabled={busy}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(text);
              setOpened(true);
              notify(
                "Kopiert. Lim inn teksten i " +
                  (whatsapp ? "WhatsApp-chatten med " : "en SMS til ") +
                  phone +
                  ".",
              );
            } catch {
              notify("Marker og kopier teksten ovenfor manuelt.");
              setOpened(true);
            }
          }}
        >
          {whatsapp ? "Kopier melding" : "Kopier SMS"}
        </button>
      </div>
      {opened && (
        <div className="space-y-2 rounded-xl bg-stone-50 p-3 text-sm">
          <p>
            Har du sendt meldingen til {phone}? Bekreft her for å oppdatere
            gjestelisten.
          </p>
          <button
            className="minor"
            disabled={busy}
            onClick={async () => {
              if (!(await mark()))
                notify(
                  "Kunne ikke oppdatere status. Sjekk gjestelisten før du prøver igjen.",
                );
            }}
          >
            Ja, merk som sendt
          </button>
        </div>
      )}
      <p role="status" className="text-sm">
        {feedback}
      </p>
    </div>
  );
}
