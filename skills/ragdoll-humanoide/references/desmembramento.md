# Desmembramento

## Como `b.cortar(nome)` funciona

Ossos que podem ser cortados (`CORTAVEIS`): `Head`, `Left/Right` + `Arm`, `ForeArm`, `Hand`, `UpLeg`, `Leg`, `Foot`. Cortar `LeftArm` leva junto antebraço e mão; cortar `LeftForeArm` deixa o braço no corpo.

Passos:
1. Acha a cadeia do osso (`[osso, pai, a, c, raio]`). `a` é a partícula do início do osso (fica no corpo, vira o "coto"); `c` em diante vão para o pedaço.
2. Junta o osso e os descendentes ainda presos, e as partículas cujo osso dono está nesse conjunto, menos `a`.
3. Cria um `Pedaco` com uma **cópia** de `a` (a ponta cortada) mais as partículas que saíram (os mesmos objetos `Vector3`, então flechas e efeitos que apontavam para elas continuam valendo).
4. O pedaço herda as hastes internas e ganha uma haste da cópia até `c`.
5. O corpo marca as partículas como `fora`, apaga as hastes que tocavam nelas e as cadeias dos ossos que saíram, e tira os ossos de `anexadosLista`, para que a pose nunca mais os toque.
6. `cena.attach(osso)` muda o pai do osso para a cena, mantendo a posição no mundo. Como a `SkinnedMesh` usa `matrixWorld` dos ossos, o membro solto continua sendo desenhado pela malha do personagem, sem malha nova.
7. O pedaço gira os ossos a cada quadro pela menor rotação entre a direção antiga e a nova (sem torção).

Efeitos no personagem:
- perna cortada (`UpLeg` ou `Leg`) → `perneta`: cai, não levanta e morre em 2,6 s;
- braço direito cortado → `semArma` (a arma vai junto com a mão);
- braço esquerdo cortado → perde o escudo (e o arco, se for arqueiro);
- cabeça → chame `b.morrer()`.

Para sumir com um pedaço: `pd.esconder()` escala o osso para ~0 (a malha com skinning some junto) e o tira da lista.

## Ligando dano por parte do corpo (padrão do jogo de origem)

```js
function ferir(b, osso, dano, golpe) {
  if (osso === 'Head') {                      // cabeça: morte na hora
    if (Math.random() < 0.4) b.cortar('Head');
    b.morrer(); return;
  }
  if (['Hips', 'Spine', 'Chest'].includes(osso)) b.vida -= dano;
  else if (R.CORTAVEIS.has(osso)) {            // membro: acumula, às vezes arranca
    b.danoOsso[osso] = (b.danoOsso[osso] || 0) + dano;
    if (b.danoOsso[osso] >= 1.6 || Math.random() < 0.5) b.cortar(osso);
    b.vida -= dano * 0.55;
  }
  if (b.vida <= 0) b.morrer(); else b.tonto = Math.max(b.tonto, 0.22);
}
```

Chances usadas e que ficaram divertidas: flecha arranca membro em 50%, espada em 45%, explosão em 70% (para cada membro a até 2,6 m). Cabeça: decapita em 38% (flecha), 45% (espada) ou 75% (explosão).

## Sangue barato

- Um `THREE.Points` com ~700 partículas reaproveitadas em anel, `PointsMaterial` com uma textura de bolinha feita em canvas e `alphaTest`. Quando a gota toca o chão ela gruda e vira mancha por alguns segundos.
- Esguicho: guarde a referência da partícula do coto (`b.pts[a]`) e da ponta do pedaço (`pd.pts[0]`) e emita 1 ou 2 gotas por quadro por ~1,2 s. Como são referências, o jato acompanha o corpo.

## Flechas que grudam

No acerto, converta a matriz da flecha para o espaço do osso atingido (`local = inverso(osso.matrixWorld) · mundo`) e, a cada quadro, `mundo = osso.matrixWorld · local`. Flechas grudadas num membro arrancado vão junto com ele; se o pedaço for escondido, somem junto.
