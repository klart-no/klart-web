-- Pausing stops intake only. Closing a request remains terminal.
alter table public.no_requests add column paused boolean not null default false;

-- Owners publish a snapshot. A change of wedding date hides stale requests.
create or replace function public.no_market_manage(action text, payload jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid();
 today date:=(now() at time zone 'Europe/Oslo')::date;
 wedding_day date;
 service public.listing_kind;
 deadline date;
 d jsonb:=payload->'details';
 req jsonb:=d->'requirements';
begin
 select event_date into strict wedding_day from public.no_weddings where owner_id=actor for update;
 if action='publish' then
  service:=(payload->>'kind')::public.listing_kind;
  deadline:=(payload->>'expires')::date;
  if payload->>'consent' is distinct from 'yes' or deadline<today or deadline>wedding_day or
     (payload->>'day')::date is distinct from wedding_day then raise exception 'check_dates';end if;
  -- Only the displayed fields are accepted. Do not store the full local draft.
  if d is not null then
   if jsonb_typeof(d) is distinct from 'object' or octet_length(d::text)>24000
    or d-array['time','facts','requirements']<>'{}'::jsonb
    or jsonb_typeof(d->'time') is distinct from 'string' or length(d->>'time') not between 1 and 120
    or jsonb_typeof(d->'facts') is distinct from 'array' or jsonb_array_length(d->'facts')>60
    or exists(select from jsonb_array_elements(d->'facts') v where jsonb_typeof(v)<>'string' or length(v::text)>165)
    or jsonb_typeof(req) is distinct from 'array' or jsonb_array_length(req) not between 1 and 60
    or req->0->>'name' is distinct from d->>'time' or req->0->>'level' is distinct from 'must'
    or exists(select from jsonb_array_elements(req) v where jsonb_typeof(v)<>'object'
     or v-array['name','level']<>'{}'::jsonb or jsonb_typeof(v->'name') is distinct from 'string'
     or length(btrim(v->>'name')) not between 1 and 160 or coalesce(v->>'level','') not in ('wish','must'))
    or (select count(distinct lower(v->>'name')) from jsonb_array_elements(req) v)<>jsonb_array_length(req)
    or d::text ~* '(@|https?://|www[.]|[0-9]{8})' then raise exception 'invalid details';end if;
  end if;
  update public.no_requests set closed=true where owner_id=actor and kind=service and (expires<today or day<>wedding_day) and not closed;
  insert into public.no_requests(owner_id,kind,day,area,guests,hours,priority,needs,low,high,expires,details)
  values(actor,service,wedding_day,btrim(payload->>'area'),(payload->>'guests')::int,(payload->>'hours')::int,payload->>'priority',
   btrim(payload->>'needs'),nullif(payload->>'low','')::int,nullif(payload->>'high','')::int,deadline,d);
 elsif action in ('pause','resume') then
  update public.no_requests set paused=(action='pause')
  where id=(payload->>'id')::uuid and owner_id=actor and not closed
    and day=wedding_day and expires>=today;
  if not found then raise exception 'unavailable'; end if;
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
create or replace function public.no_market_feed()
returns jsonb language sql security definer stable set search_path='' as $$
 with profiles as (
  select id,name,kind,capacity from public.listings where owner_user_id=auth.uid() and status='published'
 ), opportunities as (
  select r.id,r.kind,r.day,r.area,r.guests,r.hours,r.priority,r.needs,r.low,r.high,r.expires,r.details,
   (select jsonb_agg(l.id) from profiles l where l.kind=r.kind and (l.kind<>'venue' or l.capacity>=r.guests) and not exists
    (select from public.listing_busy_dates d where d.listing_id=l.id and d.date=r.day)) as available
  from public.no_requests r join public.no_weddings w on r.owner_id=w.owner_id and r.day=w.event_date
  where not r.closed and not r.paused and r.expires>=(now() at time zone 'Europe/Oslo')::date and r.owner_id<>auth.uid()
   and not exists(select from public.no_partners p where p.owner_id=r.owner_id and p.partner_id=auth.uid())
   and exists(select from profiles l where l.kind=r.kind)
   and (select count(*) from public.no_bids b where b.request_id=r.id)<5
   and not exists(select from public.no_bids b where b.request_id=r.id and b.supplier_id=auth.uid())
 )
 select jsonb_build_object('profiles',coalesce((select jsonb_agg(to_jsonb(l)) from profiles l),'[]'),
 'requests',coalesce((select jsonb_agg(to_jsonb(o) order by day) from opportunities o where available is not null),'[]'),
 'sent',coalesce((select jsonb_agg(jsonb_build_object('id',b.id,'request',r.id,'name',b.name,'day',r.day,'area',r.area,'guests',r.guests,
 'lines',b.lines,'fixed',b.fixed,'per',b.per,'included',b.included,'excluded',b.excluded,'valid_until',b.valid_until,'paused',r.paused,'closed',r.closed or r.expires<(now() at time zone 'Europe/Oslo')::date or r.day<>w.event_date) order by b.created_at desc)
 from public.no_bids b join public.no_requests r on b.request_id=r.id join public.no_weddings w on w.owner_id=r.owner_id
 join profiles l on l.id=b.listing_id and l.kind=r.kind where b.supplier_id=auth.uid()),'[]'))
$$;

-- Serialize offers on the request row. Recheck eligibility at submission,
-- including capacity, so two simultaneous bids cannot take the last slot.
create or replace function public.no_market_bid(payload jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid(); r public.no_requests; l public.listings;
 today date:=(now() at time zone 'Europe/Oslo')::date;
 valid date:=(payload->>'valid_until')::date;
 contact text;
 lines jsonb:=coalesce(payload->'lines','[]'::jsonb);
 req jsonb;
begin
 select * into strict r from public.no_requests where id=(payload->>'request')::uuid for update;
 select * into strict l from public.listings where id=(payload->>'listing')::uuid and owner_user_id=actor
 and status='published' and kind=r.kind for share;
 select email into strict contact from auth.users where id=actor and email_confirmed_at is not null;
 if (l.kind='venue' and l.capacity<r.guests) or r.closed or r.paused or r.expires<today or valid<today or valid>r.day or actor=r.owner_id
 or payload->>'consent' is distinct from 'yes'
 or not exists(select from public.no_weddings where owner_id=r.owner_id and event_date=r.day)
 or exists(select from public.no_partners where owner_id=r.owner_id and partner_id=actor)
 or exists(select from public.listing_busy_dates where listing_id=l.id and date=r.day)
 or (select count(*) from public.no_bids where request_id=r.id)>=5 then raise exception 'unavailable';end if;
 -- One answer per requirement. Additional lines must be priced upgrades.
 req:=coalesce(r.details->'requirements','[]'::jsonb);
 if jsonb_typeof(lines) is distinct from 'array' or octet_length(lines::text)>28000
  or jsonb_array_length(lines)>jsonb_array_length(req)+8
  or (select count(distinct lower(v->>'name')) from jsonb_array_elements(lines) v)<>jsonb_array_length(lines)
  or exists(select from jsonb_array_elements(req) item where not exists
   (select from jsonb_array_elements(lines) v where v->>'name'=item->>'name'))
  or exists(select from jsonb_array_elements(lines) v where jsonb_typeof(v)<>'object'
   or v-array['name','price','state']<>'{}'::jsonb or jsonb_typeof(v->'name') is distinct from 'string'
   or length(btrim(v->>'name')) not between 1 and 160 or jsonb_typeof(v->'price') is distinct from 'number'
   or (v->>'price') !~ '^[0-9]{1,8}$' or coalesce(v->>'state','') not in ('included','extra','no')
   or case when v->>'state'='extra' then (v->>'price')::int not between 1 and 10000000
      else (v->>'price')::int<>0 or not exists(select from jsonb_array_elements(req) item where v->>'name'=item->>'name') end)
 then raise exception 'invalid breakdown';end if;
 insert into public.no_bids(request_id,supplier_id,listing_id,name,email,fixed,per,included,excluded,valid_until,lines)
 values(r.id,actor,l.id,l.name,contact,(payload->>'fixed')::int,(payload->>'per')::int,btrim(payload->>'included'),btrim(payload->>'excluded'),valid,lines);
end $$;
revoke all on function public.no_market_manage(text,jsonb),public.no_market_feed(),public.no_market_bid(jsonb) from public,anon;
grant execute on function public.no_market_manage(text,jsonb),public.no_market_feed(),public.no_market_bid(jsonb) to authenticated;
