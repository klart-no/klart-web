/** Select only eligible unique contacts. Switching channel or message type clears the selection. */
import { batchLimit, recipient, type Channel } from "@/lib/invitations";
import type { InvitationFlow, InvitationProps } from "./useInvitationFlow";
type Props = Pick<InvitationProps, "guests"> & {
  flow: InvitationFlow;
};
export default function RecipientSelection({ flow, guests }: Props) {
  const {
    channel,
    reset,
    setChannel,
    reminder,
    setReminder,
    groups,
    group,
    setGroup,
    setSelected,
    custom,
    setMessage,
    ready,
    eligible,
    chosen,
    capacity,
    allowed,
    selected,
    setPreviewVersion,
    version,
    setStep,
    setNotice,
    setResults,
  } = flow;
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label>
          Kanal
          <select
            value={channel}
            onChange={(e) => {
              reset();
              setChannel(e.target.value as Channel);
            }}
          >
            <option value="sms">SMS</option>
            <option value="email">E-post</option>
          </select>
        </label>
        <label>
          Type melding
          <select
            value={reminder ? "remind" : "invite"}
            onChange={(e) => {
              reset();
              setReminder(e.target.value === "remind");
            }}
          >
            <option value="invite">Invitasjon · ikke sendt</option>
            <option value="remind">Påminnelse · sendt uten svar</option>
          </select>
        </label>
      </div>
      {!!groups.length && (
        <label>
          Velg gruppe
          <select
            value={group}
            onChange={(e) => {
              setGroup(e.target.value);
              setSelected([]);
            }}
          >
            <option value="">Alle grupper</option>
            {groups.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
      )}
      <label>
        Personlig melding (valgfritt)
        <textarea
          rows={3}
          maxLength={600}
          value={custom}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Bruk standardmeldingen eller skriv din egen tekst"
        />
      </label>
      <div className="flex flex-wrap gap-2">
        {["navn", "fornavn", "dato", "svarfrist", "brudepar", "lenke"].map(
          (tag) => (
            <button
              className="rounded-full bg-gold-100 px-3 py-1 text-sm"
              key={tag}
              onClick={() =>
                setMessage((custom + " {" + tag + "}").trim().slice(0, 600))
              }
            >
              {"{" + tag + "}"}
            </button>
          ),
        )}
      </div>
      <p className="text-sm text-stone-600">
        Hver gjest får en personlig svarlenke. Vi legger den til hvis den
        mangler. {ready.length} klare · {eligible.length - ready.length} mangler
        gyldig eller unik kontaktinfo for valgt kanal.
      </p>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong>
          {chosen.length} av {batchLimit} valgt
        </strong>
        <button
          className="minor"
          onClick={() => setSelected(ready.slice(0, capacity).map((g) => g.id))}
        >
          Velg opptil {batchLimit}
        </button>
        <button className="minor" onClick={() => setSelected([])}>
          Fjern valg
        </button>
      </div>
      <div className="max-h-64 divide-y divide-stone-200 overflow-auto">
        <div className="hidden sm:grid sm:grid-cols-[1.2fr_1fr_1.6fr] gap-2 text-xs font-semibold text-stone-600 pl-7 py-2 sticky top-0 bg-white">
          <span>Fullt navn</span>
          <span>Telefonnummer</span>
          <span>E-post</span>
        </div>
        {!eligible.length && <p>Ingen mottakere i denne gruppen.</p>}
        {eligible.map((g) => {
          const dest = recipient(g, channel),
            ok = allowed(g);
          return (
            <label key={g.id} className="choice py-2">
              <input
                type="checkbox"
                disabled={
                  !ok || (!selected.includes(g.id) && chosen.length >= capacity)
                }
                checked={ok && selected.includes(g.id)}
                onChange={(e) =>
                  setSelected(
                    e.target.checked
                      ? [...selected, g.id]
                      : selected.filter((id) => id !== g.id),
                  )
                }
              />
              <span className="grid flex-1 min-w-0 gap-2 sm:grid-cols-[1.2fr_1fr_1.6fr]">
                <span className="wrap-anywhere">{g.guest_name}</span>
                <span>{g.phone || "—"}</span>
                <span className="break-all">{g.email || "—"}</span>
                {!ok && (
                  <small className="sm:col-span-3 text-amber-800">
                    {!dest
                      ? "Mangler gyldig " +
                        (channel === "sms" ? "mobilnummer" : "e-post")
                      : "Delt kontakt med " +
                        guests
                          .filter(
                            (other) =>
                              other.id !== g.id &&
                              recipient(other, channel) === dest,
                          )
                          .map((other) => other.guest_name)
                          .join(", ") +
                        ". Rett kontaktinfo eller bruk en annen kanal."}
                  </small>
                )}
              </span>
            </label>
          );
        })}
      </div>
      <button
        className="primary"
        disabled={!chosen.length}
        onClick={() => {
          setPreviewVersion(version);
          setStep("preview");
          setNotice("");
          setResults([]);
        }}
      >
        Forhåndsvis {chosen.length} meldinger
      </button>
    </div>
  );
}
