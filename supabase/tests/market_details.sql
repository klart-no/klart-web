-- Inside BEGIN / ROLLBACK only, run with the existing wedding_market.sql.
do $test$
declare
 owner uuid:=gen_random_uuid(); supplier uuid:=gen_random_uuid(); listing uuid:=gen_random_uuid();
 event date:=current_date+90; req uuid; brief jsonb; bid jsonb; response jsonb;
 details jsonb:='{"time":"Fast tidspunkt · 18:00–02:00 (+1 dag) · 8 t","facts":["Stil · Naturlig"],"requirements":[{"name":"Fast tidspunkt · 18:00–02:00 (+1 dag) · 8 t","level":"must"},{"name":"Droneopptak","level":"wish"}]}';
 lines jsonb:='[{"name":"Fast tidspunkt · 18:00–02:00 (+1 dag) · 8 t","state":"included","price":0},{"name":"Droneopptak","state":"extra","price":3000},{"name":"Album","state":"extra","price":1500}]';
begin
 insert into auth.users(id,email,email_confirmed_at) values(owner,owner::text||'@example.invalid',now()),(supplier,supplier::text||'@example.invalid',now());
 insert into public.no_weddings(owner_id,couple,event_date) values(owner,'Test wedding',event);
 insert into public.listings(id,owner_user_id,status,kind,name,region,slug,price_min,price_max,contact_email)
 values(listing,supplier,'published','photographer','Fixture','Rogaland',listing::text,100,200,'test@example.invalid');
 perform set_config('request.jwt.claim.sub',owner::text,true);
 brief:=jsonb_build_object('kind','photographer','day',event,'area','Stavanger','guests',120,'hours',8,'priority','Pris','needs','Foto og video','expires',event-1,'consent','yes','details',details);
 begin perform public.no_market_manage('publish',jsonb_set(brief,'{details,private}','true'));raise exception 'unexpected draft data accepted';
 exception when raise_exception then if sqlerrm<>'invalid details' then raise; end if;end;
 req:=(public.no_market_manage('publish',brief)->0->>'id')::uuid;
 perform set_config('request.jwt.claim.sub',supplier::text,true);
 if not (public.no_market_feed()->'requests' @> jsonb_build_array(jsonb_build_object('id',req,'details',details))) then raise exception 'missing brief';end if;
 bid:=jsonb_build_object('request',req,'listing',listing,'fixed',25000,'per',0,'included','Utstyr','excluded','Reise','valid_until',event,'consent','yes','lines',lines);
 begin perform public.no_market_bid(bid-'lines');raise exception 'missing replies accepted';
 exception when raise_exception then if sqlerrm<>'invalid breakdown' then raise; end if;end;
 begin perform public.no_market_bid(jsonb_set(bid,'{lines,1,price}','-1'));raise exception 'negative prices accepted';
 exception when raise_exception then if sqlerrm<>'invalid breakdown' then raise; end if;end;
 perform public.no_market_bid(bid);
 if public.no_market_feed()->'sent'->0->'lines' is distinct from lines then raise exception 'supplier history';end if;
 perform set_config('request.jwt.claim.sub',owner::text,true);
 response:=public.no_market_manage('list');
 if response->0->'bids'->0->'lines' is distinct from lines then raise exception 'couple breakdown';end if;
end $test$;
