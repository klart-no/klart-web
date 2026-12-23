-- Run in an isolated database with the wedding migrations applied.
begin;
do $test$
declare
 a uuid:=gen_random_uuid();
 g uuid:=gen_random_uuid();
 t uuid:=gen_random_uuid();
 result jsonb;
begin
 insert into auth.users(id) values(a);
 insert into public.no_weddings(owner_id,couple,event_date,show_seats,seating)
 values(a,'Sample',current_date+1,true,jsonb_build_object('items',jsonb_build_array(
 jsonb_build_object('label','A','places',jsonb_build_array(g||'-0',g||'-1')))));
 insert into public.no_guests(id,owner_id,guest_name,seats,token) values(g,a,'Sample',2,t);
 perform public.no_rsvp(t,2,'','[{"name":"Kari"},{"name":"Kari"}]',0);
 result:=public.no_rsvp(t,2,'','[{"name":"Kari","slot":"1"},{"name":"Kari","slot":"0"}]',1);
 if result->'members'->0->>'slot' is distinct from '1' then raise exception 'reordered';end if;
 result:=public.no_rsvp(t,1,'','[{"name":"Kari","slot":"1"}]',2);
 if result->'chairs'->0->>'seat' is distinct from '2' then raise exception 'lost seat';end if;
 result:=public.no_rsvp(t,1,'','[{"name":"Other","slot":"1"}]',3);
 if result is null or result->'members'->0->>'slot'='1' then raise exception 'transferred seat';end if;
end $test$;
rollback;
