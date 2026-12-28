-- Run as one transaction. There are no real users or outbound messages.
begin;
do $test$
declare u uuid:=gen_random_uuid(); g uuid:=gen_random_uuid(); w public.no_weddings;
begin
 insert into auth.users(id,email,email_confirmed_at) values(u,u||'@example.invalid',now());
 perform set_config('request.jwt.claim.sub',u::text,true);
 set local role authenticated;
 insert into public.no_weddings(owner_id,couple,skipped_suppliers,tasks,costs)
 values(u,'Test & Test',array['dj'],'[{"name":"Test"}]','[{"kind":"venue","fixed":12000}]') returning * into strict w;
 insert into public.no_guests(owner_id,guest_name,token) values(u,'Test',g);
 begin
   update public.no_weddings set deadline=current_date where owner_id=u;
   raise exception 'deadline without date';
 exception when check_violation then null;end;
 reset role;
 if public.no_rsvp(g,1,'','[{"name":"Test"}]',0) is not null then raise exception 'undated reply';end if;
 set local role authenticated;
 update public.no_weddings set event_date=current_date+70,deadline=current_date+40 where owner_id=u and revision=w.revision returning * into strict w;
 if w.skipped_suppliers<>array['dj'] or w.costs#>>'{0,fixed}'<>'12000' or w.tasks#>>'{0,name}'<>'Test' then raise exception 'lost plan';end if;
 reset role;
 if public.no_rsvp(g,1,'','[{"name":"Test"}]',0) is null then raise exception 'dated reply';end if;
end $test$;
select 'passed' as flexible;
rollback;
