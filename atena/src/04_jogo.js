
// =====================================================================
//  JOGO: controle dos corpos, golpes, IA dos dois modos, modo Muralha,
//  sombras, HUD, câmera e laço principal
// =====================================================================
let jogador = null;   // arqueiro (Muralha) ou herói (Batalha)
const POSTOS = [new T.Vector3(-2.3, 0, 10.7), new T.Vector3(2.3, 0, 10.7), new T.Vector3(0, 0, 11.7)];
const ehInimigoDe = b => jogo.pvp ? (o => o.time !== b.time) : b.time === 'inimigo' ? (o => o.time !== 'inimigo') : (o => o.time === 'inimigo');
const emCombate = o => o.vivo() && !o.naoLevanta && !o.afundando;

Boneco.prototype.levantar = function () {
  if (this.raizFixa) this.raiz.set(this.raizFixa.x, 0, this.raizFixa.z);
  else this.raiz.set(this.pts[P.pelvis].x, 0, this.pts[P.pelvis].z);
  _x.subVectors(this.pts[P.hipL], this.pts[P.hipR]);
  this.rumo = this.rumoAlvo = Math.atan2(-_x.z, _x.x);
  this.estado = 'levantando'; this.tEstado = 0; this.vel = 0;
};

// ---------- Poses extras: estocada de lança, golpe pesado, chute ----------
function poseEstocada(f) {
  const k = chaves([
    { t: 0, ax: -0.9, fx: -1.5, cy: -0.25, sx: 0 },
    { t: 0.4, ax: -0.75, fx: -1.9, cy: -0.4, sx: -0.05 },
    { t: 0.55, ax: -1.45, fx: -0.1, cy: 0.3, sx: 0.22 },
    { t: 0.75, ax: -1.3, fx: -0.3, cy: 0.2, sx: 0.12 },
    { t: 1, ax: -0.9, fx: -1.5, cy: -0.25, sx: 0 }
  ], f);
  return { RightArm: [k.ax, 0, 0.1], RightForeArm: [k.fx, 0, 0], Chest: [0, k.cy, 0], Spine: [k.sx, 0, 0] };
}
function poseGolpePesado(f) {
  const k = chaves([
    { t: 0, ax: -0.6, az: -0.1, fx: -0.6, cy: 0, sx: 0 },
    { t: 0.45, ax: -3.1, az: -0.25, fx: -1.5, cy: -0.5, sx: -0.28 },
    { t: 0.58, ax: -0.25, az: 0.35, fx: -0.05, cy: 0.5, sx: 0.5 },
    { t: 0.8, ax: -0.3, az: 0.15, fx: -0.3, cy: 0.3, sx: 0.35 },
    { t: 1, ax: -0.6, az: -0.1, fx: -0.6, cy: 0, sx: 0 }
  ], f);
  return { RightArm: [k.ax, 0, k.az], RightForeArm: [k.fx, 0, 0], Chest: [0, k.cy, 0], Spine: [k.sx, 0, 0] };
}
const PERNA_D = ['RightUpLeg', 'RightLeg', 'RightFoot', 'Spine'];
function poseChute(f) {
  const k = chaves([
    { t: 0, c: 0, j: 0.1, s: 0 }, { t: 0.3, c: -0.9, j: 1.5, s: -0.1 },
    { t: 0.45, c: -1.45, j: 0.05, s: -0.28 }, { t: 0.7, c: -0.5, j: 0.8, s: -0.1 }, { t: 1, c: 0, j: 0.1, s: 0 }
  ], f);
  return { RightUpLeg: [k.c, 0, 0], RightLeg: [k.j, 0, 0], RightFoot: [-0.3, 0, 0], Spine: [k.s, 0, 0] };
}

// ---------- Animação extra (v4): avanço no golpe, braço que contrabalança, reação ao golpe, guarda ----------
const POSE_GUARDA = { RightArm: [-0.95, 0, -0.28], RightForeArm: [-1.25, 0, 0], RightHand: [0.2, 0, 0] };
const BRACO_ARMA = ['RightArm', 'RightForeArm', 'RightHand'];
const _rf = new T.Vector3(), _rl = new T.Vector3();
// guarda a direção do golpe no quadro do corpo (frente/lado) para a pose de reação
function reagir(b, dir, forca) {
  if (!b.vivo() || b.raizFixa) return;
  _rf.set(Math.sin(b.rumo), 0, Math.cos(b.rumo)); _rl.set(Math.cos(b.rumo), 0, -Math.sin(b.rumo));
  b.reacaoF = clamp(dir.x * _rf.x + dir.z * _rf.z, -1, 1);
  b.reacaoL = clamp(dir.x * _rl.x + dir.z * _rl.z, -1, 1);
  b.reacaoMax = Math.min(0.75, Math.max(b.reacaoT > 0 ? b.reacaoMax : 0, forca));
  b.reacaoT = 0.38;
}
function somar(pose, nome, dx, dy, dz) { const a = pose[nome] || ZERO3; pose[nome] = [a[0] + dx, a[1] + dy, a[2] + dz]; }
function posturaExtra(b, pose, dt) {
  pose = Object.assign({}, pose);
  // golpe: o corpo avança na hora do impacto e o braço livre vai para trás
  if (b.ataqueF > 0) {
    const f = b.ataqueF, w = suave(0.25, 0.5, f) * (1 - suave(0.62, 1, f)), prep = suave(0, 0.35, f) * (1 - suave(0.38, 0.55, f));
    const q = pose._quadril || ZERO3, forte = b.golpePesado ? 1.7 : b.tipo === 'bruto' ? 1.4 : 1;
    pose._quadril = [q[0], q[1] - 0.05 * w * forte, q[2] + (0.14 * w - 0.05 * prep) * forte * b.k];
    somar(pose, 'Head', -0.15 * w, 0, 0);
    if (!b.temEscudo && !b.D.arco) { somar(pose, 'LeftArm', 0.75 * w - 0.35 * prep, 0, 0.25 * w); somar(pose, 'LeftForeArm', -0.5 * w, 0, 0); }
  }
  // reação: o tronco dobra para longe do golpe, cabeça chicoteia, braços abrem
  if (b.reacaoT > 0) {
    const w = Math.pow(b.reacaoT / 0.38, 1.5) * b.reacaoMax;
    somar(pose, 'Spine', 0.55 * w * b.reacaoF, 0, -0.35 * w * b.reacaoL);
    somar(pose, 'Chest', 0.35 * w * b.reacaoF, 0.25 * w * b.reacaoL, -0.25 * w * b.reacaoL);
    somar(pose, 'Head', 0.7 * w * b.reacaoF, 0, -0.4 * w * b.reacaoL);
    somar(pose, 'LeftArm', 0, 0, 0.7 * w); somar(pose, 'RightArm', 0, 0, -0.7 * w);
  }
  // guarda: arma levantada quando o inimigo está perto e não está golpeando
  const perto = b.alvo && b.alvo.vivo() && !b.D.arco && !b.semArma && b.ataqueF <= 0 && b.chuteF <= 0 && b.vel < 1.8 && b.alvo.raiz.distanceTo(b.raiz) < 3.6 * b.k;
  b.guarda = mix(b.guarda || 0, perto ? 1 : 0, Math.min(1, dt * 6));
  if (b.guarda > 0.02 && b.ataqueF <= 0) { pose = misturar(pose, POSE_GUARDA, b.guarda * 0.8, BRACO_ARMA); somar(pose, 'Spine', 0.1 * b.guarda, 0, 0); }
  return pose;
}

const IA = {};
Boneco.prototype.controlar = function (dt) {
  this.tempo += dt; this.tEstado += dt; this.carencia = Math.max(0, this.carencia - dt);
  if (this.net) estadoRede(this, dt);   // online: corpos que o anfitrião comanda
  if (this.estado === 'morto') { this.forca = 0; return; }
  if (this.estado === 'caido') {
    this.forca = 0;
    if (this.naoLevanta) {
      if (this.ehHeroi && this.tAdrenalina > 0) { this.tAdrenalina -= dt; if (this.tAdrenalina <= 0) recuperarHeroi(this); return; }
      if (this.tEstado > 35) morrer(this, this.ultimaFonte, false, 'sangrou');
      return;
    }
    if (this.tEstado > (this.tLevantar || 2.2) && !this.net) this.levantar();
  } else if (this.estado === 'levantando') {
    this.forca = suave(0.1, 1.3, this.tEstado);
    if (this.tEstado > 1.5) { this.estado = 'ativo'; this.carencia = 0.8; this.forca = 1; }
  } else {
    this.tonto = Math.max(0, this.tonto - dt);
    this.forca = this.tonto > 0 ? (this.firmeza ? (this.tonto > 1.2 ? 0.3 : 0.7) : 0.1) : Math.min(1, this.forca + dt * 2.5);
    if (!this.congelado) (this.iaPropria || IA[this.time])(this, dt);
    this.velAlvo *= this.lentidao;
    this.rumo += clamp(angDif(this.rumo, this.rumoAlvo), -2.8 * dt, 2.8 * dt);
    this.vel += clamp(this.velAlvo - this.vel, -5 * dt, 5 * dt);
    this.raiz.x += Math.sin(this.rumo) * this.vel * dt;
    this.raiz.z += Math.cos(this.rumo) * this.vel * dt;
    if (this.lateral || this.empurraoX) {   // passo de lado / esquiva (ATENA)
      this.latVel = mix(this.latVel || 0, this.lateral || 0, Math.min(1, dt * 8));
      this.raiz.x += Math.cos(this.rumo) * this.latVel * dt + (this.empurraoX || 0) * dt;
      this.raiz.z += -Math.sin(this.rumo) * this.latVel * dt + (this.empurraoZ || 0) * dt;
      this.empurraoX = (this.empurraoX || 0) * Math.exp(-dt * 7); this.empurraoZ = (this.empurraoZ || 0) * Math.exp(-dt * 7);
      if (Math.abs(this.empurraoX) + Math.abs(this.empurraoZ) < 0.05) this.empurraoX = this.empurraoZ = 0;
    }
    const pel = this.pts[P.pelvis];
    _d.set(pel.x - this.raiz.x, 0, pel.z - this.raiz.z);
    const sep = _d.length(), lim = 0.45 * this.k;
    if (sep > lim) this.raiz.addScaledVector(_d, (sep - lim) / sep);
    if (this.raizFixa) this.raiz.set(this.raizFixa.x, 0, this.raizFixa.z);
    this.velVec.set(Math.sin(this.rumo) * this.vel, 0, Math.cos(this.rumo) * this.vel);
    _tu.set(0, 1, 0).applyQuaternion(this.W.T);
    const altQ = pel.y - chaoEm(pel.x, pel.z);
    const desvio = this.pts[P.chest].distanceTo(this.alvos[P.chest]);
    const fz = this.firmeza || 1;
    if (this.carencia <= 0 && (_tu.y < 0.45 / fz || altQ < 0.42 * this.k / fz || desvio > 0.36 * this.k * fz)) this.tQueda += dt; else this.tQueda = 0;
    if (this.tQueda > 0.15 * fz) { this.estado = 'caido'; this.tEstado = 0; this.forca = 0; this.vel = 0; this.ataqueF = 0; this.chuteF = 0; poeira(this.pts[P.pelvis], 5); som('chao', 0.5); }
  }
  if (this.estado === 'caido') return;
  const vMov = Math.max(Math.abs(this.vel), Math.abs(this.latVel || 0) * 0.9);
  const w1 = suave(1.5, 3.0, vMov), w0 = Math.min(1, vMov / 1.4);
  this.fase = (this.fase + dt / mix(1.05, 0.64, w1)) % 1;
  let pose = misturar(POSE.parado(this.tempo), misturar(POSE.andar(this.fase), POSE.correr(this.fase), w1), w0);
  if (this.acao === 'atacar' || this.ataqueF > 0) {
    const pg = this.golpeAtual ? poseGolpeDirecional(this, this.ataqueF) : this.golpePesado ? poseGolpePesado(this.ataqueF) : this.M.arma === 'lanca' ? poseEstocada(this.ataqueF) : poseAtaque(this.ataqueF);
    pose = misturar(pose, pg, 1, BRACO_D);
  }
  if (this.chuteF > 0) pose = misturar(pose, poseChute(this.chuteF), 1, PERNA_D);
  if (this.temEscudo) pose = misturar(pose, POSE_ESCUDO, 1, BRACO_E);
  if (this.D.arco && this.acao === 'mirar') pose = misturar(pose, poseMirar(this.inclMira, this.puxada), 1, BRACOS_ARCO);
  if (!this.raizFixa) pose = posturaExtra(this, pose, dt);
  if (jogo.atena) pose = posturaAtena(this, pose, dt);
  this.poseFantasma(pose);
};

// ---------- Golpes ----------
function atualizarAtaque(b, dt) {
  if (b.acao !== 'atacar' && b.ataqueF <= 0) return;
  const f0 = b.ataqueF, cad = b.golpePesado ? b.D.cadencia * 1.7 : b.D.cadencia;
  b.ataqueF += dt / cad;
  if (b.anexado.has('RightHand') && dt > 0) {
    const mao = b.ossos.RightHand;
    _pd.set(0, -0.07 * b.k, b.M.pontaArma || 0.9 * b.k).applyMatrix4(mao.matrixWorld);
    if (!b.pontaAnt) b.pontaAnt = _pd.clone();
    const v = b.pontaAnt.distanceTo(_pd) / dt;
    b.velPonta = f0 <= 0.002 ? 0 : mix(b.velPonta || 0, v, 0.5);
    b.pontaAnt.copy(_pd);
  }
  const momento = b.golpePesado ? 0.56 : b.M.arma === 'lanca' ? 0.53 : 0.5;
  if (f0 < momento && b.ataqueF >= momento) golpear(b);
  if (b.ataqueF >= 1) { b.ataqueF = 0; b.golpePesado = false; }
}
const _pc = new T.Vector3(), _pd = new T.Vector3();
function fonteDe(b) { return b.time === 'inimigo' ? 'inimigo' : b.ehHeroi ? 'jogador' : 'aliado'; }
function golpear(b) {
  if (b.semArma) return;
  if (b.noPortao) { danoPortao(b.D.dano, b); return; }
  const k = b.k, M = b.M, pesado = !!b.golpePesado, bruto = b.tipo === 'bruto';
  // dano pelo impulso: quanto mais rápida a ponta da arma e o corpo, mais fundo o corte
  const impulso = clamp(0.6 + (b.velPonta || 0) / 9 + b.vel * 0.08, 0.75, b.ehHeroi ? 1.75 : 1.3);
  const energia = (b.D.golpe || 1) * b.golpeMult * (pesado ? 1.9 : 1) * impulso * (b.ehHeroi && jogo.arena ? 1.2 : 1);
  const golpe = M.golpeArma || 'corte';
  const mao = b.ossos.RightHand;
  _pc.set(0, -0.07 * k, M.ferirArma || 0.15 * k).applyMatrix4(mao.matrixWorld);
  _pd.set(0, -0.07 * k, M.pontaArma || 0.9 * k).applyMatrix4(mao.matrixWorld);
  const inimigo = ehInimigoDe(b);
  const candidatos = [];
  if (b.alvo && b.alvo.vivo() && !b.alvo.afundando) candidatos.push(b.alvo);
  if (pesado || bruto || b.ehHeroi) for (const o of BONECOS) {
    if (o === b || !inimigo(o) || o.afundando || candidatos.includes(o)) continue;
    if (o.pts[P.pelvis].distanceTo(b.pts[P.pelvis]) < 2.4 * k) candidatos.push(o);
  }
  const maxAcertos = pesado ? 4 : bruto ? 3 : 1;
  let acertos = 0;
  for (const alvo of candidatos) {
    if (acertos >= maxAcertos) break;
    ACERTO.s = 2; ACERTO.corpo = null; ACERTO.osso = null; ACERTO.escudo = false;
    testarBoneco(alvo, _pc, _pd, 0.08);
    let osso = ACERTO.corpo === alvo ? ACERTO.osso : null, ponto = null;
    if (osso) ponto = new T.Vector3().lerpVectors(_pc, _pd, ACERTO.s);
    else if (alvo === b.alvo && b.pts[P.chest].distanceTo(alvo.pts[P.chest]) < (M.arma === 'lanca' ? 1.9 : 1.35) * k && Math.random() < 0.65) {
      const opcoes = ['Chest', 'Spine', 'Head', 'LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm', 'LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg'].filter(n => alvo.anexado.has(n));
      osso = escolha(opcoes);
      const c = alvo.cadeias.find(c => c[0] === osso);
      ponto = osso === 'Head' ? alvo.pts[P.head].clone() : c ? new T.Vector3().lerpVectors(alvo.pts[c[2]], alvo.pts[c[3]], 0.5) : alvo.pts[P.chest].clone();
      ACERTO.escudo = false;
    }
    if (!osso) continue;
    acertos++;
    const dir = new T.Vector3().subVectors(alvo.pts[P.chest], b.pts[P.chest]).setY(0.15).normalize();
    if (ACERTO.escudo && ACERTO.corpo === alvo) {
      som('madeira', 0.9);
      if (pesado || bruto) { alvo.tonto = Math.max(alvo.tonto, 1.2); empurrarCorpo(alvo, ponto, dir, 9); tremor = Math.max(tremor, 0.12); }
      else empurrarCorpo(alvo, ponto, dir, 2.5);
      continue;
    }
    som('metal', 0.5);
    empurrarCorpo(alvo, ponto, dir, (pesado ? 13 : bruto ? 11 : 5.5) * Math.min(1.3, impulso));
    if (pesado || bruto) { alvo.tonto = Math.max(alvo.tonto, 0.8); tremor = Math.max(tremor, b.ehHeroi || jogo.modo === 'muralha' ? 0.18 : 0.06); }
    ferir(alvo, osso, ponto, dir, energia, golpe, fonteDe(b));
  }
  // a pancada do brutamontes derruba quem está em volta da arma
  if (bruto) for (const o of BONECOS) {
    if (o === b || !inimigo(o) || o.afundando || o.estado === 'morto') continue;
    const d = o.pts[P.pelvis].distanceTo(_pd);
    if (d < 1.8) { _d.subVectors(o.pts[P.chest], _pd).setY(0.4).normalize(); empurrarCorpo(o, o.pts[P.chest], _d, 6 * (1 - d / 1.8) + 2); o.tonto = Math.max(o.tonto, 0.6); }
  }
  if (pesado && acertos > 0 && b.ehHeroi) jogo.lento = Math.max(jogo.lento, 0.2);
}
function chutar(b) { if (b.chuteF <= 0 && b.estado === 'ativo') { b.chuteF = 0.001; som('chao', 0.6); } }
function atualizarChute(b, dt) {
  if (!(b.chuteF > 0)) return;
  const f0 = b.chuteF;
  b.chuteF += dt / 0.65;
  if (f0 < 0.45 && b.chuteF >= 0.45) {
    _f.set(Math.sin(b.rumo), 0, Math.cos(b.rumo));
    let alvo = null, md = 1.6 * b.k;
    const inimigo = ehInimigoDe(b);
    for (const o of BONECOS) {
      if (!inimigo(o) || o.afundando || o.estado === 'morto') continue;
      _d.subVectors(o.pts[P.pelvis], b.pts[P.pelvis]); _d.y = 0;
      const dist = _d.length();
      if (dist < md && _d.dot(_f) > dist * 0.4) { md = dist; alvo = o; }
    }
    if (alvo) {
      const dir = _f.clone().setY(0.3).normalize();
      for (const n of ['chest', 'spine', 'pelvis', 'frente']) alvo.ant[P[n]].addScaledVector(dir, -11 * PASSO);
      alvo.tonto = Math.max(alvo.tonto, 1.4); alvo.carencia = 0;
      ferir(alvo, 'Spine', alvo.pts[P.spine].clone(), dir, 0.7, 'impacto', fonteDe(b));
      som('carne', 1); tremor = Math.max(tremor, 0.1);
    }
  }
  if (b.chuteF >= 1) b.chuteF = 0;
}
let portaoBalanco = 0;
function danoPortao(d, b) {
  if (jogo.estado !== 'jogando' || jogo.modo !== 'muralha') return;
  jogo.portao = Math.max(0, jogo.portao - d);
  som('madeira', 0.9);
  tremor = Math.max(tremor, d > 6 ? 0.25 : 0.08);
  portaoBalanco = 0.35;
  const px = b ? b.raiz.x : 0;
  for (let i = 0; i < 6; i++) fogo.emitir(clamp(px, -2, 2) + rnd(-0.4, 0.4), 0.8 + rnd(0, 0.5), BARR_Z + 0.35, rnd(-2, 2), rnd(1, 3), rnd(0.5, 2.5), rnd(0.4, 0.8), C_LASCA);
  atualizarHud();
  if (jogo.portao <= 0) fimDeJogo('barricada');
}

// ---------- Arqueiros (inimigos e aliados) ----------
const _orig = new T.Vector3(), _velT = new T.Vector3(), _alvoT = new T.Vector3();
function posArco(b, saida) {
  if (b.anexado.has('LeftHand')) b.ossos.LeftHand.getWorldPosition(saida);
  else saida.copy(b.pts[P.chest]);
  return saida;
}
function arqueiroAtira(b, alvo, dono, erro) {
  posArco(b, _orig);
  const j = alvo.pts[P.chest], e = erro || 0.6;
  _alvoT.set(j.x + rnd(-e, e) + alvo.velVec.x * 0.6, j.y + rnd(-0.35, 0.6), j.z + rnd(-e, e) + alvo.velVec.z * 0.6);
  const r = balistica(_orig, _alvoT, 30, _velT);
  b.inclMira = r.ang; b.puxada = 0;
  atirarFlecha(_orig, _velT, dono, 'normal');
  som('tiro', 0.3);
}
function maisPerto(b, raio, filtro) {
  let melhor = null, md = raio;
  for (const o of BONECOS) {
    if (o === b || !filtro(o) || !emCombate(o)) continue;
    const d = o.raiz.distanceTo(b.raiz);
    if (d < md) { md = d; melhor = o; }
  }
  return melhor;
}
function iaArqueiro(b, dt, alvo, dono, erro) {
  b.velAlvo = 0;
  b.acao = b.semArma ? 'parado' : 'mirar';
  b.rumoAlvo = Math.atan2(alvo.pts[P.chest].x - b.raiz.x, alvo.pts[P.chest].z - b.raiz.z);
  if (!b.semArma && jogo.estado === 'jogando') {
    b.tAtirar -= dt;
    b.puxada = clamp(1 - b.tAtirar / 1.1, 0, 1);
    if (b.tAtirar <= 0) { arqueiroAtira(b, alvo, dono, erro); b.tAtirar = b.D.cadencia * (b.time === 'aliado' ? 0.7 : 1) * rnd(0.8, 1.3); }
  }
}
// anda até um ponto e ataca quem estiver ao alcance
function iaCorpoACorpo(b, dt, alvo, tx, tz) {
  const alcance = alvo ? (b.M.arma === 'lanca' ? 1.55 : 1.0) * b.k + 0.15 : 0.45;
  const dx = tx - b.raiz.x, dz = tz - b.raiz.z, dist = Math.hypot(dx, dz);
  if (dist > 0.05) b.rumoAlvo = Math.atan2(dx, dz);
  if (dist > alcance) { b.acao = 'andar'; b.velAlvo = dist > 8 ? b.D.vel : Math.min(b.D.vel, 1.7); }
  else { b.acao = alvo || b.noPortao ? 'atacar' : 'parado'; b.velAlvo = 0; b.alvo = alvo; }
  atualizarAtaque(b, dt);
  atualizarChute(b, dt);
}

IA.inimigo = (b, dt) => {
  if (jogo.modo === 'batalha') { iaInimigoBatalha(b, dt); return; }
  if (b.D.arco) {
    if (b.raiz.z - b.linhaTiro > 0.4 && b.acao !== 'mirar') { b.acao = 'andar'; b.velAlvo = b.D.vel; b.rumoAlvo = Math.atan2((b.ofsX * 2) - b.raiz.x, -12); }
    else if (jogador && jogador.vivo()) iaArqueiro(b, dt, jogador, 'i', 0.7);
    return;
  }
  const alvo = maisPerto(b, 6.5, o => o.time === 'aliado');
  b.noPortao = !alvo;
  if (alvo) iaCorpoACorpo(b, dt, alvo, alvo.raiz.x, alvo.raiz.z);
  else iaCorpoACorpo(b, dt, null, PORTAO.x + b.ofsX, PORTAO.z + 0.25 * b.k);
};
IA.aliado = (b, dt) => {
  if (jogo.modo === 'batalha') { iaAliadoBatalha(b, dt); return; }
  const alvo = maisPerto({ raiz: b.posto }, 10, o => o.time === 'inimigo' && !o.D.arco);
  b.noPortao = false;
  if (alvo) iaCorpoACorpo(b, dt, alvo, alvo.raiz.x, alvo.raiz.z);
  else {
    const d = Math.hypot(b.posto.x - b.raiz.x, b.posto.z - b.raiz.z);
    iaCorpoACorpo(b, dt, null, b.posto.x, b.posto.z);
    if (d < 0.6) b.rumoAlvo = 0;
  }
};
IA.jogador = (b, dt) => {
  if (b.ehHeroi) { iaHeroi(b, dt); return; }
  b.velAlvo = 0; b.acao = 'mirar';
  b.rumoAlvo = jogo.miraYaw;
  b.inclMira = mix(b.inclMira, jogo.miraIncl, Math.min(1, dt * 10));
  b.puxada = clamp(1 - jogo.recarga / Math.max(0.01, jogo.recargaMax), 0, 1);
};

// ---------- Muralha: mira por toque ----------
const raycaster = new T.Raycaster(), _ndc = new T.Vector2(), _rayFim = new T.Vector3();
function mirarTela(cx, cy) {
  const r = canvas.getBoundingClientRect();
  _ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(_ndc, camera);
  const O = raycaster.ray.origin, D = raycaster.ray.direction, LEN = 160;
  _rayFim.copy(O).addScaledVector(D, LEN);
  ACERTO.s = 2; ACERTO.corpo = null;
  for (const b of BONECOS) if (b.time === 'inimigo' && !b.afundando) testarBoneco(b, O, _rayFim, 0.16);
  const tCorpo = ACERTO.corpo ? ACERTO.s * LEN : Infinity;
  let tChao = Infinity;
  for (let t = 2; t < LEN; t += 0.7) {
    _ph.copy(O).addScaledVector(D, t);
    if (_ph.y < alturaCampo(_ph.x, _ph.z)) {
      let lo = t - 0.7, hi = t;
      for (let k = 0; k < 7; k++) { const m = (lo + hi) / 2; _ph.copy(O).addScaledVector(D, m); if (_ph.y < alturaCampo(_ph.x, _ph.z)) hi = m; else lo = m; }
      tChao = hi; break;
    }
  }
  if (tCorpo < tChao) {
    const b = ACERTO.corpo, o = ACERTO.osso;
    let ponto;
    if (o === 'Head') ponto = b.pts[P.head].clone();
    else if (o === 'Hips' || o === 'Spine' || o === 'Chest') ponto = b.pts[o === 'Chest' ? P.chest : o === 'Spine' ? P.spine : P.pelvis].clone();
    else { const c = b.cadeias.find(c => c[0] === o); ponto = c ? new T.Vector3().lerpVectors(b.pts[c[2]], b.pts[c[3]], 0.5) : b.pts[P.chest].clone(); }
    return { ponto, vel: b.velVec.clone(), corpo: b };
  }
  if (tChao < Infinity) return { ponto: O.clone().addScaledVector(D, tChao), vel: new T.Vector3(), corpo: null };
  return { ponto: O.clone().addScaledVector(D, 90), vel: new T.Vector3(), corpo: null };
}
function disparar(info) {
  if (jogo.recarga > 0 || !jogador || !jogador.vivo()) return;
  let tipo = jogo.flecha;
  if (tipo === 'tripla' && jogo.tripla <= 0) tipo = 'normal';
  if (tipo === 'explosiva' && jogo.explosiva <= 0) tipo = 'normal';
  posArco(jogador, _orig);
  _orig.y += 0.05;
  const v = tipo === 'explosiva' ? 33 : 38;
  _alvoT.copy(info.ponto);
  let r;
  for (let it = 0; it < 3; it++) {
    r = balistica(_orig, _alvoT, v, _velT);
    _alvoT.copy(info.ponto).addScaledVector(info.vel, r.tempo);
  }
  const yaw = Math.atan2(_velT.x, _velT.z);
  const lancar = (dy) => {
    const vv = _velT.clone().applyAxisAngle(_up, dy + rnd(-0.004, 0.004));
    atirarFlecha(_orig, vv, 'j', tipo === 'explosiva' ? 'explosiva' : 'normal');
  };
  lancar(0);
  if (tipo === 'tripla') { lancar(0.06); lancar(-0.06); jogo.tripla--; }
  if (tipo === 'explosiva') jogo.explosiva--;
  if ((tipo === 'tripla' && jogo.tripla <= 0) || (tipo === 'explosiva' && jogo.explosiva <= 0)) jogo.flecha = 'normal';
  jogo.recargaMax = tipo === 'normal' ? 0.36 : tipo === 'tripla' ? 0.55 : 0.75;
  jogo.recarga = jogo.recargaMax;
  jogo.miraYaw = yaw; jogo.miraIncl = r.ang;
  som('tiro', 0.8);
  atualizarHud();
}
const FILA_CHUVA = [];
function chuvaDeFlechas(ponto) {
  for (let i = 0; i < 20; i++) {
    const a = Math.random() * TAU, rr = Math.sqrt(Math.random()) * 4.8;
    const alvo = new T.Vector3(ponto.x + Math.cos(a) * rr, 0, ponto.z + Math.sin(a) * rr);
    alvo.y = alturaCampo(alvo.x, alvo.z);
    const origem = new T.Vector3(alvo.x + rnd(-2, 2), alvo.y + rnd(24, 30), alvo.z - rnd(6, 9));
    FILA_CHUVA.push({ t: i * 0.035 + rnd(0, 0.15), origem, vel: alvo.clone().sub(origem).normalize().multiplyScalar(34) });
  }
  som('trombeta', 0.6);
  estalo('CHUVA DE FLECHAS!');
}
function atualizarChuva(dt) {
  for (let i = FILA_CHUVA.length - 1; i >= 0; i--) {
    const c = FILA_CHUVA[i]; c.t -= dt;
    if (c.t <= 0) { atirarFlecha(c.origem, c.vel, 'j', 'normal'); FILA_CHUVA.splice(i, 1); if (Math.random() < 0.3) som('tiro', 0.25); }
  }
}

// ---------- Muralha: ondas ----------
function sortear(pesos) {
  let r = Math.random() * pesos.reduce((s, p) => s + p[1], 0);
  for (const [n, p] of pesos) { if ((r -= p) < 0) return n; }
  return pesos[0][0];
}
function sortearTipo() {
  const o = jogo.onda;
  const arqueiros = BONECOS.filter(b => b.tipo === 'arqueiro' && b.time === 'inimigo' && b.vivo()).length;
  return sortear([['soldado', 1], ['lanceiro', o >= 2 ? 0.35 : 0], ['escudeiro', o >= 2 ? 0.4 : 0], ['arqueiro', o >= 3 && arqueiros < 3 ? 0.32 : 0], ['bruto', o >= 4 ? 0.14 + 0.02 * o : 0]]);
}
function gerarInimigo(tipo, x, z) {
  const b = new Boneco(tipo || sortearTipo(), x !== undefined ? x : rnd(-10, 10), z !== undefined ? z : rnd(46, 54), Math.PI, 'inimigo');
  b.ofsX = rnd(-1.8, 1.8); b.linhaTiro = rnd(19, 27); b.acao = 'andar';
  return b;
}
function garantirAliados() {
  const quantos = jogo.onda >= 3 ? 3 : 2;
  for (let i = 0; i < quantos; i++) {
    const posto = POSTOS[i];
    if (BONECOS.some(b => b.time === 'aliado' && emCombate(b) && b.posto === posto)) continue;
    const a = new Boneco(i === 2 ? 'escudeiro' : 'soldado', posto.x, posto.z, 0, 'aliado');
    a.posto = posto;
  }
}
function iniciarOnda() {
  jogo.onda++;
  jogo.restante = 5 + jogo.onda * 3;
  jogo.maxSimult = 4 + jogo.onda * 2;   // sem teto: cresce a cada onda
  jogo.tSpawn = 0.4; jogo.fase = 'combate';
  garantirAliados();
  aviso('Onda ' + jogo.onda, jogo.onda === 2 ? 'Chegaram lanceiros e escudeiros' : jogo.onda === 3 ? 'Cuidado com os arqueiros' : jogo.onda === 4 ? 'Os brutamontes vieram' : 'Segure a barricada', 2200);
  som('trombeta', 0.8);
  atualizarHud();
}
function fimOnda() {
  jogo.fase = 'intervalo'; jogo.tOnda = 4;
  jogo.tripla += 3; jogo.explosiva += 1;
  jogo.portao = Math.min(100, jogo.portao + 20);
  if (jogador && jogador.vivo()) jogador.vida = Math.min(5, jogador.vida + 1);
  aviso('Onda ' + jogo.onda + ' vencida', '+3 triplas · +1 explosiva · barricada reparada', 2600);
  atualizarHud();
}
function inimigosEmCombate() {
  let n = 0;
  for (const b of BONECOS) if (b.time === 'inimigo' && emCombate(b)) n++;
  return n;
}
function atualizarOndas(dt) {
  if (jogo.fase === 'intervalo') { jogo.tOnda -= dt; if (jogo.tOnda <= 0) iniciarOnda(); return; }
  jogo.tSpawn -= dt;
  const vivos = inimigosEmCombate();
  if (jogo.restante > 0 && vivos < jogo.maxSimult && jogo.tSpawn <= 0) {
    gerarInimigo(); jogo.restante--;
    jogo.tSpawn = rnd(0.8, 1.6) * (jogo.onda <= 2 ? 1.2 : 1);
  }
  if (jogo.fase === 'combate' && jogo.restante === 0 && vivos === 0) fimOnda();
}

// ---------- Sombras-disco (uma malha instanciada) ----------
const MAX_SOMBRAS = CELULAR ? 140 : 200;
const texSombra = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new T.CanvasTexture(c);
})();
const geoSombra = new T.PlaneGeometry(1, 1); geoSombra.rotateX(-Math.PI / 2);
const sombras = new T.InstancedMesh(geoSombra, new T.MeshBasicMaterial({ map: texSombra, transparent: true, depthWrite: false, fog: true }), MAX_SOMBRAS);
sombras.frustumCulled = false; sombras.renderOrder = 1;
cena.add(sombras);
const _ms = new T.Matrix4(), _qs = new T.Quaternion(), _vs = new T.Vector3(), _ss = new T.Vector3();
function atualizarSombras() {
  let n = 0;
  const por = (p, tam) => {
    if (n >= MAX_SOMBRAS) return;
    const h = chaoEm(p.x, p.z), alt = Math.max(0, p.y - h);
    const e = tam * (1 + alt * 0.25);
    _ms.compose(_vs.set(p.x, h + 0.03, p.z), _qs, _ss.set(e, 1, e));
    sombras.setMatrixAt(n++, _ms);
  };
  for (const b of BONECOS) if (!b.afundando) por(b.pts[P.pelvis], b.estado === 'morto' || b.estado === 'caido' ? 1.5 * b.k : 0.95 * b.k);
  for (const pd of PEDACOS) por(pd.centro(), 0.45);
  sombras.count = n;
  sombras.instanceMatrix.needsUpdate = true;
}

// ---------- HUD ----------
const hud = { onda: $('txtOnda'), pontos: $('txtPontos'), combo: $('txtCombo'), portao: $('barraPortao'), vida: $('coracoes'), tripla: $('qtdTripla'), explosiva: $('qtdExplosiva'), chuva: $('qtdChuva'), carga: $('cargaChuva') };
const botoesFlecha = Array.from(document.querySelectorAll('[data-flecha]'));
const ultimo = {};
function poe(chave, el, valor, prop) {
  if (!el || ultimo[chave] === valor) return;
  ultimo[chave] = valor;
  if (prop) el.style[prop] = valor; else el.textContent = valor;
}
function atualizarHud() {
  poe('onda', hud.onda, (jogo.arena ? 'Nível ' : 'Onda ') + Math.max(1, jogo.onda));
  poe('pontos', hud.pontos, String(jogo.pontos));
  poe('combo', hud.combo, jogo.combo >= 2 && jogo.tCombo > 0 ? 'combo ×' + Math.min(jogo.combo, 6) : '');
  if (jogo.modo === 'batalha') { atualizarHudBatalha(); return; }
  poe('rotBarra', $('rotBarra'), 'Barricada');
  poe('portao', hud.portao, jogo.portao + '%', 'width');
  hud.portao.style.background = jogo.portao < 30 ? 'var(--blood)' : 'var(--wood)';
  const v = jogador ? Math.max(0, Math.ceil(jogador.vida)) : 5;
  poe('vida', hud.vida, '♥'.repeat(v) + '♡'.repeat(Math.max(0, 5 - v)));
  poe('tripla', hud.tripla, '×' + jogo.tripla);
  poe('explosiva', hud.explosiva, '×' + jogo.explosiva);
  poe('chuva', hud.chuva, jogo.chuva >= 8 ? 'pronta' : jogo.chuva + '/8');
  poe('carga', hud.carga, (jogo.chuva / 8 * 100) + '%', 'width');
  for (const b of botoesFlecha) {
    const t = b.dataset.flecha;
    const ativo = t === 'chuva' ? jogo.armaChuva : (!jogo.armaChuva && jogo.flecha === t);
    b.setAttribute('aria-pressed', String(ativo));
    b.disabled = t === 'tripla' ? jogo.tripla <= 0 : t === 'explosiva' ? jogo.explosiva <= 0 : t === 'chuva' ? jogo.chuva < 8 : false;
  }
}
let tAviso = null;
function aviso(txt, sub, ms) {
  const el = $('aviso');
  el.textContent = txt;
  if (sub) { const s = document.createElement('small'); s.textContent = sub; el.appendChild(s); }
  el.classList.add('ver');
  clearTimeout(tAviso);
  tAviso = setTimeout(() => el.classList.remove('ver'), ms || 1800);
}
function estalo(txt) {
  const el = $('estalo');
  el.textContent = txt;
  el.classList.remove('ver'); void el.offsetWidth; el.classList.add('ver');
}
function piscarDano() {
  const el = $('vinheta');
  el.classList.add('ver');
  setTimeout(() => el.classList.remove('ver'), 140);
}

// ---------- Estados da partida ----------
const sufixoRecorde = m => m === 'batalha' ? '-batalha' : m === 'arena' ? '-arena' : '';
function lerRecorde(m) { try { return parseInt(localStorage.getItem('arqueiro-recorde' + sufixoRecorde(m)) || '0', 10) || 0; } catch (e) { return 0; } }
function salvarRecorde(m, v) { try { localStorage.setItem('arqueiro-recorde' + sufixoRecorde(m), String(v)); } catch (e) { /* sem armazenamento */ } }
function textoRecorde() {
  const a = lerRecorde('muralha'), b = lerRecorde('batalha'), c = lerRecorde('arena');
  const partes = [a ? 'Muralha ' + a : '', b ? 'Batalha ' + b : '', c ? 'Arena ' + c : ''].filter(Boolean);
  return partes.length ? 'Recordes: ' + partes.join(' · ') : '';
}
function limparMundo() {
  for (const b of BONECOS.slice()) b.remover();
  PEDACOS.length = 0;
  limparFlechas(); limparMarcas(); sangue.limpar(); fogo.limpar(); limparEfeitos();
  ESGUICHOS.length = 0; FILA_CHUVA.length = 0;
  jogador = null;
}
function iniciarPartida(modo) {
  modo = modo || jogo.modoEscolhido || 'muralha';
  const escolhido = modo, arena = modo === 'arena';
  if (arena) modo = 'batalha';            // a Arena usa o herói e a luta do modo Batalha
  limparMundo();
  for (const c of CAIXAS) c.ativa = true;
  ARENA.ativa = arena;
  montarCenario(modo);
  Object.assign(jogo, { modo, estado: 'jogando', pontos: 0, abates: 0, onda: 0, combo: 0, tCombo: 0, portao: 100, chuva: 0, tripla: 3, explosiva: 2, lento: 0, flecha: 'normal', recarga: 0, recargaMax: 0.36, miraYaw: 0, miraIncl: 0.08, armaChuva: false, fase: 'intervalo', tOnda: 1.6, restante: 0, tFim: 0, ouro: 0, aliadosPerdidos: 0, ordem: 'seguir' });
  jogo.modoEscolhido = escolhido; jogo.arena = arena;
  jogo.recorde = lerRecorde(escolhido);
  document.body.classList.toggle('modo-batalha', modo === 'batalha');
  document.body.classList.toggle('modo-muralha', modo !== 'batalha');
  document.body.classList.toggle('modo-arena', arena);
  if (modo === 'batalha') iniciarBatalha();
  else {
    jogador = new Boneco('jogador', POS_JOGADOR.x, POS_JOGADOR.z, 0, 'jogador');
    jogador.carencia = 1e9; jogador.raizFixa = POS_JOGADOR;
  }
  $('telaInicio').hidden = true; $('telaFim').hidden = true; $('telaPausa').hidden = true;
  fpYaw = jogador ? jogador.rumo : 0; fpYawMuralha = 0; fpPitch = modo === 'batalha' ? -0.12 : -0.2; fpIniciada = false;
  redimensionar();
  for (const k in ultimo) delete ultimo[k];
  atualizarHud();
}
function fimDeJogo(motivo) {
  if (jogo.estado !== 'jogando') return;
  jogo.estado = 'fim'; jogo.tFim = 0; jogo.lento = 0.9;
  jogo.motivoFim = motivo;
  if (motivo === 'barricada') { CAIXAS[1].ativa = false; portaoMesh.rotation.x = -1.2; tremor = 0.6; som('madeira', 1); }
}
function mostrarFim() {
  const novo = jogo.pontos > jogo.recorde;
  if (novo) { jogo.recorde = jogo.pontos; salvarRecorde(jogo.modoEscolhido || jogo.modo, jogo.pontos); }
  const T_ = { barricada: ['A barricada caiu', 'Os invasores passaram pela porteira.'], arqueiro: ['O arqueiro caiu', 'As flechas inimigas te acharam.'], heroi: ['O herói caiu', jogador && jogador.paralisia ? 'Um golpe na coluna te derrubou.' : 'O exército inimigo venceu desta vez.'] };
  if (jogo.arena) T_.heroi = ['O gladiador caiu', 'A horda da arena te venceu depois de ' + jogo.abates + ' abates.'];
  const [tit, sub] = T_[jogo.motivoFim] || T_.barricada;
  $('txtFimTitulo').textContent = tit; $('txtFimSub').textContent = sub;
  $('fimPontos').textContent = jogo.pontos; $('fimOnda').textContent = Math.max(1, jogo.onda); $('fimAbates').textContent = jogo.abates;
  $('txtRecordeFim').textContent = novo && jogo.pontos > 0 ? 'Novo recorde!' : (jogo.recorde ? 'Recorde: ' + jogo.recorde : '');
  $('telaFim').hidden = false;
}

// ---------- Entrada ----------
canvas.addEventListener('pointerdown', e => {
  e.preventDefault();
  if (jogo.estado !== 'jogando') return;
  iniciarAudio();
  if (jogo.modo === 'batalha') { inicioToque(e); return; }
  const info = mirarTela(e.clientX, e.clientY);
  if (jogo.armaChuva) { chuvaDeFlechas(info.ponto); jogo.armaChuva = false; jogo.chuva = 0; atualizarHud(); return; }
  disparar(info);
});
botoesFlecha.forEach(b => b.addEventListener('click', () => {
  iniciarAudio();
  const t = b.dataset.flecha;
  if (t === 'chuva') { if (jogo.chuva >= 8) { jogo.armaChuva = !jogo.armaChuva; if (jogo.armaChuva) aviso('Toque onde a chuva vai cair', '', 1500); } }
  else { jogo.armaChuva = false; jogo.flecha = t; }
  atualizarHud();
}));
window.addEventListener('keydown', e => {
  if (jogo.modo === 'batalha' && teclaBatalha(e, true)) return;
  const mapa = { '1': 'normal', '2': 'tripla', '3': 'explosiva', '4': 'chuva' };
  const b = mapa[e.key] && botoesFlecha.find(x => x.dataset.flecha === mapa[e.key]);
  if (b && !b.disabled) b.click();
  if (e.key === 'Escape' || e.key === 'p') $('btnPausa').click();
});
window.addEventListener('keyup', e => { if (jogo.modo === 'batalha') teclaBatalha(e, false); });
document.querySelectorAll('[data-modo]').forEach(b => b.addEventListener('click', () => { iniciarAudio(); iniciarPartida(b.dataset.modo); }));
$('btnDeNovo').addEventListener('click', () => { iniciarAudio(); iniciarPartida(jogo.modoEscolhido || jogo.modo); });
$('btnMenu').addEventListener('click', () => { document.body.classList.remove('jogando'); jogo.estado = 'menu'; $('telaFim').hidden = true; $('telaInicio').hidden = false; $('txtRecorde').textContent = textoRecorde(); });
$('btnPausa').addEventListener('click', () => {
  if (jogo.rede) { $('telaPausa').hidden = !$('telaPausa').hidden; return; }   // online: o jogo não para para os outros
  if (jogo.estado === 'jogando') { jogo.estado = 'pausa'; $('telaPausa').hidden = false; }
  else if (jogo.estado === 'pausa') { jogo.estado = 'jogando'; $('telaPausa').hidden = true; }
});
$('btnVoltar').addEventListener('click', () => { jogo.estado = 'jogando'; $('telaPausa').hidden = true; });
$('btnReiniciar').addEventListener('click', () => iniciarPartida(jogo.modo));
$('btnSom').addEventListener('click', () => {
  somLigado = !somLigado;
  $('btnSom').textContent = somLigado ? '♪' : '×';
  $('btnSom').setAttribute('aria-label', somLigado ? 'Som ligado' : 'Som desligado');
  iniciarAudio();
});
document.addEventListener('visibilitychange', () => { if (document.hidden && jogo.estado === 'jogando' && !jogo.rede) { jogo.estado = 'pausa'; $('telaPausa').hidden = false; } });

// ---------- Câmera ----------
const camBase = new T.Vector3(), camAlvo = new T.Vector3();
let primeiraPessoa = false;
function redimensionar() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  const retrato = camera.aspect < 0.85;
  if (jogo.modo === 'batalha' && jogo.estado !== 'menu') camera.fov = retrato ? 60 : 50;
  else {
    camera.fov = retrato ? 58 : 46;   // menu: vista da arena
    camBase.set(ARENA.x + (retrato ? 6 : 9), retrato ? 9 : 7, ARENA.z - (retrato ? 13 : 12));
    camAlvo.set(ARENA.x, 1, ARENA.z);
  }
  if (primeiraPessoa && jogo.estado !== 'menu') camera.fov = retrato ? 74 : 66;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', redimensionar);

// ---------- Laço principal ----------
let acumulado = 0, tempoTotal = 0;
const relogio = new T.Clock();
let mediaQuadro = 16, tLento = 0, dprAtual = renderer.getPixelRatio();
function simular(dt) {
  if (jogo.estado === 'jogando') {
    if (jogo.modo === 'batalha') atualizarBatalha(dt);
    else { atualizarOndas(dt); jogo.recarga = Math.max(0, jogo.recarga - dt); atualizarChuva(dt); }
    if (jogo.tCombo > 0) { jogo.tCombo -= dt; if (jogo.tCombo <= 0) { jogo.combo = 0; atualizarHud(); } }
  }
  for (const b of BONECOS) if (!b.dorme && !b.afundando) b.controlar(dt);
  // ninguém se empilha
  const vivos = BONECOS.filter(b => b.estado === 'ativo' && !b.raizFixa);
  for (let i = 0; i < vivos.length; i++) for (let j = i + 1; j < vivos.length; j++) {
    const a = vivos[i].raiz, c = vivos[j].raiz, dx = c.x - a.x, dz = c.z - a.z, d = Math.hypot(dx, dz), min = 0.38 * (vivos[i].k + vivos[j].k);
    if (d < min && d > 1e-4) { const e = (min - d) / (2 * d); a.x -= dx * e; a.z -= dz * e; c.x += dx * e; c.z += dz * e; }
  }
  let acordados = 0;
  for (const b of BONECOS) if (!b.dorme && !b.afundando) acordados++;
  iterAtual = acordados > 55 ? 3 : acordados > 30 ? 4 : acordados > 18 ? 5 : ITER;
  acumulado += dt;
  let n = 0;
  const escalaVel = PASSO / Math.max(dt, 1e-4);
  while (acumulado >= PASSO && n < 4) {
    for (const b of BONECOS) if (!b.dorme && !b.afundando) b.fisica(escalaVel);
    for (const pd of PEDACOS) if (!pd.dorme) pd.fisica();
    acumulado -= PASSO; n++;
  }
  if (n >= 4) acumulado = 0;
  if (ARENA.ativa) conterNaArena();
  atualizarSangramento(dt);
  let mortos = 0;
  for (const b of BONECOS.slice()) {
    if (b.estado === 'morto') {
      b.tMorto += dt; mortos++;
      if (!b.dorme && !b.afundando) { if (energia(b) < 0.08) { b.tCalmo += dt; if (b.tCalmo > 1) b.dorme = true; } else b.tCalmo = 0; }
      if (!b.afundando && b.time !== 'jogador' && (b.tMorto > 18 || (mortos > 12 && b.tMorto > 5) || (mortos > 24 && b.tMorto > 2.5))) { b.afundando = true; b.dorme = false; b.tAfundar = 0; for (const pd of b.pedacos) pd.esconder(); }
      if (b.afundando) {
        b.tAfundar += dt;
        for (let i = 0; i < NP; i++) { b.pts[i].y -= 0.35 * dt; b.ant[i].copy(b.pts[i]); }
        if (b.tAfundar > 3) { soltarFlechasDe(b); soltarMarcasDe(b); b.remover(); continue; }
      }
    }
    if (!b.dorme) b.aplicarOssos();
  }
  for (const pd of PEDACOS.slice()) {
    pd.idade += dt;
    if (!pd.dorme) { pd.aplicarOssos(); if (energia(pd) < 0.08) { pd.tCalmo += dt; if (pd.tCalmo > 1) pd.dorme = true; } else pd.tCalmo = 0; }
    if (pd.idade > 24) pd.esconder();
  }
  while (PEDACOS.length > (CELULAR ? 60 : 90)) PEDACOS[0].esconder();
  atualizarFlechas(dt);
  atualizarMarcas(dt);
  sangue.atualizar(dt, true);
  fogo.atualizar(dt, false, true);
  atualizarEsguichos(dt);
  atualizarEfeitos(dt);
  atualizarSombras();
}
function passo(dtReal) {
  tempoTotal += dtReal;
  if (jogo.estado === 'jogando' || jogo.estado === 'fim') {
    if (jogo.lento > 0) jogo.lento -= dtReal;
    simular(dtReal * (jogo.lento > 0 ? 0.3 : 1));
    if (jogo.estado === 'fim') { jogo.tFim += dtReal; if (jogo.tFim > 1.8 && $('telaFim').hidden) mostrarFim(); }
  }
  tremor *= Math.exp(-dtReal * 5);
  luzExplosao.intensity *= Math.exp(-dtReal * 7);
  portaoBalanco *= Math.exp(-dtReal * 6);
  if (portaoMesh && jogo.portao > 0) portaoMesh.rotation.z = Math.sin(tempoTotal * 45) * portaoBalanco * 0.12;
  if (primeiraPessoa && jogador && jogo.estado !== 'menu') cameraPrimeiraPessoa(dtReal);
  else if (jogo.modo === 'batalha' && jogador && jogo.estado !== 'menu') cameraBatalha(dtReal);
  else {
    camera.position.copy(camBase);
    camera.position.x += Math.sin(tempoTotal * 0.08) * 3;
    camera.lookAt(camAlvo);
  }
  if (tremor > 0.001 && !MOVIMENTO_REDUZIDO) { camera.position.add(_d.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(tremor * 0.35)); }
}
function quadro() {
  requestAnimationFrame(quadro);
  const dt = Math.min(relogio.getDelta(), 0.05);
  passo(dt * escalaHitStop());   // pausa curtinha no impacto dos golpes do herói
  renderer.render(cena, camera);
  mediaQuadro = mediaQuadro * 0.95 + dt * 1000 * 0.05;
  if (mediaQuadro > 26 && jogo.estado === 'jogando') { tLento += dt; if (tLento > 2.5 && dprAtual > 0.8) { dprAtual = Math.max(0.75, dprAtual - 0.2); renderer.setPixelRatio(dprAtual); redimensionar(); tLento = 0; } }
  else tLento = 0;
}
