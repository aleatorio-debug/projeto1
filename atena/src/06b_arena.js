
// =====================================================================
//  MODO ARENA (v4): o gladiador sozinho contra uma horda sem fim.
//  Sem limite de inimigos: eles saem dos 4 portões cada vez mais rápido.
// =====================================================================
function iniciarArena() {
  jogo.tArena = 0; jogo.tSpawn = 2.2; jogo.onda = 0; jogo.fase = 'combate'; jogo.ouro = 0;
  jogador = new Boneco('heroi', ARENA.x, ARENA.z - 3, 0, 'jogador');
  jogador.carencia = 2;
  aviso('Arena', 'A horda não para. Cada abate devolve um pouco de vida.', 2600);
  som('trombeta', 0.9);
}
function sortearTipoArena() {
  const n = jogo.onda;
  return sortear([['soldado', 1], ['lanceiro', 0.5], ['escudeiro', n >= 2 ? 0.5 : 0.1], ['arqueiro', n >= 3 ? 0.18 : 0], ['bruto', n >= 3 ? 0.08 + 0.025 * n : 0]]);
}
function gerarNaArena() {
  const i = escolha(PORTOES_ARENA), a = i * TAU / 32 + rnd(-0.06, 0.06), r = ARENA.rJogo - 0.6;
  const x = ARENA.x + Math.sin(a) * r, z = ARENA.z + Math.cos(a) * r;
  const b = gerarInimigo(sortearTipoArena(), x, z);
  b.vida *= 0.75;   // a horda é numerosa, mas cada um cai mais rápido
  b.rumo = b.rumoAlvo = Math.atan2(ARENA.x - x, ARENA.z - z);
  for (let k = 0; k < 4; k++) poeira(_d.set(x + rnd(-0.6, 0.6), 0, z + rnd(-0.6, 0.6)), 2);
  return b;
}
function atualizarArena(dt) {
  jogo.tArena += dt;
  const nivel = 1 + Math.floor(jogo.tArena / 30);
  if (nivel > jogo.onda) {
    jogo.onda = nivel;
    if (nivel > 1) { if (jogador && emCombate(jogador)) curar(jogador, 2); aviso('Nível ' + nivel, nivel === 3 ? 'Brutamontes e arqueiros na arena' : 'A horda ficou maior', 2000); som('trombeta', 0.6); }
    atualizarHud();
  }
  if (jogo.pvp) return;   // duelo online: só os jogadores
  jogo.tSpawn -= dt;
  if (jogo.tSpawn <= 0) {
    const quantos = 1 + Math.floor((nivel - 1) / 2);
    for (let k = 0; k < quantos; k++) gerarNaArena();
    jogo.tSpawn = Math.max(0.5, 3.4 - jogo.tArena * 0.02) * rnd(0.75, 1.25);
  }
}
// ninguém atravessa o muro redondo (só mexe na posição: a velocidade para fora some)
function conterNaArena() {
  const R = ARENA.rJogo, cx = ARENA.x, cz = ARENA.z;
  const conter = v => { const dx = v.x - cx, dz = v.z - cz, d2 = dx * dx + dz * dz; if (d2 > R * R && v.y < 4.2) { const f = R / Math.sqrt(d2); v.x = cx + dx * f; v.z = cz + dz * f; } };
  for (const b of BONECOS) {
    if (b.afundando) continue;
    conter(b.raiz);
    if (!b.dorme) for (let i = 0; i < NP; i++) if (!b.fora[i]) conter(b.pts[i]);
  }
  for (const pd of PEDACOS) if (!pd.dorme) for (const v of pd.pts) conter(v);
}
