-- Optional, scoped to one wedding. Unnumbered households keep their original links.
alter table public.no_guests add column invitation_no integer check (invitation_no between 1 and 999999);
create unique index no_wedding_invitation_number on public.no_guests(owner_id,invitation_no) where invitation_no is not null;

create or replace function public.no_rsvp(code uuid,amount int default null,greeting_text text default '',persons jsonb default '[]',expected int default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare g public.no_guests; w public.no_weddings; chairs jsonb;
begin
 if amount is not null then
 update public.no_guests a set attending=amount,message=greeting_text,members=persons || coalesce((
   -- Only attendees retain dietary data. Keep declined names and their stable seat IDs.
   select jsonb_agg(jsonb_build_object('name',old_name,'slot',old_slot,'diet','','allergy','','consent',false) order by ord)
   from (
     select m->>'name' as old_name, coalesce(m->>'slot',(ord-1)::text) as old_slot,ord
     from jsonb_array_elements(a.members) with ordinality as previous(m,ord)
     where trim(m->>'name')<>'' and not exists(
       select 1 from jsonb_array_elements(persons) p
       where p->>'slot'=coalesce(m->>'slot',(ord-1)::text)
          or (p->>'slot' is null and lower(trim(p->>'name'))=lower(trim(m->>'name')))
     )
     order by ord limit greatest(0,a.seats-amount)
   ) remaining
 ),'[]'::jsonb),replied_at=now()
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
