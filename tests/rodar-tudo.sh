#!/bin/bash
# Roda a bateria inteira do jeito certo (31/12/2026): PW_PATH=/usr/bin/google-chrome OUT=/tmp/shots bash tests/rodar-tudo.sh
# Cada teste roda normal; se falhar, roda com a pré-carga (_abre-detalhes) e, nos de Natal, na data de Natal. Sai 1 se algo falhar de verdade.
cd "$(dirname "$0")/.."; export APP=$PWD OUT=${OUT:-/tmp/shots}; mkdir -p "$OUT"
um() { f=$1; e="X=1"; case $f in natal|puxar-relogio|recado-dupla|rodada-1212|rodada-1912) e="DATA_TESTE=2026-12-20T10:00:00-03:00";; esac
  T=${LIMITE:-300}; [ $f = idiomas ] && T=900
  if timeout $T node tests/$f.mjs > "$OUT/$f.log" 2>&1 || env $e NODE_OPTIONS=--import=$APP/tests/_abre-detalhes.mjs timeout $T node tests/$f.mjs > "$OUT/$f.log" 2>&1; then echo "ok    $f"; else echo "FALHA $f"; fi; }
export -f um; R=$(ls tests/*.mjs | xargs -n1 basename | grep -v '^_' | sed 's/\.mjs$//' | xargs -P ${JOBS:-6} -I{} bash -c 'um {}' | sort); echo "$R"; ! echo "$R" | grep -q '^FALHA'
