import { useState } from "react";
import type { Guest, Wedding, GuestAction } from "@/lib/wedding";
import { formatDate } from "@/lib/format";
export default function Share({
  g,
  w,
  url,
  change,
  busy,
  demo,
}: {
  g: Guest;
  w: Wedding;
  url: string;
  change: (g: Guest, a: GuestAction) => Promise<boolean>;
  busy: boolean;
  demo: boolean;
}) {
  const [notice, tell] = useState("");
  const reminder = !!g.sent_at && g.attending === null;
  const body =
    "Hei " +
    g.guest_name +
    "! " +
    (reminder ? "En liten påminnelse om bryllupet vårt" : "Vi gifter oss") +
    " " +
    formatDate(w.event_date) +
    ". Svar innen " +
    formatDate(w.deadline || w.event_date) +
    " her: " +
    url +
    " Hilsen " +
    w.couple;
  const phone = (g.phone || "").replace(/\s/g, "");
  const email = g.email || "";
  const title = "Bryllup · " + w.couple;
  return (
    <section className="my-4 rounded-xl bg-white p-4 text-left">
      <h4 className="font-serif text-xl">
        {reminder ? "Påminnelse" : "Del invitasjonen"}
      </h4>
      <p className="my-3 text-sm wrap-anywhere">{body}</p>
      {demo ? (
        <p className="text-sm">Deling er slått av i demoen.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {/^\+?\d{8,15}$/.test(phone) && (
            <a
              className="secondary"
              href={
                "sms:" +
                phone +
                (/iPhone|iPad/i.test(navigator.userAgent) ? "&" : "?") +
                "body=" +
                encodeURIComponent(body)
              }
            >
              Åpne SMS
            </a>
          )}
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
    </section>
  );
}
