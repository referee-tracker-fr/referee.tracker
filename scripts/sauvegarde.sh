#!/usr/bin/env bash
# Sauvegarde complète et chiffrée de la base Referee Tracker (audit 13). Lancée chaque dimanche par .github/workflows/sauvegarde.yml.
# - Base : schéma « public » complet + données des comptes (auth), des fichiers (storage) et des tâches planifiées (cron).
# - Chiffrement : une clé AES-256 tirée au hasard chiffre la copie ; cette clé est elle-même chiffrée avec la clé PUBLIQUE
#   (scripts/rt-backup-public.pem). Seule la clé privée, sur la clé USB « CLEMENT », peut tout relire.
# - Envoi : Cloudflare R2 (S3). Rien de lisible ne passe dans les journaux (le dépôt est public).
# Secrets GitHub : SUPABASE_DB_URL, R2_ENDPOINT, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET.
set -euo pipefail
umask 077
: "${SUPABASE_DB_URL:?}" "${R2_ENDPOINT:?}" "${R2_BUCKET:?}"
CLE_PUBLIQUE="${CLE_PUBLIQUE:-$(dirname "$0")/rt-backup-public.pem}"
JOUR=$(date -u +%Y-%m-%d)
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT

# 1) Copie (pg_dump 17, même version que la base), sans rien afficher
DUMP=(docker run --rm -e DBURL="$SUPABASE_DB_URL" postgres:17 sh -c)
"${DUMP[@]}" 'pg_dump "$DBURL" --format=custom --no-owner --no-privileges --schema=public' > "$T/public.dump"
"${DUMP[@]}" 'pg_dump "$DBURL" --format=custom --no-owner --no-privileges --data-only --schema=auth --schema=storage --schema=cron' > "$T/systeme.dump"
tar -C "$T" -cf "$T/rt-sauvegarde.tar" public.dump systeme.dump
test "$(stat -c%s "$T/public.dump" 2>/dev/null || stat -f%z "$T/public.dump")" -gt 10000 || { echo "Copie anormalement petite : arrêt"; exit 1; }

# 2) Chiffrement hybride
CHIFFRE=$(bash "$(dirname "$0")/chiffrer.sh" "$T/rt-sauvegarde.tar" "$CLE_PUBLIQUE" "$T/rt-$JOUR")

# 3) Envoi vers R2 (le jeton R2 n'a que le droit d'écrire dans ce bucket)
aws s3 cp "$T/rt-$JOUR.tar.enc" "s3://$R2_BUCKET/hebdo/rt-$JOUR.tar.enc" --endpoint-url "$R2_ENDPOINT" --only-show-errors
aws s3 cp "$T/rt-$JOUR.cle.enc" "s3://$R2_BUCKET/hebdo/rt-$JOUR.cle.enc" --endpoint-url "$R2_ENDPOINT" --only-show-errors
aws s3 cp "$T/rt-$JOUR.sha256" "s3://$R2_BUCKET/hebdo/rt-$JOUR.sha256" --endpoint-url "$R2_ENDPOINT" --only-show-errors
echo "Sauvegarde du $JOUR envoyée ($CHIFFRE)."
