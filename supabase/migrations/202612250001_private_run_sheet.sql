-- Private planner data. The invitation RPC exposes only the public program.
alter table public.no_weddings add column if not exists run_sheet jsonb
  not null default '{}'::jsonb check (jsonb_typeof(run_sheet) = 'object');
