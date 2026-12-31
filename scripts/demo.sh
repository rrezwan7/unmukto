#!/usr/bin/env bash
# This launcher never reads the application's DATABASE_URL.
set -euo pipefail
umask 077
root="$HOME/.local/share/unmukto-demo"
mkdir -p "$root"
bin="$(pg_config --bindir)"
export PGHOST=127.0.0.1 PGPORT=55492 PGUSER=unmukto_demo PGDATABASE=unmukto_demo
if [[ ! -f "$root/data/PG_VERSION" ]]; then
  openssl rand -hex 32 > "$root/password"
  "$bin/initdb" -D "$root/data" -U "$PGUSER" --pwfile="$root/password" \
    --auth=scram-sha-256 --encoding=UTF8 --locale=C >/dev/null
  printf "\nlisten_addresses = '127.0.0.1'\nport = 55492\nunix_socket_directories = ''\ntimezone = 'Asia/Dhaka'\n" >> "$root/data/postgresql.conf"
fi
if ! "$bin/pg_ctl" -D "$root/data" status >/dev/null; then
  "$bin/pg_ctl" -D "$root/data" -l "$root/postgres.log" start
fi
export PGPASSWORD="$(cat "$root/password")"
if [[ "$(psql -XAt -d postgres -c "SELECT count(*) FROM pg_database WHERE datname='unmukto_demo'")" == 0 ]]; then
  createdb --maintenance-db=postgres "$PGDATABASE"
fi
export DATABASE_URL="postgresql://$PGUSER:$PGPASSWORD@$PGHOST:$PGPORT/$PGDATABASE"
export BOOKING_EMAIL_ENABLED=false UNMUKTO_DEMO=true AUTH_URL=http://localhost:3000
export PRISMA_DISABLE_TELEMETRY=1
node_modules/.bin/prisma db migrate > "$root/migration.log"
if [[ "$(psql -XAt -c 'SELECT count(*) FROM "Tour"')" == 0 ]]; then
  psql -Xq -v ON_ERROR_STOP=1 -1 -f scripts/demo.sql
fi
psql -Xq -v ON_ERROR_STOP=1 -1 -f scripts/demo-customers.sql
psql -Xq -v ON_ERROR_STOP=1 -1 -f scripts/demo-follow-ups.sql
psql -Xq -v ON_ERROR_STOP=1 -1 -f scripts/demo-staff.sql
psql -Xq -v ON_ERROR_STOP=1 -1 -f scripts/demo-finances.sql
psql -Xq -v ON_ERROR_STOP=1 -1 -f scripts/demo-boarding.sql
psql -Xq -v ON_ERROR_STOP=1 -1 -f scripts/demo-trip-review.sql
psql -Xq -v ON_ERROR_STOP=1 -1 -f scripts/demo-waitlist.sql
psql -Xq -v ON_ERROR_STOP=1 -1 -f scripts/demo-changes.sql
if [[ "${1:-}" == "--prepare" ]]; then exit 0; fi
echo "Unmukto demo · local data only · email off · http://localhost:3000/admin"
if [[ "${1:-}" == "--start" ]]; then
  exec node_modules/.bin/next start -H 127.0.0.1 -p 3000
fi
exec node_modules/.bin/next dev --webpack -H 127.0.0.1 -p 3000
