begin;
do $test$
declare
 supplier uuid:=gen_random_uuid(); reviewer uuid:=gen_random_uuid(); item uuid:=gen_random_uuid();
 v timestamptz; mail uuid; first_mail uuid;
begin
 if has_table_privilege('authenticated','public.no_supplier_notifications','select')
   or has_table_privilege('anon','public.no_supplier_notifications','insert')
   or has_function_privilege('authenticated','public.no_claim_supplier_notification(uuid,boolean)','execute')
 then raise exception 'mail access'; end if;
 insert into auth.users(id,email,email_confirmed_at) values
 (supplier,supplier||'@example.invalid',now()),(reviewer,reviewer||'@example.invalid',now());
 insert into public.no_supplier_admins values(reviewer);
 perform set_config('request.jwt.claim.sub',supplier::text,true);
 set local role authenticated;
 insert into public.listings(id,owner_user_id,kind,name,region,slug,price_min,price_max,contact_email)
 values(item,supplier,'dj','Test','Agder','dj-'||item,1,2,supplier||'@example.invalid');
 reset role;
 if exists(select from public.no_supplier_notifications where listing_id=item) then raise exception 'draft alert';end if;
 set local role authenticated;
 update public.listings set details='{"consent_at":"today"}',status='pending' where id=item returning updated_at into strict v;
 reset role;
 set local role service_role;
 select id into strict first_mail from public.no_supplier_notifications where listing_id=item and event='review';
 perform public.no_supplier_decide(item,reviewer,v,'changes','Fix');
 if exists(select from public.no_claim_supplier_notification(first_mail,true)) then raise exception 'stale retry';end if;
 reset role;
 set local role authenticated;
 update public.listings set status='pending' where id=item returning updated_at into strict v;
 reset role;
 set local role service_role;
 if not exists(select from public.no_supplier_notifications where listing_id=item and current_event and event='review' and id<>first_mail) then raise exception 'resubmission';end if;
 perform public.no_supplier_decide(item,reviewer,v,'approve','');
 select id into strict mail from public.no_supplier_notifications where listing_id=item and current_event and event='approval' and version_at=v;
 if not exists(select from public.no_claim_supplier_notification(mail,false)) then raise exception 'no claim';end if;
 if exists(select from public.no_claim_supplier_notification(mail,true)) then raise exception 'double claim';end if;
 update public.no_supplier_notifications set state='failed' where id=mail;
 if not exists(select from public.no_claim_supplier_notification(mail,true) where attempts=2) then raise exception 'retry';end if;
 update public.no_supplier_notifications set state='accepted',provider_id=gen_random_uuid() where id=mail;
 if exists(select from public.no_claim_supplier_notification(mail,true)) then raise exception 'duplicate accepted';end if;
 reset role;
 select updated_at into v from public.listings where id=item;
 perform public.no_supplier_decide(item,reviewer,v,'suspend','Review');
 if exists(select from public.no_supplier_notifications where listing_id=item and current_event) then raise exception 'suspended';end if;
end $test$;
rollback;
