/** Preview a single guest or review the full selection before the final confirmation. */
import { invitationText, recipient } from "@/lib/invitations";
import { Stationery } from "../Stationery";
import type { InvitationFlow, InvitationProps } from "./useInvitationFlow";
type Props = Pick<InvitationProps, "w" | "busy"> & {
  flow: InvitationFlow;
};
export default function InvitationPreview({ flow, w, busy }: Props) {
  const {
    chosen,
    channel,
    panel,
    example,
    setSample,
    link,
    reminder,
    custom,
    live,
    summary,
    capacity,
    expired,
    version,
    preview,
    working,
    reading,
    setStep,
    setNotice,
    send,
  } = flow;
  return (
    <div className="space-y-3">
      <h3 className="text-xl">
        {chosen.length} personlige {channel === "sms" ? "SMS-er" : "e-poster"}
      </h3>
      {panel === "preview" && example && (
        <label>
          Vis meldingen til
          <select
            value={example.id}
            onChange={(e) => setSample(e.target.value)}
          >
            {chosen.map((g) => (
              <option key={g.id} value={g.id}>
                {g.guest_name} · {recipient(g, channel)}
              </option>
            ))}
          </select>
        </label>
      )}
      {panel === "preview" && example && (
        <details className="space-y-3">
          <summary className="cursor-pointer">
            Se invitasjonen til {example.guest_name}
          </summary>
          <div className="mx-auto max-w-lg">
            <Stationery
              language={flow.language}
              w={w}
              guest={example.guest_name}
              link={link(example)}
            />
          </div>
          <p className="text-sm">
            På svarskjemaet kan gjestene melde om de kommer, oppgi matbehov og
            skrive en hilsen. Svar via den personlige lenken lagres i
            gjestelisten.
          </p>
        </details>
      )}
      <div className="max-h-80 divide-y divide-stone-200 overflow-auto">
        {(panel === "preview" ? (example ? [example] : []) : chosen).map(
          (g) => (
            <article className="space-y-2 py-3 text-sm" key={g.id}>
              <b>
                {g.guest_name} · {recipient(g, channel)}
              </b>
              <p className="whitespace-pre-line wrap-anywhere">
                {invitationText(w, g, reminder, link(g), custom, flow.language)}
              </p>
              <a
                className="minor"
                href={link(g)}
                target="_blank"
                rel="noreferrer"
              >
                Åpne invitasjon
              </a>
            </article>
          ),
        )}
      </div>
      {live && (!summary || chosen.length > capacity) && (
        <p role="alert">Kontroller dagens kvote og velg færre mottakere.</p>
      )}
      {expired && (
        <p role="alert">
          Svarfristen er utløpt. Endre dato under Innstillinger.
        </p>
      )}
      {version !== preview && (
        <p role="alert">
          Utvalget er endret. Gå tilbake og kontroller mottakerne.
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <button
          className="secondary"
          disabled={working || reading}
          onClick={() => {
            setStep("select");
            setNotice("");
          }}
        >
          Tilbake til utvalget
        </button>
        <button
          className="primary"
          disabled={
            busy ||
            working ||
            !chosen.length ||
            (live && (!summary || chosen.length > capacity)) ||
            version !== preview ||
            expired
          }
          onClick={panel === "preview" ? () => setStep("send") : send}
        >
          {panel === "preview"
            ? live
              ? "Kontroller utsending →"
              : "Se alle meldingene →"
            : working
              ? "Sender …"
              : live
                ? "Send " + chosen.length + " meldinger"
                : "Fullfør prøvevisning"}
        </button>
      </div>
    </div>
  );
}
