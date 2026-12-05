# ATENA: A IRA DOS DEUSES — contrato entre áreas

Jogo 3D (three.js r128, global `T` = THREE, cena global `cena`), um HTML único montado por
`atena/src/montar.sh` (concatena os arquivos dentro de um `<script>` só; nada de import/export).
Roda em celular em pé (retrato). Cada área só edita o próprio arquivo.

## 11_hud_corpo.js — HUD de dano corporal (dono: Designer de UI)
Expõe `const HUDCorpo = { montar, definir, piscar, efeitos, kits, reset, aoUsarKit }`.
- `HUDCorpo.montar(elPai)` cria a silhueta (frente e costas) dentro de `elPai` (um `<div>`).
- `HUDCorpo.definir(regiao, nivel)` nivel 0..4: 0 cinza (sem dano), 1 amarelo (leve), 2 laranja (moderado), 3 vermelho (grave), 4 escuro (inutilizado/decepado).
- `HUDCorpo.piscar(regiao)` brilho rápido na região acertada.
- `HUDCorpo.efeitos(lista)` mostra ícones ativos. Ids: `sangramento, fratura, lento, mira, folego, atordoado, furia, egide, cura, veneno`.
- `HUDCorpo.kits(n)` mostra quantos kits médicos; `HUDCorpo.aoUsarKit = fn` chamado ao tocar no kit.
- `HUDCorpo.reset()` volta tudo a 0.
Regiões (o mesmo id pinta frente e costas quando existir nas duas):
`cabeca, pescoco, ombroE, ombroD, bracoE, bracoD, antebracoE, antebracoD, maoE, maoD, peito, abdomen, costas, lombar, coxaE, coxaD, joelhoE, joelhoD, canelaE, canelaD, panturrilhaE, panturrilhaD, peE, peD`.

## 12_armas.js — armas e escudos procedurais (dono: Dev de Gameplay/Arte)
Expõe `const ARMAS_ATENA = { nome: { geo, ponta, ferir, golpe, peso, alcance, maos, nomeTela } }` e
`const ESCUDOS_ATENA = { nome: { geo, centro:[x,y,z], raio, nomeTela } }`.
Geometria no espaço da MÃO DIREITA (filho do osso): punho em (0,-0.07,0); a arma aponta para **+Z**;
lâmina fina em X, larga em Y. `ponta` = z da ponta; `ferir` = z onde começa a parte que fere.
`geo` é BufferGeometry com atributo `color` (cores nos vértices), sem `uv`, não indexada.

## 13_vfx.js — efeitos dos poderes de Atena (dono: Artista de VFX)
Expõe `const VFX = { atualizar(dt), raio, onda, brilho, rastro, aura, egide, circulo }`.
Posições são `T.Vector3`. Handles devolvidos têm `.parar()`.

## 10_atena.js — núcleo (dono: Gerente)
Modo ATENA, IA, gerador de golpes, cortes, armadura com brechas, poderes, chefe Minotauro, menu.
