#!/bin/bash
# Uso: setup.sh [build]
set -e
SK=$(cd "$(dirname "$0")" && pwd); PROJ=$(cd "$SK/../../../.." && pwd)
export QA_DIR=${QA_DIR:-/tmp/qa-portal}; PG=/usr/lib/postgresql/16/bin
mkdir -p $QA_DIR && cd $QA_DIR

build() {
  . ./env.sh
  rm -rf app && mkdir app && tar -C "$PROJ" --exclude=node_modules --exclude=.next --exclude=.git -cf - . | tar -C app -xf -
  curl -sfm 5 https://fonts.googleapis.com/css?family=Figtree >/dev/null || sed -i '/next\/font/d; /^const font/d; s/ className={font.variable}//' app/app/layout.tsx
  (cd app && npm install --no-audit --no-fund >/dev/null && NEXT_TELEMETRY_DISABLED=1 npx next build > ../build.log 2>&1) || { tail -20 build.log; exit 1; }
  echo "app compilado"
}
[ "$1" = build ] && { build; exit; }

command -v $PG/initdb >/dev/null || { apt-get update -qq && apt-get install -y -qq postgresql >/dev/null; }
[ -x postgrest ] || curl -sfL https://github.com/PostgREST/postgrest/releases/download/v18.0/postgrest-v18.0-linux-static-x86-64.tar.xz | tar xJ
[ -x auth/auth ] || { mkdir -p auth; curl -sfL https://github.com/supabase/auth/releases/download/v2.201.0/auth-v2.201.0-x86.tar.gz | tar xzC auth; }
cp $SK/gateway.js . && [ -d node_modules/pg ] || npm i --prefix . pg jsonwebtoken smtp-server >/dev/null
mkdir -p files pgdata; chown postgres pgdata
su postgres -c "$PG/pg_ctl -D $QA_DIR/pgdata stop" >/dev/null 2>&1 || true
rm -rf pgdata/* files/*
su postgres -c "$PG/initdb -D $QA_DIR/pgdata -A trust >/dev/null && $PG/pg_ctl -D $QA_DIR/pgdata -o '-p 5433 -k /tmp' -l /tmp/qa-pg.log start >/dev/null"
Q() { psql -h /tmp -p 5433 -U postgres -v ON_ERROR_STOP=1 -q "$@"; }

S='segredo-local-de-teste-com-mais-de-32-caracteres'
jwt() { S=$S node -e "console.log(require('jsonwebtoken').sign({role:'$1',aud:'authenticated',exp:2e9},process.env.S))"; }
ANON=$(jwt anon); SERVICE=$(jwt service_role)
cat > env.sh <<E
export S='$S' ANON=$ANON SERVICE=$SERVICE
export NEXT_PUBLIC_SUPABASE_URL=http://localhost:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=$ANON SUPABASE_SERVICE_ROLE_KEY=$SERVICE PLATFORM_HOSTS=localhost:3000
E
cat > auth.env <<E
GOTRUE_DB_DRIVER=postgres
DATABASE_URL=postgres://supabase_auth_admin:x@127.0.0.1:5433/postgres
GOTRUE_DB_MIGRATIONS_PATH=$QA_DIR/auth/migrations
GOTRUE_JWT_SECRET=$S
GOTRUE_JWT_EXP=3600
GOTRUE_JWT_AUD=authenticated
GOTRUE_JWT_ADMIN_ROLES=service_role
GOTRUE_JWT_DEFAULT_GROUP_NAME=authenticated
GOTRUE_SITE_URL=http://localhost:3000
API_EXTERNAL_URL=http://localhost:54321/auth/v1
GOTRUE_API_HOST=127.0.0.1
PORT=9999
GOTRUE_SMTP_HOST=127.0.0.1
GOTRUE_SMTP_PORT=2525
GOTRUE_SMTP_ADMIN_EMAIL=no-reply@local.test
GOTRUE_MAILER_TEMPLATES_INVITE=http://localhost:54321/tpl/invite.html
E
Q <<'E'
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create role authenticator login noinherit password 'x'; grant anon, authenticated, service_role to authenticator;
create role supabase_auth_admin login superuser password 'x';
create schema auth authorization supabase_auth_admin; alter role supabase_auth_admin set search_path = auth;
grant usage on schema auth, public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
E
(set -a; . ./auth.env; set +a; cd auth && ./auth migrate > ../auth-migrate.log 2>&1)
Q <<'E'
grant execute on all functions in schema auth to anon, authenticated, service_role;
create schema storage; grant usage on schema storage to anon, authenticated, service_role;
create table storage.buckets(id text primary key, name text, public boolean);
create table storage.objects(id uuid primary key default gen_random_uuid(), bucket_id text, name text, created_at timestamptz default now(), unique(bucket_id,name));
alter table storage.objects enable row level security;
grant all on storage.objects, storage.buckets to anon, authenticated, service_role;
create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name,'/'))[1:array_length(string_to_array(name,'/'),1)-1] $$;
E
for f in "$PROJ"/supabase/migrations/*.sql; do Q -f "$f"; done
echo "migrations aplicadas"
build
