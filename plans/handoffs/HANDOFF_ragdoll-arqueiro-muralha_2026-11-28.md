# Humanoide com ragdoll ativo → jogo "Arqueiro da Muralha" (three.js, celular) + skill reutilizável

**Date:** 2026-11-28
**Status:** COMPLETED (todos os pedidos entregues e publicados; envio ao GitHub bloqueado por permissão)
**Bead(s):** none (sem `bd` instalado neste ambiente)
**Epic:** none
**Chain:** `standalone-d13083b1` seq `1`
**Parent:** `none — first in chain`
**Prior chain:** none — first in chain

---

## Reference Documents

- `README.md` — descreve OUTRO projeto ("Sistema de Avaliação e Gerenciamento" em Python/Tkinter). Não tem relação com o trabalho desta sessão; o repositório só tinha `README.md` e `desktop.ini` quando a sessão começou. Não mexi nele.
- `skills/ragdoll-humanoide/SKILL.md` — documentação do sistema de ragdoll criada nesta sessão (é a melhor referência técnica do que foi construído).
- `skills/ragdoll-humanoide/references/sistema.md`, `desmembramento.md`, `celular-e-artifact.md` — detalhes internos, algoritmo de corte, orçamento de desempenho e publicação.
- Não existe `CLAUDE.md` no repositório.

## The Goal

O usuário (fala português, escreve de forma bem informal e com erros de digitação: "Fassa" = "faça", "ragdon" = "ragdoll", "célula" = "celular") pediu, em etapas: um corpo humanoide 3D parado para ver numa "aba"; depois ossos para animação; depois animações geradas na hora por código; depois física de ragdoll; depois ragdoll "mole" gerando andar/correr sozinho com terrenos aleatórios; e por fim um jogo de guerra leve para celular, com desmembramento, flechas e "muita coisa", usando o sistema de animação criado, com modelos 3D prontos baixados de sites. No fim ele chamou as skills `/anthropic-skills:find-skills`, `/anthropic-skills:skill-creator`, `/anthropic-skills:handoff` e citou `/effort`. O estado final: duas páginas publicadas como Artifacts (o humanoide e o jogo), o código no repositório em commits locais, e uma skill `ragdoll-humanoide` empacotada e enviada ao usuário. O objetivo maior do usuário parece ser brincar/aprender a fazer jogos com personagens físicos no celular.

## Where We Are

- **Humanoide** publicado em https://claude.ai/artifact/TcyeAvYGnfWZQH2Bkn9fLC (versão 5). Arquivo: `humanoide.html` (≈1.000 linhas, ~50 KB). Conteúdo final: ragdoll ativo com 22 partículas, 19 ossos Mixamo, modo automático (liga sozinho), slider "Moleza" (padrão 60), botões Parado/Andar/Correr/Pular/Agachar/Dançar/Acenar/Aleatória, Ragdoll/Empurrar, "Novo terreno" (5 tipos sorteados), "Mostrar ossos", teclado (setas/WASD, Shift corre, espaço pula), roda do mouse dá zoom, puxar partes do corpo com o dedo/mouse.
- **Jogo** publicado em https://claude.ai/artifact/SFTEsFL7kaSqEga7PY8ri8 (versão 1), título "Arqueiro da Muralha", ícone "game". Arquivos: `jogo/index.html` (2.144+ linhas, ~111 KB) + `jogo/modelos/modelos.json` (1.015.834 bytes, 28 GLB em base64) + `jogo/modelos/castelo/Textures/colormap.png` (7,5 KB) + 2 licenças `.txt`.
- **Fontes do jogo agora no repositório**: `jogo/src/00_head.html`, `01_base.js`, `02_corpos.js`, `03_combate.js`, `04_jogo.js` e `jogo/src/montar.sh` (junta as partes em `jogo/index.html` e roda `node --check`). Antes ficavam só na pasta temporária (scratchpad) e foram copiadas no fim da sessão para não se perderem.
- **Testes do jogo**: `jogo/testes/t2.js` (tiros e cortes), `t5.js` (close dos tipos e cortes), `t6.js` (partida inteira com robô atirando), `t7.js` (precisão dos arqueiros inimigos), `t10.js` (tela de fim e "Jogar de novo"), mais `jogo/testes/preparar.sh` (monta `serve/` com three r128 local e o HTML embrulhado) e `.gitignore` (node_modules, serve, png).
- **Modelos prontos**: Kenney Castle Kit 2.0 e Kenney Nature Kit (CC0). GLBs individuais em `jogo/modelos/castelo/*.glb` (15 arquivos) e `jogo/modelos/natureza/*.glb` (13 arquivos), além do pacote `modelos.json`, que é o que a página carrega.
- **Skill** criada: `skills/ragdoll-humanoide/` com `SKILL.md`, `assets/ragdoll.js` (813 linhas, módulo `criarRagdoll(cfg)` extraído do jogo), `assets/demo.html` (demo de ~100 linhas), `references/` (3 arquivos), `evals/` (2 casos com 4 critérios cada). Empacotada em `skills/ragdoll-humanoide.skill` (27.165 bytes) e enviada ao usuário via SendUserFile (file_uuid `05c2cf68-4d01-47ea-833b-0da8538b3249`). `quick_validate` passou ("Skill is valid!").
- **Git**: branch `claude/corpo-humanoide-parado-m9itkf`. 8 commits desta sessão (9 com o commit de fechamento) estão só locais. Todo `git push` falhou com HTTP 403: "Claude doesn't have GitHub access to aleatorio-debug/projeto1 for your organization".
- **O que funciona (testado em Chromium headless com SwiftShader)**: carregamento dos modelos; ondas; aliados; arqueiros inimigos atirando no jogador; flechas normal/tripla/explosiva; chuva de flechas; desmembramento de cabeça, braços, antebraços, mãos, coxas, pernas e pés; sangue; corpos afundando e sendo removidos; tela de início, pausa, fim e recorde (`localStorage`); toque real (`page.mouse.click`) dispara flecha.
- **O que NÃO foi testado**: celular de verdade (só emulação com `isMobile`/`hasTouch`); fonte Cinzel (o teste bloqueia Google Fonts, então aparece Georgia); som (WebAudio não é verificável no headless); evals da skill (criados, nunca executados).
- **Desempenho medido**: física média de 0,57–0,68 ms por quadro (máx. 13,6 ms, no primeiro spawn, que inclui montar a geometria); numa batalha com 13 personagens, ~70 chamadas de desenho e 198.752 triângulos contados em ~1,5 quadro (≈45 chamadas por quadro).

## What We Tried (Chronological)

1. **(início) Corpo parado** — three.js r128 do cdnjs; boneco de primitivas (esferas, cilindros, torso em `LatheGeometry` achatado em z 0,62) com material Standard; arrastar gira a câmera. Publicado como Artifact v1. Funcionou de primeira.
2. **(início) Push** — `git push` → 403. Li `read_documentation(github.access)`; `add_repo(access: push)` respondeu "already attached"; nova tentativa com `-c push.negotiate=true` → mesmo 403. Conclusão: falta o app do Claude no repositório ou reconectar o GitHub; só o usuário resolve. O hook de Stop pediu push 6 vezes; respondi explicando o bloqueio a cada vez.
3. **(meio 1) Ossos** — Hierarquia `THREE.Bone` com 19 ossos Mixamo; cada malha presa ao osso com `bone.attach(mesh)` (rígido, sem skinning); `SkeletonHelper` + esferinhas nas juntas, com o corpo semitransparente ao mostrar ossos; botão "Testar aceno" com `AnimationMixer` e `QuaternionKeyframeTrack`. Funcionou. Torso partido em 3 lathes (quadril, abdômen, peito) para a coluna poder dobrar.
4. **(meio 1) Animações instantâneas** — Gerador procedural: funções de pose → amostragem a 30 fps → `AnimationClip` (andar, correr, pular, agachar, dançar, acenar, aleatória). Tempo de geração mostrado na tela (0,6–3,1 ms). Erro encontrado: `mixer.uncacheClip` durante crossfade → "Cannot read properties of undefined (reading 'apply')" e "_cacheIndex"; removi o uncache. Falso alarme: pular/agachar pareciam acabar cedo, mas era o headless lento; com passo determinístico estava certo.
5. **(meio 1) Ragdoll v1** — Verlet com 22 partículas, tronco rígido (todos os pares), ponto "frente" para dar profundidade, faixas de limite, dobradiças, colisão membro × tronco, chão. Problemas e correções: (a) energia explodindo depois de empurrões (ke de 9 para 851; o quadril chegou a 1,76 m) → correções de dobradiça limitadas (`MAXC = 0.006`), `empurraPar` (move dois pontos para um lado e a articulação para o outro), pular o quadro quando `dot < -0.995`, colisão do tronco limitada a 0,01 por passo, amortecimento 0,996; (b) tremor residual de 0,2 m/s no joelho → atrito estático (zera abaixo de 0,3 m/s no chão) e ×0,85 abaixo de 0,35 m/s → resíduo menor que 1 mm. Também: corpo caído escondido atrás dos botões → a câmera passou a descer com o quadril.
6. **(meio 2) Ragdoll ativo** — A pose-alvo ("fantasma") puxa cada partícula: `p.lerp(alvo, k·peso)` mais casamento de velocidade (`kd`). No começo era duro demais: empurrão de 7 m/s não derrubava, porque a raiz do fantasma segue a pelve (limite de 0,45 m) e o atrito no chão (0,82 por passo) segurava. Tentativas: diminuir `k` (0,003+0,065·(1−m)^1,5 → 0,002+0,05·(1−m)²), atrito 0,82→0,9, critério de desvio peito × alvo (0,42→0,36). Ainda não caía. O que resolveu foi o **atordoamento**: um empurrão deixa a força em 0,1 por um tempo (`tonto`). Primeira versão (`f·0,07`) derrubava com força 3 (fácil demais) → final `max(0, f−3,5)·0,09`, até 0,8 s.
7. **(meio 2) Terrenos aleatórios** — ruído de valor + fbm com semente; 5 tipos (Colinas suaves, Ondulado, Acidentado, Degraus, Dunas); área central achatada; malha de 80×80 m com 160 segmentos; grade de 1 m desenhada em canvas como textura; neblina. "Novo terreno" leva o boneco para o centro, compensando a altura.
8. **(fim) Busca de skills** — `npx skills find threejs` → "No skills found". Nada instalado.
9. **(fim) Modelos prontos** — Testei os hosts: cdn.jsdelivr.net e unpkg deram 000 (bloqueados no container), raw.githubusercontent.com deu 200, kenney.nl deu 403 sem User-Agent e 200 com `-A "Mozilla/5.0"`. O ambiente permite `kenney.nl`, `api.polyhaven.com`, `dl.polyhaven.org` e `dl.google.com`. Poly Haven tem 522 modelos, mas fotorrealistas e pesados; escolhi Kenney (low-poly, 7–150 KB cada). Download: a página tem `data-download-id='<hex>'` → `GET https://kenney.nl/download-link/<id>` (com cookie da página) devolve JSON `{url}` assinado → baixar o zip.
10. **(fim) Jogo, primeira montagem** — 5 partes concatenadas num único `<script>`/IIFE. Primeiro erro: `g.applyQuaternion is not a function` (BufferGeometry não tem esse método no r128) → `applyMatrix4(new Matrix4().makeRotationFromQuaternion(q))`.
11. **(fim) Visual** — Terreno lavado de claro demais → hemisférica 0,85→0,62, sol 0,75→0,62, grama mais saturada. O escudo virado para cima aparecia de perfil como uma tábua → virou escudo de empunhadura central na `LeftHand` (normal = −y local, que aponta para a frente quando o antebraço aponta para a frente), com `POSE_ESCUDO = { LeftArm: [-0.4,0,-0.22], LeftForeArm: [-1.2,0,0] }`. O capacete estava na altura do pescoço (faltava subir 0,11) → corrigido.
12. **(fim) Câmera e ritmo** — Inimigos minúsculos no retrato (fov 64, nascendo em z 57–63) → fov 54 no retrato e 46 na paisagem, câmera mais baixa e à frente, nascimento em z 46–54 e x ±10, linha de tiro dos arqueiros 19–27. Ondas mais rápidas: `5 + 3·onda` inimigos, intervalo de nascimento 0,8–1,6 s. Rochas achatadas laranja (`rock_largeA/C`, `rock_tallA`) ficavam estranhas → removidas.
13. **(fim) Precisão dos arqueiros inimigos** — 19 tiros, 5 acertos (26%) em ~40 s, o que mata o jogador → espalhamento ±0,55→±0,7 (x), (−0,3..0,55)→(−0,35..0,65) (y), ±0,4→±0,5 (z); cadência 3,2→3,6 s.
14. **(fim) Publicação** — Primeira tentativa recusada: `files: "modelos/castelo/door.glb" (no contentType, and extension ".glb" is not served)`. Solução: empacotar os 28 GLB num `modelos.json` (nome → base64) e carregar com `fetch` + `GLTFLoader.parse(arrayBuffer, caminhoBase)`; o `colormap.png` vai como arquivo normal. Publicou.
15. **(fim, antes da publicação) Falso "Onda 0 vencida"** — Num teste eu pus `jogo.fase = 'testes'` e, quando todos morreram, `atualizarOndas` chamou `fimOnda`. Não acontece no jogo real, mas agora `fimOnda` só roda com `fase === 'combate'`.
16. **(fim, antes da publicação) A IA atropelando os testes** — `e.acao = 'parado'` não segurava os inimigos parados, porque a IA reescreve `acao` a cada quadro (andaram 2,3 m em 1 s). Criei `b.congelado = true`, que pula a IA. A API de teste também ganhou `cam`, `cortar` e `fim`.
17. **(fim, antes da publicação) Aliados longe da barricada** — Os aliados perseguem inimigos a até 10 m do posto, então a luta acontece por volta de z ≈ 20, bem visível. Mantive assim. Os inimigos só vão ao portão quando não há aliado a menos de 6,5 m.
18. **(fim, antes da publicação) Regras do Artifact** — Margens laterais do HUD de 12 → 16 px (`max(16px, env(safe-area-inset-*))`, 4 trocas); `prefers-reduced-motion` desliga o tremor de câmera; modelos sem uso removidos (`rock_largeA`, `rock_largeC`, `rock_tallA`, `tree-small`; de 880 para 836 KB). A `quickstart` dos Artifacts foi chamada de novo para o jogo (artefato novo).
19. **(fim, depois da publicação) Skill** — Extraí `02_corpos.js` + controle + testes de acerto num módulo `criarRagdoll(cfg)` (globais trocados por `cfg.cena`, `cfg.alturaChao`, `cfg.chaoEm`, `cfg.caixas`, `cfg.aoMorrer`; IA plugável em `b.ia`; atirador fixo em `b.raizFixa`). O primeiro `quick_validate` falhou ("Invalid YAML in frontmatter: mapping values are not allowed", por causa do "ex.:" na descrição) → descrição entre aspas simples. Demo testada: bonecos andaram 1,3–5,2 m em 3 s, cortes e explosão sem NaN, 3 pedaços.

## Key Decisions

- **Interpretação de "jogo de quarta"** como **jogo de guerra** (flechas + desmembramento combinam). Rejeitado: perguntar antes (o pedido dava para seguir). Avisei a interpretação na resposta final.
- **"não perca premiação"** interpretado como "não perca o que já foi programado" → o jogo é um arquivo/Artifact novo (`jogo/index.html`) e `humanoide.html` ficou intacto.
- **Personagens próprios, não modelos prontos**: os modelos baixados são de cenário (castelo, cerco, natureza). Os personagens continuam sendo o boneco segmentado do sistema, porque desmembrar uma malha pronta com skinning exigiria cortar a malha. Rejeitado: Mixamo/Xbot/Soldier do repositório do three.js (licença confusa, pesado, difícil de desmembrar).
- **Kenney em vez de Poly Haven**: low-poly, CC0, minúsculo, ideal para celular. Poly Haven é fotorrealista, com texturas de 1k ou mais.
- **Uma `SkinnedMesh` por personagem** com cor por vértice e um único `MeshLambertMaterial({vertexColors, skinning})`: 1 chamada de desenho por boneco. O membro cortado continua sendo desenhado pela mesma malha, porque só o pai do osso muda (`cena.attach`). Rejeitado: uma malha por osso (cerca de 17 chamadas por boneco).
- **Sem shadow map**: sombras-disco instanciadas (`InstancedMesh` com gradiente radial).
- **Física própria (Verlet)** em vez de cannon/ammo/rapier: o sistema já existia, é leve, e o usuário pediu para usar "esse sistema".
- **Mira por toque com balística e antecipação**, em vez de arrastar como estilingue (mais simples no celular). Folga de 0,16 m no toque.
- **Barricada a 8,8 m da muralha**: a muralha esconde o chão logo à frente dela, então o combate precisava acontecer mais longe para aparecer.
- **Empacotar GLB em JSON**: o publicador de Artifacts não aceita `.glb`. Fica um download só (melhor no celular).
- **Skill em versão enxuta**: escrevi SKILL.md, referências, módulo, demo e casos de teste, mas **não rodei** as avaliações com subagentes (custo; a regra do ambiente diz para não criar subagentes sem pedido explícito).
- **Não fiz PR** (não foi pedido) e não rodei `/effort` (é um comando de CLI que o próprio usuário digita).
- **Aliados na frente da barricada** (z 10,7), não atrás: assim encontram os inimigos antes e a luta corpo a corpo aparece na tela. Rejeitado: aliados atrás da cerca (ficariam separados dos inimigos pela caixa da barricada).
- **Estatísticas por tipo de inimigo** (escudeiro bloqueia de frente, arqueiro atira no jogador, bruto aguenta 8 de vida) para dar "muita coisa" sem pesar no celular. Rejeitado: dois exércitos inteiros se enfrentando, porque cada corpo com física custa e o limite prático é ~12–15 simultâneos.
- **Atirador fixo como ragdoll de verdade** (moleza 0,25, carência infinita): ele balança quando leva flecha e, quando morre, cai da muralha para a frente. Rejeitado: arqueiro só animado, sem física (perderia a queda).

## Evidence & Data

### Commits desta sessão

| Hash | Mensagem |
|---|---|
| `6506dfe` | Adiciona corpo humanoide 3D parado |
| `7e1af70` | Adiciona esqueleto de 19 ossos ao humanoide para animações |
| `1fae341` | Gera animações do humanoide na hora, por código |
| `8002437` | Adiciona física de ragdoll ao humanoide |
| `e13673c` | Ragdoll ativo com modo automático e terrenos aleatórios |
| `9f56432` | Adiciona jogo Arqueiro da Muralha com ragdoll e desmembramento |
| `8a338aa` | Adiciona skill ragdoll-humanoide com módulo reutilizável e demo |
| (fechamento) | `jogo/src`, `jogo/testes` e este handoff |

Commits que já existiam antes da sessão: `cb0cc27` "Add project description to README", `fd22d07` "Update desktop.ini", `0121014` "docs".

### Versões dos Artifacts

| Artifact | Versão | Conteúdo |
|---|---|---|
| Humanoide (`TcyeAvYGnfWZQH2Bkn9fLC`) | v1 | corpo parado, arrastar gira |
| | v2 | 19 ossos + mostrar ossos + testar aceno |
| | v3 | animações geradas por código (7 botões + aleatória) |
| | v4 | ragdoll: cair, empurrar, levantar, puxar partes |
| | v5 | ragdoll ativo, automático, moleza, 5 terrenos, teclado |
| Jogo (`SFTEsFL7kaSqEga7PY8ri8`) | v1 | Arqueiro da Muralha completo |

### Tempo para gerar as animações (humanoide v3)

| Animação | Tempo mostrado |
|---|---|
| Andar | 1,9–2,7 ms |
| Correr | 0,6 ms |
| Dançar | 1,3–2,4 ms |
| Aleatória #1 | 3,1 ms |

### Estabilidade do ragdoll v1 (simulação determinística a 60 fps)

| Teste | Antes das correções | Depois |
|---|---|---|
| queda simples | assentou em 2,5 s, ke 0 | igual |
| 1 empurrão de 6 m/s | ke 9,68 → 851 aos 4,5–5 s (pulo de energia) | assenta em ~1,5 s |
| empurrão de 6 m/s a cada 2 s | quadril chegou a 1,76 m de altura | quadril ≤ 0,17 m, ke volta a ~0 |
| tremor parado | vmax 0,2–0,4 m/s (joelho, partícula 11) | ~0,1 m/s no tornozelo (amplitude < 1 mm) |

### Ragdoll ativo: queda com empurrão (humanoide v5)

| Versão | Empurrão 3 | 6 | 7 | 8 |
|---|---|---|---|---|
| sem atordoamento | — | não cai | não cai (desvio máx. 0,28 m) | não cai |
| `tonto = f·0,07` | cai (fácil demais) | cai | — | cai |
| final `max(0, f−3,5)·0,09` | cambaleia | cai | cai | cai |

Modo automático em 45 s por terreno (depois do ajuste): Degraus 1 queda / 62,2 m; Ondulado 1 / 59,9 m; Colinas suaves 1 / 70,8 m; Dunas 3 / 59,7 m; sem NaN.

### Jogo — teste de tiros (`t2.js`)

5 soldados parados em z = 22: 57 tiros → 5 abates, 1.825 pontos, 9 pedaços soltos, 36 flechas cravadas em corpos, 21 no chão.

### Jogo — partida com robô atirando (`t6.js`, antes do ajuste de câmera e ondas)

| t | onda | pontos | abates | portão | vida do jogador | inimigos vivos | corpos | aliados | pedaços | física média / máx. |
|---|---|---|---|---|---|---|---|---|---|---|
| 25 s | 1 | 1.225 | 5 | 100 | 5 | 2 | 5 | 2 | 7 | 0,57 / 13,6 ms |
| 50 s | 1 | 1.350 | 6 | 100 | 5 | 1 | 1 | 2 | 0 | 0,32 / 1,1 ms |
| 75 s | 2 | 1.600 | 8 | 100 | 5 | 5 | 2 | 2 | 2 | 0,36 / 4,1 ms |
| 100 s | 2 | 2.550 | 14 | 100 | 5 | 3 | 5 | 2 | 2 | 0,64 / 3,5 ms |
| 125 s | 3 | 4.525 | 23 | 100 | 5 | 4 | 7 | 3 | 3 | 0,62 / 4,2 ms |
| 150 s | 4 | 7.000 | 30 | 100 | 5 | 4 | 5 | 3 | 3 | 0,68 / 2,0 ms |

O robô mira perfeito com antecipação, então o portão nunca apanhou. Para uma pessoa é mais difícil. Depois disso as ondas ficaram maiores e mais rápidas (ainda não medido de novo).

### Jogo — precisão dos arqueiros inimigos (`t7.js`, antes do ajuste)

2 arqueiros (linhas de tiro 27 e 22): 19 tiros em ~40 s, 5 no jogador (vida 5 → 0, fim de jogo), 12 no chão ou na muralha. Depois: espalhamento maior e cadência de 3,6 s.

### Jogo — custo de desenho (`t11`, emulação de celular)

13 bonecos (onda 4 forçada): 70 chamadas e 198.752 triângulos em ~1,5 quadro → ≈45 chamadas e ~130 mil triângulos por quadro.

### Modelos e tamanhos

| Item | Tamanho |
|---|---|
| castle-kit.zip | 2.232.589 bytes (75 modelos) |
| nature-kit.zip | 10.537.521 bytes (329 GLB) |
| 28 GLB escolhidos | 836 KB |
| `modelos.json` (base64) | 1.015.834 bytes |
| `colormap.png` | 7.529 bytes |
| `jogo/index.html` | 111.359 bytes |

Modelos usados (`LISTA_MODELOS` em `jogo/src/01_base.js`): castelo — wall, wall-doorway, door, tower-square-base, tower-square-mid, tower-square-roof, flag-banner-long, flag, siege-catapult, siege-ballista, siege-ram, siege-tower, rocks-large, rocks-small, tree-large; natureza — tree_pineDefaultA, tree_default, tree_oak, tree_detailed, plant_bushLarge, grass_large, tent_detailedOpen, tent_smallClosed, campfire_logs, log_stack, stump_round, fence_planksDouble, fence_gate.

Medidas Kenney úteis: `wall.glb` 1×1,31×1 (piso da passarela em y 1,22, ameias a 1,31); `gate.glb` 0,16×0,91×0,66; `tower-square-base` e `-mid` com 1,01 de altura; `tower-square-roof` com 2,01; `fence_simple` 1 de largura e 0,35 de altura, deslocado para a borda z −0,5..−0,43; os GLB da natureza têm nó filho com y −0,05.

### Rede do ambiente

| Host | Resultado no container |
|---|---|
| cdnjs.cloudflare.com | 403 do proxy (mas funciona no Artifact) |
| cdn.jsdelivr.net, unpkg.com | 000 (bloqueado; funciona no Artifact) |
| raw.githubusercontent.com | 200 |
| registry.npmjs.org | 200 (instalei three@0.128.0 para os testes) |
| kenney.nl | 403 sem User-Agent; 200 com `-A "Mozilla/5.0"` |
| quaternius.com, poly.pizza | 000 |

### Linha do tempo: pedidos do usuário e entregas

| # | Pedido (resumo) | Entrega | Avisado ao usuário |
|---|---|---|---|
| 1 | corpo humanoide parado, numa aba | humanoide v1 | push bloqueado (403) e como liberar |
| 2 | "Continua" (depois de interromper) | — (a v1 já estava publicada) | links e passos para o GitHub |
| 3 | ossos para animação | v2 (19 ossos, mostrar ossos, aceno) | lista dos ossos e nomes Mixamo |
| 4 | animação gerada na hora | v3 (7 animações + aleatória, tempo de geração na tela) | botões e tempos (1–3 ms) |
| 5 | estilo ragdoll para mais movimento | v4 (cair, empurrar, levantar, puxar) | limites: tronco rígido, membros se atravessam |
| 6 | ragdoll gerando andar/correr, mole, automático, terrenos | v5 (ragdoll ativo, moleza, automático, 5 terrenos) | limites: levanta como marionete |
| 7 | jogo de guerra com desmembramento, flechas, leve, modelos prontos + 3 skills | jogo v1 + skill + este handoff | interpretação "quarta" = guerra; testes só no PC |

### Equilíbrio do jogo (valores atuais)

| Item | Valor |
|---|---|
| Nascimento dos inimigos | z 46–54, x ±10, olhando para −z (rumo π) |
| Soldado correndo até a barricada (≈40 m a 3 m/s) | ≈13 s |
| Escudeiro / bruto (1,5 / 1,35 m/s) | ≈27–30 s |
| Inimigos por onda | 5 + 3·onda (onda 1 = 8, onda 4 = 17) |
| Simultâneos | min(8 no celular / 10 no PC; 4 + ceil(onda/2)) |
| Intervalo de nascimento | 0,8–1,6 s (×1,2 nas ondas 1 e 2) |
| Liberação de tipos | escudeiro na onda 2 (peso 0,4), arqueiro na 3 (0,32; até 3 vivos), bruto na 4 (0,14 + 0,02·onda) |
| Munição inicial | tripla 3, explosiva 2; a cada onda +3 triplas e +1 explosiva |
| Chuva de flechas | carrega com 8 abates; 20 flechas num raio de 4,8 m |
| Portão | 100%; soldado tira 4 por golpe, bruto 11; +20% a cada onda vencida |
| Vida do jogador | 5 corações; flecha inimiga tira 1 (na cabeça, 2) |
| Pontos | soldado 100, escudeiro 150, arqueiro 150, bruto 300; × combo (até 6, janela de 2,2 s); +50 na cabeça; +25 por membro arrancado |
| Dano da flecha do jogador | 1,25 (tronco); membro acumula `danoOsso` e corta com ≥ 1,6 ou 50% de chance |
| Aliados | 2 nos postos (−2,3; 10,7) e (2,3; 10,7); 3º em (0; 11,7) a partir da onda 3; renascem a cada onda |
| Câmera lenta | 0,55 s a 0,3× no acerto na cabeça; 0,9 s no fim de jogo |

### Todos os testes rodados na sessão

| Script (scratchpad) | O que testou | Resultado |
|---|---|---|
| `shot.js` | humanoide v2: ossos visíveis + aceno no meio | 19 ossos, aceno ok, só o erro esperado da fonte bloqueada |
| `shot2.js` | humanoide v3: cada animação gerada | andar 2,7 ms, correr 0,6 ms; primeiro uso de `uncacheClip` deu erro → removido |
| `dbg.js` | pular/agachar acabando cedo | pular durou 1,45 s certinho (`FIN Pular 1.45`); o problema era o headless lento |
| `rag.test.js` | humanoide v4: cair, empurrar, levantar, puxar, dançar | ok depois de renomear `tronco` → `rigidos` (`Identifier 'tronco' has already been declared`) |
| `energia.js` / `energia2.js` / `energia3.js` / `energia4.js` | estabilidade do ragdoll v1 | veja a tabela de estabilidade |
| `auto.js` | humanoide v5: 40 s no automático | andou de (−0,20, 0,30) até (2,65, 23,40) em terreno Acidentado, sem quedas, sem NaN |
| `auto2.js` / `vis.js` | humanoide v5: imagens de andar, correr, empurrão, levantar, novo terreno, moleza 95 | ok; com moleza 95 ele desmonta ("Caiu!") |
| `queda.js` / `queda2.js` / `queda3.js` | empurrão derrubando no ragdoll ativo | veja a tabela de queda |
| `falls.js` | 4 terrenos × 45 s no automático | 1–3 quedas por terreno, 41–95 m andados |
| `prev.js` | prévia dos GLB da Kenney | escolha das peças de castelo, cerca e porteira |
| `t1.js` | jogo carrega e começa | 5 bonecos na onda 1, sem erro de página |
| `t2.js` | tiros e cortes | 57 tiros, 5 abates, 9 pedaços |
| `t3.js` / `t4.js` | close dos tipos; orientação da espada | a espada aponta para a frente e para cima (z da mão = (0,33; 0,56; −0,76) num inimigo olhando para −z); o escudo precisou de redesenho |
| `t5.js` | close com IA congelada + cortes | bruto ativo, soldado/escudeiro/aliado mortos, 5 pedaços |
| `t6.js` | partida com robô | tabela acima |
| `t7.js` | arqueiros inimigos | 19 tiros, 5 acertos, jogador morre |
| `t8.js` | retrato 420×860 e paisagem 900×480 | enquadramento aprovado depois do ajuste |
| `t9.js` | tela inicial + toque real | 1 flecha disparada pelo `mouse.click(200, 400)` |
| `t10.js` | fim de jogo + jogar de novo | recorde 4.321 salvo, recomeço com 4 bonecos |
| `t11.js` | chamadas de desenho | ≈45 por quadro |
| `t12.js` | demo da skill | bonecos andaram 4,44 / 4,23 / 1,31 / 5,24 m; 3 pedaços; sem NaN |

### Erros encontrados (mensagens reais)

| Erro | Causa | Correção |
|---|---|---|
| `remote: Claude doesn't have GitHub access to aleatorio-debug/projeto1 ... 403` | app do Claude não instalado ou GitHub desconectado | só o usuário resolve; commits ficam locais |
| `page.evaluate: TypeError: Cannot read properties of undefined (reading 'ossos')` | `window.humanoide` não existia: o CDN foi bloqueado no teste | rotear `three.min.js` para a cópia do npm |
| `Cannot read properties of undefined (reading 'apply')` / `Cannot set properties of undefined (setting '_cacheIndex')` | `mixer.uncacheClip` durante crossfade (r128) | não descartar clipes; só `action.stop()` |
| `Identifier 'tronco' has already been declared` | nome repetido entre o corpo e o ragdoll | renomeado para `rigidos` |
| `ke.toFixed is not a function` | erro no próprio script de diagnóstico | trocado para string |
| `g.applyQuaternion is not a function` | `BufferGeometry.applyQuaternion` não existe no r128 | `applyMatrix4(makeRotationFromQuaternion)` |
| `Invalid YAML in frontmatter: mapping values are not allowed here` | "ex.:" na descrição da skill sem aspas | descrição entre aspas simples |
| `files: "modelos/castelo/door.glb" (no contentType, and extension ".glb" is not served)` | o publicador não aceita `.glb` | `modelos.json` com base64 |
| `Permission ... denied by a built-in Claude Code safety check ... 'serve/*'` | tentei `rm -rf serve/*` com caminho relativo | não apaguei; criei a pasta sem limpar |
| `THREE.GLTFLoader: Custom UV sets in "KHR_texture_transform" extension not yet supported.` (aviso) | modelos do castelo | inofensivo, a textura aparece certa |

### Passo a passo do download da Kenney (funcionou)

```bash
curl -s -A "Mozilla/5.0" https://kenney.nl/assets/castle-kit -o k_castle-kit.html
id=$(grep -oE "data-download-id='[0-9a-f]+'" k_castle-kit.html | grep -oE '[0-9a-f]{10,}')   # hex de "assets/castle-kit"
curl -s -c cj.txt -b cj.txt -A "Mozilla/5.0" https://kenney.nl/assets/castle-kit -o /dev/null
url=$(curl -s -c cj.txt -b cj.txt -A "Mozilla/5.0" -H "Referer: https://kenney.nl/assets/castle-kit" \
      https://kenney.nl/download-link/$id | python3 -c "import sys,json; print(json.load(sys.stdin)['url'])")
curl -s -L -c cj.txt -b cj.txt -A "Mozilla/5.0" "$url" -o castle-kit.zip
```

Dentro do zip: `Models/GLB format/*.glb` (castelo, com `Textures/colormap.png` externa) e `Models/GLTF format/*.glb` (natureza, só cores de material). `Models/Textures/variation-a..g.png` trocam as cores de destaque do castelo (não usadas).

### Visibilidade da câmera (conta que decidiu a barricada a 8,8 m)

- Câmera em (0; 7,9; −7) passando pela borda da muralha (z 1,8; y 4,72): inclinação de 0,361 por metro → o chão só aparece a partir de z ≈ 14,9 m. Inimigos batendo num portão na base da muralha ficariam invisíveis.
- Câmera em (0; 9,5; −4,5) com muralha de escala 3 (ameias em 3,93): o chão aparece a partir de z ≈ 5,7 m, então a barricada em 8,8 m fica inteira à vista.

### Visual dos personagens (cores por vértice)

| Tipo | Corpo | Cabeça/capacete | Arma |
|---|---|---|---|
| soldado | `#a8473a` | capacete `#5b6068` | espada (lâmina `#cfd4dc`, guarda `#8a6a2a`) |
| escudeiro | `#8e3b33` | capacete `#4b5057` | espada + escudo redondo de madeira `#7a5230` com aro e bossa de metal |
| arqueiro | `#7a5a36` | capuz `#55402a` | arco (tubo Bezier `#6b4426`, corda `#efe6d2`) |
| bruto | `#64281f` (k 1,32) | capacete `#3c4046` com chifres | machado (cabo de madeira, lâmina de metal) |
| aliado | `#3b66b5` | capacete `#cdd2da` | espada |
| jogador | `#3d7a59` | capuz `#2e5c44` | arco + aljava nas costas |

Pele `#e1bf9c`, botas `#4a3526`. Segmentos baixos: esferas 10×7, cilindros 8, lathe 12.

## Code Analysis

### `jogo/src/01_base.js` (cenário)
- `CELULAR = matchMedia('(pointer: coarse)') || menor lado < 820`; `DPR_MAX` 1,5 no celular e 2 fora dele; antialias só fora do celular; `MOVIMENTO_REDUZIDO` desliga o tremor de câmera.
- Constantes: `ESC = 3` (1 unidade Kenney = 3 m), `PASSARELA = 3,66`, `MURO_Z = 1,5`, `BARR_Z = 8,8`, `BARR_MEIA = 7`, `PORTAO = (0, 0, 9,7)`, `POS_JOGADOR = (0, 3,66, 0,65)`.
- `CAIXAS`: muralha (x ±16,5, z ±1,5, topo 3,66) e barricada (x ±7, z 8,5..9,1, topo 1,25). `chaoEm(x, z)` = terreno ou topo de caixa.
- `alturaCampo(x, z)`: zero com z < 4; morros de fbm com amplitude `ladeiraAmp` (sorteada entre 5 e 9) que crescem entre z 13 e 30; um caminho sinuoso `caminhoX(z)` achatado; achatamento perto do acampamento (z 56–64).
- `carregarModelos`: `fetch('modelos/modelos.json')` → `base64ParaBuffer` → `GLTFLoader.parse(buffer, 'modelos/<pasta>/')`; converte para geometria limpa (posição, normal e UV só no castelo), `toNonIndexed()`; material do castelo único (`matCastelo` com o mapa do primeiro GLB), cores da natureza viram `MeshLambertMaterial` por cor.
- `colocar(nome, x, z, {esc, rot, y, centro, afunda})` acumula cópias em "baldes" por material; `fecharCenario()` funde com `mergeBufferGeometries`. `montarCenario()` sorteia terreno e enfeites a cada partida. A porteira (`portaoMesh`) é separada para balançar e cair.

### Montagem do cenário (`montarCenario()` em `01_base.js`)
- Muralha: `wall.glb` em x = i·3 para i = −4..4, com `wall-doorway.glb` em i = 0 e `door.glb` girado 90° na passagem.
- Torres nas pontas (x = ±15): `tower-square-base` (y 0) + `tower-square-mid` (y 3,03) + `tower-square-roof` (y 6,06); estandarte longo em x = ±12,3 na frente da muralha; bandeira em x = ±6,6 atrás.
- Barricada: `fence_planksDouble` em escala 2,9 nos x ±2,6 e ±5,5 (z = 8,8), porteira (`fence_gate`) separada no centro; lenha em x −8,4 e 8,6; pedras grandes em x −10,5 e 10,8.
- Pátio: toco em (−4,5; 5,2), lenha em (5,2; 4,6), balista em (−11; 5,5).
- Acampamento inimigo em z 68–74: 6 tendas, 3 fogueiras, 2 catapultas, torre de cerco, aríete, 2 estandartes.
- Natureza: 34 árvores no celular / 48 no PC (laterais |x| ≥ 9–13, longe do caminho), até 16 pedras, 40 / 70 tufos de capim e arbustos.
- Luz final: `HemisphereLight(0xfff3e0, 0x4a5a3c, 0.62)`, `DirectionalLight(0xfff1dc, 0.62)` em (−14, 30, −10), `PointLight` de explosão (laranja, intensidade caindo ×e^(−7t)), neblina `#d6e6ee` de 50 a 125 m. Grama `#5d9a3c` → `#93a845`, caminho `#a8865a`, pátio `#8c7a5c`.

### Interface do jogo (`00_head.html`)
- Um visual só, de propósito (céu claro com painéis escuros), igual nos temas claro e escuro: `color-scheme: dark`; céu em gradiente CSS no `body` (o canvas é transparente).
- Tokens: `--gold #f2b544`, `--blood #d8402f`, `--wood #b5793f`, `--panel rgba(28,22,18,.62)`; fontes Cinzel (títulos e números) e Inter (texto).
- HUD: `#txtOnda`, `#barraPortao`, `#coracoes` (♥/♡), `#txtPontos`, `#txtCombo`, `#btnSom`, `#btnPausa`; seletor de flechas `[data-flecha=normal|tripla|explosiva|chuva]` com `#qtdTripla`, `#qtdExplosiva`, `#qtdChuva` e a barra `#cargaChuva`.
- Telas: `#telaInicio` (título, 4 regras, botão "Defender a muralha", recorde, créditos "Modelos 3D: Kenney (CC0)"), `#telaPausa` (Continuar / Recomeçar), `#telaFim` ("A barricada caiu" ou "O arqueiro caiu", pontos, onda, abates, "Jogar de novo", "Novo recorde!").
- Mensagens: `#aviso` (onda e bônus), `#estalo` ("NA CABEÇA!", "DECAPITADO!", "COMBO ×N", "CHUVA DE FLECHAS!"), `#vinheta` (borda vermelha ao levar flecha).
- Atalhos: 1–4 escolhem a flecha; Esc ou P pausa. Trocar de aba do navegador pausa sozinho.

### Como os testes rodam (ambiente desta sessão)
- Playwright com Chromium já instalado: `chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] })`.
- O container não alcança os CDNs, então cada teste faz `page.route('**/three.min.js', ...)` (e GLTFLoader e BufferGeometryUtils) para as cópias do npm em `serve/`; Google Fonts é abortado.
- Servidor estático: `python3 -m http.server 8765` dentro de `serve/` (nesta sessão rodou em segundo plano, tarefa `bphagz78u`).
- A simulação é avançada de forma determinística com `window.arqueiro.passo(1/60)` em laços dentro de `page.evaluate`; as imagens são tiradas depois de ~300 ms de quadros reais. Faixas como o aviso "Onda N" continuam na tela porque usam `setTimeout` em tempo real.
- Para inspecionar personagens de perto: `window.arqueiro.cam.base.set(x, y, z)` e `cam.alvo.set(...)`, e `b.congelado = true` para parar a IA.

### `jogo/src/02_corpos.js` (corpos)
- `OSSOS_DEF` (19 ossos, repouso em metros; quadril a 0,93), `PONTOS_DEF` (22 partículas: nome, osso, deslocamento, raio, tronco rígido, peso do músculo), `CADEIAS_DEF` ([osso, pai do quadro, a, c, raio]).
- `TIPOS_BONECO`: soldado (vida 3, vel 3,0, dano no portão 4, golpe 1,2, 100 pts), escudeiro (vida 3, vel 1,5, escudo, 150), arqueiro (vida 2, vel 2,6, arco, cadência 3,6, 150), bruto (vida 8, k 1,32, vel 1,35, machado, dano 11, golpe 2,6, 300), aliado (vida 6, vel 3,2, golpe 1,3), jogador (vida 5, moleza 0,25, arco, aljava).
- `modeloDe(tipo)`: funde as peças (`pintar` grava cor, `skinIndex` e `skinWeight` = 1), escala por `k`, inversas = translações, hastes, faixas, direções de repouso.
- Poses: `POSE.parado/andar/correr` (fase de 0 a 1), `poseAtaque(f)` (quadros-chave 0 / 0,38 / 0,52 / 0,72 / 1; o golpe acontece ao passar de 0,5), `POSE_ESCUDO`, `poseMirar(incl, puxada)`.
- Física: `PASSO = 1/90`, `ITER = 6`, `VMAX = 16`, `forcaMusculo(m) = (0,002 + 0,05·(1−m)²)·(PASSO·120)`, `kd = min(0,4; kb·0,9)`; `integrar`, `resolverHastes`, `colidirCaixas` (eixo de menor penetração; devolve 1 se ficou no topo), `chaoECaixas`, `energia`.
- `class Pedaco`: cópia da partícula do coto + partículas que saíram; hastes internas mais a da raiz; `aplicarOssos` por menor rotação; `esconder()` escala o osso para 0,0001.
- `class Boneco`: `poseFantasma`, `quadros`, `dobradicas`, `colisaoTronco`, `fisica`, `aplicarOssos`, `cortar(nome)` (marca `perneta` e `semArma`, tira o escudo), `remover`.

### Partículas do ragdoll (`PONTOS_DEF`, valores com k = 1)

| Partícula | Osso | Deslocamento local | Raio | Tronco rígido | Peso do músculo |
|---|---|---|---|---|---|
| pelvis, spine, chest | Hips, Spine, Chest | (0, 0, 0) | 0,11 | sim | 1 |
| neck | Neck | (0, 0, 0) | 0,05 | sim | 1 |
| frente | Chest | (0, −0,05, 0,12) | 0,03 | sim | 1 |
| hipL / hipR | Left/RightUpLeg | (0, 0, 0) | 0,07 | sim | 1 |
| shoulderL / shoulderR | Left/RightArm | (0, 0, 0) | 0,06 | sim | 1 |
| head | Head | (0, 0,095, 0,005) | 0,12 | não | 0,7 |
| kneeL / kneeR | Left/RightLeg | (0, 0, 0) | 0,05 | não | 0,85 |
| ankleL / ankleR | Left/RightFoot | (0, 0, 0) | 0,04 | não | 0,9 |
| toeL / toeR | Left/RightFoot | (0, −0,055, 0,17) | 0,03 | não | 0,7 |
| elbowL / elbowR | Left/RightForeArm | (0, 0, 0) | 0,04 | não | 0,55 |
| wristL / wristR | Left/RightHand | (0, 0, 0) | 0,03 | não | 0,45 (0,4 no humanoide) |
| tipL / tipR | Left/RightHand | (±0,01, −0,125, 0,005) | 0,025 | não | 0,35 (0,3 no humanoide) |

Faixas de limite (`[mín, máx]`, relativas ao repouso salvo indicação): cabeça × ombros [0,8; 1,15]; cabeça × frente [0,75; 1,2]; ombro × punho ≥ 0,12 m; cotovelo × ponta da mão [0,88; 1,01]; quadril × tornozelo ≥ 0,30 m; joelho × ponta do pé [0,86; 1,03]; joelho × peito ≥ 0,40 m; joelhos entre si ≥ 0,09 m; tornozelos entre si ≥ 0,08 m. Rigidez das faixas 0,5; hastes 1.

### Poses e ângulos (Euler em radianos, personagem olhando para +Z)
- `POSE.andar(fase)`: coxas ±0,42·sen; joelho 0,08 + 0,65·max(0, cos); braços ∓0,38·sen; antebraço −0,3; quadril gira −0,1·sen e peito +0,18·sen; o quadril desce `0,815·(1 − cos(0,42·sen))` para os pés não flutuarem.
- `POSE.correr(fase)`: coxas ±0,75·sen − 0,2; joelho 0,3 + 1,3·max(0, cos); braços ±0,75·sen; antebraço −1,4; coluna inclinada 0,18; quadril −0,07 + 0,05·|sen|.
- `poseAtaque(f)`: braço direito x −0,6 → −2,9 (erguido, f 0,38) → −0,45 (golpe, f 0,52) → −0,4 → −0,6; antebraço −0,6 → −1,3 → −0,15; peito y −0,35 → +0,38; coluna x −0,12 → +0,28.
- `poseMirar(incl, puxada)`: os dois braços em x −π/2 − incl (esquerdo z −0,12, direito z +0,42); antebraço direito −(0,35 + 1,75·puxada); peito y −0,22; cabeça x incl·0,4 e y 0,15.
- `POSE_ESCUDO`: braço esquerdo [−0,4; 0; −0,22], antebraço [−1,2; 0; 0], mão [0; 0; 0].
- `POSE.parado(t)`: respiração no peito 0,02·sen(1,6t); cabeça olhando ±0,06; braço direito −0,2 e antebraço −0,5 (espada pronta).
- No humanoide: pular (quadros-chave com o quadril a −0,17 / +0,10 / +0,38 / 0 / −0,12 m e os braços a +0,7 / −2,7 / −2,4), agachar (baixa 0,36 m, braços −1,5, coluna 0,45), dançar (braços abertos em z 1,3 + 0,9, quadril balançando 0,035 m), acenar (braço direito z −2,6, antebraço ±0,4 a cada 0,6 s) e aleatória (senos sorteados dentro dos limites de cada articulação, em modo alternado, espelhado ou livre).

### `jogo/src/03_combate.js` (combate)
- Som WebAudio sintetizado: tiro, carne, corte, madeira, chão, metal, explosão, trombeta, dor.
- `Particulas` (Points em anel): `sangue` (1.100, ou 700 no celular, tamanho 0,085, gruda no chão), `fogo` (360, ou 220; cor por vértice, sobe e escurece); textura de bolinha em canvas com `alphaTest`; esguichos acompanham os cotos.
- Flechas: `InstancedMesh` com `MAX_FLECHAS` 160 (110 no celular); estados 0 voando, 1 cravada em osso (`local = inv(osso.matrixWorld)·mundo`), 2 cravada no mundo (some em 25 s); recicla a mais velha.
- `segSeg` (Ericson), `testarBoneco` (escudo como disco na `LeftHand`, tronco pelve→pescoço com raio 0,16k, cabeça como esfera de 0,13k, cadeias), `testarPedaco`, `testarSegmento(A, B, dono)` (jogador acerta inimigos e pedaços; inimigo acerta jogador e aliados), `segCaixa` (placas).
- `balistica(origem, alvo, v, saída)` (arco baixo). `explodir(c)`: raio 4,5, empurrão de 16 m/s, dano `5·(1−d/R)^0,7`, corta cada membro a até 2,6 m com chance `0,7·(1−d/2,6)`.
- `ferir`: cabeça mata (decapita com 38% flecha, 45% espada, 75% explosão); tronco tira vida; membro acumula `danoOsso` (corta com ≥ 1,6 ou chance de 50% flecha, 45% espada, 70% explosão). `morrer`: pontos × combo (até 6) + 50 na cabeça; chuva +1; câmera lenta de 0,55 s no acerto na cabeça.

### `jogo/src/04_jogo.js` (regras)
- `Boneco.prototype.controlar` e `levantar` (iguais ao humanoide, mais `raiz` fixa do jogador e `congelado` para testes).
- IA: `IA.inimigo` (arqueiro anda até `linhaTiro` e atira; corpo a corpo persegue aliado a menos de 6,5 m, senão ataca o portão em `PORTAO.x + ofsX`), `IA.aliado` (persegue inimigo a menos de 10 m do posto e volta), `IA.jogador`.
- `golpear`: lâmina da mão direita (local (0, −0,07k, 0,15k) até 0,9k, ou 0,95k no machado) contra as cápsulas do alvo; se errar e estiver a menos de 1,35k, acerta uma parte aleatória com 65% de chance.
- `disparar`: velocidade 38 (explosiva 33), 3 iterações de antecipação, tripla ±0,06 rad, recarga 0,36 / 0,55 / 0,75 s. `chuvaDeFlechas`: 20 flechas num raio de 4,8 m, caindo de 24–30 m.
- Ondas: `iniciarOnda` (5 + 3·onda; simultâneos `min(8 celular / 10; 4 + ceil(onda/2))`), `fimOnda` (+3 triplas, +1 explosiva, portão +20%), `sortearTipo` (escudeiro a partir da onda 2, arqueiro da 3 com até 3 vivos, bruto da 4).
- Câmera em `redimensionar`: retrato fov 54, base (−0,6; 3,66+6,0; −4,2), alvo (0, 0, 15,5); paisagem fov 46, base (−1,4; 3,66+5,0; −4,4), alvo (0, 0, 19); acompanha um pouco a mira.
- Qualidade adaptável: se a média do quadro passar de 26 ms por 2,5 s, baixa o `pixelRatio` em 0,2 (mínimo 0,75).
- API de teste `window.arqueiro`: `jogo`, `passo(dt)`, `iniciar`, `cam {base, alvo}`, `bonecos`, `pedacos`, `flechas`, `tocar(x, y)`, `atirarEm(x, y, z, tipo)`, `gerar(tipo, x, z)`, `explodir`, `cortar(b, nome)`, `fim(motivo)`, `chuva(x, z)`.

### `humanoide.html` (versão final)
- Mesmo núcleo de física com `PASSO = 1/120` e 10 iterações (o jogo usa 1/90 e 6); `forcaBase = 0,002 + 0,05·(1−moleza)²`; atrito 0,9; queda por desvio > 0,36, inclinação `up.y < 0,45` ou quadril < 0,42; `tonto = min(0,8; max(0, f−3,5)·0,09)`; `VEL` andar 1,3 e correr 3,3; terreno de 80 m com 160 segmentos; sem skinning (cada parte é uma malha presa ao osso).
- Cérebro do automático (`decidir()`): pesos `andar 34, correr 24, parado 8, pular 9, dançar 7, aleatória 6, acenar 6, agachar 6`; cada decisão dura 2,5–6,5 s (as de uma vez só duram o tempo da animação + 0,2 s); ao andar ou correr, o rumo muda até ±1,2 rad; 8% de chance de um tropeção (empurrão de 5–9) entre 0,6 e 2,1 s depois; vira para o centro quando a raiz passa de 28 m.
- Locomoção: vira até 1,8 rad/s; acelera até 3 m/s²; mistura parado → andar (0 a 1,3 m/s) → correr (1,3 a 3,3 m/s); período do ciclo de 1,05 s (andar) a 0,64 s (correr).
- Estados: `ativo` / `caido` (levanta sozinho em 2,4 s, a não ser que o botão Ragdoll esteja ligado) / `levantando` (rampa de força de 0,1 a 1,3 s; termina em 1,5 s; depois 0,8 s de carência).
- Terrenos (`TIPOS`): Colinas suaves `(fbm(x·0,07, z·0,07, 3) − 0,5)·3,2`; Ondulado = fbm grande + `sin(x·0,9 + fbm·4)·0,12 + sin(z·0,7)·0,1`; Acidentado = 5 oitavas "ridged" `(1 − |2n−1|)` × 1,2; Degraus = colinas arredondadas de 0,18 em 0,18 m; Dunas = `|sin(x·0,22 + z·0,07 + fbm·3)|^1,6`. Altura relativa ao centro: `(h − h0)·(0,12 + 0,88·suave(1,2; 6; r))`.
- Controles: setas/WASD (esquerda/direita viram, cima anda, Shift + cima corre, baixo para), espaço pula, roda do mouse dá zoom (2,2 a 14), arrastar o fundo gira, arrastar o corpo puxa a partícula mais próxima (presa num plano virado para a câmera; ao soltar, carência de 0,3 s).
- API de console: `humanoide.acao('correr')`, `humanoide.automatico(true)`, `humanoide.terreno()`, `humanoide.empurrar(5)`, `humanoide.levantar()`, `humanoide.cair()`, `humanoide._passo(dt)`, `humanoide._estado()`.

### Evolução do `humanoide.html` por versão (o que cada uma acrescentou)
- **v1**: lathe de 13 pontos para o tronco, cabeça elipsoide (0,92; 1,18; 1,02), mandíbula, deltoides, segmentos afunilados com esferas nas pontas, pés elipsoides (0,85; 0,75; 2,4); `HemisphereLight` + 2 direcionais; sombra só no chão (`ShadowMaterial` 0,18); arrastar gira (azimute e elevação); câmera recua em telas estreitas (`aspect < 0,75`).
- **v2**: `OSSOS` criados com `osso(nome, pai, pos)`; `corpo.children.filter(isMesh).forEach(m => ossos[m.userData.osso].attach(m))`; `SkeletonHelper` laranja sem teste de profundidade; corpo com opacidade 0,35 ao mostrar ossos; clipe de aceno de 3,2 s (braço direito a z −2,6, antebraço oscilando ±0,4).
- **v3**: `clipe(nome, dur, fn)` amostra a 30 fps e gera trilhas de quaternion para todos os ossos mais `Hips.position`; `chaves()` com suavização; `perna()` de cinemática inversa; transição de 0,12 s (`crossFadeTo`); o evento `finished` volta para parado; o texto mostra "gerada em X ms".
- **v4**: PONTOS com ossos e deslocamentos; hastes (tronco com todos os pares); faixas; dobradiças; colisão do tronco; `chao2()`; arrastar para puxar; câmera desce com o quadril (`0,36 + 0,56·hy`).
- **v5**: fantasma + músculos; `misturar()`; locomoção; modo automático; slider de moleza; terrenos; grade de 1 m (canvas 128 px, linha de 3 px, `repeat = TAM`); neblina 14–42; sombra que acompanha o boneco.

### `skills/ragdoll-humanoide/assets/ragdoll.js` (módulo da skill)
- `criarRagdoll(cfg)` com `cfg = { cena, alturaChao(x, z), chaoEm(x, z), caixas: [{x0, x1, y1, z0, z1, ativa}], aoMorrer(b) }`.
- Devolve `{ Boneco, Pedaco, BONECOS, PEDACOS, TIPOS_BONECO, POSE, poseAtaque, poseMirar, POSE_ESCUDO, misturar, chaves, perna, simular, empurrar, explosao, testarBoneco, testarPedaco, testarSegmento, segSeg, ACERTO, NOMES, P, PONTOS_DEF, CADEIAS_DEF, CORTAVEIS, PASSO, modeloDe }`.
- Diferenças em relação ao jogo: `b.ia(b, dt)` no lugar do `IA[time]`; `b.raizFixa` no lugar de `POS_JOGADOR`; `Boneco.prototype.morrer()` chama `cfg.aoMorrer`; `simular(dt)` faz controle, separação, passos fixos, aplicação nos ossos e sono, mas não afunda corpos nem remove nada (fica com o app).
- Gerado por um script Python que recorta trechos de `03_combate.js` e `04_jogo.js` por marcadores de texto e troca as referências globais. Se mudar o jogo, a skill não muda sozinha.

### Casos de teste da skill (`skills/ragdoll-humanoide/evals/`)
- `boneco-empurrado-cai-e-levanta`: pede `boneco.html` com boneco que anda sozinho, cai mole com um clique e levanta. Critérios: three r128 fixado; ossos Mixamo; clique empurra, cai e levanta; caminhada gerada por código.
- `jogo-celular-desmembramento`: pede `jogo.html` em que tocar atira flechas e acertar braço ou perna arranca o membro. Critérios: toque dispara flecha; acerto por parte do corpo e membro solto com física; uma malha com skinning por personagem e sem shadow map; tela de celular (`touch-action: none`, sem rolagem lateral).
- Nenhum dos dois foi executado (sem baseline, sem benchmark, sem visualizador).

## Files Changed

### Código
- `humanoide.html` — criado e reescrito 5 vezes (parado → ossos → animações → ragdoll → ragdoll ativo com terrenos).
- `jogo/index.html` — jogo montado (não edite à mão: edite `jogo/src/*` e rode `jogo/src/montar.sh`).
- `jogo/src/00_head.html` — título, CSS do HUD e das telas, marcação, scripts de CDN (three r128 cdnjs, GLTFLoader e BufferGeometryUtils do jsdelivr 0.128.0).
- `jogo/src/01_base.js`, `02_corpos.js`, `03_combate.js`, `04_jogo.js` — veja "Code Analysis".
- `jogo/src/montar.sh` — junta as partes e checa a sintaxe.

### Testes
- `jogo/testes/preparar.sh` — instala three@0.128.0, copia os scripts para `serve/`, embrulha o HTML e liga `modelos/`.
- `jogo/testes/t2.js`, `t5.js`, `t6.js`, `t7.js`, `t10.js` — Playwright + SwiftShader; usam `window.arqueiro.passo(1/60)` para simulação determinística.

### Dados
- `jogo/modelos/modelos.json` — os 28 GLB em base64 (é o que a página carrega).
- `jogo/modelos/castelo/*.glb`, `jogo/modelos/natureza/*.glb` — originais, para editar em outro programa (Blender etc.).
- `jogo/modelos/castelo/Textures/colormap.png` — paleta do Castle Kit.
- `jogo/modelos/LICENCA-Kenney-Castle-Kit.txt`, `LICENCA-Kenney-Nature-Kit.txt` — CC0.

### Skill
- `skills/ragdoll-humanoide/SKILL.md`, `assets/ragdoll.js`, `assets/demo.html`, `references/sistema.md`, `references/desmembramento.md`, `references/celular-e-artifact.md`, `evals/boneco-empurrado-cai-e-levanta/*`, `evals/jogo-celular-desmembramento/*`.
- `skills/ragdoll-humanoide.skill` — pacote enviado ao usuário.

### Handoff
- `plans/handoffs/HANDOFF_ragdoll-arqueiro-muralha_2026-11-28.md` — este arquivo.

## User Feedback & Preferences (REQUIRED — never omit)

- Pedido inicial: "Fassa um corpo humanoide não Fassa nada só Fassa um corpo humanoide parado sem nada Fassa um aba para eu velo" → quer ver o resultado numa **aba** (Artifact), não código no terminal; e quer simplicidade quando diz "não faça nada".
- Interrompeu e mandou "Continua" → quer que eu siga sem perguntar.
- "Agora adicionar ossos nele para animações".
- "Fassa a animação ser gerada stantaneamente" → interpretei como gerada por código na hora (com o tempo de geração na tela).
- "Use o estilo ragdon para a animação seja gerada facilmente para que ela tenha mais movimento os ossos" → ragdoll.
- "Use o ragdon para gerar as animações como correr e andar / Deixa ele mole Fassa ele gerar automaticamente / Fassa terenos aleatórios com geração aleatória" → ragdoll ativo, mole, automático, terrenos sorteados.
- "Certo Fassa um jogo de quarta onde tenha desmembramento flechas e muita coisa beleza" → jogo de guerra (interpretação), com desmembramento, flechas e muitos recursos.
- "Deixe o jogo leve para célula usando esse sistema para criar as animações use outro programa não perca premiação pega modelos pronto em sites ect" → leve para celular, usar o sistema de ragdoll, usar outros programas/bibliotecas, não perder o que já existe, modelos prontos da internet.
- Listou `/anthropic-skills:find-skills`, `/anthropic-skills:handoff`, `/anthropic-skills:skill-creator` e `/effort` → rodei as três skills nesta ordem: find-skills (nada encontrado para three.js), skill-creator (skill feita e enviada), handoff (este arquivo). `/effort` é comando da CLI e não foi executado.
- Nunca reclamou de nada nem pediu ajuste; aceita interpretações livres e gosta de muitos recursos.
- Escreve em português informal; responder em português simples, sem jargão (ou explicando o jargão).

## Where We're Going

1. **Pedir ao usuário que jogue no celular** e traga o que achou (dificuldade, câmera, tamanho dos inimigos, botões). Os ajustes mais prováveis: velocidade das ondas, folga do toque, fov.
2. **Resolver o acesso ao GitHub** (o usuário precisa conectar em https://claude.ai/connect-github e instalar o app do Claude em `aleatorio-debug/projeto1`) e então `git push -u origin claude/corpo-humanoide-parado-m9itkf`.
3. **Confirmar com o usuário** se "jogo de quarta" era mesmo "jogo de guerra" e o que era "premiação".
4. **(Opcional) Rodar os evals da skill** com `claude plugin eval . --allow-tools Write,Edit,Bash` dentro de `skills/ragdoll-humanoide/` (custa execuções de modelo pagas: ofereça antes) e, se o usuário quiser, otimizar a descrição (`scripts.run_loop` da skill-creator).
5. **Ideias de evolução do jogo**, se o usuário pedir: aríete inimigo que precisa ser parado; melhorias entre ondas (loja); mais tipos de inimigo; `window.claude.hot.snapshot` para não perder a partida quando o Artifact é republicado; trilha sonora.

## Risks & Blockers

- **Push bloqueado (403)**: os 9 commits existem só neste container, que é temporário. Se a sessão expirar antes do push, eles se perdem (os Artifacts publicados continuam no ar).
- **Nunca rodou num celular de verdade**: o desempenho foi estimado no PC (física < 1 ms) e no SwiftShader. Celulares fracos podem precisar de menos bonecos simultâneos (`maxSimult`) ou de `DPR_MAX` menor.
- **Fontes e som** não foram verificados nos testes (Google Fonts bloqueado; WebAudio silencioso no headless).
- **Pasta temporária**: os scripts de teste originais e as imagens de verificação estão em `/tmp/claude-0/.../scratchpad/`, que pode ser apagada. O essencial foi copiado para `jogo/src` e `jogo/testes`.
- **Limitações já avisadas ao usuário** (não são bugs novos): tronco rígido (a coluna não dobra no ragdoll); braço e perna podem atravessar um ao outro (só há colisão membro × tronco); o boneco levanta puxado como marionete, sem apoiar as mãos; o humanoide anda e corre no mesmo lugar só até a v4 (na v5 ele anda pelo terreno); a câmera descendo junto com o corpo caído na v4 não foi conferida em imagem.
- **Skill desatualizável**: `assets/ragdoll.js` é uma cópia; mudanças no jogo não passam para a skill sem recortar de novo.
- **Dificuldade não calibrada com gente**: o robô de teste mira perfeito; uma pessoa no celular pode achar difícil (inimigos pequenos a 40–50 m) ou fácil (aliados seguram bem a barricada).

## Open Questions

- "jogo de quarta" era "jogo de guerra"? E "não perca premiação" queria dizer o quê?
- O usuário quer que o humanoide e o jogo virem um projeto só, ou continuar separados?
- O usuário quer um pull request? (Não foi pedido; não criei.)
- O README do repositório descreve um app em Python/Tkinter que não existe aqui: o usuário quer atualizar o README para o projeto atual?

## Quick Start for Next Session

```bash
# Estado do repositório
cd /home/user/projeto1 && git log --oneline -10 && git status -s

# Ler primeiro
skills/ragdoll-humanoide/SKILL.md            # visão geral do sistema
jogo/src/02_corpos.js                        # corpos, física, corte
jogo/src/04_jogo.js                          # IA, ondas, mira, câmera, HUD
jogo/src/03_combate.js                       # flechas, dano, sangue, explosão
humanoide.html                               # versão de brincar (ragdoll ativo + terrenos)

# Remontar o jogo depois de editar as partes
jogo/src/montar.sh

# Testar sem internet (Playwright já vem instalado no ambiente)
jogo/testes/preparar.sh
(cd jogo/testes/serve && python3 -m http.server 8765) &   # em segundo plano
cd jogo/testes && node t6.js                  # partida com robô; espera "nan=false" e ondas subindo

# Republicar o jogo (mesmo endereço)
# Artifact publish file_path=/home/user/projeto1/jogo/index.html, files: modelos/modelos.json,
# modelos/castelo/Textures/colormap.png e as duas licenças .txt

# Links publicados
# Humanoide: https://claude.ai/artifact/TcyeAvYGnfWZQH2Bkn9fLC
# Jogo:      https://claude.ai/artifact/SFTEsFL7kaSqEga7PY8ri8

# Próxima ação
# Perguntar ao usuário como foi jogar no celular e tentar o push de novo assim que ele liberar o GitHub.
```
