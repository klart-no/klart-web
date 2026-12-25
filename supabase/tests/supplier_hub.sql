-- Run inside a transaction and roll back, including the temporary allowlist entry.
do $test$
declare supplier uuid:=gen_random_uuid(); reviewer uuid:=gen_random_uuid(); item uuid:=gen_random_uuid(); v timestamptz;
begin
 if has_function_privilege('authenticated','public.no_supplier_decide(uuid,uuid,timestamptz,text,text)','execute')
 or has_table_privilege('authenticated','public.no_supplier_admins','insert') then raise exception 'privilege leak'; end if;
 insert into auth.users(id,email,email_confirmed_at) values(supplier,supplier||'@example.invalid',now()),(reviewer,reviewer||'@example.invalid',now());
 perform set_config('request.jwt.claim.sub',supplier::text,true);
 set local role authenticated;
 insert into public.listings(id,owner_user_id,kind,name,region,slug,price_min,price_max,contact_email)
 values(item,supplier,'dj','Test','Agder','dj-'||item,1,2,supplier||'@example.invalid');
 update public.listings set details='{"consent_at":"today"}',status='pending' where id=item returning updated_at into strict v;
 reset role;
 begin perform public.no_supplier_decide(item,reviewer,v,'approve',''); raise exception 'allowed'; exception when others then if sqlerrm<>'denied' then raise;end if;end;
 insert into public.no_supplier_admins values(reviewer);
 perform public.no_supplier_decide(item,reviewer,v,'changes','Fix price');
 set local role authenticated;
 update public.listings set status='pending',price_min=2 where id=item returning updated_at into strict v;
 reset role;
 perform public.no_supplier_decide(item,reviewer,v,'approve','');
 set local role authenticated;
 begin update public.listings set name='Changed' where id=item;raise exception 'allowed';exception when others then if sqlerrm<>'locked profile' then raise; end if;end;
 insert into public.listing_busy_dates(listing_id,date,source) values(item,current_date,'manual');
 reset role;
 select updated_at into v from public.listings where id=item and status='published';
 perform public.no_supplier_decide(item,reviewer,v,'suspend','Review');
 if (select status from public.listings where id=item)<>'rejected' then raise exception 'suspension';end if;
end $test$;
