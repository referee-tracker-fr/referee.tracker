#!/usr/bin/env bash
# Essai de restauration de bout en bout (lancé par GitHub, job « essai-restauration »). Base source = BASE D'ESSAI uniquement.
# Clé jetable (jamais la vraie) ; cible = base Supabase neuve lancée localement (supabase start) ; rien n'est envoyé nulle part.
set -euo pipefail
umask 077
ICI="$(cd "$(dirname "$0")" && pwd)"
W=$(mktemp -d); trap 'rm -rf "$W"' EXIT
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:4096 -out "$W/prive.pem" 2>/dev/null
openssl pkey -in "$W/prive.pem" -pubout -out "$W/public.pem"
mkdir "$W/sortie"
CLE_PUBLIQUE="$W/public.pem" SANS_ENVOI=1 SORTIE="$W/sortie" bash "$ICI/sauvegarde.sh"
J=$(date -u +%Y-%m-%d)
# Contre-épreuve : une copie abîmée doit être refusée.
cp -r "$W/sortie" "$W/abimee"; printf 'x' >> "$W/abimee/rt-$J.tar.enc"
if bash "$ICI/restaurer.sh" "$W/abimee" "$J" "$W/prive.pem" >/dev/null 2>&1; then echo "ÉCHEC : copie abîmée acceptée"; exit 1; fi
# Base neuve locale (seulement la base : pas besoin des autres services)
(cd "$W" && supabase init --force >/dev/null && supabase db start >/dev/null)
LOCALE="postgresql://postgres:postgres@127.0.0.1:54322/postgres"
bash "$ICI/restaurer.sh" "$W/sortie" "$J" "$W/prive.pem" "$LOCALE"
# Comparaison : nombre de lignes de chaque table du schéma public et des comptes, source contre restaurée.
Q="select string_agg(t || '=' || n, ' ' order by t) from (select 'auth.users' t, count(*) n from auth.users union all
   select format('%I.%I', schemaname, relname), (xpath('/row/c/text()', query_to_xml(format('select count(*) c from %I.%I', schemaname, relname), false, true, '')))[1]::text::bigint
   from pg_stat_user_tables where schemaname = 'public') x"
A=$(psql "$SUPABASE_DB_URL" -Atc "$Q"); B=$(psql "$LOCALE" -Atc "$Q")
echo "Tables comparées : $(echo "$A" | wc -w)"
[ -n "$A" ] && [ "$A" = "$B" ] || { echo "ÉCHEC : la base restaurée diffère"; diff <(echo "$A" | tr ' ' '\n') <(echo "$B" | tr ' ' '\n') | head -20; exit 1; }
echo "Essai de restauration réussi : mêmes nombres de lignes partout."
