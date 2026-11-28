#!/bin/bash
# Prepara uma pasta "serve/" ao lado destes testes para rodar o jogo com Playwright sem internet:
#   1) instala three@0.128.0 (npm) e copia three.min.js, GLTFLoader.js e BufferGeometryUtils.js
#   2) embrulha jogo/index.html num documento completo (o Artifact faz isso ao publicar)
#   3) liga modelos/ por link simbólico
# Depois: (cd serve && python3 -m http.server 8765) em outro terminal, e: node t6.js
set -e
cd "$(dirname "$0")"
[ -d node_modules/three ] || npm i --silent three@0.128.0
mkdir -p serve
cp node_modules/three/build/three.min.js node_modules/three/examples/js/loaders/GLTFLoader.js node_modules/three/examples/js/utils/BufferGeometryUtils.js serve/
[ -e serve/modelos ] || ln -s ../../modelos serve/modelos
(printf '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><style>[hidden]{display:none!important}body{margin:0}</style></head><body>\n'; cat ../index.html; printf '\n</body></html>') > serve/index.html
echo "pronto: rode (cd serve && python3 -m http.server 8765) e depois node t6.js"
