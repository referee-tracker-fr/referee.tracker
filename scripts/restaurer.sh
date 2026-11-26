#!/usr/bin/env bash
# Restauration d'une sauvegarde (sur le Mac de Clément, avec la clé USB « CLEMENT » branchée).
#   bash scripts/restaurer.sh <dossier contenant rt-AAAA-MM-JJ.*> <AAAA-MM-JJ> <clé privée PEM sur la clé USB> [URL de la base CIBLE]
# Sans URL : déchiffre et vérifie seulement (rien n'est écrit nulle part). Avec URL : restaure dans cette base.
# JAMAIS l'URL de la base de production pour un test : utiliser le projet Supabase de test.
set -euo pipefail
umask 077
D="$1"; J="$2"; PRIV="$3"; CIBLE="${4:-}"
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
openssl pkeyutl -decrypt -inkey "$PRIV" -pkeyopt rsa_padding_mode:oaep -pkeyopt rsa_oaep_md:sha256 -in "$D/rt-$J.cle.enc" -out "$T/k"
openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -in "$D/rt-$J.tar.enc" -out "$T/rt.tar" -pass "file:$T/k"
ATTENDU=$(grep '^origine ' "$D/rt-$J.sha256" | cut -d' ' -f2); OBTENU=$(openssl dgst -sha256 -r "$T/rt.tar" | cut -d' ' -f1)
[ "$ATTENDU" = "$OBTENU" ] || { echo "Empreinte différente : sauvegarde abîmée"; exit 1; }
tar -C "$T" -xf "$T/rt.tar"
echo "Sauvegarde du $J déchiffrée et vérifiée : $(ls -lh "$T" | awk '/dump/{print $9" "$5}' | tr '\n' ' ')"
if [ -n "$CIBLE" ]; then
  case "$CIBLE" in *jlstedchnmdteazuqbly*) echo "Refus : c'est la base de production."; exit 1;; esac
  pg_restore --dbname="$CIBLE" --no-owner --no-privileges --clean --if-exists "$T/public.dump"
  pg_restore --dbname="$CIBLE" --no-owner --no-privileges --data-only --disable-triggers "$T/systeme.dump"
  echo "Restauré dans la base cible."
fi
