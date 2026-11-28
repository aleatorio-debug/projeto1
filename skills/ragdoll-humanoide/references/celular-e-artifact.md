# Celular e publicação

## Orçamento que funcionou

Batalha cheia (13 personagens, flechas, sangue, cenário): ~45 chamadas de desenho por quadro, física em ~0,6 ms por quadro num PC (conte de 5 a 10 vezes mais num celular médio).

O que mantém leve:
- **1 malha por personagem**: tudo (corpo, capacete, arma, escudo) fundido numa `SkinnedMesh` com cor por vértice e **um único material** compartilhado (`MeshLambertMaterial({ vertexColors: true, skinning: true })`). Esferas com 10×7 segmentos e cilindros com 8 lados bastam.
- **Cenário estático fundido por material**: aplique a matriz de cada cópia na geometria e junte tudo com `BufferGeometryUtils.mergeBufferGeometries`. 50 árvores viram 3 ou 4 chamadas.
- **Flechas** numa `InstancedMesh` (uma chamada); `setColorAt` para variar (explosiva, inimiga).
- **Sombras-disco** numa `InstancedMesh` de planos com gradiente radial, no lugar de shadow map.
- **Partículas** (sangue, fogo, lascas) em 2 `THREE.Points` com anel de reaproveitamento.
- **Lambert** em vez de Standard; `antialias` só fora do celular; `pixelRatio` no máximo 1,5 no celular; baixe o `pixelRatio` sozinho se a média do quadro passar de ~26 ms por 2,5 s.
- **Corpos dormindo**: mortos parados saem da física; depois de ~16 s afundam no chão e são removidos (`soltar flechas → remover`). Limite de ~40 pedaços soltos.
- Detecte celular com `matchMedia('(pointer: coarse)')` e reduza segmentos do terreno e quantidade de enfeites.

## Controles no celular

- **Toque para atirar** é o mais simples: raio da câmera → testa as cápsulas dos inimigos com folga de ~0,15 m (mais fácil de acertar com o dedo) → senão, marcha ao longo do raio até passar do terreno. Mire no meio do osso tocado e antecipe o movimento (`ponto + velocidade · tempo de voo`, 2 ou 3 iterações da balística).
- Balística de arco baixo: `tanθ = (v² − √(v⁴ − g(g·d² + 2·h·v²))) / (g·d)`; sem solução, use 45°.
- Use `touch-action: none` no corpo e no canvas, e áudio só depois do primeiro toque (WebAudio sintetizado não precisa de arquivos).

## Câmera

Com o atirador numa muralha, a muralha esconde o chão logo à frente dela. Ponha a linha de combate (barricada) a ~8 m da muralha e a câmera alta, atrás e um pouco de lado. No retrato, `fov` ≈ 54 e mire mais perto; na paisagem, `fov` ≈ 46.

## Publicar num Artifact com modelos prontos

- Scripts só de CDNs permitidos e com versão exata: `cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js` e `cdn.jsdelivr.net/npm/three@0.128.0/examples/js/...` (GLTFLoader, BufferGeometryUtils).
- **`.glb` não é aceito como arquivo publicado.** Junte todos num `.json` (nome → base64) e carregue com `fetch('modelos/modelos.json')` + `loader.parse(arrayBuffer, caminhoBase, ok, erro)`. Texturas `.png` podem ir como arquivos normais; o `caminhoBase` faz o GLTF achá-las. De quebra é um download só, melhor no celular.
- Modelos CC0 leves que funcionam bem: **Kenney** (Castle Kit, Nature Kit e outros). Cada modelo tem de 7 a 150 KB, e o Castle Kit usa uma única textura-paleta `colormap.png` de 7 KB. Na página do pacote, o link de download vem de `https://kenney.nl/download-link/<id>` (o id está em `data-download-id`), que devolve uma URL assinada.
- Converta os materiais do GLTF para Lambert e agrupe por material (textura `colormap` ou cor) antes de fundir.
- Guarde recordes com `localStorage` dentro de `try/catch`.
