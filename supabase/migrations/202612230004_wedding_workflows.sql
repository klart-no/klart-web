-- Keep existing household-index chair keys valid. New identities never take a named guest's old chair.
alter table public.no_guests add column delivery_generation integer not null default 0;
alter table public.no_dispatch add column generation integer not null default 0;
create unique index no_dispatch_generation on public.no_dispatch(guest_id,generation,reminder) where status<>'failed';
drop index public.no_dispatch_once;

create function public.no_guest_identity() returns trigger language plpgsql set search_path='' as $$
declare
 prev jsonb:='[]'; result jsonb:='[]'; m jsonb; k text; pos int; idx int; ident text;
begin
 if tg_op='UPDATE' then
  new.delivery_generation:=old.delivery_generation;
  if new.token is distinct from old.token then
   new.delivery_generation:=old.delivery_generation+1;
   new.sent_at:=null; new.reminded_at:=null;
  end if;
  if new.members=old.members then return new; end if;
  prev:=old.members;
 else
  new.delivery_generation:=0;
 end if;
 for m,idx in select value,ordinality-1 from jsonb_array_elements(new.members) with ordinality loop
  k:=lower(trim(coalesce(m->>'name','')));
  select case when count(*)=1 then min(ordinality-1) end into pos
    from jsonb_array_elements(prev) with ordinality where k<>'' and lower(trim(value->>'name'))=k;
  if (select count(*) from jsonb_array_elements(new.members) where lower(trim(value->>'name'))=k)>1 then pos:=null; end if;
  if pos is not null then
   ident:=coalesce(prev->pos->>'slot',pos::text);
  elsif jsonb_array_length(prev)=0 and (tg_op='INSERT' or old.attending is null or old.attending>0) then
   ident:=idx::text;
  elsif coalesce(prev->idx->>'name','')='' and idx<jsonb_array_length(prev) then
   ident:=coalesce(prev->idx->>'slot',idx::text);
  else
   ident:=gen_random_uuid()::text;
  end if;
  result:=result||jsonb_build_array(m||jsonb_build_object('slot',ident));
 end loop;
 new.members:=result;
 return new;
end $$;
revoke all on function public.no_guest_identity() from public,anon,authenticated;
create trigger no_identity before insert or update on public.no_guests for each row execute function public.no_guest_identity();

create or replace function public.no_rsvp(code uuid,amount int default null,greeting_text text default '',persons jsonb default '[]',expected int default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare g public.no_guests; w public.no_weddings; chairs jsonb;
begin
 if amount is not null then
 update public.no_guests a set attending=amount,message=greeting_text,members=persons,replied_at=now()
 from public.no_weddings b where a.owner_id=b.owner_id and a.token=code and a.revision=expected and amount between 0 and a.seats
 and jsonb_array_length(persons)=amount and (now() at time zone 'Europe/Oslo')::date<=coalesce(b.deadline,b.event_date);
 if not found then return null; end if;
 end if;
 select * into g from public.no_guests where token=code;
 if not found then return null;end if;
 select * into w from public.no_weddings where owner_id=g.owner_id;
 if w.show_seats and g.attending>0 then
 select jsonb_agg(jsonb_build_object('table',t->>'label','seat',s.num,'person',i))
 into chairs from jsonb_array_elements(w.seating->'items') t
 cross join lateral jsonb_array_elements_text(t->'places') with ordinality s(pid,num)
 cross join generate_series(0,g.attending-1) i where s.pid=g.id::text||'-'||coalesce(g.members->i->>'slot',i::text);
 end if;
 return jsonb_build_object('couple',w.couple,'event_date',w.event_date,'venue',w.venue,'invitation',w.invitation,'program',w.program,
 'greeting',w.greeting,'deadline',coalesce(w.deadline,w.event_date),'guest_name',g.guest_name,'seats',g.seats,
 'attending',g.attending,'note',g.message,'members',g.members,'revision',g.revision,'chairs',chairs,
 'closed',(now() at time zone 'Europe/Oslo')::date>coalesce(w.deadline,w.event_date));
end $$;
revoke all on function public.no_rsvp(uuid,int,text,jsonb,int) from public,anon,authenticated;
grant execute on function public.no_rsvp(uuid,int,text,jsonb,int) to service_role;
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
 insert into public.no_dispatch as d(owner_id,guest_id,channel,reminder,generation)
 select wid,g.id,medium,followup,g.delivery_generation from public.no_guests g join jsonb_to_recordset(targets) as r(id uuid,revision int)
 on g.id=r.id and g.revision=r.revision
 where g.owner_id=wid and g.attending is null and
 (case when followup then g.sent_at is not null and g.reminded_at is null else g.sent_at is null end)
 for update of g
 returning d.id,d.guest_id;
 get diagnostics claimed=row_count;
 if claimed<>n then raise exception 'stale';end if;
end $$;
create or replace function public.no_dispatch_finish(results jsonb) returns void language plpgsql security definer set search_path='' as $$
begin
 with done as (
 update public.no_dispatch d set status=r.state,provider_ref=r.reference
 from jsonb_to_recordset(results) as r(job uuid,state text,reference text)
 where d.id=r.job and d.status='reserved' and r.state in ('accepted','failed','unknown')
 returning d.guest_id,d.generation,d.status,d.reminder
 )
 update public.no_guests g set sent_at=case when done.reminder then g.sent_at else now() end,
 reminded_at=case when done.reminder then now() else g.reminded_at end
 from done where g.id=done.guest_id and g.delivery_generation=done.generation and done.status='accepted';
end $$;
revoke all on function public.no_dispatch_claim(uuid,uuid,int,jsonb,text,boolean),public.no_dispatch_finish(jsonb) from public,anon,authenticated;
grant execute on function public.no_dispatch_claim(uuid,uuid,int,jsonb,text,boolean),public.no_dispatch_finish(jsonb) to service_role;

-- Only show the current wedding's aggregate usage and per-guest provider states.
create function public.no_delivery_summary(wid uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
  'used',(select count(*) from public.no_dispatch d where d.owner_id=wid and d.created_at>now()-interval '24 hours'),
  'history',coalesce((select jsonb_agg(jsonb_build_object('id',d.guest_id,'state',d.status,'channel',d.channel,'at',d.created_at,'reminder',d.reminder,'current',d.generation=g.delivery_generation) order by d.created_at desc)
  from public.no_dispatch d join public.no_guests g on g.id=d.guest_id and g.owner_id=wid where d.owner_id=wid),'[]'::jsonb))
 where wid=auth.uid() or exists(select 1 from public.no_partners where owner_id=wid and partner_id=auth.uid())
$$;
revoke all on function public.no_delivery_summary(uuid) from public,anon;
grant execute on function public.no_delivery_summary(uuid) to authenticated;
