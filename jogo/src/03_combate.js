
// =====================================================================
//  COMBATE: flechas (uma única malha instanciada), acertos por cápsula,
//  dano por parte do corpo, sangue, explosões e sons sintetizados
// =====================================================================

// ---------- Som (gerado na hora, nada para baixar) ----------
let audio = null, somLigado = true, ruidoBuf = null;
function iniciarAudio() {
  if (audio) { if (audio.state === 'suspended') audio.resume(); return; }
  try {
    audio = new (window.AudioContext || window.webkitAudioContext)();
    ruidoBuf = audio.createBuffer(1, audio.sampleRate * 1.2, audio.sampleRate);
    const d = ruidoBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  } catch (e) { audio = null; }
}
let somRecente = 0;
function som(tipo, vol) {
  if (!audio || !somLigado) return;
  const t = audio.currentTime;
  if (tipo !== 'explosao' && tipo !== 'trombeta' && t - somRecente < 0.025) return;
  somRecente = t;
  const saida = audio.createGain(); saida.connect(audio.destination);
  const v = (vol || 1) * 0.5;
  const ruido = (dur, freq, q, tipoF) => {
    const s = audio.createBufferSource(); s.buffer = ruidoBuf;
    const f = audio.createBiquadFilter(); f.type = tipoF || 'bandpass'; f.frequency.value = freq; f.Q.value = q || 1;
    s.connect(f); f.connect(saida); s.start(t, Math.random() * 0.5, dur); return f;
  };
  const osc = (tipoO, f0, f1, dur) => {
    const o = audio.createOscillator(); o.type = tipoO; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    o.connect(saida); o.start(t); o.stop(t + dur + 0.02); return o;
  };
  if (tipo === 'tiro') { saida.gain.setValueAtTime(v * 0.5, t); saida.gain.exponentialRampToValueAtTime(0.001, t + 0.18); osc('triangle', 480, 140, 0.16); ruido(0.08, 2400, 0.7); }
  else if (tipo === 'carne') { saida.gain.setValueAtTime(v * 0.9, t); saida.gain.exponentialRampToValueAtTime(0.001, t + 0.16); ruido(0.12, 420, 0.9, 'lowpass'); osc('sine', 140, 60, 0.12); }
  else if (tipo === 'corte') { saida.gain.setValueAtTime(v * 0.9, t); saida.gain.exponentialRampToValueAtTime(0.001, t + 0.28); ruido(0.25, 900, 1.6); osc('sawtooth', 90, 40, 0.18); }
  else if (tipo === 'madeira') { saida.gain.setValueAtTime(v * 0.8, t); saida.gain.exponentialRampToValueAtTime(0.001, t + 0.2); ruido(0.12, 320, 2.5); osc('square', 110, 70, 0.08); }
  else if (tipo === 'chao') { saida.gain.setValueAtTime(v * 0.35, t); saida.gain.exponentialRampToValueAtTime(0.001, t + 0.1); ruido(0.06, 700, 1.2); }
  else if (tipo === 'metal') { saida.gain.setValueAtTime(v * 0.5, t); saida.gain.exponentialRampToValueAtTime(0.001, t + 0.3); osc('triangle', 1400, 900, 0.25); ruido(0.05, 3500, 3); }
  else if (tipo === 'explosao') { saida.gain.setValueAtTime(v * 1.4, t); saida.gain.exponentialRampToValueAtTime(0.001, t + 1.1); const f = ruido(1.0, 900, 0.5, 'lowpass'); f.frequency.exponentialRampToValueAtTime(70, t + 0.9); osc('sine', 90, 30, 0.8); }
  else if (tipo === 'trombeta') { saida.gain.setValueAtTime(0.0001, t); saida.gain.exponentialRampToValueAtTime(v * 0.35, t + 0.08); saida.gain.exponentialRampToValueAtTime(0.001, t + 1.1); const f = audio.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400; f.connect(saida); for (const fr of [196, 294]) { const o = audio.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; o.connect(f); o.start(t); o.stop(t + 1.1); } }
  else if (tipo === 'dor') { saida.gain.setValueAtTime(v * 0.6, t); saida.gain.exponentialRampToValueAtTime(0.001, t + 0.35); osc('sawtooth', 260, 150, 0.3); }
}

// ---------- Partículas: sangue, fogo, lascas (2 chamadas de desenho) ----------
const TEX_BOLINHA = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.beginPath(); g.arc(16, 16, 14, 0, TAU); g.fill();
  return new T.CanvasTexture(c);
})();
class Particulas {
  constructor(n, tamanho, cores) {
    this.n = n;
    this.pos = new Float32Array(n * 3); this.vel = new Float32Array(n * 3); this.vida = new Float32Array(n); this.estado = new Uint8Array(n);
    for (let i = 0; i < n; i++) this.pos[i * 3 + 1] = -999;
    this.geo = new T.BufferGeometry();
    this.geo.setAttribute('position', new T.BufferAttribute(this.pos, 3));
    if (cores) { this.cor = new Float32Array(n * 3); this.geo.setAttribute('color', new T.BufferAttribute(this.cor, 3)); }
    this.mat = new T.PointsMaterial(cores ? { size: tamanho, vertexColors: true, sizeAttenuation: true, depthWrite: false, map: TEX_BOLINHA, alphaTest: 0.4 } : { size: tamanho, color: 0x9a1812, sizeAttenuation: true, map: TEX_BOLINHA, alphaTest: 0.5 });
    this.obj = new T.Points(this.geo, this.mat); this.obj.frustumCulled = false;
    cena.add(this.obj);
    this.prox = 0;
  }
  emitir(x, y, z, vx, vy, vz, vida, cor) {
    const i = this.prox; this.prox = (this.prox + 1) % this.n;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this.vida[i] = vida; this.estado[i] = 1;
    if (cor && this.cor) { this.cor[i * 3] = cor.r; this.cor[i * 3 + 1] = cor.g; this.cor[i * 3 + 2] = cor.b; }
  }
  atualizar(dt, grudar, subir) {
    let algum = false;
    for (let i = 0; i < this.n; i++) {
      if (!this.estado[i]) continue;
      algum = true;
      this.vida[i] -= dt;
      const j = i * 3;
      if (this.vida[i] <= 0) { this.estado[i] = 0; this.pos[j + 1] = -999; continue; }
      if (this.estado[i] === 1) {
        if (subir) { this.vel[j + 1] += 1.2 * dt; this.vel[j] *= 0.96; this.vel[j + 2] *= 0.96; if (this.cor) { const k = 1 - dt * 1.6; this.cor[j] *= k; this.cor[j + 1] *= k * 0.98; this.cor[j + 2] *= k * 0.95; } }
        else this.vel[j + 1] += G * dt;
        this.pos[j] += this.vel[j] * dt; this.pos[j + 1] += this.vel[j + 1] * dt; this.pos[j + 2] += this.vel[j + 2] * dt;
        if (grudar) {
          const h = alturaCampo(this.pos[j], this.pos[j + 2]);
          if (this.pos[j + 1] < h + 0.015) { this.pos[j + 1] = h + 0.015; this.estado[i] = 2; this.vida[i] = Math.min(this.vida[i], rnd(5, 9)); }
        }
      }
    }
    if (algum) this.geo.attributes.position.needsUpdate = true;
    if (algum && this.cor) this.geo.attributes.color.needsUpdate = true;
  }
  limpar() { this.estado.fill(0); for (let i = 0; i < this.n; i++) this.pos[i * 3 + 1] = -999; this.geo.attributes.position.needsUpdate = true; }
}
const sangue = new Particulas(CELULAR ? 700 : 1100, 0.085);
const fogo = new Particulas(CELULAR ? 220 : 360, 0.55, true);
const C_FOGO = [new T.Color('#ffd25a'), new T.Color('#ff8a2a'), new T.Color('#e5452a'), new T.Color('#8a8a8a')];
const C_LASCA = new T.Color('#8a5a2e');

function jatoSangue(p, dir, n, forca) {
  for (let i = 0; i < n; i++) {
    const f = (forca || 2.5) * rnd(0.3, 1.1);
    sangue.emitir(p.x, p.y, p.z, (dir ? dir.x * f : 0) + rnd(-1.4, 1.4), (dir ? dir.y * f : 0) + rnd(0.4, 2.6), (dir ? dir.z * f : 0) + rnd(-1.4, 1.4), rnd(1.5, 3));
  }
}
// esguichos que continuam saindo dos cotos por um tempo
const ESGUICHOS = [];
function esguichar(ponto, tempo) { ESGUICHOS.push({ p: ponto, t: tempo }); }
function atualizarEsguichos(dt) {
  for (let i = ESGUICHOS.length - 1; i >= 0; i--) {
    const e = ESGUICHOS[i];
    e.t -= dt;
    if (e.t <= 0) { ESGUICHOS.splice(i, 1); continue; }
    const n = Math.random() < 0.6 ? 2 : 1;
    for (let k = 0; k < n; k++) sangue.emitir(e.p.x, e.p.y, e.p.z, rnd(-1.2, 1.2), rnd(1.0, 3.2) * Math.min(1, e.t + 0.3), rnd(-1.2, 1.2), rnd(1.2, 2.2));
  }
}

// ---------- Flechas ----------
const MAX_FLECHAS = CELULAR ? 110 : 160;
function geoFlecha() {
  const pecas = [];
  const pint = (g, hex) => { g.deleteAttribute('uv'); const c = new T.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new T.BufferAttribute(a, 3)); pecas.push(g); };
  const haste = new T.CylinderGeometry(0.011, 0.011, 0.78, 4); haste.rotateX(Math.PI / 2); haste.translate(0, 0, -0.43); pint(haste, '#9c7446');
  const ponta = new T.ConeGeometry(0.026, 0.09, 4); ponta.rotateX(Math.PI / 2); ponta.translate(0, 0, -0.04); pint(ponta, '#d9dde3');
  for (const r of [0, Math.PI / 2]) { const pena = new T.BoxGeometry(0.075, 0.003, 0.13); pena.rotateZ(r); pena.translate(0, 0, -0.76); pint(pena, '#f1ece0'); }
  return T.BufferGeometryUtils.mergeBufferGeometries(pecas, false);
}
const malhaFlechas = new T.InstancedMesh(geoFlecha(), new T.MeshLambertMaterial({ vertexColors: true }), MAX_FLECHAS);
malhaFlechas.instanceMatrix.setUsage(T.DynamicDrawUsage);
malhaFlechas.frustumCulled = false;
cena.add(malhaFlechas);
const C_NORMAL = new T.Color(1, 1, 1), C_EXPLO = new T.Color('#ff6a3a'), C_INIMIGA = new T.Color('#c9a27a');
const FLECHAS = [];
for (let i = 0; i < MAX_FLECHAS; i++) {
  FLECHAS.push({ ativa: false, estado: 0, p: new T.Vector3(), v: new T.Vector3(), dono: 'j', tipo: 'normal', osso: null, corpo: null, local: new T.Matrix4(), mundo: new T.Matrix4(), idade: 0, ordem: 0 });
  malhaFlechas.setColorAt(i, C_NORMAL);
}
const _escondida = new T.Matrix4().makeScale(0, 0, 0);
for (let i = 0; i < MAX_FLECHAS; i++) malhaFlechas.setMatrixAt(i, _escondida);
let ordemFlecha = 0;
function novaFlecha() {
  let livre = FLECHAS.find(f => !f.ativa);
  if (!livre) {
    let velha = null;
    for (const f of FLECHAS) if (f.estado !== 0 && (!velha || f.ordem < velha.ordem)) velha = f;
    livre = velha || FLECHAS[0];
  }
  livre.ativa = true; livre.ordem = ordemFlecha++; livre.idade = 0; livre.osso = null; livre.corpo = null;
  return livre;
}
const _z1 = new T.Vector3(0, 0, 1), _qa = new T.Quaternion(), _um = new T.Vector3(1, 1, 1), _pa = new T.Vector3(), _pb = new T.Vector3(), _ph = new T.Vector3(), _inv4 = new T.Matrix4();
function atirarFlecha(origem, vel, dono, tipo) {
  const f = novaFlecha();
  f.estado = 0; f.p.copy(origem); f.v.copy(vel); f.dono = dono; f.tipo = tipo || 'normal';
  malhaFlechas.setColorAt(FLECHAS.indexOf(f), f.tipo === 'explosiva' ? C_EXPLO : (dono === 'i' ? C_INIMIGA : C_NORMAL));
  if (malhaFlechas.instanceColor) malhaFlechas.instanceColor.needsUpdate = true;
  return f;
}

// Distância entre dois segmentos (Ericson); resultado em SS
const SS = { s: 0, t: 0, d2: 0 };
function segSeg(p1, q1, p2, q2) {
  const d1x = q1.x - p1.x, d1y = q1.y - p1.y, d1z = q1.z - p1.z;
  const d2x = q2.x - p2.x, d2y = q2.y - p2.y, d2z = q2.z - p2.z;
  const rx = p1.x - p2.x, ry = p1.y - p2.y, rz = p1.z - p2.z;
  const a = d1x * d1x + d1y * d1y + d1z * d1z, e = d2x * d2x + d2y * d2y + d2z * d2z, f = d2x * rx + d2y * ry + d2z * rz;
  let s, t;
  if (a <= 1e-9 && e <= 1e-9) { s = 0; t = 0; }
  else if (a <= 1e-9) { s = 0; t = clamp(f / e, 0, 1); }
  else {
    const c = d1x * rx + d1y * ry + d1z * rz;
    if (e <= 1e-9) { t = 0; s = clamp(-c / a, 0, 1); }
    else {
      const b = d1x * d2x + d1y * d2y + d1z * d2z, den = a * e - b * b;
      s = den !== 0 ? clamp((b * f - c * e) / den, 0, 1) : 0;
      t = (b * s + f) / e;
      if (t < 0) { t = 0; s = clamp(-c / a, 0, 1); } else if (t > 1) { t = 1; s = clamp((b - c) / a, 0, 1); }
    }
  }
  const cx = p1.x + d1x * s - (p2.x + d2x * t), cy = p1.y + d1y * s - (p2.y + d2y * t), cz = p1.z + d1z * s - (p2.z + d2z * t);
  SS.s = s; SS.t = t; SS.d2 = cx * cx + cy * cy + cz * cz;
  return SS;
}
// Testa um segmento (A→B) contra o corpo; devolve o primeiro acerto
const ACERTO = { s: 2, corpo: null, osso: null, escudo: false };
const _ce = new T.Vector3(), _ne = new T.Vector3(), _ab = new T.Vector3();
function testarBoneco(b, A, B, extra) {
  const pts = b.pts, k = b.k;
  const centro = pts[P.pelvis];
  _ab.subVectors(B, A);
  const L = _ab.length();
  // descarte rápido
  const tC = clamp(_d.subVectors(centro, A).dot(_ab) / (L * L || 1), 0, 1);
  _f.copy(A).addScaledVector(_ab, tC);
  if (_f.distanceToSquared(centro) > (1.6 * k + extra) ** 2) return;
  // escudo (disco)
  if (b.temEscudo && b.anexado.has('LeftHand')) {
    const m = b.ossos.LeftHand.matrixWorld;
    _ce.set(0.005 * k, -0.1 * k, 0.005 * k).applyMatrix4(m);
    _ne.set(0, -1, 0).transformDirection(m);
    const den = _ab.dot(_ne);
    if (Math.abs(den) > 1e-5) {
      const s = _d.subVectors(_ce, A).dot(_ne) / den;
      if (s >= 0 && s <= 1 && s < ACERTO.s) {
        _f.copy(A).addScaledVector(_ab, s);
        if (_f.distanceToSquared(_ce) < (0.31 * k) ** 2) { ACERTO.s = s; ACERTO.corpo = b; ACERTO.osso = 'LeftHand'; ACERTO.escudo = true; }
      }
    }
  }
  // tronco
  segSeg(A, B, pts[P.pelvis], pts[P.neck]);
  if (SS.d2 < (0.16 * k + extra) ** 2 && SS.s < ACERTO.s) { ACERTO.s = SS.s; ACERTO.corpo = b; ACERTO.osso = SS.t < 0.33 ? 'Hips' : SS.t < 0.66 ? 'Spine' : 'Chest'; ACERTO.escudo = false; }
  for (const c of b.cadeias) {
    if (c[0] === 'Head') {
      const ph = pts[P.head];
      const t = clamp(_d.subVectors(ph, A).dot(_ab) / (L * L || 1), 0, 1);
      _f.copy(A).addScaledVector(_ab, t);
      if (_f.distanceToSquared(ph) < (0.13 * k + extra) ** 2 && t < ACERTO.s) { ACERTO.s = t; ACERTO.corpo = b; ACERTO.osso = 'Head'; ACERTO.escudo = false; }
      continue;
    }
    segSeg(A, B, pts[c[2]], pts[c[3]]);
    if (SS.d2 < (c[4] + extra) ** 2 && SS.s < ACERTO.s) { ACERTO.s = SS.s; ACERTO.corpo = b; ACERTO.osso = c[0]; ACERTO.escudo = false; }
  }
}
function testarPedaco(pd, A, B) {
  for (const c of pd.cadeias) {
    segSeg(A, B, pd.pts[c.a], pd.pts[c.c]);
    if (SS.d2 < (c.raio + 0.02) ** 2 && SS.s < ACERTO.s) { ACERTO.s = SS.s; ACERTO.corpo = pd; ACERTO.osso = c.nome; ACERTO.escudo = false; }
  }
}
function testarSegmento(A, B, dono, extra) {
  ACERTO.s = 2; ACERTO.corpo = null; ACERTO.osso = null; ACERTO.escudo = false;
  for (const b of BONECOS) {
    if (b.afundando) continue;
    if (dono === 'j' && b.time !== 'inimigo') continue;
    if (dono === 'i' && b.time === 'inimigo') continue;
    testarBoneco(b, A, B, extra || 0);
  }
  if (dono === 'j') for (const pd of PEDACOS) testarPedaco(pd, A, B);
  return ACERTO;
}
// segmento contra caixas (método das placas)
function segCaixa(A, B, c) {
  let t0 = 0, t1 = 1;
  const eixos = [['x', c.x0, c.x1], ['y', -50, c.y1], ['z', c.z0, c.z1]];
  for (const [e, lo, hi] of eixos) {
    const d = B[e] - A[e];
    if (Math.abs(d) < 1e-9) { if (A[e] < lo || A[e] > hi) return 2; continue; }
    let ta = (lo - A[e]) / d, tb = (hi - A[e]) / d;
    if (ta > tb) { const x = ta; ta = tb; tb = x; }
    t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
    if (t0 > t1) return 2;
  }
  return t0;
}

function cravarNoOsso(f, corpo, nomeOsso, ponto, dir) {
  const osso = corpo.ossos ? corpo.ossos[nomeOsso] : corpo.dono.ossos[nomeOsso];
  if (!osso) { f.estado = 2; return; }
  osso.updateMatrixWorld(true);
  _qa.setFromUnitVectors(_z1, dir);
  _ph.copy(ponto).addScaledVector(dir, 0.07);
  f.mundo.compose(_ph, _qa, _um);
  _inv4.copy(osso.matrixWorld).invert();
  f.local.multiplyMatrices(_inv4, f.mundo);
  f.osso = osso; f.corpo = corpo.ossos ? corpo : corpo.dono; f.estado = 1;
}
function empurrarCorpo(corpo, ponto, dir, forca) {
  const pts = corpo.pts, ant = corpo.ant;
  let melhor = -1, md = Infinity;
  for (let i = 0; i < pts.length; i++) {
    if (corpo.fora && corpo.fora[i]) continue;
    const d = pts[i].distanceToSquared(ponto);
    if (d < md) { md = d; melhor = i; }
  }
  if (melhor < 0) return;
  ant[melhor].addScaledVector(dir, -forca * PASSO);
  if (corpo.ossos) ant[P.pelvis].addScaledVector(dir, -forca * 0.25 * PASSO);
  if (corpo.acordar) corpo.acordar(); else { corpo.dorme = false; corpo.tCalmo = 0; }
}

const _dirF = new T.Vector3();
function atualizarFlechas(dt) {
  for (let i = 0; i < MAX_FLECHAS; i++) {
    const f = FLECHAS[i];
    if (!f.ativa) continue;
    f.idade += dt;
    if (f.estado === 0) {
      _pa.copy(f.p);
      f.v.y += G * dt;
      f.p.addScaledVector(f.v, dt);
      _dirF.copy(f.v).normalize();
      // ponta um pouco à frente para não atravessar nada fino
      _pb.copy(f.p).addScaledVector(_dirF, 0.05);
      const ac = testarSegmento(_pa, _pb, f.dono, 0);
      let sMelhor = ac.s, tipoAcerto = ac.corpo ? 'corpo' : null;
      let caixaAcerto = null;
      for (const c of CAIXAS) {
        if (!c.ativa) continue;
        const s = segCaixa(_pa, _pb, c);
        if (s < sMelhor) { sMelhor = s; tipoAcerto = 'caixa'; caixaAcerto = c; }
      }
      if (_pb.y < alturaCampo(_pb.x, _pb.z)) {
        let lo = 0, hi = 1;
        for (let k = 0; k < 6; k++) { const m = (lo + hi) / 2; _ph.lerpVectors(_pa, _pb, m); if (_ph.y < alturaCampo(_ph.x, _ph.z)) hi = m; else lo = m; }
        if (hi < sMelhor) { sMelhor = hi; tipoAcerto = 'chao'; }
      }
      // inimigos acertando o jogador por cima da muralha
      if (tipoAcerto) {
        _ph.lerpVectors(_pa, _pb, Math.min(1, sMelhor));
        if (f.tipo === 'explosiva') { explodir(_ph.clone()); f.ativa = false; malhaFlechas.setMatrixAt(i, _escondida); continue; }
        if (tipoAcerto === 'corpo') {
          const corpo = ac.corpo;
          if (ac.escudo) { cravarNoOsso(f, corpo, 'LeftHand', _ph, _dirF); empurrarCorpo(corpo, _ph, _dirF, 1.5); som('madeira', 0.7); }
          else {
            cravarNoOsso(f, corpo, ac.osso, _ph, _dirF);
            const forca = f.dono === 'j' ? 5.5 : 3;
            empurrarCorpo(corpo, _ph, _dirF, forca);
            if (corpo.ossos) ferir(corpo, ac.osso, f.dono === 'j' ? 1.25 : 1, _dirF, _ph, f.dono === 'j' ? 'jogador' : 'inimigo', 'flecha');
            else { jatoSangue(_ph, _dirF, 4, 1.5); som('carne', 0.5); }
          }
        } else {
          f.p.copy(_ph).addScaledVector(_dirF, tipoAcerto === 'chao' ? 0.18 : 0.08);
          f.estado = 2;
          _qa.setFromUnitVectors(_z1, _dirF);
          f.mundo.compose(f.p, _qa, _um);
          som(tipoAcerto === 'chao' ? 'chao' : 'madeira', 0.4);
        }
        if (f.estado === 1) malhaFlechas.setMatrixAt(i, f.mundo.multiplyMatrices(f.osso.matrixWorld, f.local));
        else if (f.estado === 2) malhaFlechas.setMatrixAt(i, f.mundo);
        continue;
      }
      if (f.p.y < -20 || f.idade > 8) { f.ativa = false; malhaFlechas.setMatrixAt(i, _escondida); continue; }
      _qa.setFromUnitVectors(_z1, _dirF);
      f.mundo.compose(f.p, _qa, _um);
      malhaFlechas.setMatrixAt(i, f.mundo);
    } else if (f.estado === 1) {
      if (!f.osso.parent) { f.ativa = false; malhaFlechas.setMatrixAt(i, _escondida); continue; }
      malhaFlechas.setMatrixAt(i, f.mundo.multiplyMatrices(f.osso.matrixWorld, f.local));
    } else if (f.idade > 25) { f.ativa = false; malhaFlechas.setMatrixAt(i, _escondida); }
  }
  malhaFlechas.instanceMatrix.needsUpdate = true;
}
function soltarFlechasDe(corpo) {
  for (let i = 0; i < MAX_FLECHAS; i++) {
    const f = FLECHAS[i];
    if (f.ativa && f.estado === 1 && f.corpo === corpo) { f.ativa = false; malhaFlechas.setMatrixAt(i, _escondida); }
  }
}
function limparFlechas() {
  for (let i = 0; i < MAX_FLECHAS; i++) { FLECHAS[i].ativa = false; malhaFlechas.setMatrixAt(i, _escondida); }
  malhaFlechas.instanceMatrix.needsUpdate = true;
}

// Ângulo de lançamento para acertar um ponto (arco baixo)
const _hd = new T.Vector3();
function balistica(origem, alvo, v, saida) {
  _hd.set(alvo.x - origem.x, 0, alvo.z - origem.z);
  const dx = _hd.length(), dy = alvo.y - origem.y, g = -G;
  _hd.multiplyScalar(1 / (dx || 1));
  const v2 = v * v, disc = v2 * v2 - g * (g * dx * dx + 2 * dy * v2);
  const ang = disc < 0 ? Math.PI / 4 : Math.atan((v2 - Math.sqrt(disc)) / (g * dx || 1));
  saida.set(_hd.x * Math.cos(ang) * v, Math.sin(ang) * v, _hd.z * Math.cos(ang) * v);
  return { ang, tempo: dx / (v * Math.cos(ang) || 1) };
}

// ---------- Explosão ----------
let tremor = 0;
function explodir(c) {
  som('explosao', 1);
  tremor = Math.max(tremor, 0.55);
  luzExplosao.position.copy(c).y += 1; luzExplosao.intensity = 4;
  for (let i = 0; i < (CELULAR ? 34 : 50); i++) {
    const a = Math.random() * TAU, e = Math.random(), sp = rnd(2, 7);
    fogo.emitir(c.x, c.y + 0.3, c.z, Math.cos(a) * sp * (1 - e * 0.5), rnd(2, 7), Math.sin(a) * sp * (1 - e * 0.5), rnd(0.5, 1.1), C_FOGO[Math.floor(Math.random() * 3)]);
  }
  for (let i = 0; i < 14; i++) fogo.emitir(c.x + rnd(-0.6, 0.6), c.y + 0.4, c.z + rnd(-0.6, 0.6), rnd(-1, 1), rnd(0.5, 2), rnd(-1, 1), rnd(1, 1.8), C_FOGO[3]);
  const R = 4.5;
  const empurrar = corpo => {
    const pts = corpo.pts, ant = corpo.ant;
    let perto = false;
    for (let i = 0; i < pts.length; i++) {
      if (corpo.fora && corpo.fora[i]) continue;
      _d.subVectors(pts[i], c);
      const d = _d.length();
      if (d > R) continue;
      perto = true;
      _d.multiplyScalar(1 / (d || 1)); _d.y += 0.6; _d.normalize();
      ant[i].addScaledVector(_d, -16 * (1 - d / R) * PASSO);
    }
    if (perto) { if (corpo.acordar) corpo.acordar(); else { corpo.dorme = false; corpo.tCalmo = 0; } }
  };
  for (const b of BONECOS.slice()) {
    if (b.time === 'jogador' || b.afundando) continue;
    const d = b.pts[P.pelvis].distanceTo(c);
    if (d > R + 1) continue;
    empurrar(b);
    if (b.time !== 'inimigo') continue;
    const f = 1 - clamp(d / R, 0, 1);
    if (b.vivo()) { b.tonto = 1; ferir(b, 'Spine', 5 * Math.pow(f, 0.7), null, b.pts[P.chest], 'jogador', 'explosao'); }
    for (const c2 of b.cadeias.slice()) {
      if (!CORTAVEIS.has(c2[0])) continue;
      const dm = b.pts[c2[3]].distanceTo(c);
      if (dm < 2.6 && Math.random() < 0.7 * (1 - dm / 2.6)) cortarMembro(b, c2[0], 'jogador');
    }
  }
  for (const pd of PEDACOS) empurrar(pd);
}

// ---------- Dano ----------
const jogo = { estado: 'menu', pontos: 0, abates: 0, onda: 0, combo: 0, tCombo: 0, portao: 100, chuva: 0, tripla: 3, explosiva: 2, lento: 0, recorde: 0 };
function cortarMembro(b, nome, fonte) {
  const ch = b.cadeias.find(c => c[0] === nome);
  if (!ch) return false;
  const pontoCorte = b.pts[ch[2]];
  const ped = b.cortar(nome);
  if (!ped) return false;
  som('corte', 0.9);
  _d.subVectors(ped.pts[1] || ped.pts[0], pontoCorte).normalize();
  jatoSangue(pontoCorte, _d, 14, 3);
  esguichar(pontoCorte, 1.4);
  esguichar(ped.pts[0], 1.0);
  empurrarCorpo(ped, ped.pts[0], _d, 3.5);
  if (fonte === 'jogador' && b.time === 'inimigo') {
    jogo.pontos += 25;
    if (nome === 'Head') estalo('DECAPITADO!');
  }
  if (nome === 'Head' && b.vivo()) morrer(b, fonte, true);
  else if (b.perneta && b.vivo() && b.estado !== 'caido') { b.estado = 'caido'; b.tEstado = 0; b.forca = 0; }
  return true;
}
function ferir(b, osso, dano, dir, ponto, fonte, golpe) {
  const vivo = b.vivo();
  b.acordar();
  if (dir) jatoSangue(ponto, dir, golpe === 'explosao' ? 6 : 9, 2.2);
  if (golpe !== 'explosao') som('carne', 0.8);
  if (b.time === 'jogador') {
    if (!vivo) return;
    const perda = osso === 'Head' ? 2 : 1;
    b.vida -= perda;
    b.tonto = Math.max(b.tonto, 0.08);
    piscarDano();
    som('dor', 0.9);
    atualizarHud();
    if (b.vida <= 0) morrer(b, fonte, false);
    return;
  }
  if (osso === 'Head') {
    if (vivo) b.vida = 0;
    if (Math.random() < (golpe === 'explosao' ? 0.75 : golpe === 'espada' ? 0.45 : 0.38)) cortarMembro(b, 'Head', fonte);
    if (b.vivo()) morrer(b, fonte, true);
    return;
  }
  if (OSSOS_TRONCO.has(osso) || osso === 'Hips') b.vida -= dano;
  else if (CORTAVEIS.has(osso)) {
    b.danoOsso[osso] = (b.danoOsso[osso] || 0) + dano;
    const chance = golpe === 'espada' ? 0.45 : golpe === 'explosao' ? 0.7 : 0.5;
    if (b.danoOsso[osso] >= 1.6 || Math.random() < chance) cortarMembro(b, osso, fonte);
    b.vida -= dano * 0.55;
  }
  if (vivo && b.vivo() && b.vida <= 0) morrer(b, fonte, false);
  else if (vivo && b.vivo()) b.tonto = Math.max(b.tonto, golpe === 'espada' ? 0.35 : 0.22);
}
function morrer(b, fonte, cabeca) {
  if (!b.vivo()) return;
  b.estado = 'morto'; b.forca = 0; b.tMorto = 0; b.tEstado = 0;
  if (b.time === 'inimigo') {
    jogo.abates++;
    if (fonte === 'jogador') {
      jogo.combo = jogo.tCombo > 0 ? jogo.combo + 1 : 1;
      jogo.tCombo = 2.2;
      jogo.pontos += b.D.pontos * Math.min(jogo.combo, 6) + (cabeca ? 50 : 0);
      jogo.chuva = Math.min(8, jogo.chuva + 1);
      if (cabeca) { estalo('NA CABEÇA!'); jogo.lento = 0.55; }
      else if (jogo.combo >= 3) estalo('COMBO ×' + Math.min(jogo.combo, 6));
    }
  } else if (b.time === 'jogador') {
    som('dor', 1);
    for (const n of ['chest', 'neck', 'head']) b.ant[P[n]].z -= 3 * PASSO;
    fimDeJogo('arqueiro');
  }
  atualizarHud();
}
