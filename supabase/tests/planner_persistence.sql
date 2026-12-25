-- Run as a single transaction. Synthetic accounts and all data are rolled back.
-- Exercise the owner, an unrelated signed-in account, a server RSVP, and partner edits.
begin;
do $test$
declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); g uuid:=gen_random_uuid(); t uuid:=gen_random_uuid(); k uuid:=gen_random_uuid(); album uuid:=gen_random_uuid();
 w public.no_weddings; j jsonb; expected jsonb; result jsonb;
begin
insert into auth.users(id,email,email_confirmed_at) values(a,a||'@example.invalid',now()),(b,b||'@example.invalid',now());
perform set_config('request.jwt.claim.sub',a::text,true);
set local role authenticated;
insert into public.no_weddings(owner_id,couple,event_date,deadline,venue,greeting,budget,estimate,region,show_seats,tasks,costs) values(a,'Test & ÆØÅ',current_date+90,current_date+60,'Stavanger','Velkommen!',200000,80,'Rogaland',true,'[{"category":"Booking","name":"DJ","done":false}]','[]') returning * into strict w;
if w.revision<>0 then raise exception 'first save';end if;
begin
insert into public.no_weddings(owner_id,couple,event_date) values(a,'duplicate',current_date+20);raise exception 'duplicate';
exception when unique_violation then null;end;
insert into public.no_guests(id,owner_id,token,guest_name,phone,email,note,circle,seats) values(g,a,t,'Test Guest','','test@example.invalid','internal','Family',2);
insert into public.no_guests(owner_id,guest_name) select a,'Batch '||x from generate_series(1,300) x;
update public.no_weddings set invitation='{"theme":"rose","heading":"Day"}',album_token=album,program='[{"time":"13:00","title":"Vielse"}]',run_sheet='{"13":["Fotograf","Lys","DJ","Fest"]}',kitchen_token=k,kitchen_until=now()+interval '1 day',seating=jsonb_build_object('items',jsonb_build_array(jsonb_build_object('label','A','places',jsonb_build_array(g||'-0')))),tasks='[{"category":"Booking","name":"DJ","done":true,"responsible":"Test","due":"2027-01-01"}]',costs='[{"name":"DJ","fixed":10000,"per":0,"supplier":"Test DJ","booked":true}]' where owner_id=a and revision=0 returning * into strict w;
expected:=to_jsonb(w);
if w.revision<>1 or w.budget<>200000 or w.couple<>'Test & ÆØÅ' then raise exception 'update';end if;
update public.no_weddings set budget=1 where owner_id=a and revision=0;
if found then raise exception 'stale write';end if;
begin update public.no_weddings set budget=-1 where owner_id=a;raise exception 'bad write accepted';exception when check_violation then null;end;
perform set_config('request.jwt.claim.sub',b::text,true);
if exists(select from public.no_weddings where owner_id=a) or exists(select from public.no_guests where owner_id=a) then raise exception 'account isolation';end if;
update public.no_weddings set budget=1 where owner_id=a;
if found then raise exception 'cross account write';end if;
reset role;

result:=public.no_rsvp(t,1,'Gratulerer','[{"name":"Test Guest","allergy":"Fisk","diet":"","consent":true}]',0);
if result#>>'{chairs,0,table}' is distinct from 'A' or result ?| array['budget','run_sheet','costs'] then raise exception 'rsvp';end if;
if public.no_rsvp(t,0,'','[]',0) is not null then raise exception 'stale RSVP';end if;
j:=public.no_kitchen(k);
if j#>>'{rows,0,members,0,allergy}' is distinct from 'Fisk' or j->>'total' is distinct from '1' then raise exception 'kitchen';end if;
reset role;
perform set_config('request.jwt.claim.sub',a::text,true);
set local role authenticated;
select * into strict w from public.no_weddings where owner_id=a;
if to_jsonb(w) is distinct from expected or (select count(*) from public.no_guests where owner_id=a)<>301 or not exists(select from public.no_guests where id=g and message='Gratulerer' and note='internal' and revision=1 and attending=1) then raise exception 'reload';end if;
perform public.no_add_partner(b||'@example.invalid');
perform set_config('request.jwt.claim.sub',b::text,true);
update public.no_weddings set venue='Updated' where owner_id=a and revision=1 returning * into strict w;
if to_jsonb(w)-'venue'-'revision' is distinct from expected-'venue'-'revision' then raise exception 'other fields changed';end if;
reset role;
end $test$;
select 'passed' as persistence;
rollback;
