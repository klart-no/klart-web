import LanguageChoice from "./LanguageChoice";
import type { InvitationFlow } from "./useInvitationFlow";

// The editable text is shared. Names and private links are resolved separately per household.
export default function MessageEditor({ flow }: { flow: InvitationFlow }) {
  const { reminder, custom, setMessage } = flow;
  const suggestion =
    flow.language === "en"
      ? reminder
        ? "Hi {fornavn}! Please remember to RSVP by {svarfrist}. With love, {brudepar}"
        : "Hi {fornavn}! We’re getting married on {dato} and would love you to join us. Please let us know who can attend and about any allergies by {svarfrist}. With love, {brudepar}"
      : reminder
        ? "Hei {fornavn}! Husk å svare på invitasjonen vår innen {svarfrist}. Hilsen {brudepar}"
        : "Hei {fornavn}! Vi gifter oss {dato} og håper {du} vil feire med oss. Gi beskjed om hvem som kommer og eventuelle allergier innen {svarfrist}. Hilsen {brudepar}";
  return (
    <div className="space-y-2">
      <LanguageChoice
        value={flow.batchLanguage}
        change={flow.setBatchLanguage}
        reset={() => flow.setBatchLanguage(undefined)}
        label="Språk for melding og invitasjon til alle valgte"
      />
      {flow.present.length > 1 && (
        <LanguageChoice
          value={flow.language}
          label="Rediger tekst for dette språket"
          change={flow.selectExampleLanguage}
          options={flow.present}
        />
      )}
      {flow.language === "en" && (
        <p className="text-sm">
          Engelsk standardtekst og svarskjema. Egne engelske tekster kan legges
          inn under «Utform invitasjonen». Praktisk informasjon og program vises
          på originalspråket til dere har lagt inn engelsk tekst.
        </p>
      )}
      <label>
        Personlig melding
        <textarea
          rows={4}
          maxLength={600}
          value={custom}
          placeholder="Skriv en egen tekst eller la feltet stå tomt"
          onChange={(e) => setMessage(e.target.value)}
        />
      </label>
      <div className="flex flex-wrap gap-3 text-sm">
        {!custom ? (
          (flow.language === "nb" || flow.language === "en") && (
            <button className="minor" onClick={() => setMessage(suggestion)}>
              {flow.language === "en"
                ? "Bruk engelsk tekstforslag"
                : "Bruk tekstforslag"}
            </button>
          )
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
        Teksten gjelder alle valgte med samme språk. Vi fyller inn feltene i
        klammer og legger til en privat svarlenke for hver husstand. Tomt felt
        gir standardmeldingen.
      </p>
    </div>
  );
}
