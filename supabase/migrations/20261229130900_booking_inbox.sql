-- Only project the participant's own conversations, never the other account's identifiers.
create function public.no_booking_inbox(as_supplier boolean)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
  'email',coalesce((select email_updates from public.no_booking_preferences where account=auth.uid()),false),
  'rows',coalesce((select jsonb_agg(
    (to_jsonb(b)-'customer'-'supplier'-'cancel_by') ||
    jsonb_build_object('myCancellation',b.cancel_by=auth.uid(),'events',coalesce((
      select jsonb_agg(jsonb_build_object('action',e.action,'body',e.body,'at',e.created_at,
       'mine',e.recipient<>auth.uid(),'unread',e.recipient=auth.uid() and not e.seen,
       'snapshot',e.snapshot) order by e.id) from public.no_booking_events e where e.booking=b.id
    ),'[]')) order by b.updated_at desc)
    from public.no_bookings b where (as_supplier and b.supplier=auth.uid())
    or (not as_supplier and b.customer=auth.uid())),'[]'))
$$;

-- A marketplace bid initiates a conversation, never an automatic acceptance of a variable price.
create function public.no_booking_begin(payload jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid(); target uuid:=(payload->>'listing')::uuid; offer uuid:=(payload->>'bid')::uuid;
 l public.listings; w date; key uuid; brief text:=btrim(payload->>'brief');
 today date:=(now() at time zone 'Europe/Oslo')::date;
begin
 if not exists(select from auth.users where id=actor and email_confirmed_at is not null) then raise exception 'login'; end if;
 select event_date into w from public.no_weddings where owner_id=actor for update;
 if w is null or w<today or w is distinct from (payload->>'day')::date then raise exception 'wedding_date'; end if;
 if offer is not null then
  select b.listing_id into target from public.no_bids b join public.no_requests r on r.id=b.request_id
   where b.id=offer and r.owner_id=actor and r.day=w and not r.closed and b.valid_until>=today;
  if target is null then raise exception 'expired';end if;
 end if;
 select * into l from public.listings where id=target and status='published' and kind in ('dj','photographer') for update;
 if not found or l.owner_user_id is null or actor=l.owner_user_id or exists(
  select from public.no_partners where owner_id=actor and partner_id=l.owner_user_id
 ) or exists(select from public.listing_busy_dates where listing_id=target and date=w)
 then raise exception 'unavailable';end if;
 if (select count(*) from public.no_bookings where customer=actor and updated_at>now()-interval '24 hours')>=30
 then raise exception 'limit';end if;
 insert into public.no_bookings(customer,supplier,listing,kind,name,day,brief,bid)
 values(actor,l.owner_user_id,l.id,l.kind,l.name,w,brief,offer) returning id into key;
 insert into public.no_booking_events(booking,recipient,action) values(key,l.owner_user_id,'inquiry');
 return key;
end $$;

create function public.no_booking_preference(enabled boolean)
returns void language sql security definer set search_path='' as $$
 insert into public.no_booking_preferences(account,email_updates) values(auth.uid(),enabled)
 on conflict(account) do update set email_updates=excluded.email_updates
$$;
revoke all on function public.no_booking_inbox(boolean),public.no_booking_begin(jsonb),public.no_booking_preference(boolean) from public,anon;
grant execute on function public.no_booking_inbox(boolean),public.no_booking_begin(jsonb),public.no_booking_preference(boolean) to authenticated;
