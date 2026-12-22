alter table public.no_weddings
 add column invitation jsonb not null default '{}' check(jsonb_typeof(invitation)='object'),
 add column seating jsonb check(jsonb_typeof(seating)='object'),
 add column album_token uuid unique;
-- The private storage bucket is provisioned via the Storage API on activation.
create or replace function public.no_invitation(p_token uuid, p_count integer default null, p_note text default '')
returns jsonb language plpgsql security definer set search_path='' as $$
declare invitation jsonb;
begin
 if p_count is not null then
   update public.no_guests g set attending=p_count,note=coalesce(p_note,''),replied_at=now()
     from public.no_weddings w
     where g.token=p_token and g.owner_id=w.owner_id
       and p_count between 0 and g.seats
       and length(coalesce(p_note,''))<=500
       and (now() at time zone 'Europe/Oslo')::date<=coalesce(w.deadline,w.event_date);
   if not found then return null; end if;
 end if;
 select jsonb_build_object('couple',w.couple,'event_date',w.event_date,'venue',w.venue,
   'invitation',w.invitation,'greeting',w.greeting,'deadline',coalesce(w.deadline,w.event_date),
   'guest_name',g.guest_name,'seats',g.seats,'attending',g.attending,'note',g.note,
   'closed',(now() at time zone 'Europe/Oslo')::date>coalesce(w.deadline,w.event_date))
 into invitation from public.no_weddings w join public.no_guests g using(owner_id)
 where g.token=p_token;
 return invitation;
end $$;
revoke all on function public.no_invitation(uuid,integer,text) from public,anon,authenticated;
grant execute on function public.no_invitation(uuid,integer,text) to service_role;
grant select (owner_id,couple,album_token) on public.no_weddings to service_role;
