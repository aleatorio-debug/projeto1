# Como escrever poses e movimentos

## Formato

```js
const meuMovimento = {
  dur: 1.2,          // segundos
  loop: true,        // repete?
  noAr: [0.3, 0.8],  // opcional: intervalo em que o corpo está no ar (pulo)
  fn: t => ({        // t vai de 0 a dur
    LeftArm: [rx, ry, rz],
    _quadril: [dx, dy, dz]
  })
};
```

Rotações em radianos, no referencial do personagem em repouso (olhando para +Z, esquerda em +X, braços para baixo):

| osso | x positivo | y positivo | z positivo |
|---|---|---|---|
| `UpLeg` | coxa para trás (negativo = para a frente) | gira a perna | abre/fecha |
| `Leg` | dobra o joelho (sempre positivo) | — | — |
| `Foot` | ponta do pé para baixo | — | — |
| `Arm` | braço para trás (negativo = levanta para a frente) | gira | esquerdo abre / direito fecha |
| `ForeArm` | negativo dobra o cotovelo | — | dobra de lado |
| `Spine`, `Chest` | inclina para a frente | gira o tronco | inclina de lado |
| `Head`, `Neck` | olha para baixo | vira a cabeça | inclina |

Lado direito espelhado: troque o sinal de `y` e `z`.

## Receitas

- **Abaixar sem tirar o pé do chão**: `A.pernas(p, baixa)` preenche quadril, joelho e tornozelo das duas pernas e o `_quadril` deve descer o mesmo: `p._quadril = [0, -baixa, 0]`.
- **Quadros-chave**: `const k = A.chaves([{ t: 0, b: 0, br: 0 }, { t: 0.5, b: 0.3, br: -1.5 }, { t: 1, b: 0, br: 0 }], t);` e use `k.b`, `k.br`. Todos os quadros precisam ter as mesmas chaves.
- **Ciclos** (andar, correr): use `Math.sin(TAU * t / dur)` com fase oposta para cada lado.
- **Começar e terminar suave**: multiplique por `A.suave(0, 0.3, t) * (1 - A.suave(dur - 0.3, dur, t))`.
- **Misturar** com a locomoção: `A.misturar(locomocao, movimento, peso)` com `peso` subindo de 0 a 1 em ~0,3 s.

## Exemplo: chutar

```js
A.POSES.chutar = { dur: 0.9, loop: false, fn: t => {
  const k = A.chaves([
    { t: 0, c: 0, j: 0, br: 0 },
    { t: 0.3, c: 0.5, j: 1.4, br: 0.4 },    // recolhe a perna (coxa para trás, joelho dobrado)
    { t: 0.5, c: -1.4, j: 0.1, br: -0.6 },  // chuta (coxa para a frente, perna esticada)
    { t: 0.9, c: 0, j: 0, br: 0 }
  ], t);
  return { RightUpLeg: [k.c, 0, 0], RightLeg: [k.j, 0, 0], LeftArm: [k.br, 0, 0.2], RightArm: [-k.br, 0, -0.2], Spine: [-0.1, 0, 0] };
} };
```

`pesNoTerreno` continua segurando a perna de apoio no chão durante o chute.
