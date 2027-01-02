import HouseholdNames from "@/components/wedding/guests/HouseholdNames";
import { invitationText, recipient } from "@/lib/invitations";
import { Stationery } from "../Stationery";
import MessageEditor from "./MessageEditor";
import PhoneMessage from "./PhoneMessage";
import type { InvitationFlow, InvitationProps } from "./useInvitationFlow";
type Props = Pick<InvitationProps, "w" | "busy" | "demo" | "markSent"> & {
  flow: InvitationFlow;
};
export default function ManualPreview({
  flow,
  w,
  busy,
  demo,
  markSent,
}: Props) {
  const {
    chosen,
    example: g,
    setSample,
    link,
    reminder,
    custom,
    expired,
    setStep,
    setNotice,
  } = flow;
  if (!g)
    return (
      <div className="space-y-3">
        <p>Ingen flere valgte mottakere.</p>
        <button className="secondary" onClick={() => setStep("select")}>
          Til gjestene
        </button>
      </div>
    );
  const next = chosen[(chosen.indexOf(g) + 1) % chosen.length];
  const url = link(g);
  const text = invitationText(w, g, reminder, url, custom, flow.language);
  const phone = recipient(g, "sms");
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-2xl">
          {flow.whatsapp ? "Del i WhatsApp" : "Skriv og del SMS"}
        </h2>
        <span
          role="status"
          className="rounded-full bg-gold-100 px-3 py-1 text-sm"
        >
          {flow.completed} merket sendt · {chosen.length} igjen
        </span>
      </div>
      <MessageEditor flow={flow} />
      <div className="space-y-3 rounded-xl border border-stone-200 p-4">
        <label>
          Mottaker · én {flow.whatsapp ? "chat" : "SMS"} om gangen
          <select value={g.id} onChange={(e) => setSample(e.target.value)}>
            {chosen.map((person) => (
              <option key={person.id} value={person.id}>
                {person.guest_name} · {recipient(person, "sms")}
              </option>
            ))}
          </select>
        </label>
        <HouseholdNames guest={g} />
        {chosen.length > 1 && (
          <button
            type="button"
            disabled={busy}
            className="minor"
            onClick={() => setSample(next.id)}
          >
            Hopp til neste uten å merke som sendt →
          </button>
        )}
        <p className="rounded-xl bg-stone-50 p-4 whitespace-pre-line wrap-anywhere text-navy-900">
          {text}
        </p>
        <details>
          <summary className="cursor-pointer text-sm underline">
            Vis invitasjonen til {g.guest_name}
          </summary>
          <div className="mx-auto mt-3 max-w-lg">
            <Stationery
              language={flow.language}
              w={w}
              guest={g.guest_name}
              link={url}
            />
          </div>
        </details>
        <p className="text-sm">
          Når gjesten svarer via lenken, oppdateres gjestelisten og Mat og
          allergier automatisk.{" "}
          {flow.whatsapp
            ? "Svar i WhatsApp blir i chatten."
            : "Svar på selve SMS-en går bare til telefonen din."}
        </p>
        {expired ? (
          <p role="alert">
            Svarfristen er utløpt. Endre dato under Innstillinger.
          </p>
        ) : demo ? (
          <a className="secondary" target="_blank" rel="noreferrer" href={url}>
            Prøv svarskjema i demoen →
          </a>
        ) : (
          <PhoneMessage
            whatsapp={flow.whatsapp}
            key={JSON.stringify([g.id, g.revision, phone, flow.method, text])}
            phone={phone}
            text={text}
            busy={busy}
            mark={async () => {
              if (!(await markSent(g, reminder))) return false;
              setNotice(g.guest_name + " er merket som sendt.");
              if (chosen.length === 1) {
                flow.setSelected([]);
                setStep("follow");
              } else setSample(next.id);
              return true;
            }}
          />
        )}
      </div>
      <button className="minor" onClick={() => setStep("select")}>
        ← Endre mottakere
      </button>
    </div>
  );
}
