import { useState } from "react";
import type { Guest, Wedding, GuestAction } from "@/lib/wedding";
import { type Language, invitationText } from "@/lib/invitations";
export default function Share({
  language,
  g,
  w,
  url,
  change,
  busy,
  demo,
}: {
  language: Language;
  g: Guest;
  w: Wedding;
  url: string;
  change: (g: Guest, a: GuestAction) => Promise<boolean>;
  busy: boolean;
  demo: boolean;
}) {
  const [notice, tell] = useState("");
  const reminder = !!g.sent_at && g.attending === null;
  const body = invitationText(w, g, reminder, url, "", language);
  const email = g.email || "";
  const title = (language === "en" ? "Wedding · " : "Bryllup · ") + w.couple;
  return (
    <details className="my-4 rounded-xl bg-white p-4 text-left">
      <summary className="cursor-pointer">
        Andre delingsvalg og sendestatus
      </summary>
      <h4 className="font-serif text-xl">
        {reminder ? "Påminnelse" : "Del invitasjonen"}
      </h4>
      <p className="my-3 text-sm wrap-anywhere">{body}</p>
      {demo ? (
        <p className="text-sm">Deling er slått av i demoen.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {/^[^@\s]+@[^@\s]+$/.test(email) && (
            <a
              className="secondary"
              href={
                "mailto:" +
                encodeURIComponent(email) +
                "?subject=" +
                encodeURIComponent(title) +
                "&body=" +
                encodeURIComponent(body)
              }
            >
              Åpne e-post
            </a>
          )}
          {typeof navigator.share === "function" && (
            <button
              className="minor"
              onClick={() =>
                void navigator
                  .share({ title, text: body })
                  .catch(() => tell("Deling avbrutt."))
              }
            >
              Del …
            </button>
          )}
          <button
            className="minor"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(body);
                tell("Tekst kopiert");
              } catch {
                tell("Marker og kopier teksten ovenfor.");
              }
            }}
          >
            Kopier tekst
          </button>
        </div>
      )}
      <p className="my-3 text-sm">
        Legg til telefon eller e-post under «Rediger gjest». Send fra egen app
        og marker deretter manuelt.
      </p>
      {g.attending === null && (
        <button
          disabled={busy}
          className="minor"
          onClick={() =>
            void change(
              {
                ...g,
                [reminder ? "reminded_at" : "sent_at"]:
                  new Date().toISOString(),
              },
              "delivery",
            )
          }
        >
          {reminder ? "Marker påminnelse sendt" : "Marker som sendt"}
        </button>
      )}
      {g.sent_at && (
        <button
          className="minor"
          disabled={busy}
          onClick={() =>
            void change({ ...g, sent_at: null, reminded_at: null }, "delivery")
          }
        >
          Tilbakestill sendestatus
        </button>
      )}
      {notice && <p role="status">{notice}</p>}
    </details>
  );
}
