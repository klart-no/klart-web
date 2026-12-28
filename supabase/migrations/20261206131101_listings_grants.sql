-- Recovered from schema_migrations 20261206131101. Schema and permissions only.
-- Nye Supabase-prosjekter gir ikke API-rollene tilgang til nye tabeller automatisk.
-- Her gis tilgangen eksplisitt. Hvem som ser og endrer hvilke rader, styres fortsatt av RLS-reglene.

-- Alle kan lese (RLS slipper bare gjennom publiserte oppføringer og eierens egne).
grant select on public.listings, public.listing_busy_dates to anon, authenticated;

-- Innloggede eiere kan opprette og endre egne oppføringer og manuelle datoer (RLS sjekker eierskap).
grant insert, update, delete on public.listings, public.listing_busy_dates to authenticated;

-- Server-kode med hemmelig nøkkel (seed, admin, kalendersynk).
grant select, insert, update, delete on public.listings, public.listing_busy_dates to service_role;

grant execute on function public.search_listings(
  public.listing_kind, text, date, int, int
) to anon, authenticated, service_role;
