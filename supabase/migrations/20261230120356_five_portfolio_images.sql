-- Keep existing owner, consent, storage and file checks. Only lower the gallery minimum.
do $migration$
declare
  original text := pg_get_functiondef('public.no_supplier_guard()'::regprocedure);
begin
  if position('n_gallery<20' in original) = 0 then
    raise exception 'Unexpected gallery minimum. Review no_supplier_guard before applying.';
  end if;
  execute replace(original, 'n_gallery<20)', 'n_gallery<5)');
  if position('n_gallery<5)' in pg_get_functiondef('public.no_supplier_guard()'::regprocedure))=0 then
    raise exception 'Gallery minimum was not updated';
  end if;
end $migration$;
