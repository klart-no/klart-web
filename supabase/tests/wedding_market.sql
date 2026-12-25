-- Run only in a rollback transaction. All identities are synthetic.
do $test$
declare
 u uuid:=gen_random_uuid(); s uuid; l uuid; req uuid; result jsonb; bid jsonb; i int;
 day date:=current_date+60;
begin
 insert into auth.users(id) values(u);
 insert into public.no_weddings(owner_id,couple,event_date,budget) values(u,'Private names',day,999999);
 perform set_config('request.jwt.claim.sub',u::text,true);
 result:=public.no_market_manage('publish',jsonb_build_object('kind','dj','day',day,'area','Stavanger','guests',120,'hours',5,'priority','Pris','needs','Lyd og lys','expires',day-2,'consent','yes'));
 req:=(result->0->>'id')::uuid;
 if req is null then raise exception 'missing request';end if;
 for i in 0..6 loop
  s:=gen_random_uuid(); l:=gen_random_uuid();
  insert into auth.users(id,email,email_confirmed_at) values(s,s::text||'@example.invalid',now());
  insert into public.listings(id,owner_user_id,status,kind,name,region,slug,price_min,price_max,contact_email)
   values(l,s,'published',case when i=0 then 'photographer'::public.listing_kind else 'dj'::public.listing_kind end,'Fixture','Rogaland',l::text,10,100,'demo@example.invalid');
  perform set_config('request.jwt.claim.sub',s::text,true);
  if i=1 then
   update public.listings set status='pending' where id=l;
   if public.no_market_feed()->'requests'<>'[]'::jsonb then raise exception 'pending profile';end if;
   update public.listings set status='published' where id=l;
   insert into public.listing_busy_dates(listing_id,date,source) values(l,day,'manual');
   if public.no_market_feed()->'requests' @> jsonb_build_array(jsonb_build_object('id',req)) then raise exception 'busy profile';end if;
   delete from public.listing_busy_dates where listing_id=l;
  end if;
  result:=public.no_market_feed();
  if (result->'requests' @> jsonb_build_array(jsonb_build_object('id',req))) is distinct from (i between 1 and 5)
   or result::text like '%Private names%' or result::text like '%999999%' or result::text like '%private offer%' then raise exception 'projection %',i;end if;
  bid:=jsonb_build_object('request',req,'listing',l,'fixed',15000,'per',0,'included','private offer','excluded','Ingen','valid_until',day-2,'consent','yes');
  if i=0 or i=6 then
   begin
    perform public.no_market_bid(bid);
    raise exception 'unexpected success';
   exception when no_data_found then if i<>0 then raise;end if;
   when raise_exception then if sqlerrm<>'unavailable' then raise;end if;
   end;
  else
   perform public.no_market_bid(bid);
   if i=1 then
    begin perform public.no_market_bid(bid); raise exception 'duplicate bid';exception when unique_violation then null;end;
   end if;
  end if;
 end loop;
 perform set_config('request.jwt.claim.sub',u::text,true);
 result:=public.no_market_manage('close',jsonb_build_object('id',req));
 if jsonb_array_length(result->0->'bids')<>5 or (result->0->>'active')::boolean then raise exception 'close failed';end if;
 perform public.no_market_manage('delete',jsonb_build_object('id',req));
 if exists(select from public.no_bids where request_id=req) then raise exception 'orphan bids';end if;
 if has_table_privilege('authenticated','public.no_bids','SELECT') or has_function_privilege('anon','public.no_market_feed()','EXECUTE') then raise exception 'access grants';end if;
end $test$;
