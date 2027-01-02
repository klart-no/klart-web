import { useState } from "react";
import LanguageChoice from "./LanguageChoice";
import {
  invitationPath,
  type Language,
  recipient,
  smsDraft,
  whatsappDraft,
} from "@/lib/invitations";
import type { Wedding } from "@/lib/wedding";
import { themes } from "../Stationery";

export default function TestInvitation({
  w,
  initialLanguage,
}: {
  w: Wedding;
  initialLanguage: Language;
}) {
  const [phone, setPhone] = useState("");
  const number = recipient({ phone }, "sms");
  const [language, setLanguage] = useState<Language>(initialLanguage);
  const path = invitationPath(
    language,
    "test-" + Math.max(0, themes.indexOf(w.invitation?.theme ?? "")),
  );
  const message = () =>
    (language === "en"
      ? "TEST – Hi Hansen family! Try your invitation here: "
      : "TEST – Hei Familien Hansen! Prøv invitasjonen her: ") +
    location.origin +
    path;
  return (
    <details className="rounded-xl bg-stone-50 p-4">
      <summary className="cursor-pointer">Send testinvitasjon</summary>
      <p className="my-3 text-sm">
        Prøv den lagrede malen med en fiktiv familie. Svar lagres ikke. Du
        sender selv fra Meldinger eller WhatsApp.
      </p>
      <LanguageChoice value={language} change={setLanguage} />
      <label>
        Ditt mobilnummer
        <input
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
      </label>
      <div className="mt-3 flex flex-wrap gap-3">
        <button
          className="secondary"
          disabled={!number}
          onClick={() => {
            const apple =
              /iPhone|iPad|iPod/.test(navigator.userAgent) ||
              (navigator.platform === "MacIntel" &&
                navigator.maxTouchPoints > 1);
            location.href = smsDraft(number, message(), apple);
          }}
        >
          Åpne test i Meldinger
        </button>
        <button
          type="button"
          className="secondary"
          disabled={!number}
          onClick={() =>
            window.open(
              whatsappDraft(number, message()),
              "_blank",
              "noopener,noreferrer",
            )
          }
        >
          Åpne test i WhatsApp
        </button>
        <a className="minor" href={path} target="_blank" rel="noreferrer">
          Åpne test her
        </a>
      </div>
    </details>
  );
}
