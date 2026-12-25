-- No automatic enrolment. Operators grant membership by verified user UUID.
create table public.no_supplier_admins (
 user_id uuid primary key references auth.users on delete cascade
);
create table public.no_supplier_events (
 id bigint generated always as identity primary key,
 listing_id uuid not null references public.listings on delete cascade,
 actor uuid references auth.users on delete set null,
 action text not null,
 reason text,
 created_at timestamptz not null default now()
);
create index no_supplier_history on public.no_supplier_events(listing_id,id desc);
alter table public.no_supplier_admins enable row level security;
alter table public.no_supplier_events enable row level security;
revoke all on public.no_supplier_admins,public.no_supplier_events from public,anon,authenticated;
grant select on public.no_supplier_admins,public.no_supplier_events to service_role;

-- Self-service writes stop once submitted. Prevent changing type to bypass moderation.
create function public.no_supplier_guard() returns trigger language plpgsql set search_path='' as $$
begin
 if current_user not in ('authenticated','anon') then return new; end if;
 if tg_op='UPDATE' and (old.kind<>new.kind or old.id<>new.id or
    (old.kind<>'venue' and (old.status<>'draft' or old.slug<>new.slug))) then
   raise exception 'locked profile';
 end if;
 if new.kind in ('dj','photographer') and
   (new.status not in ('draft','pending') or new.reviews is distinct from '[]'::jsonb
   or new.slug is distinct from (case when new.kind='dj' then 'dj-' else 'fotograf-' end)||new.id::text
   or new.details ?| array['password','email','calendarUrl']) then
   raise exception 'invalid profile';
 end if;
 return new;
end $$;
create trigger no_supplier_guard before insert or update on public.listings
 for each row execute function public.no_supplier_guard();
create policy no_supplier_delete on public.listings as restrictive for delete to authenticated
 using (kind='venue' or status='draft');

-- Server verifies the session before passing the actor. Recheck role and version
-- under a row lock so a stale review cannot publish a newer submission.
create function public.no_supplier_decide(subject uuid,actor_id uuid,version_at timestamptz,decision text,note text)
returns void language plpgsql security definer set search_path='' as $$
declare l public.listings; target public.listing_status;
begin
 select * into strict l from public.listings where id=subject and kind in ('dj','photographer')
   and owner_user_id is not null and updated_at=version_at for update;
 if not exists(select from auth.users where id=actor_id and email_confirmed_at is not null) then raise exception 'unverified'; end if;
 if decision='edit' and actor_id=l.owner_user_id and l.status in ('published','pending') then
   target:='draft';
 else
   if not exists(select from public.no_supplier_admins where user_id=actor_id) or actor_id=l.owner_user_id then raise exception 'denied'; end if;
   if decision='approve' and l.status='pending' then
     if not exists(select from auth.users where id=l.owner_user_id and email_confirmed_at is not null and email=l.contact_email)
        or nullif(trim(l.name),'') is null or nullif(trim(l.region),'') is null
        or l.price_min is null or l.price_max is null or l.price_min<0 or l.price_max<l.price_min
        or nullif(trim(l.details->>'consent_at'),'') is null
        or l.details ?| array['password','email','calendarUrl'] then raise exception 'incomplete'; end if;
     target:='published';
   elsif decision='changes' and l.status in ('pending','published','rejected') then target:='draft';
   elsif (decision='reject' and l.status='pending') or (decision='suspend' and l.status='published') then target:='rejected';
   else raise exception 'invalid transition'; end if;
   if decision<>'approve' and nullif(trim(note),'') is null then raise exception 'reason required'; end if;
 end if;
 update public.listings set status=target where id=subject;
 insert into public.no_supplier_events(listing_id,actor,action,reason)
 values(subject,actor_id,decision,left(trim(note),1000));
end $$;
revoke all on function public.no_supplier_decide(uuid,uuid,timestamptz,text,text) from public,anon,authenticated;
grant execute on function public.no_supplier_decide(uuid,uuid,timestamptz,text,text) to service_role;
