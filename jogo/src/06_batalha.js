
// =====================================================================
//  MODO BATALHA: você é o herói, luta, comanda o exército e recruta com ouro
// =====================================================================
const MAX_ALIADOS = Infinity;   // sem limite de exército: só o ouro manda
const entrada = { x: 0, z: 0, teclas: {}, atacarDesde: -1 };
let tHudBatalha = 0;

function iniciarBatalha() {
  jogo.ouro = 60; jogo.ordem = 'seguir'; jogo.fase = 'intervalo'; jogo.tOnda = 2.5; jogo.alvoExecucao = null;
  if (jogo.arena) { iniciarArena(); }
  else {
    jogador = new Boneco('heroi', 0, 10, 0, 'jogador');
    jogador.carencia = 2;
    ['soldado', 'soldado', 'lanceiro', 'arqueiro'].forEach(t => recrutar(t, true));
  }
  entrada.x = entrada.z = 0; entrada.teclas = {}; entrada.atacarDesde = -1;
  marcarOrdem();
}
function aliadosVivos() { return BONECOS.filter(b => b.time === 'aliado' && emCombate(b)); }
function recrutar(tipo, gratis) {
  const D = TIPOS_BONECO[tipo];
  if (!gratis) {
    if (jogo.estado !== 'jogando' || jogo.ouro < D.custo || aliadosVivos().length >= MAX_ALIADOS) { som('madeira', 0.3); return null; }
    jogo.ouro -= D.custo;
  }
  const a = new Boneco(tipo, rnd(-3.5, 3.5), rnd(4.2, 6.2), 0, 'aliado');
  a.posto = a.raiz.clone(); a.tAtirar = rnd(0.5, 1.5);
  if (!gratis) som('chao', 0.8);
  atualizarHud();
  return a;
}
function darOrdem(o) {
  jogo.ordem = o;
  for (const a of aliadosVivos()) a.posto = a.raiz.clone();
  marcarOrdem();
  som('trombeta', 0.25);
}
function marcarOrdem() {
  document.querySelectorAll('[data-ordem]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.ordem === jogo.ordem)));
}
// lugar de cada aliado em volta do herói (fileiras atrás dele; arqueiros mais atrás)
function slotDe(b) {
  const i = b.slotIdx || 0, col = i % 4, fila = Math.floor(i / 4);
  return { x: (col - 1.5) * 1.5, z: -1.8 - fila * 1.5 - (b.D.arco ? 2 : 0) };
}

// ---------- IA dos dois exércitos ----------
function iaAliadoBatalha(b, dt) {
  b.noPortao = false;
  if (b.D.arco) {
    const alvo = maisPerto(b, 30, o => o.time === 'inimigo');
    if (alvo) { iaArqueiro(b, dt, alvo, 'a', 0.5); return; }
  } else {
    const raio = jogo.ordem === 'atacar' ? 90 : jogo.ordem === 'segurar' ? 5 : 8;
    const alvo = maisPerto(b, raio, o => o.time === 'inimigo');
    if (alvo) { iaCorpoACorpo(b, dt, alvo, alvo.raiz.x, alvo.raiz.z); return; }
  }
  let tx = b.raiz.x, tz = b.raiz.z;
  if (jogo.ordem === 'segurar' || !jogador || !jogador.vivo()) { tx = b.posto.x; tz = b.posto.z; }
  else { const s = slotDe(b); tx = jogador.raiz.x + s.x; tz = jogador.raiz.z + s.z; }
  iaCorpoACorpo(b, dt, null, tx, tz);
  if (Math.hypot(tx - b.raiz.x, tz - b.raiz.z) < 0.6) b.rumoAlvo = 0;
}
function iaInimigoBatalha(b, dt) {
  b.noPortao = false;
  if (b.D.arco) {
    const alvo = maisPerto(b, 36, o => o.time !== 'inimigo');
    if (alvo && alvo.raiz.distanceTo(b.raiz) < 24) { iaArqueiro(b, dt, alvo, 'i', 0.75); return; }
    iaCorpoACorpo(b, dt, null, alvo ? alvo.raiz.x : b.ofsX * 3, alvo ? alvo.raiz.z : 6);
    return;
  }
  const alvo = maisPerto(b, 45, o => o.time !== 'inimigo');
  if (alvo) iaCorpoACorpo(b, dt, alvo, alvo.raiz.x, alvo.raiz.z);
  else iaCorpoACorpo(b, dt, null, b.ofsX * 3, 6);
}

// ---------- Herói ----------
function alvoDoHeroi(b) {
  let melhor = null, nota = Infinity;
  _f.set(Math.sin(b.rumo), 0, Math.cos(b.rumo));
  for (const o of BONECOS) {
    if (o.time !== 'inimigo' || !o.vivo() || o.afundando) continue;
    _d.subVectors(o.raiz, b.raiz); _d.y = 0;
    const d = _d.length();
    if (d > 3) continue;
    const n = d - _d.dot(_f) / (d || 1) * 0.8;
    if (n < nota) { nota = n; melhor = o; }
  }
  return melhor;
}
function acharCaido(b) {
  let melhor = null, md = 2.1;
  for (const o of BONECOS) {
    if (o.time !== 'inimigo' || !o.vivo() || o.afundando || o.estado !== 'caido') continue;
    const d = o.pts[P.pelvis].distanceTo(b.pts[P.pelvis]);
    if (d < md) { md = d; melhor = o; }
  }
  return melhor;
}
function iaHeroi(b, dt) {
  const t = entrada.teclas;
  let ix = entrada.x + (t.a ? 1 : 0) - (t.d ? 1 : 0), iz = entrada.z + (t.w ? 1 : 0) - (t.s ? 1 : 0);
  if (primeiraPessoa) { const c = Math.cos(fpYaw), s = Math.sin(fpYaw), wx = ix * c + iz * s, wz = -ix * s + iz * c; ix = wx; iz = wz; }
  const mag = Math.min(1, Math.hypot(ix, iz));
  b.alvo = alvoDoHeroi(b);
  if (mag > 0.12) {
    b.rumoAlvo = Math.atan2(ix, iz);
    b.velAlvo = b.D.vel * mag * (b.ataqueF > 0 ? 0.45 : 1);
    b.acao = 'andar';
  } else {
    b.velAlvo = 0; b.acao = 'parado';
    if (primeiraPessoa) b.rumoAlvo = fpYaw;   // o corpo vira para onde você olha
    else if (b.alvo && (b.ataqueF > 0 || b.chuteF > 0)) b.rumoAlvo = Math.atan2(b.alvo.raiz.x - b.raiz.x, b.alvo.raiz.z - b.raiz.z);
  }
  atualizarAtaque(b, dt);
  atualizarChute(b, dt);
}
function heroiAtaca(pesado) {
  const h = jogador;
  if (!h || !emCombate(h) || h.estado !== 'ativo' || h.ataqueF > 0) return;
  if (h.semArma) { chutar(h); return; }
  if (primeiraPessoa) h.rumoAlvo = fpYaw;
  else if (h.alvo) h.rumoAlvo = Math.atan2(h.alvo.raiz.x - h.raiz.x, h.alvo.raiz.z - h.raiz.z);
  h.golpePesado = !!pesado;
  h.ataqueF = 0.001;
  som('vento', pesado ? 1 : 0.7);
}
function heroiChuta() { if (jogador && emCombate(jogador)) chutar(jogador); }
function heroiFinaliza() {
  const h = jogador, alvo = jogo.alvoExecucao;
  if (!h || !alvo || h.ataqueF > 0 || !emCombate(h)) return;
  h.rumoAlvo = Math.atan2(alvo.raiz.x - h.raiz.x, alvo.raiz.z - h.raiz.z);
  h.execucao = alvo; h.golpePesado = true; h.ataqueF = 0.001;
}
// golpe de finalização: sempre fatal, com câmera lenta
const _golpearBase = golpear;
golpear = function (b) {
  if (b.execucao) {
    const alvo = b.execucao; b.execucao = null;
    if (alvo.vivo() && !alvo.afundando) { finalizar(b, alvo); return; }
  }
  _golpearBase(b);
};
function finalizar(b, alvo) {
  const dir = new T.Vector3().subVectors(alvo.pts[P.chest], b.pts[P.chest]).setY(-0.3).normalize();
  jogo.lento = 0.9; tremor = Math.max(tremor, 0.25);
  if (b.M.golpeArma !== 'impacto' && alvo.anexado.has('Head') && Math.random() < 0.7) cortarMembro(alvo, 'Head', 'jogador');
  else {
    const p = alvo.anexado.has('Head') ? alvo.pts[P.head].clone() : alvo.pts[P.chest].clone();
    criarMarca(alvo, alvo.anexado.has('Head') ? 'Head' : 'Chest', p, 2, b.M.golpeArma === 'impacto');
    jatoSangue(p, dir, 20, 3.5); som('corte', 1);
  }
  empurrarCorpo(alvo, alvo.pts[P.chest], dir, 6);
  morrer(alvo, 'jogador', true, 'execução');
  jogo.pontos += 100;
  estalo('EXECUÇÃO!');
  atualizarHud();
}
function toqueBatalha() { heroiAtaca(false); }

// ---------- Ondas da batalha ----------
function sortearTipoBatalha() {
  const o = jogo.onda;
  const arq = BONECOS.filter(b => b.tipo === 'arqueiro' && b.time === 'inimigo' && b.vivo()).length;
  return sortear([['soldado', 1], ['lanceiro', 0.45], ['escudeiro', o >= 2 ? 0.45 : 0], ['arqueiro', o >= 2 && arq < 4 ? 0.35 : 0], ['bruto', o >= 3 ? 0.12 + 0.03 * o : 0]]);
}
function iniciarOndaBatalha() {
  jogo.onda++;
  jogo.restante = 4 + jogo.onda * 3;
  jogo.maxSimult = 5 + jogo.onda * 2;   // sem teto: cresce a cada onda
  jogo.tSpawn = 0.3; jogo.fase = 'combate';
  aviso('Onda ' + jogo.onda, jogo.onda === 1 ? 'Toque em Atacar, segure para o golpe pesado' : jogo.onda === 2 ? 'Escudeiros e arqueiros à vista' : jogo.onda === 3 ? 'Brutamontes no campo' : 'Recrute e dê ordens', 2400);
  som('trombeta', 0.8);
}
function fimOndaBatalha() {
  jogo.fase = 'intervalo'; jogo.tOnda = 6;
  jogo.ouro += 40 + 10 * jogo.onda;
  if (jogador && emCombate(jogador)) curar(jogador, 4);
  for (const a of aliadosVivos()) curar(a, 2);
  aviso('Onda ' + jogo.onda + ' vencida', 'Mais ouro · o curandeiro tratou os feridos', 2600);
  atualizarHud();
}
function atualizarBatalha(dt) {
  jogo.ouro += dt * 2.2;
  let i = 0;
  for (const a of BONECOS) if (a.time === 'aliado' && emCombate(a)) a.slotIdx = i++;
  if (jogo.arena) atualizarArena(dt);
  else if (jogo.fase === 'intervalo') { jogo.tOnda -= dt; if (jogo.tOnda <= 0) iniciarOndaBatalha(); }
  else {
    jogo.tSpawn -= dt;
    const vivos = inimigosEmCombate();
    if (jogo.restante > 0 && vivos < jogo.maxSimult && jogo.tSpawn <= 0) {
      gerarInimigo(sortearTipoBatalha(), rnd(-12, 12), rnd(42, 50));
      jogo.restante--; jogo.tSpawn = rnd(0.6, 1.4);
    }
    if (jogo.restante === 0 && vivos === 0) fimOndaBatalha();
  }
  jogo.alvoExecucao = jogador && emCombate(jogador) ? acharCaido(jogador) : null;
  // segurar o botão: aviso visual de golpe pesado carregado
  const carregando = entrada.atacarDesde >= 0 && (performance.now() - entrada.atacarDesde) > 350;
  btnAtacar.classList.toggle('carregado', carregando);
  tHudBatalha -= dt;
  if (tHudBatalha <= 0) { tHudBatalha = 0.2; atualizarHud(); }
}

// ---------- HUD da batalha ----------
const btnAtacar = $('btnAtacar'), btnChute = $('btnChute'), btnFinalizar = $('btnFinalizar');
const botoesRecruta = Array.from(document.querySelectorAll('[data-recruta]'));
function atualizarHudBatalha() {
  const h = jogador;
  const vida = h ? clamp(h.vida / h.D.vida, 0, 1) : 0;
  poe('portao', hud.portao, Math.round(vida * 100) + '%', 'width');
  hud.portao.style.background = vida < 0.35 ? 'var(--blood)' : 'var(--heal)';
  poe('rotBarra', $('rotBarra'), h && h.sangria > 0.02 ? 'Herói · sangrando' : 'Herói');
  poe('estado', $('estadoHeroi'), h ? Array.from(h.efeitos).slice(-3).join(' · ') : '');
  poe('ouro', $('txtOuro'), 'Ouro ' + Math.floor(jogo.ouro));
  const cheio = aliadosVivos().length >= MAX_ALIADOS;
  for (const b of botoesRecruta) b.disabled = cheio || jogo.ouro < TIPOS_BONECO[b.dataset.recruta].custo;
  btnFinalizar.hidden = !jogo.alvoExecucao;
  btnAtacar.disabled = !h || !emCombate(h);
}

// ---------- Controles ----------
const joy = $('joystick'), pino = $('joyPino');
let joyId = null;
function moverJoy(e) {
  const r = joy.getBoundingClientRect(), R = r.width / 2;
  let dx = e.clientX - (r.left + R), dy = e.clientY - (r.top + R);
  const d = Math.hypot(dx, dy);
  if (d > R) { dx *= R / d; dy *= R / d; }
  pino.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
  entrada.x = -dx / R; entrada.z = -dy / R;   // a câmera olha para +Z: direita da tela = −X
}
joy.addEventListener('pointerdown', e => { e.preventDefault(); iniciarAudio(); joyId = e.pointerId; joy.setPointerCapture(e.pointerId); moverJoy(e); });
joy.addEventListener('pointermove', e => { if (e.pointerId === joyId) moverJoy(e); });
const soltarJoy = e => { if (e.pointerId !== joyId) return; joyId = null; entrada.x = entrada.z = 0; pino.style.transform = ''; };
joy.addEventListener('pointerup', soltarJoy);
joy.addEventListener('pointercancel', soltarJoy);
btnAtacar.addEventListener('pointerdown', e => { e.preventDefault(); iniciarAudio(); entrada.atacarDesde = performance.now(); btnAtacar.setPointerCapture(e.pointerId); });
const soltarAtaque = () => {
  if (entrada.atacarDesde < 0) return;
  const segurou = performance.now() - entrada.atacarDesde;
  entrada.atacarDesde = -1;
  btnAtacar.classList.remove('carregado');
  heroiAtaca(segurou > 350);
};
btnAtacar.addEventListener('pointerup', soltarAtaque);
btnAtacar.addEventListener('pointercancel', () => { entrada.atacarDesde = -1; btnAtacar.classList.remove('carregado'); });
btnChute.addEventListener('click', () => { iniciarAudio(); heroiChuta(); });
btnFinalizar.addEventListener('click', () => { iniciarAudio(); heroiFinaliza(); });
botoesRecruta.forEach(b => b.addEventListener('click', () => { iniciarAudio(); recrutar(b.dataset.recruta, false); }));
document.querySelectorAll('[data-ordem]').forEach(b => b.addEventListener('click', () => { iniciarAudio(); darOrdem(b.dataset.ordem); }));
function teclaBatalha(e, baixo) {
  const k = e.key.toLowerCase(), t = entrada.teclas;
  const mov = { w: 'w', arrowup: 'w', s: 's', arrowdown: 's', a: 'a', arrowleft: 'a', d: 'd', arrowright: 'd' };
  if (mov[k]) { t[mov[k]] = baixo; e.preventDefault(); return true; }
  if (k === 'j' || k === ' ') {
    if (baixo && entrada.atacarDesde < 0 && !e.repeat) entrada.atacarDesde = performance.now();
    if (!baixo) soltarAtaque();
    e.preventDefault(); return true;
  }
  if (!baixo) return false;
  if (k === 'k') { heroiChuta(); return true; }
  if (k === 'l' || k === 'e') { heroiFinaliza(); return true; }
  const recr = { '1': 'soldado', '2': 'lanceiro', '3': 'escudeiro', '4': 'arqueiro', '5': 'bruto' }[k];
  if (recr) { recrutar(recr, false); return true; }
  const ord = { z: 'seguir', x: 'segurar', c: 'atacar' }[k];
  if (ord) { darOrdem(ord); return true; }
  return false;
}

// ---------- Câmera que segue o herói ----------
const camB = new T.Vector3(0, 12, -2), olharB = new T.Vector3(0, 0, 14), _cA = new T.Vector3(), _cP = new T.Vector3();
let camIniciada = false;
function cameraBatalha(dt) {
  const p = jogador.pts[P.pelvis], retrato = camera.aspect < 0.85;
  const chao = chaoEm(p.x, p.z);
  _cA.set(p.x, chao + 0.7, p.z + (retrato ? 3.2 : 4.2));
  _cP.set(p.x * 0.85, chao + (retrato ? 10.5 : 7.6), p.z - (retrato ? 8.8 : 8.2));
  if (!camIniciada || jogo.estado === 'menu') { camB.copy(_cP); olharB.copy(_cA); camIniciada = true; }
  const k = 1 - Math.exp(-dt * 4.5);
  camB.lerp(_cP, k); olharB.lerp(_cA, k);
  camera.position.copy(camB);
  camera.lookAt(olharB);
}
