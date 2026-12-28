-- Empty disposable target only. Rehearse the data import transaction.
begin;
do $test$
declare a uuid:=gen_random_uuid();
begin
 insert into auth.users(id) values(a);
 insert into public.no_weddings(owner_id,couple,event_date) values(a,'Restore fixture',current_date+30);
 alter table public.no_guests disable trigger no_identity;
 insert into public.no_guests(owner_id,guest_name,attending,seats,members,delivery_generation)
 values(a,'Test',2,2,'[{"name":"Test","slot":"1"},{"name":"Test","slot":"0"}]',3);
 alter table public.no_guests enable trigger no_identity;
 if not exists(select from public.no_guests where owner_id=a and delivery_generation=3
    and members#>>'{0,slot}'='1') then raise exception 'lost stored slot'; end if;
 update public.no_guests set token=gen_random_uuid() where owner_id=a;
 if not exists(select from public.no_guests where owner_id=a and delivery_generation=4)
 then raise exception 'trigger not restored'; end if;
end $test$;
rollback;
