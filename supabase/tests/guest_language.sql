begin;
do $test$
declare
 a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); mine uuid:=gen_random_uuid(); theirs uuid:=gen_random_uuid();
 code text; n int;
begin
 insert into auth.users(id) values(a),(b);
 insert into public.no_weddings(owner_id,couple,event_date) values(a,'Sample',current_date+30),(b,'Sample',current_date+30);

 -- A guest without a chosen language is Norwegian, including rows that existed before the column.
 insert into public.no_guests(id,owner_id,guest_name) values(mine,a,'Mine');
 insert into public.no_guests(id,owner_id,guest_name) values(theirs,b,'Theirs');
 if (select language from public.no_guests where id=mine) is distinct from 'nb' then raise exception 'default language is not nb'; end if;

 -- Each of the eight languages is accepted.
 foreach code in array array['nb','en','de','fr','es','ta','hi','ur'] loop
   update public.no_guests set language=code where id=mine;
   if (select language from public.no_guests where id=mine) is distinct from code then raise exception 'language % not stored',code; end if;
 end loop;

 -- Anything else is refused: unknown codes, wrong case, spaces, empty text, null.
 foreach code in array array['xx','NB','nb ','','norsk','nb,en','__proto__'] loop
   begin
     update public.no_guests set language=code where id=mine;
     raise exception 'language "%" accepted',code;
   exception when check_violation then null;
   end;
 end loop;
 begin
   update public.no_guests set language=null where id=mine;
   raise exception 'null language accepted';
 exception when not_null_violation then null;
 end;
 begin
   insert into public.no_guests(owner_id,guest_name,language) values(a,'Bad','zz');
   raise exception 'bad language accepted on insert';
 exception when check_violation then null;
 end;

 -- The owner can choose the language of their own guests, and only their own.
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform set_config('request.jwt.claim.role','authenticated',true);
 set local role authenticated;
 update public.no_guests set language='ta' where id=mine;
 get diagnostics n = row_count;
 if n <> 1 then raise exception 'owner could not set language'; end if;
 update public.no_guests set language='ur' where id=theirs;
 get diagnostics n = row_count;
 if n <> 0 then raise exception 'changed another couples guest'; end if;
 reset role;
 if (select language from public.no_guests where id=theirs) is distinct from 'nb' then raise exception 'other guest changed'; end if;
 if (select language from public.no_guests where id=mine) is distinct from 'ta' then raise exception 'own guest not changed'; end if;

 -- The public reply page cannot be used to read or change the language.
 if has_column_privilege('anon','public.no_guests','language','SELECT') or has_column_privilege('anon','public.no_guests','language','UPDATE') then
   raise exception 'anon can reach the language column';
 end if;
end $test$;
rollback;
