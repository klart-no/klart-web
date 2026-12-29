-- Only a recent, unread event for the other participant can produce mail.
-- Never return booking text, commercial terms, or guest data.
create function public.no_booking_alert(thread_id uuid, sender_id uuid, expected_revision integer)
returns table(event_key text, recipient_id uuid, event_type text, to_supplier boolean)
language sql stable security definer set search_path = '' as $$
  select e.id::text,e.recipient,e.action,e.recipient=b.supplier
  from public.no_bookings b
  join lateral (
    select id,recipient,action,seen,created_at from public.no_booking_events
    where booking=b.id order by id desc limit 1
  ) e on true
  join public.no_booking_preferences p on p.account=e.recipient and p.email_updates
  where b.id=thread_id and b.revision=expected_revision
    and ((b.supplier=sender_id and b.customer=e.recipient)
      or (b.customer=sender_id and b.supplier=e.recipient))
    and sender_id<>e.recipient and not e.seen
    and e.created_at>now()-interval '2 minutes'
    and (e.action<>'message' or not exists (
      select 1 from public.no_booking_events recent
      where recent.booking=b.id and recent.recipient=e.recipient and recent.action='message'
        and recent.id<e.id and recent.created_at>now()-interval '15 minutes'
    ))
    and (select count(*) from public.no_booking_events recent
      where recent.booking=b.id and recent.recipient=e.recipient
      and recent.created_at>now()-interval '1 hour')<=12
$$;
revoke all on function public.no_booking_alert(uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.no_booking_alert(uuid,uuid,integer) to service_role;
