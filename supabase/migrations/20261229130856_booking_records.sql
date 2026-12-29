-- Preview only. No payments or legally binding order. All writes go through the two party RPCs.
create table public.no_bookings (
 id uuid primary key default gen_random_uuid(),
 customer uuid not null references public.no_weddings(owner_id) on delete cascade,
 supplier uuid not null references auth.users(id) on delete cascade,
 listing uuid not null references public.listings(id) on delete cascade,
 bid uuid, kind public.listing_kind not null, name text not null,
 day date not null, brief text not null check(length(brief) between 3 and 1500),
 stage text not null default 'inquiry' check(stage in
 ('inquiry','quoted','requested','ready','confirmed','cancel_pending','cancelled','declined')),
 proposal jsonb, agreement jsonb, cancel_by uuid,
 revision int not null default 0, updated_at timestamptz not null default now(),
 check(customer<>supplier)
);
create index no_bookings_supplier on public.no_bookings(supplier,updated_at desc);
create index no_bookings_customer on public.no_bookings(customer,updated_at desc);
create unique index no_booking_thread on public.no_bookings(customer,listing,day)
 where stage not in ('declined','cancelled');
create unique index no_booking_slot on public.no_bookings(listing,day)
 where stage in ('confirmed','cancel_pending');
create unique index no_booking_category on public.no_bookings(customer,kind,day)
 where stage in ('confirmed','cancel_pending');

-- Event snapshots double as a private inbox. No contact addresses in email payloads.
create table public.no_booking_events (
 id bigint generated always as identity primary key,
 booking uuid not null references public.no_bookings on delete cascade,
 recipient uuid not null references auth.users on delete cascade,
 action text not null, body text not null default '' check(length(body)<=1500),
 snapshot jsonb, created_at timestamptz not null default now(), seen boolean not null default false
);
create index no_booking_history on public.no_booking_events(booking,id);
create index no_booking_inbox on public.no_booking_events(recipient) where not seen;
create unique index no_booking_review on public.no_booking_events(booking) where action='review';
create table public.no_booking_preferences (
 account uuid primary key references auth.users on delete cascade,
 email_updates boolean not null default false
);
alter table public.no_bookings enable row level security;
alter table public.no_booking_events enable row level security;
alter table public.no_booking_preferences enable row level security;
revoke all on public.no_bookings, public.no_booking_events, public.no_booking_preferences from public,anon,authenticated;

-- Reserving and releasing a booking never modifies manual or imported blocks.
alter table public.listing_busy_dates drop constraint listing_busy_dates_source_check,
 add constraint listing_busy_dates_source_check check(source in ('manual','ical','booking'));
create function public.no_booking_release() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.stage in ('confirmed','cancel_pending') then
  delete from public.listing_busy_dates where listing_id=old.listing and date=old.day and source='booking';
 end if;
 return old;
end $$;
revoke all on function public.no_booking_release() from public,anon,authenticated;
create trigger no_booking_cleanup after delete on public.no_bookings
 for each row execute function public.no_booking_release();

-- Merge one linked quote into an existing budget line. Keep estimates and unrelated quotes intact.
create function public.no_booking_plan(b public.no_bookings, remove_it boolean)
returns void language plpgsql set search_path='' as $$
declare
 costs_out jsonb:='[]'; c jsonb; q jsonb; items jsonb; done boolean:=false;
 category text:=b.kind::text; a jsonb:=b.agreement;
begin
 q:=jsonb_build_object('id',b.id,'name',b.name,'status','booked','fixed',(a->>'price')::int,
  'per',0,'extra',0,'phone','','email','','notes',a->>'included','excluded',a->>'excluded',
  'arrival',a->>'start','departure',a->>'finish','source','NordicOccasions · test');
 for c in select value from public.no_weddings w, lateral jsonb_array_elements(w.costs) where w.owner_id=b.customer loop
  items:=coalesce(c->'quotes','[]');
  if items @> jsonb_build_array(jsonb_build_object('id',b.id)) then
   select coalesce(jsonb_agg(value),'[]') into items from jsonb_array_elements(items) where value->>'id' is distinct from b.id::text;
   c:=c||jsonb_build_object('quotes',items);
   if remove_it and c->>'bookingLine'=b.id::text and items='[]' and c->>'fixed'='0' and c->>'per'='0' then continue; end if;
  end if;
  if not remove_it and c->>'kind'=category then
   if items @> '[{"status":"booked"}]' or c->>'booked'='true' then raise exception 'budget_conflict'; end if;
   if not done then
    c:=c||jsonb_build_object('quotes',items||jsonb_build_array(q)); done:=true;
   end if;
  end if;
  costs_out:=costs_out||jsonb_build_array(c);
 end loop;
 if not done and not remove_it then
  costs_out:=costs_out||jsonb_build_array(jsonb_build_object('kind',category,'bookingLine',b.id,
   'name',case when category='dj' then 'DJ' else 'Fotograf' end,'fixed',0,'per',0,'quotes',jsonb_build_array(q)));
 end if;
 update public.no_weddings set costs=costs_out where owner_id=b.customer;
end $$;
revoke all on function public.no_booking_plan(public.no_bookings,boolean) from public,anon,authenticated;
