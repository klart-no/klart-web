# NordicOccasions

Norsk plattform for bryllupsplanlegging og leverandører. Next.js App Router, React, TypeScript og Supabase. GitHub er kilde til Vercel-deployene.

## Start lokalt

Bruk Node.js 24 og npm. Sett `SITE_PASSWORD` til et eget lokalt testpassord i `.env.local`. Uten passord svarer tilgangskontrollen med HTTP 503. Hold hemmeligheter utenfor Git.

```sh
npm ci
npm run dev
```

Åpne [Mitt bryllup lokalt](http://localhost:3000/mitt-bryllup) og velg demo. Bruk oppdiktede personer. Demoen lagrer data i nettleseren. For innlogging og database må du i tillegg konfigurere Supabase etter [installasjonsveiledningen](supabase/README.md). La `INVITATION_DELIVERY` være usatt under testing. En personlig svarlenke for et ekte bryllup kan registrere et ekte svar selv om utsendingen er i testmodus.

## Finn riktig kode

| Oppgave                       | Start her                                                                                      | Hvor data kommer fra                                                                                          |
| ----------------------------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Meny og forside               | `src/config/navigation.ts`, `src/components/layout`, `src/app/[locale]/page.tsx`                        | Felles navigasjon og kategorier                                                                               |
| Passordbeskyttelse            | `src/middleware.ts`                                                                            | `SITE_PASSWORD` og en tidsbegrenset informasjonskapsel                                                        |
| Mitt bryllup                  | [Kart over planleggeren](src/components/wedding/README.md)                                     | Supabase eller nettleserens demo                                                                              |
| DJ og fotograf                | `src/components/hub/Directory.tsx`, `model.ts`, `server.ts`                                    | Publiserte profiler i `listings` og private mediefiler                                                        |
| Registrering                  | `src/app/dj/registrer`, `src/app/fotograf/registrer`, `src/components/signup/SignupWizard.tsx` | `submit.ts` lagrer utkast, laster opp medier og ber om godkjenning                                            |
| Min bedrift og administrasjon | `src/components/hub/Hub.tsx` og `Controls.tsx`                                                 | Profilstatus, kalender og historikk. Se `no_supplier_decide` i Supabase                                       |
| Forespørsler og tilbud        | `src/components/market`, `src/lib/market.ts`                                                   | [Markedsplassen](supabase/marketplace.md)                                                                     |
| Lokaler og favoritter         | `src/lib/venues.ts`, `src/components/venues`, `src/components/venue-page`                      | Eksempellokaler i `src/data/venues.ts` og lokale favoritter                                                   |
| Utleie                        | `src/components/rental`, `src/lib/rentals.ts`                                                  | Eksempeldata. Produktskjemaet under `/admin/utleie/ny` validerer uten å lagre                                 |
| Databasetilgang               | `src/lib/supabase`                                                                             | Klient og server bruker brukerøkten. Administrativ tilgang skal kun brukes på serveren etter tilgangskontroll |

### Skill testfunksjoner fra aktive integrasjoner

- `/api/befaring`, `/api/leie` og `/api/foresporsel` validerer og returnerer `preview: true`. De sender ingen henvendelser. Leverandørtilbud i Mitt bryllup bruker egne databasefunksjoner.
- Invitasjoner kan utformes i planleggeren. Bestilling av trykksaker på `/bryllupskort` er fortsatt en forhåndsvisning.
- `/admin` gjelder leverandører. Utleieskjemaet er separat og trenger egen tilgangskontroll før publisering av produkter aktiveres.
- Se [Supabase-veiledningen](supabase/README.md) for bekreftelseslenker, tilgang, migreringer og vilkår for ekte utsending.

Se [CONTRIBUTING.md](CONTRIBUTING.md) for arbeidsmåte, grener, pull requests og databasemigrasjoner.

## Kontroller før en endring publiseres

```sh
npm test
npm run lint
npx tsc --noEmit
npm run build
```

Testene i `tests/*.test.ts` dekker blant annet plassering, invitasjoner, tilbud og planlagring. Legg nye testfiler inn i testkommandoen i `package.json`. Kjør også `node --test tests/private-preview.mjs` med en lokal produksjonsserver på port 3000 og samme lokale `SITE_PASSWORD` satt i begge prosesser. SQL-testene kjøres separat på en isolert database.

Ved feil starter du med første rad i tabellen som passer til siden. Oppgi rute, handling, tidspunkt, forventet resultat og eventuell HTTP-status. Utelat passord, personlige lenker, kontaktopplysninger, bilder og matbehov fra feilrapporter.

Se [feilkoder og feilsøking](DIAGNOSTICS.md) for å finne riktig modul og logg fra feilkoden på skjermen.

## Lansering og drift

[Åpne oppgaver](LAUNCH.md) · [Sikkerhetskopi og gjenoppretting](ops/recovery/README.md)
