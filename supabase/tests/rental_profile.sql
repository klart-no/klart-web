begin;
do $test$
declare supplier uuid:=gen_random_uuid(); reviewer uuid:=gen_random_uuid(); item uuid:=gen_random_uuid(); v timestamptz;
begin
 insert into auth.users(id,email,email_confirmed_at) values(supplier,supplier||'@example.invalid',now()),(reviewer,reviewer||'@example.invalid',now());
 perform set_config('request.jwt.claim.sub',supplier::text,true);
 perform set_config('request.jwt.claim.role','authenticated',true);
 set local role authenticated;
 insert into public.no_supplier_registration_drafts(owner_id,kind,fields) values(supplier,'rental','{}');
 insert into public.listings(id,owner_user_id,kind,name,region,slug,price_min,price_max,contact_email)
 values(item,supplier,'rental','Test','Agder','utleie-'||item,1500,1500,supplier||'@example.invalid');
 begin
  update public.listings set status='published' where id=item;
  raise exception 'self approval';
 exception when others then if sqlerrm<>'Only admins can publish or reject listings' then raise; end if;end;
 update public.listings set details='{"consent_at":"today","packages":[{"name":"Fotoboks","price":"1500","includes":"4 timer"}]}',status='pending' where id=item returning updated_at into strict v;
 reset role;
 perform set_config('request.jwt.claim.role','service_role',true);
 insert into public.no_supplier_admins values(reviewer);
 perform public.no_supplier_decide(item,reviewer,v,'approve','');
 if not exists(select from public.listings where id=item and status='published') then raise exception 'rental approval';end if;
end $test$;
rollback;
