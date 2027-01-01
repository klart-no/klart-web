-- Only future supplier transitions create mail. No email addresses or feedback are stored.
create table public.no_supplier_notifications (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid references public.listings(id) on delete cascade,
  event text not null check (event in ('review','approval','test')),
  version_at timestamptz,
  current_event boolean not null default true,
  state text not null default 'pending' check (state in
    ('pending','sending','failed','off','accepted','sent','delivered','delayed','bounced','complained','suppressed','rejected')),
  created_at timestamptz not null default clock_timestamp(),
  attempted_at timestamptz,
  attempts integer not null default 0,
  provider_id uuid,
  check ((event = 'test' and listing_id is null and version_at is null)
    or (event <> 'test' and listing_id is not null and version_at is not null))
);
create index no_supplier_mail_history on public.no_supplier_notifications(created_at desc);
create index no_supplier_mail_listing on public.no_supplier_notifications(listing_id);
create unique index no_supplier_mail_current on public.no_supplier_notifications(listing_id) where current_event;
create unique index no_supplier_mail_test on public.no_supplier_notifications(event) where event='test';
alter table public.no_supplier_notifications enable row level security;
revoke all on public.no_supplier_notifications from public, anon, authenticated;
grant select,insert,update on public.no_supplier_notifications to service_role;

create function public.no_record_supplier_notification() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  update public.no_supplier_notifications set current_event=false
    where listing_id=new.id and current_event;
  if new.owner_user_id is not null and new.owner_user_id=old.owner_user_id
    and new.kind in ('dj','photographer','rental') then
    if old.status='draft' and new.status='pending' then
      insert into public.no_supplier_notifications(listing_id,event,version_at)
      values(new.id,'review',new.updated_at);
    elsif old.status='pending' and new.status='published' then
      insert into public.no_supplier_notifications(listing_id,event,version_at)
      values(new.id,'approval',old.updated_at);
    end if;
  end if;
  return new;
end $$;
revoke all on function public.no_record_supplier_notification() from public,anon,authenticated;
create trigger no_record_supplier_notification after update of status,owner_user_id on public.listings
  for each row when (old.status is distinct from new.status or old.owner_user_id is distinct from new.owner_user_id)
  execute function public.no_record_supplier_notification();

-- Claim atomically. A lost response can be retried with the same provider key for 23 hours.
create function public.no_claim_supplier_notification(p_id uuid, p_retry boolean)
returns setof public.no_supplier_notifications
language sql set search_path='' as $$
  update public.no_supplier_notifications
  set state='sending', attempts=attempts+1, attempted_at=clock_timestamp()
  where id=p_id and current_event and provider_id is null
    and (state='pending' or (p_retry and event<>'test' and attempts<4
      and created_at>now()-interval '23 hours'
      and (state in ('off','failed') or (state='sending' and attempted_at<now()-interval '2 minutes'))))
  returning *
$$;
revoke all on function public.no_claim_supplier_notification(uuid,boolean) from public,anon,authenticated;
grant execute on function public.no_claim_supplier_notification(uuid,boolean) to service_role;
