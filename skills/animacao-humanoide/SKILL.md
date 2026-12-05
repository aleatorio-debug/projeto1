---
name: animacao-humanoide
description: 'Gera animações de personagem humanoide 3D por código, na hora (sem arquivos de animação): parado, andar, correr, pular, agachar, dançar, acenar e movimentos aleatórios novos a cada clique, com mistura suave entre eles, e põe os pés no terreno de verdade (cinemática inversa de pernas, quadril que desce em rampas, pé que inclina com o chão), para o boneco não flutuar nem enfiar o pé no chão. Funciona com esqueletos de nomes Mixamo em three.js (inclusive rigs Mixamo/Blender) e com ragdoll ativo. Use sempre que o pedido envolver animar boneco/personagem por código, ciclo de caminhada procedural, gerador de animações, pés flutuando ou atravessando o chão, foot IK, IK de pernas, personagem andando em morro/rampa/escada, mannequin animado na web, ou adaptar essas animações a um modelo GLB/FBX com esqueleto, mesmo que o usuário não fale em IK (ex.: "o boneco parece que está flutuando", "procedural walk cycle three.js", "foot placement on terrain").'
---

# Animações de humanoide por código + pés no terreno (three.js)

O módulo `assets/animacao.js` veio da página "Corpo Humanoide" (um boneco com ragdoll em terreno gerado ao acaso) e foi testado em rampa, com rig simples e com rig de ossos girados. Prefira **copiar o módulo** a reescrever: os detalhes que evitam pé flutuando e trancos já estão nele (veja "Armadilhas").

## O que tem

- **Movimentos prontos** (`A.POSES`): `parado`, `andar`, `correr`, `pular`, `agachar`, `dancar`, `acenar`. Cada um é `{ dur, loop, fn(t) }` e `fn` devolve uma pose.
- **Movimento aleatório** (`A.gerarAleatoria()`): sorteia um movimento novo (alternado, espelhado ou livre) respeitando o limite de cada articulação.
- **Locomoção** (`A.locomocao(vel, fase, tempo)`): mistura parado → andar → correr conforme a velocidade.
- **Ferramentas**: `A.misturar(poseA, poseB, peso)`, `A.chaves(lista, t)` (quadros-chave com curva suave), `A.pernas(pose, baixa)` (dobra as pernas para baixar o corpo sem tirar o pé do chão).
- **Pés no terreno** (`A.pesNoTerreno(rig, altura, opcoes)`): depois de pôr a pose, cada pé vai até o chão que está embaixo dele, o corpo desce até o pé mais baixo encostar, o quadril desce o quanto a perna mais baixa precisar, o joelho é refeito por cinemática inversa e o pé inclina junto com a rampa (mantendo a inclinação que a pose dava a ele).
- **IK de dois ossos** (`A.ikDoisOssos(coxa, canela, pe, alvoNoMundo)`): serve também para braços (mão num alvo).

Uma **pose** é um objeto `{ NomeDoOsso: [rx, ry, rz], _quadril: [dx, dy, dz] }`: rotações em radianos e deslocamento do quadril em metros. Ossos ausentes ficam na posição de repouso.

## Fluxo de trabalho

1. Carregue three.js (r128 ou mais novo) e o módulo:
   ```html
   <script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>
   <script src="animacao.js"></script>   <!-- ou cole o conteúdo num <script> -->
   ```
2. Junte os ossos num objeto com nomes Mixamo (`Hips`, `Spine`, `Chest`, `Neck`, `Head`, `Left/Right` + `Shoulder`, `Arm`, `ForeArm`, `Hand`, `UpLeg`, `Leg`, `Foot`). Num GLB do Mixamo os nomes vêm com prefixo (`mixamorigHips`): tire o prefixo ao montar o objeto. O personagem precisa olhar para **+Z** com o lado esquerdo em **+X**, em pé, com os pés em y = 0 do objeto que contém o `Hips`.
3. `const rig = A.prepararRig(ossos)` uma vez, **com o rig na pose de repouso**. Rig em T (braços abertos)? Passe `{ correcoes: { LeftArm: [0, 0, -1.3], RightArm: [0, 0, 1.3] } }` para as poses partirem dos braços para baixo (ajuste o ângulo olhando o resultado).
4. A cada quadro:
   ```js
   fase = (fase + dt / A.duracaoPasso(vel)) % 1;
   let pose = A.locomocao(vel, fase, tempo);
   if (acao) pose = A.misturar(pose, acao.fn(tAcao % acao.dur), Math.min(1, tAcao / 0.3));
   A.aplicarPose(rig, pose, { x, z, rumo, chaoY: altura(x, z) });
   A.pesNoTerreno(rig, altura, { dt, noAr: pulandoNoAr });
   ```
   `altura(x, z)` devolve a altura do chão no espaço do objeto pai do `Hips`. Se o chão for uma malha qualquer, use um `Raycaster` para baixo dentro dessa função (com cache por quadro, porque ela é chamada umas 10 vezes por personagem).
5. Veja `assets/demo.html` (página pequena com botões e "Pés no terreno" liga/desliga) e `assets/exemplo-ragdoll.html` (a página original, com ragdoll ativo, terrenos ao acaso e a mesma correção dos pés feita sobre os pontos da física).

## Opções de `pesNoTerreno`

| opção | padrão | para que serve |
|---|---|---|
| `dt` | 1/60 | tempo do quadro, para suavizar subida/descida do corpo |
| `noAr` | `false` | `true` na fase aérea do pulo: não puxa o corpo para o chão |
| `peso` | 1 | 0 a 1, liga a correção aos poucos (ex.: durante uma transição) |
| `velAjuste` | 4 | m/s que o corpo pode subir/descer. Com ragdoll/física use ~1,2 para não dar tranco |

`POSES.pular.noAr` traz o intervalo de tempo em que o pulo está no ar.

## Escrever um movimento novo

Leia `references/poses.md`. Resumo: escreva `fn(t)` que devolve a pose; use `A.chaves` para quadros-chave, `A.pernas(p, baixa)` sempre que o corpo abaixar (assim o pé não sai do chão) e `_quadril` para deslocar o corpo. Ângulos: `x` positivo dobra para a frente (coxa) ou para trás (joelho); braço esquerdo abre com `z` positivo e o direito com `z` negativo.

## Armadilhas (já resolvidas no módulo)

- **Pé flutuando ao correr**: a pose da corrida tem as duas pernas dobradas quase o tempo todo. Sem "encostar o pé mais baixo", o corpo fica 5–10 cm acima do chão. `pesNoTerreno` faz isso, menos quando `noAr`.
- **Tranco**: mudar o alvo de uma vez faz o corpo pular (com física, o ragdoll chega a cair). A subida/descida é limitada por `velAjuste`.
- **Rig com ossos girados**: aplicar Euler direto no osso de um rig Mixamo gira em eixos errados. O módulo converte cada rotação para o referencial do pai (`local = Wpai⁻¹ · E · Wpai · repouso`); o teste mostrou o mesmo corpo, com diferença de 0 mm, nos dois tipos de rig.
- **Perna esticada demais**: a IK limita o alcance a 99,9% do comprimento, senão o joelho trava reto e treme.
- **Rampa muito forte** (mais de ~40°): o pé fica reto em vez de virar de lado.
- **Ordem**: `aplicarPose` antes, `pesNoTerreno` depois, e só então renderizar. Chamar `pesNoTerreno` duas vezes no mesmo quadro desce o corpo duas vezes.

## Com ragdoll ativo

Se o corpo é físico (partículas puxadas para uma pose-alvo), aplique a correção aos **pontos-alvo** e não aos ossos: veja a função `pesNoTerreno` dentro de `assets/exemplo-ragdoll.html`. Ela também dá mais força aos pés apoiados (`plantar`), o que reduziu a folga média do pé na corrida de 9,4 cm para 4,4 cm. Para o sistema de ragdoll completo, use a skill `ragdoll-humanoide`.
