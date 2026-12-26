#!/usr/bin/env bash
# Sauvegarde complète et chiffrée de la base Referee Tracker, chaque nuit (.github/workflows/sauvegarde.yml). Voir docs/SAUVEGARDE.md.
# - Copie : méthode officielle de Supabase (supabase db dump) : rôles, schéma, données (comptes compris), en 3 fichiers SQL.
# - Chiffrement : une clé AES-256 tirée au hasard chiffre la copie ; cette clé est elle-même chiffrée avec la clé PUBLIQUE
#   (scripts/rt-backup-public.pem). Seule la clé privée, sur la clé USB « CLEMENT », peut tout relire.
# - Envoi : Cloudflare R2 (S3). Rien de lisible ne passe dans les journaux (le dépôt est public).
# Variables : SUPABASE_DB_URL, R2_ENDPOINT, R2_BUCKET (+ AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY du jeton R2).
# SANS_ENVOI=1 : s'arrête après le chiffrement et laisse les fichiers dans $SORTIE (essai de restauration).
set -euo pipefail
umask 077
# Secrets absents : décidé par le workflow (vert avant l'ouverture, ÉCHEC une fois SAUVEGARDE_OBLIGATOIRE = oui).
# Ici, s'il manque quelque chose, c'est une erreur : jamais un « rien à faire » silencieux (l'essai de restauration n'a pas de R2).
: "${SUPABASE_DB_URL:?}"
ICI="$(cd "$(dirname "$0")" && pwd)"
CLE_PUBLIQUE="${CLE_PUBLIQUE:-$ICI/rt-backup-public.pem}"
JOUR=$(date -u +%Y-%m-%d)
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT

# 1) Copie (la sortie de la commande peut citer l'adresse de la base : jamais affichée)
for x in "roles --role-only" "schema" "data --use-copy --data-only"; do
  set -- $x; f="$1"; shift
  supabase db dump --remote="$SUPABASE_DB_URL" -f "$T/$f.sql" "$@" > "$T/journal" 2>&1 || { echo "Copie « $f » impossible"; exit 1; }
done
for f in roles schema data; do test -s "$T/$f.sql" || { echo "Copie « $f » vide : arrêt"; exit 1; }; done
test "$(wc -c < "$T/schema.sql")" -gt 10000 || { echo "Schéma anormalement petit : arrêt"; exit 1; }
tar -C "$T" -cf "$T/rt-sauvegarde.tar" roles.sql schema.sql data.sql

# 2) Chiffrement hybride
CHIFFRE=$(bash "$ICI/chiffrer.sh" "$T/rt-sauvegarde.tar" "$CLE_PUBLIQUE" "$T/rt-$JOUR")
if [ -n "${SANS_ENVOI:-}" ]; then cp "$T/rt-$JOUR".* "${SORTIE:?}/"; echo "Copie du $JOUR chiffrée dans $SORTIE ($CHIFFRE)."; exit 0; fi

# 3) Envoi vers R2 (le jeton R2 n'a que le droit d'écrire dans ce bucket)
: "${R2_ENDPOINT:?}" "${R2_BUCKET:?}"
for e in tar.enc cle.enc sha256; do
  aws s3 cp "$T/rt-$JOUR.$e" "s3://$R2_BUCKET/quotidien/rt-$JOUR.$e" --endpoint-url "$R2_ENDPOINT" --only-show-errors
done
echo "Sauvegarde du $JOUR envoyée ($CHIFFRE)."
