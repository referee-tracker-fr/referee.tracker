#!/usr/bin/env bash
# chiffrer.sh <fichier> <clé publique PEM> <préfixe de sortie> → <préfixe>.tar.enc, <préfixe>.cle.enc, <préfixe>.sha256
set -euo pipefail
umask 077
F="$1"; PUB="$2"; S="$3"
K=$(mktemp); trap 'rm -f "$K"' EXIT
openssl rand -hex 32 > "$K"                                                    # clé AES à usage unique
openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -in "$F" -out "$S.tar.enc" -pass "file:$K"
openssl pkeyutl -encrypt -pubin -inkey "$PUB" -pkeyopt rsa_padding_mode:oaep -pkeyopt rsa_oaep_md:sha256 -in "$K" -out "$S.cle.enc"
# empreinte du fichier d'origine (vérifiée à la restauration) et du fichier chiffré (vérifiable sans la clé)
{ echo "origine $(openssl dgst -sha256 -r "$F" | cut -d' ' -f1)"; echo "chiffre $(openssl dgst -sha256 -r "$S.tar.enc" | cut -d' ' -f1)"; } > "$S.sha256"
echo "$(du -h "$S.tar.enc" | cut -f1) chiffrés"
