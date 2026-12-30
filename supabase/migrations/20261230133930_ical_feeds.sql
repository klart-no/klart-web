-- A supplier's private calendar link, stored encrypted, and the functions that
-- turn what it contains into busy days.
--
-- The link is a bearer secret: anyone holding it can read the whole calendar.
-- So it is encrypted by the server before it reaches the database (see
-- src/lib/ical/secret.ts), and no browser role can read this table at all.
-- Owners work through the three functions below, which return only the site
-- name, a status and dates.
--
-- Imported days are written to listing_busy_dates with source = 'ical'. Only
-- those rows are ever replaced. Manual and booking rows are never touched, so a
-- day that is booked stays busy whatever the calendar says.

create table public.no_calendar_feeds (
  listing_id      uuid primary key references public.listings (id) on delete cascade,
  url_sealed      text not null check (length(url_sealed) between 20 and 4096),
  host            text not null check (length(host) between 1 and 253),
  status          text not null default 'pending' check (status in ('pending', 'active', 'error')),
  last_error      text check (last_error in
    ('url', 'blocked', 'dns', 'timeout', 'size', 'status', 'redirects', 'format', 'limit', 'key', 'other')),
  last_attempt_at timestamptz,
  last_synced_at  timestamptz,
  day_count       integer not null default 0 check (day_count >= 0),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  check ((status = 'error') = (last_error is not null))
);

create trigger no_calendar_feeds_updated_at before update on public.no_calendar_feeds
  for each row execute function public.set_updated_at();

-- No policies and no grants for the browser roles: the table cannot be read or
-- written through the API. Only the server (service role) reads the sealed link.
alter table public.no_calendar_feeds enable row level security;
revoke all on public.no_calendar_feeds from public, anon, authenticated;
grant select on public.no_calendar_feeds to service_role;

-- Owner: what the screen may show. Never the link, only the site name.
create function public.no_calendar_feed_status(p_listing uuid)
returns table(host text, status text, last_error text, last_synced_at timestamptz, day_count integer)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.listings l
    where l.id = p_listing and l.owner_user_id = (select auth.uid())) then
    raise exception 'not found';
  end if;
  return query
    select f.host, f.status, f.last_error, f.last_synced_at, f.day_count
    from public.no_calendar_feeds f where f.listing_id = p_listing;
end $$;

-- Owner: store a new or replacement link (already encrypted by the server).
-- The status goes back to 'pending' until a fetch has succeeded, and days from
-- the old link stay until the new one has been read.
create function public.no_calendar_feed_save(p_listing uuid, p_sealed text, p_host text)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.listings l
    where l.id = p_listing and l.owner_user_id = (select auth.uid())) then
    raise exception 'not found';
  end if;
  if p_sealed is null or length(p_sealed) not between 20 and 4096
     or p_host is null or length(p_host) not between 1 and 253 then
    raise exception 'invalid feed';
  end if;
  insert into public.no_calendar_feeds(listing_id, url_sealed, host)
    values (p_listing, p_sealed, p_host)
  on conflict (listing_id) do update
    set url_sealed = excluded.url_sealed, host = excluded.host,
        status = 'pending', last_error = null;
end $$;

-- Owner: disconnect. The days that came from the calendar go with it.
create function public.no_calendar_feed_remove(p_listing uuid)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.listings l
    where l.id = p_listing and l.owner_user_id = (select auth.uid())) then
    raise exception 'not found';
  end if;
  delete from public.listing_busy_dates where listing_id = p_listing and source = 'ical';
  delete from public.no_calendar_feeds where listing_id = p_listing;
end $$;

-- Server only: a fetch succeeded. Replace every imported day in one step, so a
-- failed or half-finished sync can never leave a gap.
create function public.no_calendar_feed_apply(p_listing uuid, p_from date, p_to date, p_days date[])
returns integer
language plpgsql security definer set search_path = '' as $$
declare
  n integer;
begin
  if p_from is null or p_to is null or p_days is null or p_from > p_to or p_to - p_from > 800 then
    raise exception 'invalid window';
  end if;
  if exists (select 1 from unnest(p_days) d where d is null or d < p_from or d > p_to) then
    raise exception 'invalid days';
  end if;
  perform 1 from public.no_calendar_feeds where listing_id = p_listing for update;
  if not found then raise exception 'no feed'; end if;

  delete from public.listing_busy_dates where listing_id = p_listing and source = 'ical';
  insert into public.listing_busy_dates(listing_id, date, source)
    select distinct p_listing, d, 'ical' from unnest(p_days) d;
  get diagnostics n = row_count;

  update public.no_calendar_feeds
    set status = 'active', last_error = null, day_count = n,
        last_attempt_at = now(), last_synced_at = now()
    where listing_id = p_listing;
  return n;
end $$;

-- Server only: a fetch failed. Keep the last good days, record a short code.
create function public.no_calendar_feed_failed(p_listing uuid, p_code text)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.no_calendar_feeds
    set status = 'error', last_error = p_code, last_attempt_at = now()
    where listing_id = p_listing;
  if not found then raise exception 'no feed'; end if;
end $$;

revoke all on function public.no_calendar_feed_status(uuid),
  public.no_calendar_feed_save(uuid, text, text),
  public.no_calendar_feed_remove(uuid),
  public.no_calendar_feed_apply(uuid, date, date, date[]),
  public.no_calendar_feed_failed(uuid, text)
  from public, anon, authenticated;

grant execute on function public.no_calendar_feed_status(uuid),
  public.no_calendar_feed_save(uuid, text, text),
  public.no_calendar_feed_remove(uuid) to authenticated;

grant execute on function public.no_calendar_feed_apply(uuid, date, date, date[]),
  public.no_calendar_feed_failed(uuid, text) to service_role;
