import type { InvitationFlow } from "./useInvitationFlow";

// The editable text is shared. Names and private links are resolved separately per household.
export default function MessageEditor({ flow }: { flow: InvitationFlow }) {
  const { reminder, custom, setMessage } = flow;
  const suggestion = reminder
    ? "Hei {fornavn}! Husk å svare på invitasjonen vår innen {svarfrist}. Hilsen {brudepar}"
    : "Hei {fornavn}! Vi gifter oss {dato} og håper {du} vil feire med oss. Gi beskjed om hvem som kommer og eventuelle allergier innen {svarfrist}. Hilsen {brudepar}";
  return (
    <div className="space-y-2">
      <label>
        Personlig melding
        <textarea
          rows={4}
          maxLength={600}
          value={custom}
          placeholder="Skriv en felles tekst eller bruk forslaget nedenfor"
          onChange={(e) => setMessage(e.target.value)}
        />
      </label>
      <div className="flex flex-wrap gap-3 text-sm">
        {!custom ? (
          <button className="minor" onClick={() => setMessage(suggestion)}>
            Bruk tekstforslag
          </button>
        ) : (
          <button className="minor" onClick={() => setMessage("")}>
            Bruk standardmelding
          </button>
        )}
        {Object.entries({
          fornavn: "Fornavn / husstand",
          du: "Du / dere",
          navn: "Fullt navn",
          dato: "Dato",
          svarfrist: "Svarfrist",
          brudepar: "Brudeparets navn",
        }).map(([tag, title]) => (
          <button
            key={tag}
            className="rounded-full bg-stone-100 px-3 py-1"
            disabled={custom.length + tag.length + 3 > 600}
            onClick={() => setMessage((custom + " {" + tag + "}").trim())}
          >
            + {title}
          </button>
        ))}
      </div>
      <p className="text-sm text-stone-600">
        Teksten gjelder alle valgte. Vi fyller inn feltene i klammer og legger
        til en privat svarlenke for hver husstand. Tomt felt gir
        standardmeldingen.
      </p>
    </div>
  );
}
