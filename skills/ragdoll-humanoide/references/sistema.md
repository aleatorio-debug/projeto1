# Como o sistema funciona por dentro

## Sumário
1. Peças e coordenadas
2. Partículas e restrições
3. Músculos e o "fantasma"
4. De partículas para ossos
5. Passo de física
6. Estados e queda
7. Constantes que importam

## 1. Peças e coordenadas

- Unidade: metro. Altura do corpo com `k = 1`: cerca de 1,75 m. O quadril (`Hips`) fica a 0,93 m.
- No repouso, todos os ossos têm rotação identidade e ficam nas posições de `OSSOS_DEF`. Isso permite definir cada peça da malha em coordenadas do mundo (ou locais do osso, somando a posição de repouso do osso) e usar `boneInverses` que são só translações.
- `modeloDe(tipo)` constrói uma vez, por tipo: a geometria fundida (posição, normal, cor, skinIndex, skinWeight; sem UV), as inversas dos ossos, as posições de repouso das partículas, as hastes, as direções de repouso das cadeias, os raios e os pesos dos músculos. Personagens do mesmo tipo dividem a geometria; cada um tem o próprio `Skeleton`.

## 2. Partículas e restrições

22 partículas (`PONTOS_DEF`), cada uma presa a um osso com um deslocamento local:
- **tronco rígido** (9): pelve, coluna, peito, pescoço, um ponto "frente" (dá profundidade e impede o tronco de dobrar para fora do plano), dois quadris e dois ombros. Todos os pares viram hastes, então o tronco é um bloco único.
- **membros**: joelhos, tornozelos, pontas dos pés, cotovelos, punhos, pontas das mãos, cabeça.

Restrições (`hastes`: `[a, b, mín, máx, rigidez]`):
- hastes de comprimento fixo ao longo dos ossos;
- **faixas**: limite de dobra (punho, pé), cabeça × ombros (a cabeça não gira 360°), joelho × peito (a coxa não atravessa a barriga), distância mínima entre joelhos e entre tornozelos.

Além das hastes:
- `dobradicas()`: usa o quadro de cada osso para empurrar o punho para a frente do braço e o tornozelo para trás da coxa, e mantém o pé apontando para a frente. Cada correção é limitada por passo (`MAXC`), porque correções grandes injetam energia.
- `colisaoTronco()`: empurra cotovelos, mãos, joelhos e pés para fora de uma cápsula entre pelve e pescoço.
- `chaoECaixas()`: chão por `alturaChao(x, z)` e caixas `{x0, x1, y1, z0, z1}`, resolvidas pelo eixo de menor penetração. Quem está em cima de uma caixa recebe atrito como se estivesse no chão.

## 3. Músculos e o "fantasma"

A cada quadro, `controlar(dt)`:
1. roda a IA (`b.ia`) e atualiza rumo, velocidade e raiz (posição do fantasma no chão);
2. monta a pose: parado → andar → correr, misturados pela velocidade (o ciclo fica mais rápido quando corre), mais sobreposições (ataque no braço direito, escudo no esquerdo, mira com arco);
3. `poseFantasma(pose)` aplica a pose aos ossos, posiciona o quadril em `chaoEm(raiz)` e lê onde cada partícula deveria estar (`alvos`).

Na integração, cada partícula é puxada para o alvo: `p.lerp(alvo, k · peso)`. A velocidade também é puxada para a velocidade do alvo (`kd`), o que amortece a mola e evita que o corpo oscile. Os pesos são maiores no tronco e menores nas mãos, então as extremidades balançam mais.

`k = (0.002 + 0.05 · (1 − moleza)²) · (PASSO · 120)`; o último fator mantém o comportamento parecido se mudar o passo.

## 4. De partículas para ossos

`quadros()` calcula a rotação no mundo:
- do tronco, por uma base ortonormal: X = quadril esquerdo − quadril direito, Y = pescoço − pelve (ortogonalizado), Z = X × Y;
- de cada cadeia (braço, antebraço, mão, coxa, perna, pé, cabeça), pela menor rotação que leva a direção de repouso (já girada pelo quadro do pai) até a direção atual. Isso não gera torção, o que basta para um boneco.

`aplicarOssos()` grava a pelve na posição e rotação do tronco, deixa `Spine`, `Chest`, `Neck` e os ombros em identidade (o tronco é rígido) e grava em cada osso de cadeia a rotação local `inverso(W_pai) · W_osso`.

## 5. Passo de física

`simular(dt)` acumula tempo e roda passos fixos de 1/90 s (no máximo 4 por quadro). Em cada passo, para cada corpo acordado:
1. `integrar`: Verlet com amortecimento de 0,4%, limite de velocidade (16 m/s), atrito estático quando parado no chão, atrito de 10% por passo quando encostado, gravidade e músculos;
2. 6 iterações: hastes; dobradiças e colisão do tronco nas iterações 2 e 5; chão e caixas em todas.

Corpos mortos que ficam abaixo de 0,08 m/s por 1 s passam a "dormir" e saem da física. `empurrar`, `explosao` e `cortar` acordam.

## 6. Estados e queda

- `ativo`: força cresce até 1 (ou fica em 0,1 enquanto `tonto > 0`).
- Queda: se o tronco inclina demais, o quadril chega perto do chão ou o peito se afasta mais de 0,36 m do alvo, por mais de 0,15 s → `caido` (força 0).
- `caido` por 2,2 s → `levantar()`: a raiz vai para onde a pelve está, o rumo vem da direção dos quadris, e a força sobe numa rampa de 1,5 s. O corpo é erguido como marionete.
- Sem perna (`perneta`): não levanta; morre em 2,6 s.
- `morto`: força 0 para sempre.
- `carencia`: segundos sem detectar queda (logo após nascer ou levantar). Para um atirador fixo, use um valor enorme.

## 7. Constantes que importam

| Constante | Valor | Por quê |
|---|---|---|
| `PASSO` | 1/90 s | bom equilíbrio entre estabilidade e custo no celular |
| `ITER` | 6 | menos deixa o tronco mole; mais custa caro |
| `MAXC` | 0,006·k m | maior injeta energia nas dobradiças |
| amortecimento lento | ×0,85 abaixo de 0,35 m/s | tira tremedeira residual |
| atrito estático | zera abaixo de 0,3 m/s no chão | corpos parados ficam parados |
| distância máx. fantasma × pelve | 0,45·k m | se o corpo trava, o alvo não foge |
