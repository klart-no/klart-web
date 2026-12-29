-- Final terms are fixed NOK totals, including selected extras. Both times are local Oslo times.
create function public.no_booking_terms(p jsonb,day date)
returns jsonb language plpgsql set search_path='' as $$
declare total int:=(p->>'price')::int; expires date:=(p->>'expires')::date;
 clock_pattern text:='^([01][0-9]|2[0-3]):[0-5][0-9]$';
begin
 if (total between 1 and 100000000 and expires between (now() at time zone 'Europe/Oslo')::date and day
  and p->>'start' ~ clock_pattern and p->>'finish' ~ clock_pattern and p->>'start'<>p->>'finish'
  and length(btrim(p->>'included')) between 3 and 800
  and length(btrim(p->>'excluded')) between 1 and 500
  and length(btrim(p->>'terms')) between 3 and 900) is not true then raise exception 'terms';end if;
 return jsonb_build_object('price',total,'expires',expires,'start',p->>'start','finish',p->>'finish',
  'included',p->>'included','excluded',p->>'excluded','terms',p->>'terms');
end $$;
revoke all on function public.no_booking_terms(jsonb,date) from public,anon,authenticated;

-- Lock the thread before checking its revision. A supplier cannot accept on behalf of a couple.
create function public.no_booking_act(thread uuid,version int,action text,payload jsonb default '{}')
returns void language plpgsql security definer set search_path='' as $$
declare
 b public.no_bookings; actor uuid:=auth.uid(); seller boolean; target uuid;
 today date:=(now() at time zone 'Europe/Oslo')::date; wedding_day date;
 msg text:=btrim(coalesce(payload->>'body','')); snap jsonb;
begin
 select * into b from public.no_bookings where id=thread and actor in (customer,supplier) for update;
 if not found or not exists(select from auth.users where id=actor and email_confirmed_at is not null) then raise exception 'denied';end if;
 seller:=actor=b.supplier;
 target:=case when seller then b.customer else b.supplier end;
 if action='read' then
  update public.no_booking_events set seen=true where booking=thread and recipient=actor and not seen;
  return;
 end if;
 if b.revision is distinct from version then raise exception 'stale';end if;
 if action in ('quote','request','ready','confirm','revise') then
  select event_date into wedding_day from public.no_weddings where owner_id=b.customer for update;
  if b.day<today or wedding_day is distinct from b.day then raise exception 'wedding_date';end if;
  perform 1 from public.listings where id=b.listing and status='published' and owner_user_id=b.supplier for update;
  if not found or exists(select from public.no_partners where owner_id=b.customer and partner_id=b.supplier)
   or exists(select from public.listing_busy_dates where listing_id=b.listing and date=b.day and source<>'booking')
   or (b.agreement is null and exists(select from public.listing_busy_dates where listing_id=b.listing and date=b.day))
   then raise exception 'unavailable';end if;
  if action in ('request','ready','confirm') and (b.proposal->>'expires')::date<today then raise exception 'expired';end if;
 end if;

 if action='message' and msg<>'' then
  if (select count(*) from public.no_booking_events where booking=thread and created_at>now()-interval '1 minute')>=30 then raise exception 'limit';end if;
 elsif action='quote' and seller and b.stage in ('inquiry','quoted','requested','ready') then
  b.proposal:=public.no_booking_terms(payload,b.day); b.stage:='quoted'; snap:=b.proposal;
 elsif action='request' and not seller and b.stage='quoted' then
  b.stage:='requested'; snap:=b.proposal;
 elsif action='ready' and seller and b.stage='requested' then
  b.stage:='ready'; snap:=b.proposal;
 elsif action='revise' and seller and b.stage='confirmed' then
  b.proposal:=public.no_booking_terms(payload,b.day); snap:=b.proposal;
 elsif action='confirm' and not seller and (b.stage='ready' or (b.stage='confirmed' and b.proposal is distinct from b.agreement)) then
  if b.agreement is null then
   insert into public.listing_busy_dates(listing_id,date,source) values(b.listing,b.day,'booking');
  end if;
  b.stage:='confirmed'; b.agreement:=b.proposal; snap:=b.agreement;
  perform public.no_booking_plan(b,false);
  update public.no_requests set closed=true where owner_id=b.customer and kind=b.kind and day=b.day and not closed;
 elsif action='decline' and b.stage in ('inquiry','quoted','requested','ready') then
  b.stage:='declined';
 elsif action='decline_change' and b.stage='confirmed' and b.agreement is distinct from b.proposal then
  b.proposal:=b.agreement;
 elsif action='cancel' and b.stage='confirmed' and msg<>'' and b.day>=today then
  b.stage:='cancel_pending'; b.cancel_by:=actor; b.proposal:=b.agreement;
 elsif action in ('release','keep') and b.stage='cancel_pending' and actor<>b.cancel_by then
  b.cancel_by:=null;
  if action='release' then
   b.stage:='cancelled';
   delete from public.listing_busy_dates where listing_id=b.listing and date=b.day and source='booking';
   perform public.no_booking_plan(b,true);
  else b.stage:='confirmed';end if;
 elsif action='review' and not seller and b.stage='confirmed' and today>b.day and msg<>'' and payload->>'stars' ~ '^[1-5]$' then
  snap:=jsonb_build_object('stars',(payload->>'stars')::int);
 else raise exception 'transition';end if;
 update public.no_bookings set stage=b.stage, proposal=b.proposal, agreement=b.agreement, cancel_by=b.cancel_by,
  revision=revision+1,updated_at=now() where id=b.id;
 update public.no_booking_events set seen=true where booking=thread and recipient=actor and not seen;
 insert into public.no_booking_events(booking,recipient,action,body,snapshot) values(thread,target,action,msg,snap);
end $$;
revoke all on function public.no_booking_act(uuid,int,text,jsonb) from public,anon;
grant execute on function public.no_booking_act(uuid,int,text,jsonb) to authenticated;
