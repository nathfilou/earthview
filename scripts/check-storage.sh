#!/usr/bin/env bash
set -euo pipefail

ROOT="${1:-/opt/earthview-data}"
LIMIT_BYTES=16106127360
WARN_BYTES=12884901888
BLOCK_BYTES=14495514624
MIN_FREE_BYTES=5368709120

human() {
  awk -v n="$1" 'BEGIN {
    split("B KiB MiB GiB TiB",u," ");
    i=1; while (n>=1024 && i<5) { n/=1024; i++ }
    printf "%.2f %s",n,u[i]
  }'
}

if [[ ! -d "$ROOT" ]]; then
  echo "Dossier de données absent : $ROOT"
  echo "Aucun téléchargement effectué. Le dossier sera créé lors de la première installation."
  exit 0
fi

USED_BYTES="$(du -s -B1 "$ROOT" | awk '{print $1}')"
FREE_BYTES="$(df -B1 --output=avail "$ROOT" | tail -n1 | tr -d ' ')"

echo "EarthView storage check"
echo "Dossier : $ROOT"
echo "Utilisé : $(human "$USED_BYTES") / $(human "$LIMIT_BYTES")"
echo "Libre sur le volume : $(human "$FREE_BYTES")"

for category in raw processed terrain imagery tiles cache tmp metadata; do
  path="$ROOT/$category"
  if [[ -d "$path" ]]; then
    bytes="$(du -s -B1 "$path" | awk '{print $1}')"
    printf "  %-12s %s\n" "$category" "$(human "$bytes")"
  fi
done

if (( FREE_BYTES < MIN_FREE_BYTES )); then
  echo "ERREUR : moins de 5 GiB libres sur le volume. Bloquer les imports."
  exit 3
fi

if (( USED_BYTES >= LIMIT_BYTES )); then
  echo "ERREUR : plafond EarthView de 15 GiB atteint. Bloquer tout import."
  exit 3
elif (( USED_BYTES >= BLOCK_BYTES )); then
  echo "BLOQUÉ : EarthView a atteint 90 % de son plafond. Aucun nouvel import."
  exit 2
elif (( USED_BYTES >= WARN_BYTES )); then
  echo "AVERTISSEMENT : EarthView a atteint 80 % de son plafond."
  exit 1
else
  echo "OK : sous le seuil d'avertissement."
fi
