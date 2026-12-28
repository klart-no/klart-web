"""Print a rollback-only schema rehearsal with synthetic Auth and Storage tables."""
from pathlib import Path
import re
import uuid

ROOT = Path(__file__).resolve().parents[2] / "supabase"
schema = "drill_" + uuid.uuid4().hex

def isolate(path):
    source = path.read_text()
    source = re.sub(r"(?im)^\s*(begin|rollback);\s*$", "\n", source)
    source = source.replace("public.", schema + ".")
    source = source.replace("auth.users", schema + ".users")
    source = source.replace("storage.objects", schema + ".objects")
    if re.search(r"(?im)^\s*(commit|end transaction)\b",source):
        raise ValueError(path)
    return source

print(f"""begin;
set local statement_timeout = '30s';
create schema {schema};
set local search_path = {schema}, pg_catalog;
grant usage on schema {schema} to anon, authenticated, service_role;
create table {schema}.users(id uuid primary key,email text,email_confirmed_at timestamptz,deleted_at timestamptz,is_sso_user boolean);
create table {schema}.objects(name text,bucket_id text,owner_id text);
""")
for path in sorted((ROOT / "migrations").glob("*.sql")):
    print(isolate(path))
for path in sorted((ROOT / "tests").glob("*.sql")):
    print("savepoint fixture;")
    print(isolate(path))
    print("rollback to fixture;")
print(f"""select count(*) as app_tables, count(*) filter(where rowsecurity) as rls_tables
from pg_tables where schemaname='{schema}' and tablename not in ('users','objects');
rollback;""")
