begin;
do $test$
declare
 a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); t uuid:=gen_random_uuid();
 reply jsonb;
begin
 insert into auth.users(id) values(a),(b);
 insert into public.no_weddings(owner_id,couple,event_date) values(a,'Sample',current_date+30),(b,'Sample',current_date+30);
 insert into public.no_guests(owner_id,guest_name,invitation_no,seats,token,members)
 values(a,'Test family',1,5,t,'[{"name":"A","allergy":"Egg","consent":true},{"name":"B"},{"name":"C"},{"name":"D"},{"name":"E"}]');
 insert into public.no_guests(owner_id,guest_name,invitation_no) values(b,'Other',1);
 begin
   insert into public.no_guests(owner_id,guest_name,invitation_no) values(a,'Duplicate',1);
   raise exception 'duplicate number accepted';
 exception when unique_violation then null;
 end;
 reply:=public.no_rsvp(t,1,'','[{"name":"D","slot":"3","allergy":"Milk","consent":true}]',0);
 if reply#>>'{members,0,name}' is distinct from 'D' or reply#>>'{members,1,name}' is distinct from 'A'
 or reply#>>'{members,1,allergy}' is distinct from '' then raise exception 'incorrect partial RSVP';end if;
 if public.no_rsvp(t,0,'','[]',0) is not null then raise exception 'stale write'; end if;
 reply:=public.no_rsvp(t,0,'','[]',1);
 if jsonb_array_length(reply->'members') is distinct from 5 or reply#>>'{members,0,allergy}' is distinct from '' then raise exception 'incorrect decline';end if;
 if has_function_privilege('anon','public.no_rsvp(uuid,int,text,jsonb,int)','EXECUTE') then raise exception 'unexpected execute permission';end if;
end $test$;
rollback;
