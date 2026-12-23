create or replace function public.no_guest_identity() returns trigger language plpgsql set search_path='' as $$
declare
 prev jsonb:='[]'; result jsonb:='[]'; m jsonb; k text; pos int; idx int; ident text;
begin
 if tg_op='UPDATE' then
  new.delivery_generation:=old.delivery_generation;
  if new.token is distinct from old.token then
   new.delivery_generation:=old.delivery_generation+1;
   new.sent_at:=null; new.reminded_at:=null;
  end if;
  if new.members=old.members then return new; end if;
  prev:=old.members;
 else
  new.delivery_generation:=0;
 end if;
 for m,idx in select value,ordinality-1 from jsonb_array_elements(new.members) with ordinality loop
  k:=lower(trim(coalesce(m->>'name','')));
  select case when count(*)=1 then min(ordinality-1) end into pos
    from jsonb_array_elements(prev) with ordinality where k<>'' and lower(trim(value->>'name'))=k;
  if (select count(*) from jsonb_array_elements(new.members) where lower(trim(value->>'name'))=k)>1 then pos:=null; end if;
  -- A repeated name alone cannot determine which household member was selected.
  if k<>'' and m->>'slot' is not null then
   select ordinality-1 into pos from jsonb_array_elements(prev) with ordinality
   where lower(trim(value->>'name'))=k
   and coalesce(value->>'slot',(ordinality-1)::text)=m->>'slot';
  end if;
  if pos is null and k<>'' and jsonb_array_length(prev)=jsonb_array_length(new.members)
     and lower(trim(prev->idx->>'name'))=k then pos:=idx; end if;
  if pos is not null then
   ident:=coalesce(prev->pos->>'slot',pos::text);
  elsif jsonb_array_length(prev)=0 and (tg_op='INSERT' or old.attending is null or old.attending>0) then
   ident:=idx::text;
  elsif coalesce(prev->idx->>'name','')='' and idx<jsonb_array_length(prev) then
   ident:=coalesce(prev->idx->>'slot',idx::text);
  else
   ident:=gen_random_uuid()::text;
  end if;
  if exists(select from jsonb_array_elements(result) where value->>'slot'=ident) then
   raise exception 'duplicate household member';
  end if;
  result:=result||jsonb_build_array(m||jsonb_build_object('slot',ident));
 end loop;
 new.members:=result;
 return new;
end $$;
revoke all on function public.no_guest_identity() from public,anon,authenticated;
