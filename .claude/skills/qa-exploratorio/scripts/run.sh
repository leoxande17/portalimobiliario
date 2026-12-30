#!/bin/bash
SK=$(cd "$(dirname "$0")" && pwd); PROJ=$(cd "$SK/../../../.." && pwd)
export QA_DIR=${QA_DIR:-/tmp/qa-portal}; cd $QA_DIR; . ./env.sh
Q() { psql -h /tmp -p 5433 -U postgres -q "$@"; }
parar() { pkill -f "[g]ateway.js"; pkill -x postgrest; pkill -f "[a]uth serve"; pkill -f "[n]ext-server"; pkill -f "[n]ext start"; }
parar; sleep 1
# run.sh subir: só sobe o ambiente com o seed (para explorar à mão); run.sh parar: derruba
[ "$1" = parar ] && exit 0
[ "$1" = subir ] || trap parar EXIT
su postgres -c "/usr/lib/postgresql/16/bin/pg_ctl -D $QA_DIR/pgdata -o '-p 5433 -k /tmp' -l /tmp/qa-pg.log start" >/dev/null 2>&1
node gateway.js > gwproc.log 2>&1 &
PGRST_DB_URI=postgres://authenticator:x@127.0.0.1:5433/postgres PGRST_DB_SCHEMAS=public PGRST_DB_ANON_ROLE=anon PGRST_JWT_SECRET="$S" PGRST_SERVER_PORT=3001 ./postgrest > pgrst.log 2>&1 &
(set -a; . ./auth.env; set +a; cd auth && exec ./auth serve > ../auth.log 2>&1) &
(cd app && NEXT_TELEMETRY_DISABLED=1 exec npx next start -p 3000 > ../next.log 2>&1) &
sleep 7
# estado inicial reproduzível
semear() {
  Q -c "set client_min_messages=warning; truncate tenants cascade; delete from storage.objects; delete from auth.users"
  Q -v ON_ERROR_STOP=1 -f "$PROJ/supabase/seed.sql" || exit 1
  curl -sf -X POST http://localhost:54321/auth/v1/admin/users -H "Authorization: Bearer $SERVICE" -H 'Content-Type: application/json' -d '{"email":"admin@acme.test","password":"senha1234","email_confirm":true}' >/dev/null || exit 1
  Q -c "insert into memberships select u.id,t.id,'admin' from auth.users u, tenants t where u.email='admin@acme.test'"
}
semear
[ "$1" = subir ] && { echo "ambiente no ar: http://localhost:3000/admin (admin@acme.test / senha1234) e http://acme.localhost:3000"; exit 0; }
# run.sh perfis: só os testes de perfis, equipe e plataforma (sem navegador)
if [ "$1" != perfis ]; then timeout 300 python3 -u "$SK/exploratorio.py"; r1=$?; semear; else r1=0; fi
timeout 300 python3 -u "$SK/perfis.py"; r2=$?
exit $(( r1 || r2 ))
