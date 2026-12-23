-- Removing a guest must not reset the rolling quota.
alter table public.no_dispatch
 drop constraint no_dispatch_guest_id_fkey,
 alter column guest_id drop not null,
 add constraint no_dispatch_guest_id_fkey foreign key(guest_id) references public.no_guests(id) on delete set null;

create or replace function public.no_dispatch_claim(wid uuid,actor uuid,wversion int,targets jsonb,medium text,followup boolean)
returns table(job uuid,guest uuid) language plpgsql security definer set search_path='' as $$
declare n int:=jsonb_array_length(targets);claimed int;
begin
 if n is null or n not between 1 and 300 then raise exception 'size';end if;
 perform 1 from public.no_weddings w where w.owner_id=wid and w.revision=wversion
 and (actor=wid or exists(select 1 from public.no_partners p where p.owner_id=wid and p.partner_id=actor))
 and (now() at time zone 'Europe/Oslo')::date<=coalesce(w.deadline,w.event_date) for update;
 if not found then raise exception 'unavailable';end if;
 if n+(select count(*) from public.no_dispatch d where d.owner_id=wid and d.created_at>now()-interval '24 hours')>300 then raise exception 'limit';end if;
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
revoke all on function public.no_dispatch_claim(uuid,uuid,int,jsonb,text,boolean) from public,anon,authenticated;
grant execute on function public.no_dispatch_claim(uuid,uuid,int,jsonb,text,boolean) to service_role;
