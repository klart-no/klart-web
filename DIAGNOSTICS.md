# Feilkoder og feilsøking

Be om feilkoden, eventuell kort referanse, tidspunkt med tidssone og handlingen som utløste feilen. Eksempelvis kan `RSVP-001 · 3a74b205` oppstå når en gjest forsøker å lagre et svar. Be aldri om privat lenke, gjesteliste, passord eller skjermbilder med personopplysninger.

## Finn hendelsen

1. Finn funksjonen i tabellen. Alle stier er relative til `src/`.
2. For feil fra en API-rute eller serverkomponent, søk etter referansen i Vercel-loggen for riktig miljø og tidspunkt. Se etter `NordicOccasions`, `code`, `reference` og `reason`. Referansen gjelder én hendelse. Den er ikke en bruker-ID.
3. Feil som oppstår i nettleseren, inkludert direkte kall fra nettleseren til Supabase, logges i den lokale konsollen. I tillegg sendes bare kode, årsak og referanse til `/api/diagnostics`, som skriver samme logglinje i Vercel med `source: 'browser'`. Søk etter referansen på samme måte som i punkt 2. Meldingen inneholder verken adresse, bruker, skjemaverdier eller feilmelding, og høyst 10 meldinger sendes per sidevisning og 120 i minuttet per serverinstans. Rapporten kommer fra nettleseren, så den mangler når personen er frakoblet eller blokkerer forespørselen. Bruk kode og tidspunkt for å gjenskape feilen med testdata. Unngå å kopiere hele konsollen eller nettverksloggen.
4. Sjekk om en endring faktisk ble lagret før du prøver igjen. Hvis en invitasjon har ukjent status, kontroller leverandør og utsendingslogg før en eventuell ny utsending.

## Oppslag

| Kode                        | Hva feilet                                        | Start her                                                                                                                                             |
| --------------------------- | ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| AUTH-001 / 002 / 003 / 004  | Registrering, innlogging, passord eller utlogging | `components/wedding/PlannerAuth.tsx`, `Planner.tsx` og `components/signup/StepAccount.tsx`. Sjekk bekreftelse og tillatte returadresser               |
| PLAN-001 / 005              | Laste bryllup eller medplanleggere                | `components/wedding/useWeddingSync.ts`. Sjekk aktiv eier, økt og tilgang til no_weddings og no_partners                                               |
| PLAN-002 / 003              | Lagre plan eller konflikt med nyere versjon       | `components/wedding/weddingWrites.ts` og `Planner.tsx`. Bevar ulagrede endringer før siste plan hentes                                                |
| PLAN-004 / 006              | Partnertilgang eller oppstart                     | `components/wedding/Team.tsx` og `app/mitt-bryllup/page.tsx`. Sjekk no_add_partner, konfigurasjon og no_invitation                                    |
| GUEST-001 / 002 / 003 / 004 | Endre, hente, importere eller eksportere gjester  | `weddingWrites.ts`, `useWeddingSync.ts` og `GuestExcel.tsx`. Kontroller radversjon og antallsgrense                                                   |
| INV-001 / 004               | Utsending avvist eller status ukjent              | `app/api/utsending/route.ts`, `provider.ts` og no_dispatch. Kontroller også no_dispatch_claim og no_dispatch_finish                                   |
| INV-002 / 003               | Historikk eller kanalstatus                       | `components/wedding/invitations/useInvitationFlow.ts`. Kontroller no_delivery_summary, aktiv økt og GET på /api/utsending. Testmodus alene er normalt |
| RSVP-001 / 002              | Sende svar eller åpne invitasjon                  | `app/api/invitasjon/route.ts`. Kontroller no_rsvp, frist og radversjon                                                                                |
| FOOD-001                    | Delt serveringsliste                              | `app/api/catering/route.ts`. Kontroller no_kitchen og utløpstid uten å kopiere kostopplysninger                                                       |
| BUD-001 / 002 / 003         | Lagre, eksportere eller sammenligne priser        | `weddingWrites.ts`, `budget/BudgetAnalysis.tsx` og `Savings.tsx` under `components/wedding/`                                                          |
| SUP-001 / 002               | Lagre profil eller laste opp medier               | `components/signup/submit.ts` og `app/api/leverandor/route.ts`. Sjekk profilstatus før nytt forsøk                                                    |
| SUP-003 / 004               | Katalog eller bedriftsdata                        | `components/hub/Directory.tsx`, `Hub.tsx` og `components/wedding/budget/SupplierSearch.tsx`                                                           |
| SUP-005 / 006               | Godkjenning eller kalender                        | `components/hub/Hub.tsx` og `Controls.tsx`. Sjekk rolle, versjon og eventuell opptatt dato                                                            |
| CAL-001                     | Lagre eller hente kalenderlenke (iCal)            | `components/hub/calendarActions.ts` og `lib/ical/sync.ts`. Sjekk `CALENDAR_ENCRYPTION_KEYS`, no_calendar_feed_* og tjenestenøkkelen. Lenken selv skal aldri kopieres inn i saken |
| OFFER-001 / 002             | Laste eller oppdatere forespørsler                | `components/wedding/Board.tsx` og `components/market/Couple.tsx`. Sjekk no_market_manage                                                              |
| OFFER-003 / 004             | Hente oppdrag eller sende tilbud                  | `components/market/Supplier.tsx`. Sjekk no_market_feed, no_market_bid og eksisterende tilbud                                                          |
| PHOTO-001 / 002 / 003 / 004 | Laste opp, åpne, moderere eller laste ned bilder  | `app/api/album/route.ts` og `components/wedding/Album.tsx`. Sjekk lagringstilgang og oppdater utløpte bildelenker                                     |
| APP-001                     | Siden kunne ikke vises                            | `app/[locale]/error.tsx` og `app/global-error.tsx` (feil i selve layouten). Finn den berørte siden og gjenskap med syntetiske data                                                                               |

## Feil personen kan rette selv

Feil som personen kan rette selv, som feil passord, ugyldig e-post eller for mange forsøk (HTTP 4xx fra innlogging), vises som vanlig veiledning uten feilkode, logglinje eller rapport. Bruk `issueUnlessFixable(status, kode, tekst)` i `lib/diagnostics.ts` for slike steder. Bare feil hos oss (5xx, ingen kontakt, ukjent status) får kode og referanse.

## Vedlikehold

Legg nye koder og norsk hjelpetekst i `lib/diagnostics.ts`. Velg en fast årsak. Bruk `failureResponse` for serverfeil og `responseIssue` for å gjenbruke koden og referansen fra svarhodene. Når en levering bare delvis lykkes, skal utfallet per mottaker fortsatt returneres. Bruk `DisplayError` kun for kontrollerte meldinger beregnet på brukeren. Vanlige skjemafeil kan vises uten teknisk feilkode.

Kjør `npm test` og kontroller `tests/diagnostics.test.ts`. Bruk kun testdata ved manuell kontroll. Ingen feilmelding skal i seg selv utløse ny lagring eller ny utsending.

## Personvern

Ved `PRIV-001` kontrollerer du `src/app/api/personvern/route.ts`, funksjonene i `supabase/migrations/20261228171635_privacy.sql` og deretter Storage. Se [rutiner for personvern](supabase/privacy.md). Kontroller hva som faktisk ble slettet før et nytt forsøk. Be aldri om passord eller eksportfiler.
