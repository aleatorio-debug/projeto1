---
name: ragdoll-humanoide
description: 'Constrói personagens humanoides 3D em three.js com esqueleto de 19 ossos (nomes Mixamo), física de ragdoll ativo (Verlet com músculos que puxam para uma pose gerada por código), animações procedurais (andar, correr, pular, atacar, mirar com arco), queda e levantar automáticos, desmembramento por osso e desempenho leve para celular. Use sempre que o pedido envolver ragdoll, "boneco mole", corpo humanoide com ossos, animação gerada por código ou por física, personagens que caem, tropeçam ou são empurrados, desmembramento/arrancar braço/perna/cabeça, ferimentos por região (fratura, sangramento, paralisia, coluna, cérebro), armaduras, jogos de luta, guerra, arqueiro ou zumbi com corpos físicos, ou um mannequin/boneco 3D na web, mesmo que o usuário não diga "ragdoll" (ex.: "faz um boneco que cai quando empurro", "jogo de flechas que arranca membros", "humanoid ragdoll in three.js", "active ragdoll", "procedural walk cycle", "dismemberment").'
---

# Humanoide com ragdoll ativo (three.js)

Esta skill traz um sistema pronto e testado (`assets/ragdoll.js`) que veio de um jogo publicado e jogado no celular. Prefira **copiar e configurar** o módulo a reescrever a física: o sistema tem vários detalhes de estabilidade que custaram tempo para acertar (veja "Armadilhas").

## O que o sistema faz

- **Esqueleto**: 19 ossos com nomes Mixamo (`Hips`, `Spine`, `Chest`, `Neck`, `Head`, `Left/Right` + `Shoulder`, `Arm`, `ForeArm`, `Hand`, `UpLeg`, `Leg`, `Foot`). O personagem olha para **+Z**; o lado esquerdo dele fica em **+X**.
- **Malha**: cada personagem é uma única `SkinnedMesh` (1 chamada de desenho) feita de primitivas fundidas, com cor por vértice. Capacete, capuz, espada, machado, escudo, arco e aljava são peças opcionais por tipo.
- **Física**: 22 partículas Verlet (articulações), hastes rígidas, faixas de limite, tronco rígido, dobradiças (cotovelo e joelho só dobram para o lado certo), colisão braços/pernas × tronco, chão por função de altura e caixas sólidas.
- **Ragdoll ativo**: uma pose-alvo ("fantasma") é calculada por código a cada quadro e cada partícula é puxada para ela por uma mola fraca com amortecimento de velocidade. Pouca força = corpo mole e bambo. Força zero = ragdoll puro.
- **Estados**: `ativo` → `caido` (detecta queda) → `levantando` (rampa de força) → `ativo`; `morto` fica mole e "dorme" quando para.
- **Desmembramento**: `b.cortar('LeftArm')` solta o osso e os filhos como um `Pedaco` com física própria; a malha continua desenhando o membro solto, porque o osso só muda de pai.
- **Acertos**: `testarSegmento(A, B)` testa um segmento (flecha, toque, lâmina) contra as cápsulas dos corpos e devolve o osso atingido, incluindo escudo.

## Fluxo de trabalho

1. **Copie** `assets/ragdoll.js` para o projeto (ou cole no `<script>` se for uma página única). Carregue antes: three.js **r128** e `examples/js/utils/BufferGeometryUtils.js` da mesma versão:
   ```html
   <script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>
   <script src="https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/utils/BufferGeometryUtils.js"></script>
   ```
   O código usa APIs do r128 (ex.: `material.skinning = true`). Em versões mais novas isso muda; se precisar delas, adapte com cuidado.
2. **Crie o mundo**: `const R = criarRagdoll({ cena, alturaChao: (x, z) => alturaDoTerreno, caixas: [...], aoMorrer: b => {...} })`.
3. **Crie personagens**: `new R.Boneco(tipo, x, z, rumo)`. Tipos de exemplo em `R.TIPOS_BONECO` (`soldado`, `escudeiro`, `arqueiro`, `bruto`, `aliado`, `jogador`). Para um tipo novo, acrescente uma entrada com `vida`, `k` (escala), `moleza`, `corpo` (cor) e as peças desejadas (`capacete`, `capuz`, `espada`, `machado`, `escudo`, `arco`, `aljava`, `chifres`), antes de criar o primeiro boneco daquele tipo.
4. **Dê comportamento**: `b.ia = (b, dt) => { ... }` define a cada quadro:
   - `b.velAlvo` (m/s: 0 parado, ~1.3 andar, ~3 correr) e `b.rumoAlvo` (radianos, 0 = +Z, π = −Z);
   - `b.acao`: `'parado'`, `'andar'`, `'atacar'` (golpe com o braço direito; avance `b.ataqueF` de 0 a 1) ou `'mirar'` (com `b.inclMira` e `b.puxada` de 0 a 1, para quem tem arco).
   - `b.raizFixa = vetor` prende o personagem num lugar (atirador numa muralha).
5. **Rode o laço**: `R.simular(dt)` uma vez por quadro, depois `renderer.render`. Ele roda a física em passo fixo de 1/90 s.
6. **Interaja**: `R.empurrar(b, direcao, forca)`, `R.explosao(centro, raio, forca)`, `b.cortar(nomeDoOsso)`, `b.morrer()`, `R.testarSegmento(A, B, filtro, folga)`.

`assets/demo.html` mostra tudo isso em ~100 linhas (passeio aleatório, toque para arrancar a parte tocada, empurrão, explosão). Use-a como ponto de partida e para conferir que o módulo carregou certo.

## Ajustes que mudam o "sentimento"

| Parâmetro | Onde | Efeito |
|---|---|---|
| `moleza` (0–1) | tipo ou `b.moleza` | 0.25 firme, 0.5 bambo, 0.8+ desmonta. A força do músculo cai com o quadrado de (1 − moleza). |
| `b.tonto` (s) | após golpe | músculos a 10% por um instante: o corpo cambaleia e pode cair. Empurrões fortes já fazem isso. |
| limite de queda | `controlar` | tronco inclinado (`up.y < 0.45`), quadril baixo ou peito longe do alvo (`> 0.36 m`) por 0,15 s → `caido`. |
| tempo para levantar | `controlar` | 2,2 s caído, 1,5 s de rampa. Sem perna (`perneta`) não levanta e morre em 2,6 s. |
| `k` | tipo | escala do corpo inteiro (o brutamontes usa 1.32). |

## Novas animações

Uma animação é só uma função que devolve ângulos Euler por osso (`{ RightArm: [x, y, z], ... }`) e, opcionalmente, `_quadril: [dx, dy, dz]` em metros. Use `misturar(a, b, peso, listaDeOssos)` para sobrepor só uma parte do corpo (por exemplo, braço de ataque sobre a corrida) e `chaves([{t, ...}], t)` para quadros-chave suaves. Para abaixar o corpo sem tirar os pés do chão, use `perna(baixa, k)`, a cinemática inversa que devolve os ângulos de coxa, joelho e pé.

Convenções de sinal (personagem olhando para +Z):
- braço ou perna para **a frente** = rotação **x negativa**; joelho dobra com **x positivo**; cotovelo dobra com **x negativo**;
- braço esquerdo para fora = **z positivo**; braço direito para fora = **z negativo**;
- inclinar a coluna para a frente = **x positivo** em `Spine`.

## Armadilhas já resolvidas (não desfaça)

- **Energia aparecendo do nada**: correções de dobradiça limitadas por passo (`MAXC`), quadro mantido quando a direção quase se inverte (`dot < -0.995`), atrito estático no chão e amortecimento extra em baixa velocidade. Sem isso, corpos parados tremem ou saem voando.
- **Empurrão que não derruba**: com o "fantasma" sempre puxando, o corpo volta de pé. Por isso o empurrão deixa o personagem `tonto` e a queda também é detectada pela distância peito × alvo.
- **O fantasma não pode fugir**: a raiz do fantasma é puxada para no máximo 0,45 m da pélvis real.
- **r128**: `BufferGeometry.applyQuaternion` não existe; use `applyMatrix4(new Matrix4().makeRotationFromQuaternion(q))`.
- **Ossos cortados**: nunca aplique pose a um osso que já saiu do corpo (o código usa `anexadosLista`). Para sumir com um pedaço, escale o osso para ~0: a malha com skinning some junto.

## Leia conforme a necessidade

- `references/sistema.md`: como cada parte funciona por dentro (partículas, hastes, músculos, mapeamento de volta para os ossos). Leia antes de mexer na física.
- `references/desmembramento.md`: o algoritmo de corte e como ligar dano por parte do corpo, sangue e pontuação.
- `references/celular-e-artifact.md`: orçamento de desempenho para celular, efeitos baratos (flechas instanciadas, sombras-disco, partículas) e como publicar com modelos 3D prontos num Artifact (os .glb precisam ir dentro de um .json).
- `references/ferimentos.md`: ferimentos raso, médio e profundo por região (cérebro, pescoço, coluna, órgãos, membros), com fraturas, nervos, paralisia, sangramento, marcas na pele, armaduras e armas prontas encaixadas na malha. Leia quando o jogo pedir dano realista ou brutalidade.
