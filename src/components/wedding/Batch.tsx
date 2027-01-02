/** Coordinate invitation steps, reminders and delivery feedback. Provider calls live in useInvitationFlow. */
import GuestExcel from "./GuestExcel";
import TestInvitation from "./invitations/TestInvitation";
import ManualPreview from "./invitations/ManualPreview";
import AddRecipients from "./invitations/AddRecipients";
import InvitationPreview from "./invitations/InvitationPreview";
import RecipientSelection from "./invitations/RecipientSelection";
import {
  useInvitationFlow,
  type InvitationProps,
} from "./invitations/useInvitationFlow";
import { Designer } from "./Stationery";
const outcomes = {
  accepted: "Godtatt av tjenesten",
  unknown: "Uavklart · sjekk hos leverandøren",
  failed: "Avvist",
};
export default function Batch(props: InvitationProps) {
  const { w, guests, demo, busy, save, datePrompt, add } = props;
  const flow = useInvitationFlow(props);
  const {
    panel,
    working,
    reading,
    chosen,
    preview,
    version,
    setNotice,
    setPreviewVersion,
    setStep,
    notice,
    waiting,
    reset,
    setGroup,
    setReminder,
    storageError,
    dirty,
    custom,
    groupName,
    input,
    summary,
    remaining,
    live,
    bulk,
    results,
  } = flow;
  return (
    <div className="space-y-4" id="invitation-flow">
      <nav aria-label="Steg i invitasjonen" className="flex flex-wrap gap-2">
        {(["design", "select", "preview", "send", "follow"] as const)
          .filter((step) => bulk || step !== "send")
          .map((step, i) => (
            <button
              key={step}
              aria-current={
                (panel === "add" ? "select" : panel) === step
                  ? "step"
                  : undefined
              }
              className="rounded-full bg-white px-3 py-2 text-sm aria-[current=step]:bg-navy-900 aria-[current=step]:text-white disabled:opacity-50"
              disabled={
                busy ||
                working ||
                reading ||
                (step === "preview" && !chosen.length) ||
                (step === "send" && (!chosen.length || preview !== version))
              }
              onClick={() => {
                if (
                  step !== "design" &&
                  document.querySelector("[data-design-changed]")
                ) {
                  setNotice("Lagre invitasjonen før du fortsetter.");
                  return;
                }
                if (step === "preview") setPreviewVersion(version);
                setNotice("");
                setStep(step);
              }}
            >
              {i + 1} ·{" "}
              {
                {
                  design: "Utform",
                  select: "Velg gjester",
                  preview: flow.whatsapp
                    ? "Del i WhatsApp"
                    : bulk
                      ? "Se SMS"
                      : "Skriv og del SMS",
                  send: live ? "Send" : "Prøvevisning",
                  follow: "Følg opp",
                }[step]
              }
            </button>
          ))}
      </nav>
      {panel === "design" ? (
        <>
          {notice && <p role="status">{notice}</p>}
          <Designer
            batchLanguage={flow.batchLanguage}
            setBatchLanguage={flow.setBatchLanguage}
            w={w}
            guests={guests}
            save={save}
            demo={demo}
            busy={busy}
            onContinue={() => {
              setNotice("");
              setStep("select");
              requestAnimationFrame(() =>
                document.getElementById("invitation-flow")?.scrollIntoView(),
              );
            }}
          />
        </>
      ) : !w.event_date ? (
        datePrompt
      ) : (
        <section className="panel space-y-4">
          {flow.channelError && (
            <p role="alert">
              {flow.channelError} Automatisk utsending er utilgjengelig.
            </p>
          )}
          {flow.historyError && <p role="alert">{flow.historyError}</p>}
          {panel === "follow" && (
            <>
              <h2 className="text-2xl">Følg opp svar</h2>
              <p>
                {guests.filter((g) => g.attending !== null).length} husstander
                har svart · {waiting.length} venter etter utsending.
              </p>
              <ul className="max-h-60 overflow-auto">
                {waiting.map((g) => (
                  <li key={g.id}>
                    {g.guest_name} ·{" "}
                    {g.reminded_at ? "Påminnet" : "Venter på svar"}
                  </li>
                ))}
              </ul>
              <button
                className="secondary"
                disabled={
                  busy || working || !waiting.some((g) => !g.reminded_at)
                }
                onClick={() => {
                  reset();
                  setGroup("");
                  setReminder(true);
                  setStep("select");
                }}
              >
                Velg hvem som skal påminnes
              </button>
            </>
          )}
          {(panel === "select" || panel === "add") && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-2xl">
                  {panel === "add" ? "Nye gjester" : "Velg gjester"}
                </h2>
                <button
                  className="secondary"
                  disabled={busy || working || reading}
                  onClick={() => setStep(panel === "add" ? "select" : "add")}
                >
                  {panel === "add"
                    ? "Tilbake til listen"
                    : "Importer nye gjester"}
                </button>
              </div>
              {panel === "add" && (
                <p className="text-sm">
                  Bare for nye gjester. Disse legges også til i gjestelisten.
                  Har du allerede lagt dem inn, gå tilbake og kryss av i listen.
                </p>
              )}
            </>
          )}{" "}
          {storageError ? (
            <p role="alert">
              Mellomlagring er utilgjengelig. Fullfør før du bytter side.
            </p>
          ) : (
            (dirty || custom || groupName) && (
              <p role="status" className="text-sm text-gold-800">
                Utkast lagret i denne fanen. Det fjernes ved utlogging.
                {dirty && panel === "select" && (
                  <button className="minor ml-3" onClick={() => setStep("add")}>
                    Fortsett med {input.filter((r) => r.some(Boolean)).length}{" "}
                    rader →
                  </button>
                )}
              </p>
            )
          )}
          {!demo && (live || panel === "follow") && (
            <details className="text-sm">
              <summary className="cursor-pointer font-medium">
                Utsendingshistorikk ·{" "}
                {summary
                  ? remaining + " av 300 forsøk igjen siste 24 timer"
                  : "Kvoten er ikke tilgjengelig"}
              </summary>
              <p className="my-2">
                Gjelder automatiske utsendinger. Testmeldinger bruker ingen
                forsøk. Godtatt betyr at tjenesten har mottatt meldingen.
                Levering er ikke bekreftet.
              </p>
              <ul className="max-h-60 divide-y divide-stone-100 overflow-auto">
                {summary?.history.map((h, i) => (
                  <li key={i} className="py-2">
                    {new Date(h.at).toLocaleString("nb-NO")} ·{" "}
                    {guests.find((g) => g.id === h.id)?.guest_name} ·{" "}
                    {h.channel === "sms" ? "SMS" : "E-post"} ·{" "}
                    {h.reminder ? "Påminnelse" : "Invitasjon"} ·{" "}
                    {h.state === "reserved"
                      ? "Avventer bekreftelse"
                      : outcomes[h.state]}
                    {!h.current && " · Tidligere QR-kode"}
                  </li>
                ))}
              </ul>
            </details>
          )}
          {panel === "add" && (
            <>
              <GuestExcel
                guests={guests}
                room={w.seating}
                busy={busy}
                add={async (rows, partial) => {
                  if (!(await add(rows))) return false;
                  if (partial) return true;
                  reset();
                  setGroup("");
                  setReminder(false);
                  flow.setSelected(
                    rows
                      .filter((g) => g.attending === null && g.phone)
                      .slice(0, 300)
                      .map((g) => g.id),
                  );
                  setStep("select");
                  setNotice(
                    "Gjestelisten er oppdatert. Kontroller mottakerne før du fortsetter.",
                  );
                  return true;
                }}
              />
              <details open={dirty || undefined}>
                <summary className="cursor-pointer">
                  Lim inn navn og mobilnumre
                </summary>
                <AddRecipients flow={flow} {...{ guests, add, busy }} />
              </details>
            </>
          )}
          {panel === "select" && (
            <>
              <TestInvitation
                key={flow.language}
                w={w}
                initialLanguage={flow.language}
              />
              <RecipientSelection
                flow={flow}
                guests={guests}
                openGuests={props.openGuests}
              />
            </>
          )}
          {(panel === "preview" || panel === "select" || panel === "send") && (
            <p className="rounded-xl bg-gold-100 p-3 text-sm">
              {flow.whatsapp
                ? demo
                  ? "Demo · Ingen WhatsApp-meldinger sendes."
                  : "Du sender fra din egen WhatsApp-konto. Bekreft hver melding her før du går videre."
                : live
                  ? "Hver husstand får én SMS."
                  : bulk
                    ? "Prøvevisning · Ingen SMS sendes. Svar via ekte invitasjonslenker lagres i gjestelisten."
                    : demo
                      ? "Demo · prøv svarlenken i denne nettleseren. Ingen SMS sendes."
                      : "Du sender selv fra telefonen."}
            </p>
          )}
          {notice && (
            <p role="status" className="font-medium">
              {notice}
            </p>
          )}
          {!!results.length && (
            <ul className="max-h-52 overflow-auto">
              {results.map((r) => (
                <li key={r.id}>
                  {guests.find((g) => g.id === r.id)?.guest_name} ·{" "}
                  {outcomes[r.state]}
                </li>
              ))}
            </ul>
          )}
          {!bulk && (panel === "preview" || panel === "send") && (
            <ManualPreview
              flow={flow}
              {...{ w, busy, demo }}
              markSent={props.markSent}
            />
          )}
          {bulk && (panel === "preview" || panel === "send") && (
            <InvitationPreview flow={flow} {...{ w, busy }} />
          )}
        </section>
      )}
    </div>
  );
}
