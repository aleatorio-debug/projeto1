
// =====================================================================
//  FERIMENTOS: 3 níveis por região do corpo
//    raso     → arranhão, hematoma, corte na pele (quase sem efeito)
//    médio    → sangra; pode quebrar osso ou cortar nervo; concussão
//    profundo → amputa ou quase; artéria; coluna; cérebro; coração
// =====================================================================

// ---------- Marcas na pele (4 malhas instanciadas: arranhão, hematoma, corte, corte fundo) ----------
const TEX_FERIDAS = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 256, 256);
  // célula 0 (canto superior esquerdo): arranhões
  g.save(); g.translate(64, 64); g.rotate(-0.5); g.lineCap = 'round';
  for (let i = -1; i <= 1; i++) {
    g.strokeStyle = 'rgba(220,120,120,0.55)'; g.lineWidth = 9; g.beginPath(); g.moveTo(-40, i * 16); g.quadraticCurveTo(0, i * 16 - 8, 40, i * 16 + 4); g.stroke();
    g.strokeStyle = 'rgba(140,16,16,0.95)'; g.lineWidth = 3.5; g.beginPath(); g.moveTo(-38, i * 16); g.quadraticCurveTo(0, i * 16 - 8, 38, i * 16 + 4); g.stroke();
  }
  g.restore();
  // célula 1 (canto superior direito): hematoma
  let gr = g.createRadialGradient(192, 64, 4, 192, 64, 58);
  gr.addColorStop(0, 'rgba(70,30,90,0.9)'); gr.addColorStop(0.55, 'rgba(95,45,110,0.6)'); gr.addColorStop(0.85, 'rgba(120,110,60,0.25)'); gr.addColorStop(1, 'rgba(120,110,60,0)');
  g.fillStyle = gr; g.beginPath(); g.ellipse(192, 64, 58, 46, 0.4, 0, TAU); g.fill();
  // célula 2 (canto inferior esquerdo): corte
  g.save(); g.translate(64, 192); g.rotate(0.6);
  g.fillStyle = 'rgba(190,40,40,0.9)'; g.beginPath(); g.ellipse(0, 0, 44, 11, 0, 0, TAU); g.fill();
  g.fillStyle = 'rgba(105,0,0,1)'; g.beginPath(); g.ellipse(0, 0, 38, 5, 0, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(120,0,0,0.8)'; g.lineWidth = 4; g.beginPath(); g.moveTo(10, 4); g.lineTo(14, 30); g.moveTo(-14, 5); g.lineTo(-16, 22); g.stroke();
  g.restore();
  // célula 3 (canto inferior direito): corte fundo
  g.save(); g.translate(192, 192); g.rotate(-0.4);
  g.fillStyle = 'rgba(200,45,45,0.92)'; g.beginPath(); g.ellipse(0, 0, 56, 22, 0, 0, TAU); g.fill();
  g.fillStyle = 'rgba(70,0,0,1)'; g.beginPath(); g.ellipse(0, 0, 50, 14, 0, 0, TAU); g.fill();
  g.fillStyle = 'rgba(225,205,180,0.9)'; g.beginPath(); g.ellipse(-4, 0, 26, 3, 0, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(110,0,0,0.85)'; g.lineWidth = 6; g.beginPath(); g.moveTo(18, 10); g.lineTo(24, 50); g.moveTo(-20, 12); g.lineTo(-24, 40); g.stroke();
  g.restore();
  const t = new T.CanvasTexture(c);
  t.encoding = T.sRGBEncoding;
  return t;
})();
const MAT_FERIDA = new T.MeshLambertMaterial({ map: TEX_FERIDAS, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: T.DoubleSide });
const MAX_MARCAS = CELULAR ? 60 : 100; // por tipo
const MARCAS = [];       // registros: { tipo, i, osso, corpo, local, mundo, pos, sangra, arterial, pulso, ordem }
const MALHAS_FERIDA = [0, 1, 2, 3].map(celula => {
  const geo = new T.PlaneGeometry(1, 1);
  const uv = geo.attributes.uv, u0 = (celula % 2) * 0.5, v0 = celula < 2 ? 0.5 : 0;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * 0.5, v0 + uv.getY(i) * 0.5);
  const m = new T.InstancedMesh(geo, MAT_FERIDA, MAX_MARCAS);
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  m.frustumCulled = false; m.renderOrder = 2;
  for (let i = 0; i < MAX_MARCAS; i++) m.setMatrixAt(i, _escondida);
  cena.add(m);
  return m;
});
const LIVRES = MALHAS_FERIDA.map(() => Array.from({ length: MAX_MARCAS }, (_, i) => MAX_MARCAS - 1 - i));
let ordemMarca = 0;
const _mq = new T.Quaternion(), _mq2 = new T.Quaternion(), _mn = new T.Vector3(), _mc = new T.Vector3(), _mp = new T.Vector3(), _ms3 = new T.Vector3(), _zf = new T.Vector3(0, 0, 1);

function centroDoOsso(b, osso, ponto, saida) {
  const pts = b.pts, k = b.k;
  if (osso === 'Head') { saida.copy(pts[P.head]); return 0.11 * k; }
  if (osso === 'Hips' || osso === 'Spine' || osso === 'Chest' || osso === 'Neck') {
    const a = pts[P.pelvis]; _seg.subVectors(pts[P.neck], a);
    const t = clamp(_d.subVectors(ponto, a).dot(_seg) / (_seg.lengthSq() || 1), 0, 1);
    saida.copy(a).addScaledVector(_seg, t);
    return 0.13 * k;
  }
  const c = b.cadeias.find(c => c[0] === osso);
  if (!c) { saida.copy(ponto); return 0.05 * k; }
  const a = pts[c[2]]; _seg.subVectors(pts[c[3]], a);
  const t = clamp(_d.subVectors(ponto, a).dot(_seg) / (_seg.lengthSq() || 1), 0, 1);
  saida.copy(a).addScaledVector(_seg, t);
  return c[4] * 0.75;
}
function criarMarca(b, osso, ponto, nivel, impacto) {
  const ossoObj = b.ossos[osso];
  if (!ossoObj || !b.anexado.has(osso)) return null;
  const tipo = nivel === 0 ? (impacto || Math.random() < 0.45 ? 1 : 0) : nivel === 1 ? (impacto ? 1 : 2) : 3;
  let i = LIVRES[tipo].pop();
  if (i === undefined) {
    let velha = null;
    for (const m of MARCAS) if (m.tipo === tipo && (!velha || m.ordem < velha.ordem)) velha = m;
    if (!velha) return null;
    i = velha.i; MARCAS.splice(MARCAS.indexOf(velha), 1);
  }
  const raio = centroDoOsso(b, osso, ponto, _mc);
  _mn.subVectors(ponto, _mc);
  if (_mn.lengthSq() < 1e-6) _mn.set(0, 0, 1);
  _mn.normalize();
  _mp.copy(_mc).addScaledVector(_mn, raio + 0.006);
  _mq.setFromUnitVectors(_zf, _mn);
  _mq2.setFromAxisAngle(_zf, Math.random() * TAU);
  _mq.multiply(_mq2);
  const tam = [0.06, 0.08, 0.115][nivel] * b.k * rnd(0.85, 1.2);
  const reg = { tipo, i, osso: ossoObj, corpo: b, local: new T.Matrix4(), mundo: new T.Matrix4(), pos: new T.Vector3(), sangra: 0, arterial: false, pulso: 0, ordem: ordemMarca++ };
  reg.mundo.compose(_mp, _mq, _ms3.set(tam, tam, tam));
  ossoObj.updateMatrixWorld(true);
  reg.local.multiplyMatrices(_inv4.copy(ossoObj.matrixWorld).invert(), reg.mundo);
  MARCAS.push(reg);
  b.ultimaMarca = reg;
  return reg;
}
function soltarMarcasDe(corpo) {
  for (let k = MARCAS.length - 1; k >= 0; k--) {
    const m = MARCAS[k];
    if (m.corpo !== corpo) continue;
    MALHAS_FERIDA[m.tipo].setMatrixAt(m.i, _escondida);
    LIVRES[m.tipo].push(m.i);
    MARCAS.splice(k, 1);
  }
  for (const mm of MALHAS_FERIDA) mm.instanceMatrix.needsUpdate = true;
}
function limparMarcas() {
  for (const m of MARCAS) { MALHAS_FERIDA[m.tipo].setMatrixAt(m.i, _escondida); LIVRES[m.tipo].push(m.i); }
  MARCAS.length = 0;
  for (const mm of MALHAS_FERIDA) mm.instanceMatrix.needsUpdate = true;
}
function atualizarMarcas(dt) {
  for (const m of MARCAS) {
    m.mundo.multiplyMatrices(m.osso.matrixWorld, m.local);
    MALHAS_FERIDA[m.tipo].setMatrixAt(m.i, m.mundo);
    if (m.sangra <= 0) continue;
    const b = m.corpo;
    if (!b.vivo() && b.tMorto > 7) { m.sangra = 0; continue; }
    m.pos.setFromMatrixPosition(m.mundo);
    if (Math.random() < m.sangra * dt * 9) sangue.emitir(m.pos.x, m.pos.y, m.pos.z, rnd(-0.25, 0.25), rnd(-0.4, 0.3), rnd(-0.25, 0.25), rnd(1.4, 2.4));
    if (m.arterial) {
      m.pulso -= dt;
      if (m.pulso <= 0) {
        m.pulso = 0.42;
        _mn.set(0, 0, 1).transformDirection(m.mundo);
        for (let k = 0; k < 4; k++) sangue.emitir(m.pos.x, m.pos.y, m.pos.z, _mn.x * 2.6 + rnd(-0.5, 0.5), _mn.y * 2.6 + rnd(0.6, 1.6), _mn.z * 2.6 + rnd(-0.5, 0.5), rnd(1.3, 2.2));
      }
    }
    m.sangra *= Math.exp(-dt * 0.04);
    if (m.sangra < 0.02) m.sangra = 0;
  }
  for (const mm of MALHAS_FERIDA) mm.instanceMatrix.needsUpdate = true;
}
function faisca(p) {
  for (let i = 0; i < 9; i++) fogo.emitir(p.x, p.y, p.z, rnd(-2.5, 2.5), rnd(0.5, 3), rnd(-2.5, 2.5), rnd(0.15, 0.35), C_FOGO[0]);
}

// ---------- Regiões ----------
const PTS_MEMBRO = {
  braco: s => [P['elbow' + s], P['wrist' + s], P['tip' + s]],
  antebraco: s => [P['wrist' + s], P['tip' + s]],
  mao: s => [P['tip' + s]],
  coxa: s => [P['knee' + s], P['ankle' + s], P['toe' + s]],
  canela: s => [P['ankle' + s], P['toe' + s]],
  pe: s => [P['toe' + s]]
};
const NOME_ZONA = { cerebro: 'cabeça', pescoco: 'pescoço', peito: 'peito', abdomen: 'barriga', costas: 'costas', braco: 'braço', antebraco: 'antebraço', mao: 'mão', coxa: 'coxa', canela: 'perna', pe: 'pé' };
const _tf = new T.Vector3();
function zonaDe(b, osso, ponto) {
  if (osso === 'Head') return 'cerebro';
  if (osso === 'Hips' || osso === 'Spine' || osso === 'Chest' || osso === 'Neck') {
    const a = b.pts[P.pelvis]; _seg.subVectors(b.pts[P.neck], a);
    const t = clamp(_d.subVectors(ponto, a).dot(_seg) / (_seg.lengthSq() || 1), 0, 1);
    if (t > 0.88) return 'pescoco';
    _tf.set(0, 0, 1).applyQuaternion(b.W.T);
    _d.copy(a).addScaledVector(_seg, t);
    _d.subVectors(ponto, _d);
    if (_d.dot(_tf) < -0.03 * b.k) return 'costas';
    return t >= 0.55 ? 'peito' : 'abdomen';
  }
  if (osso.indexOf('ForeArm') >= 0) return 'antebraco';
  if (osso.indexOf('Arm') >= 0) return 'braco';
  if (osso.indexOf('Hand') >= 0) return 'mao';
  if (osso.indexOf('UpLeg') >= 0) return 'coxa';
  if (osso.indexOf('Leg') >= 0) return 'canela';
  if (osso.indexOf('Foot') >= 0) return 'pe';
  return 'peito';
}
// Armadura: quanto do golpe passa (1 = tudo)
function protecao(b, zona, golpe) {
  const A = b.D.armadura || '';
  let f = 1;
  if (zona === 'cerebro' && b.D.capacete) f = 0.6;
  else if ((zona === 'peito' || zona === 'costas') && A) f = A === 'couro' ? 0.8 : 0.62;
  else if (zona === 'abdomen' && A) f = A === 'pesada' ? 0.7 : 0.85;
  else if (zona === 'braco' && (A === 'media' || A === 'pesada')) f = 0.72;
  else if ((zona === 'antebraco' || zona === 'canela') && A === 'pesada') f = 0.7;
  if (golpe === 'impacto') f = mix(f, 1, 0.55);
  if (golpe === 'explosao') f = mix(f, 1, 0.4);
  const metal = f < 1 && A !== 'couro' && !(zona === 'cerebro' && !b.D.capacete);
  return { f, metal };
}
function fraquejar(b, idxs, v) { for (const i of idxs) b.fraqueza[i] = Math.min(b.fraqueza[i], v); }
function derrubar(b, t) { b.tonto = Math.max(b.tonto, t); }
function efeitoDe(b, r, txt) { r.efeitos.push(txt); if (b.efeitos) b.efeitos.add(txt); }
function paralisia(b, tipo, r) {
  if (tipo === 'total') {
    for (let i = 0; i < NP; i++) b.fraqueza[i] = 0;
    b.paralisia = 'total'; b.vida = Math.min(b.vida, 0);
    efeitoDe(b, r, 'paralisia total');
    return;
  }
  fraquejar(b, ['kneeL', 'kneeR', 'ankleL', 'ankleR', 'toeL', 'toeR'].map(n => P[n]), 0);
  b.paralisia = 'pernas'; b.naoLevanta = true; derrubar(b, 2);
  efeitoDe(b, r, 'coluna: pernas paralisadas');
}
function hemiplegia(b, s, r) {
  fraquejar(b, PTS_MEMBRO.braco(s).concat(PTS_MEMBRO.coxa(s)), 0);
  b.hemi = s; b.naoLevanta = true; derrubar(b, 2);
  if (s === 'R') b.semArma = true; else b.temEscudo = false;
  efeitoDe(b, r, 'sem movimento no lado ' + (s === 'L' ? 'esquerdo' : 'direito'));
}
function fraturar(b, osso, zona, s, r) {
  b.fraturas.add(osso);
  fraquejar(b, PTS_MEMBRO[zona](s), 0.3);
  if (zona === 'coxa' || zona === 'canela') {
    b.lentidao = Math.min(b.lentidao, 0.45);
    if (Math.random() < 0.5) derrubar(b, 1.2);
    efeitoDe(b, r, 'perna quebrada');
  } else {
    if (s === 'R') b.golpeMult = Math.min(b.golpeMult, 0.5);
    efeitoDe(b, r, 'braço quebrado');
  }
}
function nervo(b, zona, s, r) {
  fraquejar(b, PTS_MEMBRO[zona](s), 0);
  if (zona === 'braco' || zona === 'antebraco' || zona === 'mao') {
    if (s === 'R') b.semArma = true; else b.temEscudo = false;
    efeitoDe(b, r, 'nervo do braço cortado');
  } else {
    b.lentidao = Math.min(b.lentidao, 0.3);
    if (zona === 'coxa') { b.naoLevanta = true; derrubar(b, 1.5); }
    efeitoDe(b, r, 'nervo da perna cortado');
  }
}
function pendurar(b, osso, zona, s, r) {
  b.fraturas.add(osso);
  fraquejar(b, PTS_MEMBRO[zona](s), 0);
  if (zona === 'braco' || zona === 'antebraco' || zona === 'mao') { if (s === 'R') b.semArma = true; else b.temEscudo = false; }
  else { b.naoLevanta = true; derrubar(b, 1.5); }
  efeitoDe(b, r, 'membro quase arrancado');
}
function sangrar(b, q, arterial) {
  b.sangria += q;
  const m = b.ultimaMarca;
  if (m && m.corpo === b) { m.sangra = Math.min(2, m.sangra + q * 3 + 0.3); if (arterial) { m.arterial = true; m.pulso = 0; } }
}

// Arranca um osso (e o que vem depois): usado pelos ferimentos profundos
function cortarMembro(b, nome, fonte) {
  const ch = b.cadeias.find(c => c[0] === nome);
  if (!ch) return false;
  const pontoCorte = b.pts[ch[2]];
  const ped = b.cortar(nome);
  if (!ped) return false;
  som('corte', 0.9);
  _d.subVectors(ped.pts[1] || ped.pts[0], pontoCorte).normalize();
  jatoSangue(pontoCorte, _d, 16, 3.2);
  esguichar(pontoCorte, 1.6);
  esguichar(ped.pts[0], 1.1);
  empurrarCorpo(ped, ped.pts[0], _d, 3.5);
  if (b.efeitos) b.efeitos.add(nome === 'Head' ? 'decapitado' : 'amputação');
  if (fonte === 'jogador' && b.time === 'inimigo') {
    jogo.pontos += 25;
    if (nome === 'Head') estalo('DECAPITADO!');
  }
  return true;
}

// ---------- Golpe: decide região, nível e efeitos ----------
// golpe: 'corte' (espada, machado), 'perfuracao' (flecha, lança), 'impacto' (martelo, chute), 'explosao'
function ferir(b, osso, ponto, dir, energia, golpe, fonte) {
  if (!b || b.afundando) return null;
  const vivo = b.vivo();
  b.acordar();
  b.ultimaFonte = fonte;
  const zona = zonaDe(b, osso, ponto);
  const prot = protecao(b, zona, golpe);
  const e = energia * rnd(0.75, 1.25) * prot.f * (b.ehHeroi ? 0.6 : 1);   // o herói aguenta mais
  const nivel = e < 0.55 ? 0 : e < 1.35 ? 1 : 2;
  const r = { zona, nivel, efeitos: [], desviou: false };
  if (prot.metal && nivel === 0 && golpe !== 'explosao' && Math.random() < 0.6) {
    faisca(ponto); som('metal', 0.7);
    r.desviou = true; r.nivel = -1;
    if (b.ehHeroi) b.efeitosRecentes = 'armadura segurou';
    return r;
  }
  criarMarca(b, osso, ponto, nivel, golpe === 'impacto');
  if (dir) jatoSangue(ponto, dir, [2, 7, 13][nivel], [1.2, 2.2, 3.2][nivel]);
  if (golpe !== 'explosao') som(nivel === 2 ? 'corte' : 'carne', 0.4 + nivel * 0.3);
  // arqueiro da muralha: só corações (sem perder membros, para o jogo seguir)
  if (b.tipo === 'jogador') {
    if (!vivo) return r;
    b.vida -= [0.5, 1, 2][nivel] * (zona === 'cerebro' ? 2 : 1);
    b.tonto = Math.max(b.tonto, 0.08);
    piscarDano(); som('dor', 0.9); atualizarHud();
    if (b.vida <= 0) morrer(b, fonte, zona === 'cerebro', 'arqueiro');
    return r;
  }
  aplicarEfeitos(b, osso, zona, nivel, golpe, fonte, r);
  if (b.ehHeroi) { piscarDano(); if (nivel > 0) som('dor', 0.7); b.efeitosRecentes = r.efeitos[0] || (nivel === 0 ? 'ferimento raso' : 'ferimento ' + (nivel === 1 ? 'médio' : 'profundo') + ' no ' + NOME_ZONA[zona]); atualizarHud(); }
  if (vivo && b.vivo()) {
    if (b.vida <= 0) morrer(b, fonte, zona === 'cerebro', r.efeitos[0]);
    else if (b.naoLevanta) incapacitar(b, fonte, r.efeitos[0]);
    else b.tonto = Math.max(b.tonto, [0.1, 0.3, 0.6][nivel]);
  }
  return r;
}
function aplicarEfeitos(b, osso, zona, nivel, golpe, fonte, r) {
  const s = osso.indexOf('Left') === 0 ? 'L' : 'R';
  const corte = golpe === 'corte' || golpe === 'explosao';
  const fura = golpe === 'perfuracao';
  const impacto = golpe === 'impacto';
  if (nivel === 0) { b.vida -= 0.15; if (zona === 'cerebro') b.tonto = Math.max(b.tonto, 0.35); return; }
  switch (zona) {
    case 'cerebro':
      if (nivel === 1) {
        if (fura && Math.random() < 0.5) { b.vida = 0; efeitoDe(b, r, 'flecha na cabeça'); break; }
        b.vida -= 1; b.concussao = 6; b.tonto = Math.max(b.tonto, 1.6); sangrar(b, 0.04);
        efeitoDe(b, r, 'concussão');
        if (Math.random() < 0.25) hemiplegia(b, Math.random() < 0.5 ? 'L' : 'R', r);
      } else {
        if (corte && Math.random() < 0.4 && b.anexado.has('Head')) { cortarMembro(b, 'Head', fonte); efeitoDe(b, r, 'decapitado'); }
        else efeitoDe(b, r, impacto ? 'crânio esmagado' : 'cérebro atingido');
        b.vida = 0;
      }
      break;
    case 'pescoco':
      if (nivel === 1) {
        b.vida -= 0.8;
        if (Math.random() < 0.35) { sangrar(b, 0.55, true); efeitoDe(b, r, 'artéria do pescoço'); }
        else if (Math.random() < 0.15) paralisia(b, 'total', r);
        else sangrar(b, 0.1);
      } else if (corte && Math.random() < 0.55 && b.anexado.has('Head')) {
        cortarMembro(b, 'Head', fonte); efeitoDe(b, r, 'decapitado'); b.vida = 0;
      } else {
        b.vida -= 1.5; sangrar(b, 1.6, true); efeitoDe(b, r, 'garganta cortada');
        if (Math.random() < 0.3) paralisia(b, 'total', r);
      }
      break;
    case 'peito':
      if (nivel === 1) {
        b.vida -= 1; sangrar(b, 0.12);
        if (Math.random() < 0.12) { b.lentidao = Math.min(b.lentidao, 0.75); efeitoDe(b, r, 'pulmão perfurado'); }
      } else if (Math.random() < (fura ? 0.5 : 0.35)) { b.vida = 0; efeitoDe(b, r, 'coração'); }
      else { b.vida -= 1.5; sangrar(b, 0.8, true); efeitoDe(b, r, 'hemorragia no peito'); derrubar(b, 1.5); }
      break;
    case 'abdomen':
      if (nivel === 1) { b.vida -= 0.8; sangrar(b, 0.15); }
      else { b.vida -= 1.2; sangrar(b, 0.5); efeitoDe(b, r, 'órgãos atingidos'); derrubar(b, 2); }
      break;
    case 'costas':
      if (nivel === 1) { b.vida -= 0.8; sangrar(b, 0.08); if (Math.random() < 0.35) paralisia(b, 'pernas', r); }
      else { b.vida -= 1.5; sangrar(b, 0.3); paralisia(b, Math.random() < 0.3 ? 'total' : 'pernas', r); }
      break;
    default: {
      if (nivel === 1) {
        b.vida -= 0.4; sangrar(b, 0.08);
        const pFrat = impacto ? 0.55 : 0.28, pNervo = corte ? 0.25 : 0.12;
        if (zona !== 'mao' && zona !== 'pe' && Math.random() < pFrat) fraturar(b, osso, zona, s, r);
        else if (Math.random() < pNervo) nervo(b, zona, s, r);
        if (zona === 'coxa' && Math.random() < 0.15) { sangrar(b, 0.35, true); efeitoDe(b, r, 'artéria da coxa'); }
        if (zona === 'mao' && s === 'R' && Math.random() < 0.5) { b.semArma = true; efeitoDe(b, r, 'soltou a arma'); }
        if (zona === 'pe') { b.lentidao = Math.min(b.lentidao, 0.6); efeitoDe(b, r, 'mancando'); }
      } else {
        b.vida -= 0.8;
        const arranca = corte || (fura && (zona === 'mao' || zona === 'pe' || zona === 'antebraco' || zona === 'canela') && Math.random() < 0.45);
        if (arranca && CORTAVEIS.has(osso)) {
          const x = Math.random();
          if (x < 0.55) { sangrar(b, 0.6, true); cortarMembro(b, osso, fonte); efeitoDe(b, r, 'amputado'); }
          else if (x < 0.85) { pendurar(b, osso, zona, s, r); sangrar(b, 0.45, true); }
          else { fraturar(b, osso, zona, s, r); nervo(b, zona, s, r); sangrar(b, 0.35, true); efeitoDe(b, r, 'osso cortado'); }
        } else {
          fraturar(b, osso, zona, s, r);
          if (Math.random() < 0.5) nervo(b, zona, s, r);
          sangrar(b, fura ? 0.3 : 0.2, fura);
          efeitoDe(b, r, fura ? 'osso perfurado' : 'fratura exposta');
        }
      }
    }
  }
}

// ---------- Morte, incapacidade, sangramento ----------
const MENSAGEM = { 'coluna: pernas paralisadas': 'COLUNA QUEBRADA!', 'paralisia total': 'PARALISIA TOTAL!', 'coração': 'NO CORAÇÃO!', 'garganta cortada': 'GARGANTA!', 'crânio esmagado': 'CRÂNIO ESMAGADO!' };
function contarAbate(b, fonte, cabeca, motivo) {
  if (b.contado) return;
  b.contado = true;
  if (b.time !== 'inimigo') { if (b.time === 'aliado') jogo.aliadosPerdidos++; return; }
  jogo.abates++;
  if (fonte === 'jogador') {
    jogo.combo = jogo.tCombo > 0 ? jogo.combo + 1 : 1;
    jogo.tCombo = 2.2;
    jogo.pontos += b.D.pontos * Math.min(jogo.combo, 6) + (cabeca ? 50 : 0);
    jogo.chuva = Math.min(8, jogo.chuva + 1);
    jogo.ouro += 10;
    if (motivo === 'execução') { estalo('EXECUÇÃO!'); jogo.lento = 0.7; }
    else if (cabeca && motivo !== 'decapitado') { estalo('NA CABEÇA!'); jogo.lento = 0.55; }
    else if (MENSAGEM[motivo]) estalo(MENSAGEM[motivo]);
    else if (jogo.combo >= 3) estalo('COMBO ×' + Math.min(jogo.combo, 6));
  } else if (fonte === 'aliado') jogo.ouro += 4;
}
function morrer(b, fonte, cabeca, motivo) {
  if (!b.vivo()) return;
  b.estado = 'morto'; b.forca = 0; b.tMorto = 0; b.tEstado = 0;
  contarAbate(b, fonte, cabeca, motivo);
  if (b.time === 'jogador') {
    som('dor', 1);
    if (b.tipo === 'jogador') for (const n of ['chest', 'neck', 'head']) b.ant[P[n]].z -= 3 * PASSO;
    fimDeJogo(b.tipo === 'jogador' ? 'arqueiro' : 'heroi');
  }
  atualizarHud();
}
function incapacitar(b, fonte, motivo) {
  b.naoLevanta = true;
  if (b.estado === 'ativo' || b.estado === 'levantando') { b.estado = 'caido'; b.tEstado = 0; b.forca = 0; b.vel = 0; b.ataqueF = 0; }
  contarAbate(b, fonte, false, motivo);
  if (b.ehHeroi) fimDeJogo('heroi');
}
function atualizarSangramento(dt) {
  for (const b of BONECOS) {
    if (!b.vivo()) continue;
    if (b.concussao > 0) { b.concussao -= dt; b.moleza = Math.min(0.9, b.molezaBase + 0.22); if (b.concussao <= 0) b.moleza = b.molezaBase; }
    if (b.sangria <= 0) continue;
    b.vida -= b.sangria * dt;
    b.sangria *= Math.exp(-dt * 0.015);
    if (b.sangria < 0.005) b.sangria = 0;
    if (b.vida <= 0) morrer(b, b.ultimaFonte, false, 'sangrou');
  }
  // herói: o sangramento dele cai mais rápido (ele aperta a ferida)
  if (jogador && jogador.ehHeroi && jogador.sangria > 0) jogador.sangria *= Math.exp(-dt * 0.12);
}
// O curandeiro entre ondas: fecha feridas e tala nos ossos (membros arrancados não voltam)
function curar(b, quanto) {
  b.vida = Math.min(b.D.vida, b.vida + quanto);
  b.sangria = 0; b.concussao = 0; b.moleza = b.molezaBase;
  b.fraturas.clear(); b.lentidao = 1; b.golpeMult = 1;
  for (let i = 0; i < NP; i++) if (!b.fora[i]) b.fraqueza[i] = 1;
  if (b.anexado.has('RightHand')) b.semArma = !b.D.arma && !b.D.arco;
  if (b.anexado.has('LeftHand') && b.D.escudo) b.temEscudo = true;
  if (b.efeitos) b.efeitos.clear();
  for (const m of MARCAS) if (m.corpo === b) m.sangra = 0;
}
