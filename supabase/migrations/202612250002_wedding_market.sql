-- No direct client grants. Only the explicit projections below cross the
-- boundary between a wedding and a supplier. No guest records are queried.
create table public.no_requests (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references public.no_weddings on delete cascade,
 kind public.listing_kind not null,
 day date not null,
 area text not null check (length(area) between 2 and 70 and area !~ '[@0-9]'),
 guests int not null check (guests between 1 and 5000),
 hours int not null check (hours between 1 and 24),
 priority text not null check(priority in ('Pris','Kvalitet','Mest for pengene','Åpen for forslag')),
 needs text not null check (length(needs) between 3 and 600 and needs !~ '(@|https?://|www[.]|[0-9]{8})'),
 low int, high int,
 check ((low is null and high is null) or (low is not null and high is not null and low>=0 and high>low and high<=100000000)),
 expires date not null check(expires<=day), closed boolean not null default false,
 created_at timestamptz not null default now()
);
create unique index no_request_active on public.no_requests(owner_id,kind) where not closed;
create table public.no_bids (
 id uuid primary key default gen_random_uuid(),
 request_id uuid not null references public.no_requests on delete cascade,
 supplier_id uuid not null references auth.users on delete cascade,
 listing_id uuid not null references public.listings on delete cascade,
 name text not null, email text not null,
 fixed int not null check(fixed between 0 and 100000000),
 per int not null check(per between 0 and 1000000),
 check(fixed+per>0),
 included text not null check(length(included) between 3 and 600),
 excluded text not null check(length(excluded) between 1 and 400),
 valid_until date not null,
 created_at timestamptz not null default now(),
 unique(request_id,supplier_id)
);
create index no_bids_supplier on public.no_bids(supplier_id);
alter table public.no_requests enable row level security;
alter table public.no_bids enable row level security;
revoke all on public.no_requests,public.no_bids from public,anon,authenticated;

-- Owners publish a snapshot. A change of wedding date hides stale requests.
create function public.no_market_manage(action text, payload jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid();
 today date:=(now() at time zone 'Europe/Oslo')::date;
 wedding_day date;
 service public.listing_kind;
 deadline date;
begin
 select event_date into strict wedding_day from public.no_weddings where owner_id=actor for update;
 if action='publish' then
  service:=(payload->>'kind')::public.listing_kind;
  deadline:=(payload->>'expires')::date;
  if payload->>'consent' is distinct from 'yes' or deadline<today or deadline>wedding_day or
     (payload->>'day')::date is distinct from wedding_day then raise exception 'check_dates';end if;
  update public.no_requests set closed=true where owner_id=actor and kind=service and (expires<today or day<>wedding_day) and not closed;
  insert into public.no_requests(owner_id,kind,day,area,guests,hours,priority,needs,low,high,expires)
  values(actor,service,wedding_day,btrim(payload->>'area'),(payload->>'guests')::int,(payload->>'hours')::int,payload->>'priority',
   btrim(payload->>'needs'),nullif(payload->>'low','')::int,nullif(payload->>'high','')::int,deadline);
 elsif action='close' then
  update public.no_requests set closed=true where id=(payload->>'id')::uuid and owner_id=actor;
 elsif action='delete' then
  delete from public.no_requests where id=(payload->>'id')::uuid and owner_id=actor;
 elsif action<>'list' then raise exception 'unknown action';
 end if;
 return coalesce((select jsonb_agg((to_jsonb(r)-'owner_id')||jsonb_build_object('active',not r.closed and r.day=wedding_day and r.expires>=today,
  'bids',coalesce((select jsonb_agg(to_jsonb(b)-'supplier_id'-'listing_id'-'request_id' order by b.created_at)
  from public.no_bids b where b.request_id=r.id),'[]'::jsonb)) order by r.created_at desc)
  from public.no_requests r where r.owner_id=actor),'[]'::jsonb);
end $$;

-- Only published profiles owned by this account qualify. Pending and public
-- example profiles never confer access. Keep the supplier projection allowlisted.
create function public.no_market_feed()
returns jsonb language sql security definer stable set search_path='' as $$
 with profiles as (
  select id,name,kind from public.listings where owner_user_id=auth.uid() and status='published'
 ), opportunities as (
  select r.id,r.kind,r.day,r.area,r.guests,r.hours,r.priority,r.needs,r.low,r.high,r.expires,
   (select jsonb_agg(l.id) from profiles l where l.kind=r.kind and not exists
    (select from public.listing_busy_dates d where d.listing_id=l.id and d.date=r.day)) as available
  from public.no_requests r join public.no_weddings w on r.owner_id=w.owner_id and r.day=w.event_date
  where not r.closed and r.expires>=(now() at time zone 'Europe/Oslo')::date and r.owner_id<>auth.uid()
   and not exists(select from public.no_partners p where p.owner_id=r.owner_id and p.partner_id=auth.uid())
   and exists(select from profiles l where l.kind=r.kind)
   and (select count(*) from public.no_bids b where b.request_id=r.id)<5
   and not exists(select from public.no_bids b where b.request_id=r.id and b.supplier_id=auth.uid())
 )
 select jsonb_build_object('profiles',coalesce((select jsonb_agg(to_jsonb(l)) from profiles l),'[]'),
 'requests',coalesce((select jsonb_agg(to_jsonb(o) order by day) from opportunities o where available is not null),'[]'),
 'sent',coalesce((select jsonb_agg(jsonb_build_object('id',b.id,'request',r.id,'name',b.name,'day',r.day,'area',r.area,'guests',r.guests,
 'fixed',b.fixed,'per',b.per,'included',b.included,'excluded',b.excluded,'valid_until',b.valid_until,'closed',r.closed or r.expires<(now() at time zone 'Europe/Oslo')::date or r.day<>w.event_date) order by b.created_at desc)
 from public.no_bids b join public.no_requests r on b.request_id=r.id join public.no_weddings w on w.owner_id=r.owner_id
 join profiles l on l.id=b.listing_id and l.kind=r.kind where b.supplier_id=auth.uid()),'[]'))
$$;

-- Serialize offers on the request row. Recheck eligibility at submission,
-- including capacity, so two simultaneous bids cannot take the last slot.
create function public.no_market_bid(payload jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid(); r public.no_requests; l public.listings;
 today date:=(now() at time zone 'Europe/Oslo')::date;
 valid date:=(payload->>'valid_until')::date;
 contact text;
begin
 select * into strict r from public.no_requests where id=(payload->>'request')::uuid for update;
 select * into strict l from public.listings where id=(payload->>'listing')::uuid and owner_user_id=actor
 and status='published' and kind=r.kind for share;
 select email into strict contact from auth.users where id=actor and email_confirmed_at is not null;
 if r.closed or r.expires<today or valid<today or valid>r.day or actor=r.owner_id
 or payload->>'consent' is distinct from 'yes'
 or not exists(select from public.no_weddings where owner_id=r.owner_id and event_date=r.day)
 or exists(select from public.no_partners where owner_id=r.owner_id and partner_id=actor)
 or exists(select from public.listing_busy_dates where listing_id=l.id and date=r.day)
 or (select count(*) from public.no_bids where request_id=r.id)>=5 then raise exception 'unavailable';end if;
 insert into public.no_bids(request_id,supplier_id,listing_id,name,email,fixed,per,included,excluded,valid_until)
 values(r.id,actor,l.id,l.name,contact,(payload->>'fixed')::int,(payload->>'per')::int,btrim(payload->>'included'),btrim(payload->>'excluded'),valid);
end $$;
revoke all on function public.no_market_manage(text,jsonb),public.no_market_feed(),public.no_market_bid(jsonb) from public,anon;
grant execute on function public.no_market_manage(text,jsonb),public.no_market_feed(),public.no_market_bid(jsonb) to authenticated;
