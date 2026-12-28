-- Server-only log. Store neither contact details nor invitation links.
create table public.no_dispatch (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references public.no_weddings on delete cascade,
 guest_id uuid not null references public.no_guests on delete cascade,
 channel text not null check(channel in ('sms','email')),
 reminder boolean not null,
 status text not null default 'reserved' check(status in ('reserved','accepted','failed','unknown')),
 provider_ref text,
 created_at timestamptz not null default now()
);
alter table public.no_dispatch enable row level security;
revoke all on public.no_dispatch from public,anon,authenticated;
create unique index no_dispatch_once on public.no_dispatch(guest_id,reminder) where status<>'failed';
create index no_dispatch_by_wedding on public.no_dispatch(owner_id,created_at);
create function public.no_dispatch_claim(wid uuid,actor uuid,wversion int,targets jsonb,medium text,followup boolean)
returns table(job uuid,guest uuid) language plpgsql security definer set search_path='' as $$
declare n int:=jsonb_array_length(targets);claimed int;
begin
 if n is null or n not between 1 and 50 then raise exception 'size';end if;
 perform 1 from public.no_weddings w where w.owner_id=wid and w.revision=wversion
 and (actor=wid or exists(select 1 from public.no_partners p where p.owner_id=wid and p.partner_id=actor))
 and (now() at time zone 'Europe/Oslo')::date<=coalesce(w.deadline,w.event_date) for update;
 if not found then raise exception 'unavailable';end if;
 if n+(select count(*) from public.no_dispatch d where d.owner_id=wid and d.created_at>now()-interval '24 hours')>200 then raise exception 'limit';end if;
 return query
 insert into public.no_dispatch as d(owner_id,guest_id,channel,reminder)
 select wid,g.id,medium,followup from public.no_guests g join jsonb_to_recordset(targets) as r(id uuid,revision int)
 on g.id=r.id and g.revision=r.revision
 where g.owner_id=wid and g.attending is null and
 (case when followup then g.sent_at is not null and g.reminded_at is null else g.sent_at is null end)
 for update of g
 returning d.id,d.guest_id;
 get diagnostics claimed=row_count;
 if claimed<>n then raise exception 'stale';end if;
end $$;
create function public.no_dispatch_finish(results jsonb) returns void language plpgsql security definer set search_path='' as $$
begin
 with done as (
 update public.no_dispatch d set status=r.state,provider_ref=r.reference
 from jsonb_to_recordset(results) as r(job uuid,state text,reference text)
 where d.id=r.job and d.status='reserved' and r.state in ('accepted','failed','unknown')
 returning d.guest_id,d.status,d.reminder
 )
 update public.no_guests g set sent_at=case when done.reminder then g.sent_at else now() end,
 reminded_at=case when done.reminder then now() else g.reminded_at end
 from done where g.id=done.guest_id and done.status='accepted';
end $$;
revoke all on function public.no_dispatch_claim(uuid,uuid,int,jsonb,text,boolean),public.no_dispatch_finish(jsonb) from public,anon,authenticated;
grant execute on function public.no_dispatch_claim(uuid,uuid,int,jsonb,text,boolean),public.no_dispatch_finish(jsonb) to service_role;
