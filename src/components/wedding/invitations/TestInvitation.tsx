import { useState } from "react";
import { recipient, smsDraft } from "@/lib/invitations";
import type { Wedding } from "@/lib/wedding";
import { themes } from "../Stationery";

export default function TestInvitation({ w }: { w: Wedding }) {
  const [phone, setPhone] = useState("");
  const number = recipient({ phone }, "sms");
  const path =
    "/invitasjon#test-" +
    Math.max(0, themes.indexOf(w.invitation?.theme ?? ""));
  return (
    <details className="rounded-xl bg-stone-50 p-4">
      <summary className="cursor-pointer">Send testinvitasjon</summary>
      <p className="my-3 text-sm">
        Prøv den lagrede malen med en fiktiv familie. Svar lagres ikke. Du
        sender selv fra Meldinger.
      </p>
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
            location.href = smsDraft(
              number,
              "TEST – Hei Familien Hansen! Prøv invitasjonen her: " +
                location.origin +
                path,
              apple,
            );
          }}
        >
          Åpne test i Meldinger
        </button>
        <a className="minor" href={path} target="_blank" rel="noreferrer">
          Åpne test her
        </a>
      </div>
    </details>
  );
}
