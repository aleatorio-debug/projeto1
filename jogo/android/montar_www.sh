#!/bin/bash
# Gera a pasta www/ do app: jogo + motor 3D + PeerJS, tudo local (funciona sem baixar nada).
set -e
cd "$(dirname "$0")"
rm -rf www && mkdir -p www
cp -r ../modelos www/modelos
cp libs/three.min.js libs/GLTFLoader.js libs/BufferGeometryUtils.js libs/peerjs.min.js www/
sed -e 's#https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js#three.min.js#' \
    -e 's#https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js#GLTFLoader.js#' \
    -e 's#https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/utils/BufferGeometryUtils.js#BufferGeometryUtils.js"></script><script src="peerjs.min.js#' \
    ../index.html > www/index.html
grep -c 'src="three.min.js"\|src="GLTFLoader.js"\|src="peerjs.min.js"' www/index.html
