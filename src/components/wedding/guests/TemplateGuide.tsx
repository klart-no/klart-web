import { columns } from "@/lib/guestExcel";

export default function TemplateGuide() {
  return (
    <section className="space-y-4 rounded-2xl border border-stone-200 bg-stone-50 p-4 text-sm leading-relaxed sm:p-6">
      <div>
        <h3 className="font-serif text-2xl">
          Hvem skal få én felles invitasjon?
        </h3>
        <p className="mt-2">
          Skriv ett navn per rad. La <strong>{columns.number}</strong> stå tomt
          hvis hver gjest skal få sin egen invitasjon. Skal flere svare sammen,
          gir dere dem samme nummer. Bruk et nytt nummer for hver husstand.
        </p>
      </div>
      <div className="rounded-xl border border-stone-200 bg-white p-3 sm:p-4">
        <table className="w-full table-fixed text-left text-xs sm:text-sm">
          <caption className="pb-3 text-left font-semibold">
            Eksempel med tre gjester og to invitasjoner
          </caption>
          <thead className="text-stone-600">
            <tr>
              {[columns.name, columns.number, columns.label].map((title) => (
                <th
                  key={title}
                  scope="col"
                  className="pb-2 pr-1 wrap-anywhere font-medium"
                >
                  {title}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[
              ["Nora Hansen", "1", "Familien Hansen"],
              ["Elias Hansen", "1", ""],
              ["Maja Berg", "", ""],
            ].map(([name, number, label]) => (
              <tr key={name} className="border-t border-stone-200">
                {[name, number, label].map((value, index) => (
                  <td key={index} className="py-2 pr-1 wrap-anywhere">
                    {value}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-3">
          Nora og Elias får én lenke med «Kjære Familien Hansen». Begge navnene
          vises i svarskjemaet, der de velger hvem som kommer og oppgir
          allergier for hver person. Maja får sin egen lenke.
        </p>
      </div>
      <dl className="grid gap-x-5 gap-y-1 sm:grid-cols-[12rem_1fr] sm:gap-y-3">
        <dt className="font-semibold">{columns.label}</dt>
        <dd className="mb-2 sm:mb-0">
          Valgfritt når dere bruker invitasjonsnummer. Skriv det felles navnet
          på én rad. Lar dere feltet stå tomt, bruker vi mottakerens navn.
        </dd>
        <dt className="font-semibold">
          {columns.phone} og {columns.email}
        </dt>
        <dd className="mb-2 sm:mb-0">
          Fyll inn kontaktinfo på raden til den som skal få lenken, for eksempel
          Nora. SMS og WhatsApp krever mobilnummer. Hvis flere har kontaktinfo,
          velger dere én mottaker før import.
        </dd>
        <dt className="font-semibold">{columns.seats}</dt>
        <dd className="mb-2 sm:mb-0">
          La feltet stå tomt når dere bruker invitasjonsnummer. Vet dere bare at
          Nora tar med følge? Skriv Nora på én rad, sett antallet til 2 og la
          invitasjonsnummeret stå tomt. Dere kan invitere opptil 12 personer per
          invitasjon.
        </dd>
        <dt className="font-semibold">{columns.circle}</dt>
        <dd>
          Bruk for eksempel «Studievenner» til å sortere gjestene og planlegge
          bordplassering. Flere husstander kan ha samme gruppe og fortsatt få
          hver sin lenke.
        </dd>
      </dl>
      <p className="border-t border-stone-200 pt-3">
        Behold overskriftene i første rad. Lagre som .xlsx, velg filen nedenfor
        og sjekk listen før dere importerer. Ingen invitasjoner sendes ved
        import.
      </p>
    </section>
  );
}
