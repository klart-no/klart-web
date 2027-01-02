export const metadata = {
  title: "Personvern (utkast) | NordicOccasions",
  robots: { index: false },
};
export default function PrivacyNotice() {
  return (
    <article className="planner mx-auto max-w-3xl space-y-6 rounded-3xl bg-white p-6 sm:p-10">
      <p className="eyebrow">NordicOccasions · Privat forhåndsvisning</p>
      <h1 className="text-4xl">Personvern i Mitt bryllup</h1>
      <p className="rounded-xl bg-gold-100 p-4">
        <strong>Utkast.</strong> Bruk bare testdata. Behandlingsansvarlig,
        kontaktadresse, behandlingsgrunnlag, lagringstider og eventuelle
        overføringer må avklares før lansering.
      </p>
      <h2 className="text-2xl">Hvem ser planen?</h2>
      <p>
        Vi bruker e-postadressen din til innlogging. Planen kan inneholde dato,
        sted, budsjett, oppgaver og gjestedata. En partner du legger til får
        lese og redigere planen, også matbehov og bilder. Fjern partneren i
        Innstillinger og bytt lenker som vedkommende har fått.
      </p>
      <h2 className="text-2xl">Invitasjoner og matbehov</h2>
      <p>
        Alle med husstandens private lenke kan lese og endre svar, hilsener og
        registrerte matbehov frem til og med svarfristen. Del bare opplysninger
        du har tillatelse til å gi. Matbehov er valgfrie. Du kan fjerne dem ved
        å endre svaret eller kontakte brudeparet. Etter fristen vises
        invitasjonen, programmet og eventuelle plassnumre ut bryllupsdagen.
      </p>
      <p>
        Brudeparet kan dele navn, bekreftede matbehov og plassering med catering
        via en egen tidsbegrenset lenke. Den som har lenken kan se oversikten
        mens den er aktiv.
      </p>
      <h2 className="text-2xl">Bilder og tilbud</h2>
      <p>
        Gjester med albumlenke kan laste opp bilder og se godkjente bilder. Del
        bare bilder du har tillatelse til å dele. Etter stenging kan utstedte
        bildelenker virke i opptil ti minutter. Nedlastede kopier kan ikke
        trekkes tilbake.
      </p>
      <p>
        Når eieren publiserer en forespørsel, kan aktuelle leverandører se de
        delte opplysningene for å gi tilbud. Unngå personopplysninger i
        fritekst.
      </p>
      <h2 className="text-2xl">Lagring og sletting</h2>
      <p>
        Vi bruker Supabase til innlogging, database og filer og Vercel til
        drift. Demoen og enkelte utkast lagres i nettleseren. En utløpt lenke
        fjerner ikke lagrede opplysninger. Det er ikke satt en automatisk
        slettefrist for planer.
      </p>
      <p>
        Som eier kan du laste ned lagrede plandata og slette bryllupet under
        Innstillinger → Personvern og konto. Last ned bilder separat før
        sletting. Slett deretter kontoen fra startsiden i Mitt bryllup.
        Leverandørkontoer og enkelte andre kontoer krever manuell behandling.
      </p>
      <h2 className="text-2xl">Dine rettigheter</h2>
      <p>
        Du kan be om innsyn, retting, sletting eller begrensning og i visse
        tilfeller protestere eller få opplysninger utlevert i et flyttbart
        format. Du kan trekke tilbake et samtykke. Du kan klage til{" "}
        <a className="underline" href="https://www.datatilsynet.no/">
          Datatilsynet
        </a>
        .
      </p>
    </article>
  );
}
