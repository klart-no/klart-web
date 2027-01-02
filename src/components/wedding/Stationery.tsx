/** Render invitations and printable QR cards. Local design drafts are separate from the saved guest view. */
import { type Wedding, type Design, type Guest } from "@/lib/wedding";
import { formatDate } from "@/lib/format";
import { QRCodeSVG } from "qrcode.react";
import { useState, useEffect, useId } from "react";

import { invitationPath, type Language } from "@/lib/invitations";
import { directionOf } from "@/i18n/languages";
import { displayDate, fill, guestPage } from "@/lib/guestMessages";
import LanguageChoice from "./invitations/LanguageChoice";
import Artwork, { illustrations } from "./invitations/Artwork";
export const themes = [
  "Fjord",
  "Oliven",
  "Silke",
  "Midnatt",
  "Peon",
  "Art déco",
  "Eukalyptus",
  "Stjernehimmel",
  ...illustrations,
  "Lofoten",
  "Pioner",
  "Skogslys",
  "Levende lys",
];
const palette = [
  "#f4e4bf",
  "#415c46",
  "#873f50",
  "#ffe4a3",
  "#943952",
  "#ffe09c",
  "#346757",
  "#e6d4ff",
  "#91432d",
  "#224e50",
  "#814434",
  "#f9da99",
  "#fff2d7",
  "#fff8ee",
  "#fff1c2",
  "#fff4d5",
];
type Details = Pick<
  Wedding,
  "couple" | "venue" | "event_date" | "greeting" | "deadline" | "invitation"
>;
export function Stationery({
  w,
  guest,
  language = "nb",
  link,
}: {
  w: Details;
  guest: string;
  language?: Language;
  link?: string;
}) {
  const en = language === "en";
  const t = guestPage(language);
  const date = (iso: string) => displayDate(iso, language);
  const d = w.invitation || {};
  // Text the couple wrote is shown as written: Norwegian for Norwegian, their
  // English text for English. The other languages show the practical details
  // in English when there are any, and a standard greeting.
  const details = language === "nb" ? d.details : d.detailsEn || d.details;
  const greeting = en
    ? d.greetingEn || t.greeting
    : language === "nb"
      ? w.greeting
      : t.greeting;
  const theme = Math.max(0, themes.indexOf(d.theme ?? ""));
  return (
    <article
      lang={language}
      dir={directionOf(language)}
      className={"stationery design" + theme + (d.modern ? " modern" : "")}
    >
      <div className="rounded-[inherit] border border-current/40 px-5 py-10 sm:px-9">
        <div
          style={{
            color: /^#[0-9a-f]{6}$/i.test(d.accent || "")
              ? d.accent
              : palette[theme],
          }}
        >
          {theme >= 8 && theme < 12 ? (
            <Artwork index={theme - 8} />
          ) : theme >= 4 && theme < 8 ? (
            <svg
              aria-hidden="true"
              viewBox="-100 -35 200 70"
              className="mx-auto mb-5 w-44"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
            >
              {theme === 4 &&
                [0, 30, 60, 90, 120, 150].map((a) => (
                  <ellipse
                    key={a}
                    rx="12"
                    ry="30"
                    transform={"rotate(" + a + ")"}
                  />
                ))}
              {theme === 5 &&
                [0, 1, 2].map((i) => (
                  <path
                    key={i}
                    transform={"scale(" + (1 - i * 0.24) + ")"}
                    d="M-92 0 H-40 L0 -32 L40 0 H92 M-40 0 L0 32 L40 0"
                  />
                ))}
              {theme === 6 &&
                [-1, 1].map((x) => (
                  <g key={x} transform={"scale(" + x + " 1)"}>
                    <path d="M0 20Q50 12 80 -24" />
                    {[1, 2, 3, 4].map((i) => (
                      <g
                        key={i}
                        transform={
                          "translate(" + i * 15 + " " + (19 - 1.8 * i * i) + ")"
                        }
                      >
                        <ellipse
                          rx="5"
                          ry="12"
                          cy="-12"
                          transform="rotate(-22)"
                        />
                        <ellipse
                          rx="5"
                          ry="11"
                          cy="11"
                          transform="rotate(-60)"
                        />
                      </g>
                    ))}
                  </g>
                ))}
              {theme === 7 &&
                [-2, -1, 0, 1, 2].map((i) => (
                  <path
                    key={i}
                    transform={
                      "translate(" +
                      i * 38 +
                      " 0) scale(" +
                      (1 - Math.abs(i) * 0.3) +
                      ")"
                    }
                    d="M0 -30 Q2 0 22 0 Q2 0 0 30 Q-2 0 -22 0 Q-2 0 0 -30Z"
                  />
                ))}
            </svg>
          ) : (
            <div
              aria-hidden="true"
              className="mx-auto mb-6 flex h-9 w-16 justify-center"
            >
              <span className="size-9 shrink-0 rounded-full border-2" />
              <span className="-ml-3 size-9 shrink-0 rounded-full border-2" />
            </div>
          )}
          <p className="eyebrow">
            {en
              ? d.headingEn || t.married
              : language === "nb"
                ? d.heading || t.married
                : t.married}
          </p>
          <h1 className="my-5 text-4xl sm:text-5xl">{w.couple}</h1>
        </div>
        {d.photo?.startsWith("data:image/jpeg;base64,") && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={d.photo}
            alt={t.photoAlt}
            className={
              "mx-auto mb-4 object-cover " +
              (d.frame === "arch"
                ? "w-52 aspect-[4/5] rounded-t-full"
                : d.frame === "wide"
                  ? "w-full aspect-[2/1] rounded-xl"
                  : d.frame === "circle"
                    ? "w-48 aspect-square rounded-full"
                    : "max-h-48 max-w-full rounded-xl")
            }
          />
        )}
        <p className="text-lg font-medium">
          {date(w.event_date)}
          {d.time && " · " + fill(t.clock, { time: d.time })}
        </p>
        <p>{w.venue}</p>
        <div className="mx-auto my-6 w-12 border-t border-current/50" />
        <p className="font-serif text-2xl">
          {t.dear} {guest}
        </p>
        <p className="mt-3 whitespace-pre-line">{greeting}</p>
        {details && (
          <p className="mt-5 whitespace-pre-line text-sm">{details}</p>
        )}
        {link && (
          <QRCodeSVG
            title={t.qrTitle}
            value={link}
            size={136}
            marginSize={4}
            className="mx-auto mt-6"
          />
        )}
        <p className="mt-5 text-sm">
          {link ? t.scanToRsvp + " · " : ""}
          {fill(t.rsvpBy, { date: date(w.deadline || w.event_date) })}
        </p>
      </div>
    </article>
  );
}
export function Designer({
  w,
  guests,
  demo,
  save,
  busy,
  onContinue,
  batchLanguage,
  setBatchLanguage,
}: {
  w: Wedding;
  guests: Guest[];
  demo: boolean;
  busy: boolean;
  onContinue: () => void;
  batchLanguage?: Language;
  setBatchLanguage: (lang?: Language) => void;
  save: (w: Wedding) => Promise<boolean>;
}) {
  const formId = useId();
  const [saveError, setSaveError] = useState("");
  const draftKey = "no-design-" + (demo ? "demo" : w.owner_id);
  const [local] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem(draftKey) || "null");
    } catch {
      return null;
    }
  });
  const [d, set] = useState<Design>(local?.invitation || w.invitation || {});
  const [issue, notice] = useState("");
  const [text, write] = useState<string>(local?.greeting ?? w.greeting);
  // Postgres may return these flat design fields in a different order.
  const original = w.invitation || {};
  const changed =
    text !== w.greeting ||
    (Object.keys({ ...original, ...d }) as (keyof Design)[]).some(
      (key) => d[key] !== original[key],
    );
  useEffect(() => {
    try {
      if (changed)
        sessionStorage.setItem(
          draftKey,
          JSON.stringify({ invitation: d, greeting: text }),
        );
      else sessionStorage.removeItem(draftKey);
    } catch {
      notice("Kan ikke mellomlagre. Lagre før du bytter side.");
    }
  }, [d, text, draftKey, changed]);

  const [expanded, expand] = useState(false);
  const [bulk, printAll] = useState(false);
  useEffect(() => {
    if (!bulk) return;
    const timer = setTimeout(() => {
      window.print();
      printAll(false);
    }, 300);
    return () => clearTimeout(timer);
  }, [bulk]);
  const [id, pick] = useState("");
  const [saved, mark] = useState(false);
  const current = guests.find((g) => g.id === id);
  const language = batchLanguage ?? current?.language ?? "nb";
  const draft = {
    ...w,
    invitation: Object.keys(d).length ? d : { modern: false },
    greeting: text,
  };
  const update = (v: Design) => {
    set({ ...d, ...v });
    mark(false);
  };
  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <form
        id={formId}
        data-design-changed={changed || undefined}
        className="panel space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          if (busy) return;
          const proceed =
            (e.nativeEvent as SubmitEvent).submitter?.getAttribute("name") ===
            "chooseRecipients";
          if (proceed && !changed) {
            onContinue();
            return;
          }
          setSaveError("");
          const version = form.dataset.draft;
          const ok = await save(draft);
          if (!ok || version !== form.dataset.draft) {
            mark(false);
            setSaveError(
              ok
                ? "Du endret invitasjonen under lagring. Lagre på nytt."
                : "Kunne ikke lagre invitasjonen. Sjekk feilmeldingen og prøv igjen.",
            );
            return;
          }
          delete form.dataset.draft;
          set(draft.invitation);
          mark(true);
          if (proceed) {
            // The designer unmounts before its draft-cleanup effect can run.
            try {
              sessionStorage.removeItem(draftKey);
            } catch {
              /* Storage may be disabled. */
            }
            onContinue();
          }
        }}
      >
        <h2 className="text-3xl" id="designer">
          Utform invitasjonen
        </h2>
        <button
          type="button"
          className="secondary sticky top-2 z-10 lg:hidden"
          onClick={() =>
            document.getElementById("card-preview")?.scrollIntoView()
          }
        >
          Forhåndsvisning ↓
        </button>
        {!w.event_date && (
          <p>
            Dere kan lagre utkastet nå. Velg bryllupsdato i Innstillinger før
            dere deler QR-koder.
          </p>
        )}
        {changed && (
          <p className="text-sm">
            Utkast i denne fanen. Lagre for å oppdatere gjestenes side.{" "}
            <button
              type="button"
              className="underline"
              onClick={() => {
                set(w.invitation || {});
                write(w.greeting);
              }}
            >
              Forkast utkast
            </button>
          </p>
        )}
        <div className="grid grid-cols-2 gap-2">
          {[0, 12, 13, 14, 15, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
            .filter(
              (i, index) => expanded || index < 4 || themes[i] === d.theme,
            )
            .map((i) => {
              const t = themes[i];
              return (
                <button
                  type="button"
                  className={
                    "design" +
                    i +
                    " h-16 min-w-0 wrap-anywhere rounded-xl border px-1 font-serif text-base sm:text-lg aria-pressed:ring-2 aria-pressed:ring-gold-500"
                  }
                  aria-pressed={(d.theme || "Fjord") === t}
                  key={t}
                  onClick={() => update({ theme: t, accent: palette[i] })}
                >
                  {t}
                </button>
              );
            })}
        </div>
        <button
          className="minor"
          type="button"
          aria-expanded={expanded}
          onClick={() => expand(!expanded)}
        >
          {expanded ? "Vis færre" : "Se alle 16 design"}
        </button>
        <p className="text-sm">
          {w.couple} · {formatDate(w.event_date)} {w.venue && "· " + w.venue}
        </p>
        <p className="text-sm">
          Når dere lagrer, oppdateres også invitasjoner dere allerede har delt.
        </p>
        <details>
          <summary className="cursor-pointer py-2 font-medium">
            Tilpass design og bilde
          </summary>
          <div className="space-y-4">
            <label>
              Bilde av dere (valgfritt)
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  try {
                    if (f.size > 15000000) throw Error();
                    const img = await createImageBitmap(f);
                    const canvas = document.createElement("canvas"),
                      ratio = Math.min(
                        1,
                        800 / Math.max(img.width, img.height),
                      );
                    canvas.width = img.width * ratio;
                    canvas.height = img.height * ratio;
                    canvas
                      .getContext("2d")!
                      .drawImage(img, 0, 0, canvas.width, canvas.height);
                    img.close();
                    const photo = canvas.toDataURL("image/jpeg", 0.76);
                    if (photo.length > 350000) throw Error();
                    set((old) => ({ ...old, photo }));
                    mark(false);
                    notice("");
                  } catch {
                    notice("Velg et mindre JPG-, PNG- eller WebP-bilde.");
                  }
                }}
              />
            </label>
            {issue && <p role="alert">{issue}</p>}
            {d.photo && (
              <button
                className="minor"
                type="button"
                onClick={() => update({ photo: undefined })}
              >
                Fjern bilde
              </button>
            )}
            {d.photo && (
              <label>
                Bildeformat
                <select
                  value={d.frame || "original"}
                  onChange={(e) => update({ frame: e.target.value })}
                >
                  <option value="original">Opprinnelig format</option>
                  <option value="wide">Panorama</option>
                  <option value="arch">Portrett med bue</option>
                  <option value="circle">Sirkel</option>
                </select>
              </label>
            )}
            <div className="grid grid-cols-2 gap-4">
              <label>
                Skrift
                <select
                  value={d.modern ? "modern" : "classic"}
                  onChange={(e) =>
                    update({ modern: e.target.value === "modern" })
                  }
                >
                  <option value="classic">Klassisk</option>
                  <option value="modern">Moderne</option>
                </select>
              </label>
              <label>
                Tittelfarge
                <input
                  className="h-[52px]"
                  type="color"
                  value={d.accent || palette[0]}
                  onChange={(e) => update({ accent: e.target.value })}
                />
              </label>
              <label>
                Overskrift
                <input
                  maxLength={55}
                  value={d.heading || ""}
                  placeholder="Vi gifter oss"
                  onChange={(e) => update({ heading: e.target.value })}
                />
              </label>
            </div>
          </div>
        </details>{" "}
        <label>
          Klokkeslett
          <input
            type="time"
            value={d.time || ""}
            onChange={(e) => update({ time: e.target.value })}
          />
        </label>
        <label>
          Hilsen
          <textarea
            maxLength={800}
            rows={3}
            value={text}
            onChange={(e) => {
              write(e.target.value);
              mark(false);
            }}
          />
        </label>
        <label>
          Praktisk informasjon
          <textarea
            maxLength={600}
            placeholder="Antrekk, transport og overnatting"
            value={d.details || ""}
            onChange={(e) => update({ details: e.target.value })}
          />
        </label>
        <details className="space-y-3">
          <summary className="cursor-pointer font-medium">
            Engelsk versjon
          </summary>
          <p className="text-sm">
            Standardteksten er oversatt. Skriv egne tekster her. Uten engelsk
            praktisk informasjon vises originalen. Programmet oversettes under
            Program.
          </p>
          <label>
            Overskrift
            <input
              maxLength={55}
              value={d.headingEn || ""}
              placeholder="We’re getting married"
              onChange={(e) => update({ headingEn: e.target.value })}
            />
          </label>
          <label>
            Hilsen
            <textarea
              maxLength={800}
              value={d.greetingEn || ""}
              placeholder="We’d love you to celebrate our wedding with us!"
              onChange={(e) => update({ greetingEn: e.target.value })}
            />
          </label>
          <label>
            Praktisk informasjon
            <textarea
              maxLength={600}
              value={d.detailsEn || ""}
              onChange={(e) => update({ detailsEn: e.target.value })}
            />
          </label>
        </details>
        <button className="primary" disabled={busy}>
          Lagre invitasjon
        </button>{" "}
        {saved && <span role="status">Lagret</span>}
      </form>
      <div id="card-preview" className="space-y-4">
        <button
          type="button"
          className="minor lg:hidden"
          onClick={() => document.getElementById("designer")?.scrollIntoView()}
        >
          ↑ Tilbake til utforming
        </button>
        <label>
          Forhåndsvisning og QR-kode
          <select value={id} onChange={(e) => pick(e.target.value)}>
            <option value="">Eksempel uten QR-kode</option>
            {guests.map((g) => (
              <option value={g.id} key={g.id}>
                {g.guest_name}
              </option>
            ))}
          </select>
        </label>
        <LanguageChoice
          value={batchLanguage}
          change={setBatchLanguage}
          reset={() => setBatchLanguage()}
          label="Språk for melding og invitasjon til alle valgte"
        />
        <div className={bulk ? "" : "print-sheet"}>
          <Stationery
            language={language}
            w={draft}
            guest={current?.guest_name || guestPage(language).guestsWord}
            link={
              current && w.event_date
                ? location.origin +
                  invitationPath(
                    language,
                    (demo ? "demo-" : "") + current.token,
                  )
                : undefined
            }
          />
        </div>
        {bulk && (
          <div className="print-sheet hidden print:block">
            {guests.map((g) => (
              <div
                key={g.id}
                className="break-inside-avoid break-after-page last:break-after-auto"
              >
                <Stationery
                  language={batchLanguage ?? g.language}
                  w={draft}
                  guest={g.guest_name}
                  link={
                    location.origin +
                    invitationPath(
                      batchLanguage ?? g.language ?? "nb",
                      (demo ? "demo-" : "") + g.token,
                    )
                  }
                />
              </div>
            ))}
          </div>
        )}
        {!!guests.length && !!w.event_date && (
          <div>
            <button
              disabled={busy || bulk || changed}
              className="secondary"
              onClick={() => printAll(true)}
            >
              {bulk
                ? "Forbereder …"
                : "Skriv ut alle med QR (" + guests.length + ")"}
            </button>
            {changed && (
              <p className="text-sm">Lagre endringene før samlet utskrift.</p>
            )}
          </div>
        )}
        <button className="minor" onClick={() => window.print()}>
          Skriv ut / lagre som PDF
        </button>
        <p className="text-sm">
          Valget her gjelder bare forhåndsvisning og utskrift. Velg mottakere i
          neste steg.
          {demo && " Demokoder virker bare i denne nettleseren."}
        </p>
      </div>
      <div className="space-y-2 lg:col-span-2">
        <button
          type="submit"
          form={formId}
          name="chooseRecipients"
          className="primary"
          disabled={busy}
        >
          {busy
            ? "Lagrer …"
            : changed
              ? "Lagre og velg mottakere fra gjestelisten →"
              : "Velg mottakere fra gjestelisten →"}
        </button>
        {saveError && (
          <p role="alert" className="text-sm text-red-800">
            {saveError}
          </p>
        )}
      </div>
    </div>
  );
}
