#!/usr/bin/env bash
# Restauration d'une sauvegarde (méthode officielle de Supabase : psql, déclencheurs suspendus pendant l'import des données).
#   bash scripts/restaurer.sh <dossier contenant rt-AAAA-MM-JJ.*> <AAAA-MM-JJ> <clé privée PEM> [URL de la base CIBLE]
# Sans URL : déchiffre et vérifie seulement (rien n'est écrit nulle part). Avec URL : restaure dans cette base, qui doit être un
# projet Supabase NEUF (vide). Jamais la base de production : le script la refuse.
set -euo pipefail
umask 077
D="$1"; J="$2"; PRIV="$3"; CIBLE="${4:-}"
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
openssl pkeyutl -decrypt -inkey "$PRIV" -pkeyopt rsa_padding_mode:oaep -pkeyopt rsa_oaep_md:sha256 -in "$D/rt-$J.cle.enc" -out "$T/k"
openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -in "$D/rt-$J.tar.enc" -out "$T/rt.tar" -pass "file:$T/k"
ATTENDU=$(grep '^origine ' "$D/rt-$J.sha256" | cut -d' ' -f2); OBTENU=$(openssl dgst -sha256 -r "$T/rt.tar" | cut -d' ' -f1)
[ "$ATTENDU" = "$OBTENU" ] || { echo "Empreinte différente : sauvegarde abîmée"; exit 1; }
tar -C "$T" -xf "$T/rt.tar"
for f in roles schema data; do test -s "$T/$f.sql" || { echo "Fichier $f.sql absent : sauvegarde incomplète"; exit 1; }; done
echo "Sauvegarde du $J déchiffrée et vérifiée : $(wc -c < "$T/schema.sql") octets de schéma, $(wc -c < "$T/data.sql") octets de données."
if [ -n "$CIBLE" ]; then
  case "$CIBLE" in *jlstedchnmdteazuqbly*) echo "Refus : c'est la base de production."; exit 1;; esac
  psql --single-transaction --variable ON_ERROR_STOP=1 --file "$T/roles.sql" --file "$T/schema.sql" \
    --command 'SET session_replication_role = replica' --file "$T/data.sql" --dbname "$CIBLE" > "$T/journal" 2>&1 \
    || { echo "Restauration refusée par la base (rien n'est gardé : une seule transaction). Fin du journal :"; tail -5 "$T/journal" | sed -E 's#postgres(ql)?://[^ ]*#<adresse>#g'; exit 1; }
  echo "Restauré dans la base cible."
fi
