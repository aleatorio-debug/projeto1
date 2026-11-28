# Ferimentos por região (raso, médio, profundo)

Implementação de referência: `jogo/src/05_feridas.js` do projeto de origem. Funciona em cima do ragdoll ativo desta skill sem mudar a física: os efeitos atuam por **fraqueza dos músculos** (multiplicador por partícula), **dobradiças desligadas** (fratura) e **cortes** (`b.cortar`).

## Entrada única

```js
ferir(b, osso, ponto, dir, energia, golpe, fonte)
// golpe: 'corte' (espada, machado) | 'perfuracao' (flecha, lança) | 'impacto' (martelo, chute) | 'explosao'
```

1. **Região** (`zonaDe`): `Head` → cérebro; tronco pelo parâmetro t entre pelve e pescoço (t > 0,88 → pescoço) e pelo lado (atrás do eixo, usando a frente do tronco `W.T·(0,0,1)` → costas; frente alta → peito; frente baixa → abdômen); membros pelo nome do osso (braço, antebraço, mão, coxa, canela, pé).
2. **Armadura** (`protecao`): fator que multiplica a energia. Capacete 0,6 na cabeça; peitoral 0,62 (metal) ou 0,8 (couro) em peito e costas; ombreiras 0,72 no braço; braçadeiras e caneleiras 0,7. Martelo atravessa metade da proteção; explosão, 40%.
3. **Nível**: `e = energia · aleatório(0,75..1,25) · proteção`; `e < 0,55` raso, `< 1,35` médio, senão profundo. Metal com golpe raso desvia em 60% (faísca + som de metal, sem marca).
4. **Efeitos** (`aplicarEfeitos`), resumidos:

| Região | Médio | Profundo |
|---|---|---|
| cérebro | concussão (atordoa 1,6 s e afrouxa os músculos por 6 s); 25% perde um lado do corpo; flecha mata em 50% | morte; corte decapita em 40% |
| pescoço | 35% artéria (sangria forte); 15% paralisia total | corte decapita em 55%; senão garganta, sangria forte, 30% paralisia total |
| peito | sangra; 12% pulmão (mais lento) | coração (35%, ou 50% com perfuração) ou hemorragia e queda |
| abdômen | sangra | órgãos: sangra muito e cai |
| costas | 35% pernas paralisadas | pernas paralisadas (30% total) |
| membros | sangra; fratura (28%, ou 55% com impacto); nervo (25% com corte); artéria da coxa 15%; mão direita solta a arma | corte: amputa 55%, quase amputa 30%, osso cortado 15%; senão fratura exposta ou osso perfurado |

## Efeitos no corpo
- **Fratura**: `fraturas.add(osso)` desliga a dobradiça daquele cotovelo ou joelho (o membro dobra para o lado errado) e a fraqueza vai a 0,3 → perna quebrada deixa o personagem mais lento (`lentidao = 0,45`); braço direito quebrado reduz o golpe.
- **Nervo cortado / quase amputado**: fraqueza 0 no membro (fica pendurado e mole); braço direito → `semArma`; esquerdo → perde o escudo; coxa → `naoLevanta`.
- **Paralisia das pernas**: fraqueza 0 em joelhos, tornozelos e pés → cai e `naoLevanta` (fora de combate, ainda sangrando).
- **Perda de um lado (cérebro)**: fraqueza 0 no braço e na perna de um lado.
- **Paralisia total**: fraqueza 0 em tudo e conta como morte.
- **Sangramento**: `b.sangria` (vida por segundo) cai devagar; gotas saem das marcas que sangram; artéria espirra em pulsos a cada 0,42 s.

O integrador precisa multiplicar o peso do músculo pela fraqueza:
```js
const w = c.pesos[i] * (c.fraqueza ? c.fraqueza[i] : 1);
```

## Marcas na pele
- 4 `InstancedMesh` (arranhão, hematoma, corte, corte fundo), com atlas 2×2 desenhado em canvas e `polygonOffset` para não brigar com a pele.
- Posição: o ponto mais próximo no eixo do osso + normal até o ponto atingido, um pouco acima do raio. A marca fica presa ao osso (`local = inverso(osso.matrixWorld) · mundo`) e acompanha membros arrancados.
- Limite de ~60–100 marcas por tipo; a mais antiga é reaproveitada.

## Morte e "fora de combate"
- `morrer(b, fonte, cabeca, motivo)` e `incapacitar(b, fonte, motivo)`; os dois passam por `contarAbate` uma vez só (`b.contado`). Para contar ondas use "em combate" = vivo, não `naoLevanta` e não afundando.
- `curar(b, vida)` entre ondas: zera sangria e concussão, tira fraturas e devolve a força dos membros que ainda estão presos.

## Armas prontas na mão
- Kenney Mini Dungeon (espada, lança, escudos) e Survival Kit (machado, martelo), CC0. As cores da textura foram passadas para os vértices (`armas.json`, 60 KB), então a arma entra na mesma malha com skinning do personagem (continua 1 chamada de desenho).
- Encaixe: o eixo Y do modelo vira o "para a frente" da mão (`rotateX(π/2)`); gire mais 90° (`rotateZ`) para o fio da espada e do machado apontar para o lado do golpe (local −y); empunhadura na palma em (0; −0,07; 0).
- **Modelos estilizados são grossos**: escale o comprimento pelo tamanho desejado, mas afine a seção (`x` e `z` × 0,4–0,7). Sem isso, a espada vira um bloco.
- Escudo redondo: raio 0,31 e espessura × 0,45. Retangular: 0,62 m de altura.
