-- Recovered from schema_migrations 20261206122248. Schema and permissions only.
-- Lokaler, DJ-er og fotografer i én tabell, pluss opptatte datoer.
-- Se docs/groundwork-supabase-plan.md for begrunnelsen.

create type public.listing_kind as enum ('venue', 'dj', 'photographer');

create type public.listing_status as enum ('draft', 'pending', 'published', 'rejected');

create table public.listings (
  id            uuid primary key default gen_random_uuid(),
  kind          public.listing_kind not null,
  owner_user_id uuid references auth.users (id) on delete set null, -- null = eksempeldata
  slug          text not null,
  status        public.listing_status not null default 'draft',
  name          text not null,
  region        text not null,
  price_min     int not null,
  price_max     int not null,
  capacity      int, -- bare lokaler; brukes i søk
  event_types   text[] not null default '{}',
  about         text not null default '',
  contact_email text not null,
  details       jsonb not null default '{}', -- felter som bare én type har (bilder, sjangre, CV ...)
  reviews       jsonb not null default '[]', -- plassholder til ekte anmeldelser finnes
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (kind, slug),
  check (price_min <= price_max),
  check (kind <> 'venue' or capacity is not null)
);

create index listings_search_idx on public.listings (kind, status, region);

create index listings_owner_idx on public.listings (owner_user_id);

-- Én rad per opptatt dag. source = 'manual' (eier/eksempeldata) eller 'ical' (synk fra eiers kalender).
create table public.listing_busy_dates (
  listing_id uuid not null references public.listings (id) on delete cascade,
  date       date not null,
  source     text not null check (source in ('manual', 'ical')),
  primary key (listing_id, date, source)
);

create index listing_busy_dates_date_idx on public.listing_busy_dates (date);

-- updated_at holdes oppdatert automatisk
create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;

create trigger listings_updated_at before update on public.listings
  for each row execute function public.set_updated_at();

-- Bare admin (service role / dashboard) kan publisere eller avvise. Innloggede eiere kan ikke publisere seg selv.
create function public.guard_listing_status() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status is distinct from old.status
     and new.status in ('published', 'rejected')
     and auth.role() in ('anon', 'authenticated') then
    raise exception 'Only admins can publish or reject listings';
  end if;
  return new;
end $$;

create trigger listings_guard_status before update on public.listings
  for each row execute function public.guard_listing_status();

-- Tilgangsregler
alter table public.listings enable row level security;

alter table public.listing_busy_dates enable row level security;

create policy "public reads published" on public.listings
  for select using (status = 'published');

create policy "owner reads own" on public.listings
  for select to authenticated using (owner_user_id = (select auth.uid()));

create policy "owner creates own" on public.listings
  for insert to authenticated
  with check (owner_user_id = (select auth.uid()) and status in ('draft', 'pending'));

create policy "owner updates own" on public.listings
  for update to authenticated
  using (owner_user_id = (select auth.uid()))
  with check (owner_user_id = (select auth.uid()));

create policy "owner deletes own" on public.listings
  for delete to authenticated using (owner_user_id = (select auth.uid()));

create policy "public reads busy dates of visible listings" on public.listing_busy_dates
  for select using (
    exists (select 1 from public.listings l where l.id = listing_id)  -- listings-RLS avgjør hva som er synlig
  );

create policy "owner manages manual dates" on public.listing_busy_dates
  for all to authenticated
  using (
    source = 'manual' and exists (
      select 1 from public.listings l
      where l.id = listing_id and l.owner_user_id = (select auth.uid()))
  )
  with check (
    source = 'manual' and exists (
      select 1 from public.listings l
      where l.id = listing_id and l.owner_user_id = (select auth.uid()))
  );

-- 'ical'-rader skrives bare av synk-jobben med service role (som går forbi RLS).

-- Søk: filtrering, også på ledig dato, skjer i databasen. Kjører med innloggerens rettigheter (RLS gjelder).
create function public.search_listings(
  p_kind      public.listing_kind,
  p_region    text default null,
  p_date      date default null,
  p_guests    int default null,
  p_max_price int default null
) returns setof public.listings
language sql stable set search_path = '' as $$
  select l.* from public.listings l
  where l.kind = p_kind
    and l.status = 'published'
    and (p_region is null or l.region = p_region)
    and (p_guests is null or l.capacity >= p_guests)
    and (p_max_price is null or l.price_min <= p_max_price)
    and (p_date is null or not exists (
      select 1 from public.listing_busy_dates b
      where b.listing_id = l.id and b.date = p_date))
  order by l.created_at, l.id
$$;
