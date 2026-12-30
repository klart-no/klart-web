-- Existing bids were explicitly non-bookable. Only a new supplier submission can opt in.
alter table public.no_bids add column booking_terms jsonb, add column decision text
 check(decision in ('accepted','declined'));

create function public.no_market_offer(payload jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare b public.no_bids; r public.no_requests; offer jsonb;
begin
 if payload->>'bookable' is distinct from 'yes' then raise exception 'consent'; end if;
 -- This function locks the request and validates ownership, eligibility and price lines.
 perform public.no_market_bid(payload);
 select * into strict b from public.no_bids where request_id=(payload->>'request')::uuid and supplier_id=auth.uid();
 select * into strict r from public.no_requests where id=b.request_id;
 if r.kind not in ('dj','photographer') then raise exception 'service';end if;
 offer:=public.no_booking_terms(jsonb_build_object(
  'start',payload->>'start','finish',payload->>'finish','terms',btrim(payload->>'terms'),
  'included',b.included,'excluded',b.excluded,'expires',b.valid_until,
  'price',b.fixed::bigint+b.per::bigint*r.guests),r.day);
 update public.no_bids set booking_terms=offer where id=b.id;
end $$;

-- Keep a private outcome for each seller. A declined seller never receives the couple's name.
create table public.no_offer_notices(
 bid uuid primary key, recipient uuid not null references auth.users on delete cascade,
 wedding uuid not null references public.no_weddings on delete cascade,
 day date not null, accepted boolean not null, message text not null,
 created_at timestamptz not null default now(),seen boolean not null default false
);
create index no_offer_notices_recipient on public.no_offer_notices(recipient,created_at desc);
create index no_offer_notices_wedding on public.no_offer_notices(wedding);
alter table public.no_offer_notices enable row level security;
revoke all on public.no_offer_notices from public,anon,authenticated;
grant select(bid,day,accepted,message,created_at,seen),update(seen) on public.no_offer_notices to authenticated;
create policy own_results on public.no_offer_notices for select to authenticated using(recipient=(select auth.uid()));
create policy mark_read on public.no_offer_notices for update to authenticated
 using(recipient=(select auth.uid())) with check(recipient=(select auth.uid()) and seen);

-- One transaction. A stale price, failed budget write or occupied date rolls back every change.
create function public.no_market_accept(offer_id uuid, extras text[], expected_total integer, wedding_revision integer)
returns uuid language plpgsql security definer set search_path='' as $$
declare w public.no_weddings; r public.no_requests; b public.no_bids; thread uuid;
 amount bigint; selected jsonb; accepted_terms jsonb; winner text;
begin
 select * into strict w from public.no_weddings where owner_id=auth.uid() for update;
 if w.revision is distinct from wedding_revision then raise exception 'stale';end if;
 select req.* into strict r from public.no_requests req join public.no_bids bid on bid.request_id=req.id
 where bid.id=offer_id and req.owner_id=w.owner_id and req.day=w.event_date and not req.closed for update of req;
 select * into strict b from public.no_bids where id=offer_id for update;
 if b.booking_terms is null or b.decision is not null or r.kind not in ('dj','photographer')
 or not exists(select from public.listings l where l.id=b.listing_id and l.owner_user_id=b.supplier_id and l.kind=r.kind and l.status='published' for update)
 then raise exception 'unavailable'; end if;

 select coalesce(jsonb_agg(line),'[]'),b.fixed::bigint+b.per::bigint*r.guests+coalesce(sum((line->>'price')::int),0)
 into selected,amount from jsonb_array_elements(b.lines) line
 where line->>'state'='extra' and line->>'name'=any(extras);
 if cardinality(extras) is distinct from jsonb_array_length(selected) or expected_total is distinct from amount
 or amount not between 1 and 100000000 then raise exception 'price';end if;
 if exists(select from jsonb_array_elements(r.details->'requirements') req where req->>'level'='must'
   and not exists(select from jsonb_array_elements(b.lines) line where line->>'name'=req->>'name'
   and (line->>'state'='included' or (line->>'state'='extra' and line->>'name'=any(extras)))))
 then raise exception 'requirements'; end if;

 -- Reuse the existing calendar, booking, expiry and budget guards. No calls to external providers.
 accepted_terms:=b.booking_terms||jsonb_build_object('price',amount,'extras',selected,'lines',b.lines,'guests',r.guests);
 thread:=public.no_booking_begin(jsonb_build_object('bid',b.id,'day',r.day,'brief',r.area||' · '||r.guests||' gjester · '||r.needs));
 update public.no_bookings set stage='ready',proposal=accepted_terms where id=thread;
 winner:=w.couple||' har akseptert ditt tilbud.';
 perform public.no_booking_act(thread,0,'confirm',jsonb_build_object('body',winner));
 update public.no_bids set decision=case when id=b.id then 'accepted' else 'declined' end where request_id=r.id;
 insert into public.no_offer_notices(bid,recipient,wedding,day,accepted,message)
 select id,supplier_id,w.owner_id,r.day,id=b.id,case when id=b.id then winner else
 'Tilbudet ditt ble avslått. Paret valgte en annen leverandør.' end
 from public.no_bids where request_id=r.id;
 return thread;
end $$;
revoke all on function public.no_market_offer(jsonb),public.no_market_accept(uuid,text[],integer,integer) from public,anon;
grant execute on function public.no_market_offer(jsonb),public.no_market_accept(uuid,text[],integer,integer) to authenticated;
