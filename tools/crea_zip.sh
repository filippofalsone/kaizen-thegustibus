#!/bin/bash
# Crea i due pacchetti da caricare su OVH partendo dalla cartella app/.
# Uso: tools/crea_zip.sh 2.13            -> produzione v2.13 e prova v2.13
#      tools/crea_zip.sh 2.13 "beta 1"   -> solo prova, etichetta "v2.13 beta 1"
set -e
V="$1"; B="$2"; [ -z "$V" ] && { echo "Uso: tools/crea_zip.sh VERSIONE [\"beta N\"]"; exit 1; }
cd "$(dirname "$0")/.."; ROOT=$(pwd); OUT="$ROOT/dist"; mkdir -p "$OUT"; TMP=$(mktemp -d)
etichetta(){ python3 - "$1" "$2" "$3" <<'PY'
import sys,re
d,L,Q=sys.argv[1],sys.argv[2],sys.argv[3]
p=d+'/index.html';s=open(p,encoding='utf-8').read()
s=re.sub(r'Prova sul campo · v[^·]+· XAgile',f'Prova sul campo · {L} · XAgile',s);s=re.sub(r'\?v=[0-9.a-z]+"',f'?v={Q}"',s);open(p,'w',encoding='utf-8').write(s)
j=d+'/js/10_avvio.js';t=open(j,encoding='utf-8').read();t=re.sub(r'const APP_VER="[^"]*"',f'const APP_VER="{Q}"',t);open(j,'w',encoding='utf-8').write(t)
open(d+'/versione.json','w').write('{"v":"'+Q+'"}\n')
PY
}
# --- prova ---
if [ -n "$B" ]; then L="v$V $B"; Q="$V$(echo "$B" | sed 's/beta /b/')"; else L="v$V"; Q="$V"; fi
P="$TMP/thegustibus-prova"; cp -r app "$P"; cp tools/config.prova.js "$P/config.js"; etichetta "$P" "$L" "$Q"
python3 - "$P" "$L" <<'PY'
import sys;d,L=sys.argv[1],sys.argv[2]
p=d+'/index.html';s=open(p,encoding='utf-8').read()
s=s.replace('<title>Kaizen The Gustibus</title>','<title>PROVA · Kaizen The Gustibus</title>').replace('--nav:#1f3864','--nav:#c2410c',1).replace('content="#1f3864"','content="#c2410c"').replace('content="Kaizen">','content="Kaizen PROVA">').replace(f'Prova sul campo · {L} · XAgile',f'AMBIENTE DI PROVA · {L}')
assert s.count('AMBIENTE DI PROVA')==2,'etichetta di prova non trovata';open(p,'w',encoding='utf-8').write(s)
m=open(d+'/manifest.webmanifest').read().replace('"Kaizen The Gustibus"','"PROVA Kaizen The Gustibus"').replace('"short_name": "Kaizen"','"short_name": "Kaizen PROVA"').replace('#1f3864','#c2410c');open(d+'/manifest.webmanifest','w').write(m)
PY
(cd "$TMP" && zip -qr "$OUT/thegustibus-prova_v$Q.zip" thegustibus-prova); echo "Creato dist/thegustibus-prova_v$Q.zip"
# --- produzione (solo senza beta) ---
if [ -z "$B" ]; then
  G="$TMP/thegustibus"; cp -r app "$G"; etichetta "$G" "v$V" "$V"
  grep -q "duvhbvmiimwytxtnnbnx" "$G/config.js" || { echo "config.js non è quello di produzione"; exit 1; }
  (cd "$TMP" && zip -qr "$OUT/thegustibus_v${V}_produzione.zip" thegustibus); echo "Creato dist/thegustibus_v${V}_produzione.zip"
fi
rm -rf "$TMP"
