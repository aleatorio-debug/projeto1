/*
 * ragdoll.js — humanoide 3D com ragdoll ativo para three.js r128 (UMD, global THREE)
 *
 * Extraído de um jogo que funcionou no celular. Contém:
 *   - esqueleto de 19 ossos com nomes Mixamo (Hips, Spine, Chest, Neck, Head, Left/Right Shoulder/Arm/ForeArm/Hand/UpLeg/Leg/Foot)
 *   - malha única com skinning por personagem (1 chamada de desenho), cores por vértice
 *   - física Verlet: 22 partículas, hastes rígidas, faixas de limite, dobradiças, colisão tronco×membros
 *   - músculos: cada partícula é puxada para uma pose-alvo ("fantasma") gerada por código
 *   - queda automática, levantar sozinho, morrer (fica mole), dormir quando parado
 *   - desmembramento: b.cortar('LeftArm') solta o osso e os filhos como um pedaço com física própria
 *   - teste de acerto por cápsulas (flechas, toques, espadas)
 *
 * Requer: three.js r128 e examples/js/utils/BufferGeometryUtils.js (mesma versão).
 * Uso:
 *   const R = criarRagdoll({ cena, alturaChao: (x, z) => 0, caixas: [] });
 *   const b = new R.Boneco('soldado', 0, 0, 0);   // tipo, x, z, rumo (0 = olhando para +Z)
 *   b.ia = (b, dt) => { b.velAlvo = 1.3; b.rumoAlvo = 0; b.acao = 'andar'; };
 *   // a cada quadro:  R.simular(dt);  renderer.render(cena, camera);
 */
(function (global) {
'use strict';
global.criarRagdoll = function (cfg) {
const T = THREE;
cfg = cfg || {};
const cena = cfg.cena;
const alturaCampo = cfg.alturaChao || (() => 0);           // altura do terreno em (x, z)
const chaoEm = cfg.chaoEm || alturaCampo;                   // chão incluindo topo de caixas (para a pose-alvo)
const CAIXAS = cfg.caixas || [];                             // [{ x0, x1, y1, z0, z1, ativa: true }]
const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const suave = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const rnd = (a, b) => a + Math.random() * (b - a);
const angDif = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const pos0 = x => Math.max(0, x);
const ZERO3 = [0, 0, 0];

// =====================================================================
//  CORPOS: esqueleto, malha única por personagem (1 chamada de desenho),
//  física de ragdoll (Verlet) com músculos e desmembramento
// =====================================================================
const OSSOS_DEF = [
  ['Hips', null, 0, 0.93, 0], ['Spine', 'Hips', 0, 1.05, 0], ['Chest', 'Spine', 0, 1.22, 0],
  ['Neck', 'Chest', 0, 1.46, 0], ['Head', 'Neck', 0, 1.56, 0]
];
for (const [L, s] of [['Left', 1], ['Right', -1]]) {
  OSSOS_DEF.push(
    [L + 'Shoulder', 'Chest', 0.05 * s, 1.40, 0], [L + 'Arm', L + 'Shoulder', 0.19 * s, 1.40, 0],
    [L + 'ForeArm', L + 'Arm', 0.225 * s, 1.12, -0.01], [L + 'Hand', L + 'ForeArm', 0.24 * s, 0.875, 0.02],
    [L + 'UpLeg', 'Hips', 0.095 * s, 0.90, 0], [L + 'Leg', L + 'UpLeg', 0.09 * s, 0.50, 0.005], [L + 'Foot', L + 'Leg', 0.085 * s, 0.085, -0.01]
  );
}
const NOMES = OSSOS_DEF.map(d => d[0]);
const IDX_OSSO = {}; NOMES.forEach((n, i) => { IDX_OSSO[n] = i; });
const QUADRIL_Y = 0.93;
const CORTAVEIS = new Set(['Head', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot']);
const OSSOS_TRONCO = new Set(['Hips', 'Spine', 'Chest', 'Neck', 'LeftShoulder', 'RightShoulder']);

// nome, osso, deslocamento local, raio, faz parte do tronco rígido, força do músculo
const PONTOS_DEF = [
  ['pelvis', 'Hips', [0, 0, 0], 0.11, 1, 1], ['spine', 'Spine', [0, 0, 0], 0.11, 1, 1], ['chest', 'Chest', [0, 0, 0], 0.11, 1, 1],
  ['neck', 'Neck', [0, 0, 0], 0.05, 1, 1], ['frente', 'Chest', [0, -0.05, 0.12], 0.03, 1, 1],
  ['hipL', 'LeftUpLeg', [0, 0, 0], 0.07, 1, 1], ['hipR', 'RightUpLeg', [0, 0, 0], 0.07, 1, 1],
  ['shoulderL', 'LeftArm', [0, 0, 0], 0.06, 1, 1], ['shoulderR', 'RightArm', [0, 0, 0], 0.06, 1, 1],
  ['head', 'Head', [0, 0.095, 0.005], 0.12, 0, 0.7],
  ['kneeL', 'LeftLeg', [0, 0, 0], 0.05, 0, 0.85], ['kneeR', 'RightLeg', [0, 0, 0], 0.05, 0, 0.85],
  ['ankleL', 'LeftFoot', [0, 0, 0], 0.04, 0, 0.9], ['ankleR', 'RightFoot', [0, 0, 0], 0.04, 0, 0.9],
  ['toeL', 'LeftFoot', [0, -0.055, 0.17], 0.03, 0, 0.7], ['toeR', 'RightFoot', [0, -0.055, 0.17], 0.03, 0, 0.7],
  ['elbowL', 'LeftForeArm', [0, 0, 0], 0.04, 0, 0.55], ['elbowR', 'RightForeArm', [0, 0, 0], 0.04, 0, 0.55],
  ['wristL', 'LeftHand', [0, 0, 0], 0.03, 0, 0.45], ['wristR', 'RightHand', [0, 0, 0], 0.03, 0, 0.45],
  ['tipL', 'LeftHand', [0.01, -0.125, 0.005], 0.025, 0, 0.35], ['tipR', 'RightHand', [-0.01, -0.125, 0.005], 0.025, 0, 0.35]
];
const NP = PONTOS_DEF.length;
const P = {}; PONTOS_DEF.forEach((d, i) => { P[d[0]] = i; });
const MEMBROS = ['elbowL', 'elbowR', 'wristL', 'wristR', 'tipL', 'tipR', 'kneeL', 'kneeR', 'ankleL', 'ankleR', 'toeL', 'toeR'].map(n => P[n]);

// Cadeias: osso, pai do quadro, ponto inicial, ponto final, raio da cápsula
const CADEIAS_DEF = [];
for (const [L, s] of [['Left', 'L'], ['Right', 'R']]) {
  CADEIAS_DEF.push([L + 'Arm', 'T', P['shoulder' + s], P['elbow' + s], 0.065]);
  CADEIAS_DEF.push([L + 'ForeArm', L + 'Arm', P['elbow' + s], P['wrist' + s], 0.05]);
  CADEIAS_DEF.push([L + 'Hand', L + 'ForeArm', P['wrist' + s], P['tip' + s], 0.045]);
  CADEIAS_DEF.push([L + 'UpLeg', 'T', P['hip' + s], P['knee' + s], 0.09]);
  CADEIAS_DEF.push([L + 'Leg', L + 'UpLeg', P['knee' + s], P['ankle' + s], 0.065]);
  CADEIAS_DEF.push([L + 'Foot', L + 'Leg', P['ankle' + s], P['toe' + s], 0.055]);
}
CADEIAS_DEF.push(['Head', 'T', P.neck, P.head, 0.14]);

// ---------- Visual de cada tipo de personagem ----------
const TIPOS_BONECO = {
  soldado:   { time: 'inimigo', vida: 3, k: 1.0, moleza: 0.5, vel: 3.0, corpo: '#a8473a', capacete: '#5b6068', espada: 1, dano: 4, cadencia: 1.0, pontos: 100 },
  escudeiro: { time: 'inimigo', vida: 3, k: 1.02, moleza: 0.45, vel: 1.5, corpo: '#8e3b33', capacete: '#4b5057', espada: 1, escudo: 1, dano: 4, cadencia: 1.1, pontos: 150 },
  arqueiro:  { time: 'inimigo', vida: 2, k: 0.97, moleza: 0.5, vel: 2.6, corpo: '#7a5a36', capuz: '#55402a', arco: 1, dano: 1, cadencia: 3.6, pontos: 150 },
  bruto:     { time: 'inimigo', vida: 8, k: 1.32, moleza: 0.38, vel: 1.35, corpo: '#64281f', capacete: '#3c4046', chifres: 1, machado: 1, dano: 11, cadencia: 1.5, pontos: 300 },
  aliado:    { time: 'aliado', vida: 6, k: 1.0, moleza: 0.42, vel: 3.2, corpo: '#3b66b5', capacete: '#cdd2da', espada: 1, dano: 1, cadencia: 0.95 },
  jogador:   { time: 'jogador', vida: 5, k: 1.0, moleza: 0.25, vel: 0, corpo: '#3d7a59', capuz: '#2e5c44', arco: 1, aljava: 1 }
};
const COR_PELE = '#e1bf9c', COR_BOTA = '#4a3526', COR_METAL = '#cfd4dc', COR_MADEIRA = '#7a5230', COR_CORDA = '#efe6d2';

const MAT_BONECO = new T.MeshLambertMaterial({ vertexColors: true, skinning: true });
const _cor = new T.Color();
function pintar(geo, hex, osso) {
  geo.deleteAttribute('uv');
  const n = geo.attributes.position.count;
  _cor.set(hex);
  const cor = new Float32Array(n * 3), si = new Float32Array(n * 4), sw = new Float32Array(n * 4);
  const idx = IDX_OSSO[osso];
  for (let i = 0; i < n; i++) { cor[i * 3] = _cor.r; cor[i * 3 + 1] = _cor.g; cor[i * 3 + 2] = _cor.b; si[i * 4] = idx; sw[i * 4] = 1; }
  geo.setAttribute('color', new T.BufferAttribute(cor, 3));
  geo.setAttribute('skinIndex', new T.BufferAttribute(si, 4));
  geo.setAttribute('skinWeight', new T.BufferAttribute(sw, 4));
  return geo;
}

const MODELOS_BONECO = {};
function modeloDe(tipo) {
  if (MODELOS_BONECO[tipo]) return MODELOS_BONECO[tipo];
  const D = TIPOS_BONECO[tipo], k = D.k;
  const R = {}; OSSOS_DEF.forEach(d => { R[d[0]] = new T.Vector3(d[2], d[3], d[4]); });
  const pecas = [];
  const add = (geo, osso, cor) => pecas.push(pintar(geo, cor, osso));
  const v = (x, y, z) => new T.Vector3(x, y, z || 0);
  const esfera = (p, r, osso, cor, esc) => {
    const g = new T.SphereGeometry(r, 10, 7);
    if (esc) g.scale(esc[0], esc[1], esc[2]);
    g.translate(p.x, p.y, p.z); add(g, osso, cor);
  };
  const segmento = (a, b, ra, rb, osso, cor) => {
    const dir = new T.Vector3().subVectors(b, a), len = dir.length();
    const g = new T.CylinderGeometry(rb, ra, len, 8, 1, true);
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize());
    g.applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(q));
    const m = new T.Vector3().addVectors(a, b).multiplyScalar(0.5);
    g.translate(m.x, m.y, m.z); add(g, osso, cor);
    esfera(a, ra, osso, cor); esfera(b, rb, osso, cor);
  };
  const tronco = (pts, osso, cor, kk) => {
    const g = new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r * (kk || 1), y)), 12);
    g.scale(1, 1, 0.62); add(g, osso, cor);
  };
  // acessório definido nas coordenadas locais do osso (o osso não tem rotação no repouso)
  const local = (g, osso, cor) => { g.translate(R[osso].x, R[osso].y, R[osso].z); add(g, osso, cor); };

  const C = D.corpo;
  tronco([[0, 0.86], [0.12, 0.87], [0.155, 0.92], [0.16, 0.99], [0.14, 1.07], [0.128, 1.10], [0, 1.10]], 'Hips', C);
  tronco([[0, 1.04], [0.152, 1.04], [0.14, 1.07], [0.128, 1.12], [0.142, 1.21], [0.146, 1.23], [0, 1.23]], 'Spine', C, 0.985);
  tronco([[0, 1.19], [0.138, 1.19], [0.142, 1.21], [0.165, 1.31], [0.172, 1.38], [0.15, 1.44], [0.09, 1.475], [0.05, 1.485], [0, 1.49]], 'Chest', C);
  segmento(v(0, 1.46), v(0, 1.56), 0.048, 0.044, 'Neck', COR_PELE);
  esfera(v(0, 1.655, 0.005), 0.105, 'Head', COR_PELE, [0.92, 1.18, 1.02]);
  esfera(v(0, 1.585, 0.045), 0.06, 'Head', COR_PELE, [1.1, 0.8, 0.9]);
  for (const [L, s] of [['Left', 1], ['Right', -1]]) {
    esfera(v(0.17 * s, 1.41), 0.062, L + 'Arm', C, [1.15, 0.9, 1]);
    segmento(R[L + 'Arm'], R[L + 'ForeArm'], 0.048, 0.038, L + 'Arm', C);
    segmento(R[L + 'ForeArm'], R[L + 'Hand'], 0.037, 0.028, L + 'ForeArm', C);
    esfera(v(0.245 * s, 0.81, 0.025), 0.04, L + 'Hand', COR_PELE, [0.65, 1.55, 1.05]);
    segmento(R[L + 'UpLeg'], R[L + 'Leg'], 0.075, 0.05, L + 'UpLeg', C);
    segmento(R[L + 'Leg'], R[L + 'Foot'], 0.048, 0.034, L + 'Leg', COR_BOTA);
    esfera(v(0.085 * s, 0.04, 0.05), 0.046, L + 'Foot', COR_BOTA, [0.85, 0.75, 2.4]);
  }
  // capacete / capuz
  if (D.capacete) {
    const g = new T.SphereGeometry(0.122, 12, 6, 0, TAU, 0, Math.PI * 0.55);
    g.scale(0.95, 1.12, 1.05); g.translate(0, 0.11, 0.005); local(g, 'Head', D.capacete);
    const borda = new T.CylinderGeometry(0.126, 0.126, 0.028, 12, 1, true); borda.translate(0, 0.105, 0.005); local(borda, 'Head', D.capacete);
    if (D.chifres) for (const s of [-1, 1]) {
      const c = new T.ConeGeometry(0.03, 0.16, 6); c.rotateZ(-s * 0.9); c.translate(0.13 * s, 0.17, 0); local(c, 'Head', '#efe6d2');
    }
  }
  if (D.capuz) {
    const g = new T.SphereGeometry(0.13, 12, 7, 0, TAU, 0, Math.PI * 0.62);
    g.scale(1, 1.15, 1.1); g.translate(0, 0.1, -0.012); local(g, 'Head', D.capuz);
  }
  // espada na mão direita (lâmina apontando para a frente da mão)
  if (D.espada) {
    const lam = new T.BoxGeometry(0.05, 0.012, 0.78); lam.translate(0, -0.07, 0.5); local(lam, 'RightHand', COR_METAL);
    const guarda = new T.BoxGeometry(0.2, 0.035, 0.04); guarda.translate(0, -0.07, 0.1); local(guarda, 'RightHand', '#8a6a2a');
    const pomo = new T.SphereGeometry(0.03, 6, 4); pomo.translate(0, -0.07, -0.05); local(pomo, 'RightHand', '#8a6a2a');
  }
  if (D.machado) {
    const cabo = new T.CylinderGeometry(0.022, 0.022, 1.0, 6); cabo.rotateX(Math.PI / 2); cabo.translate(0, -0.07, 0.42); local(cabo, 'RightHand', COR_MADEIRA);
    const lamina = new T.BoxGeometry(0.03, 0.26, 0.22); lamina.translate(0, -0.2, 0.82); local(lamina, 'RightHand', COR_METAL);
  }
  // escudo redondo no antebraço esquerdo, de frente
  if (D.escudo) {
    // escudo redondo de empunhadura central: a face aponta para onde o punho aponta
    const e = new T.CylinderGeometry(0.31, 0.31, 0.04, 14); e.translate(0.005, -0.1, 0.005); local(e, 'LeftHand', COR_MADEIRA);
    const aro = new T.TorusGeometry(0.31, 0.018, 4, 16); aro.rotateX(Math.PI / 2); aro.translate(0.005, -0.1, 0.005); local(aro, 'LeftHand', COR_METAL);
    const bossa = new T.SphereGeometry(0.06, 8, 5); bossa.scale(1, 0.6, 1); bossa.translate(0.005, -0.125, 0.005); local(bossa, 'LeftHand', COR_METAL);
  }
  // arco na mão esquerda: eixo comprido no z local (fica em pé quando o braço aponta)
  if (D.arco) {
    const curva = new T.QuadraticBezierCurve3(new T.Vector3(0, -0.02, 0.62), new T.Vector3(0, -0.22, 0), new T.Vector3(0, -0.02, -0.62));
    local(new T.TubeGeometry(curva, 12, 0.017, 5, false), 'LeftHand', '#6b4426');
    const corda = new T.CylinderGeometry(0.004, 0.004, 1.24, 3); corda.rotateX(Math.PI / 2); corda.translate(0, -0.02, 0); local(corda, 'LeftHand', COR_CORDA);
  }
  if (D.aljava) {
    const a = new T.CylinderGeometry(0.06, 0.05, 0.46, 8); a.rotateZ(0.35); a.translate(-0.08, 0.06, -0.15); local(a, 'Chest', COR_MADEIRA);
    for (let i = 0; i < 3; i++) { const f = new T.ConeGeometry(0.025, 0.08, 4); f.translate(-0.17 + i * 0.03, 0.33, -0.15); local(f, 'Chest', '#f4efe2'); }
  }
  const geo = T.BufferGeometryUtils.mergeBufferGeometries(pecas, false);
  pecas.forEach(g => g.dispose());
  geo.scale(k, k, k);

  const repouso = {}; for (const n of NOMES) repouso[n] = R[n].clone().multiplyScalar(k);
  const inversas = NOMES.map(n => new T.Matrix4().makeTranslation(-repouso[n].x, -repouso[n].y, -repouso[n].z));
  const pontosRepouso = PONTOS_DEF.map(([, osso, off]) => new T.Vector3(off[0], off[1], off[2]).multiplyScalar(k).add(repouso[osso]));
  const Rd = (a, b) => pontosRepouso[P[a]].distanceTo(pontosRepouso[P[b]]);
  const hastes = [];
  const haste = (a, b) => { const d = Rd(a, b); hastes.push([P[a], P[b], d, d, 1]); };
  const faixa = (a, b, min, max, kk) => hastes.push([P[a], P[b], min, max, kk || 0.5]);
  const rig = PONTOS_DEF.filter(p => p[4]).map(p => p[0]);
  for (let i = 0; i < rig.length; i++) for (let j = i + 1; j < rig.length; j++) haste(rig[i], rig[j]);
  haste('neck', 'head');
  for (const s of ['L', 'R']) {
    haste('shoulder' + s, 'elbow' + s); haste('elbow' + s, 'wrist' + s); haste('wrist' + s, 'tip' + s);
    haste('hip' + s, 'knee' + s); haste('knee' + s, 'ankle' + s); haste('ankle' + s, 'toe' + s);
    faixa('head', 'shoulder' + s, Rd('head', 'shoulder' + s) * 0.8, Rd('head', 'shoulder' + s) * 1.15);
    faixa('shoulder' + s, 'wrist' + s, 0.12 * k, 9);
    faixa('elbow' + s, 'tip' + s, Rd('elbow' + s, 'tip' + s) * 0.88, Rd('elbow' + s, 'tip' + s) * 1.01);
    faixa('hip' + s, 'ankle' + s, 0.30 * k, 9);
    faixa('knee' + s, 'toe' + s, Rd('knee' + s, 'toe' + s) * 0.86, Rd('knee' + s, 'toe' + s) * 1.03);
    faixa('knee' + s, 'chest', 0.40 * k, 9);
  }
  faixa('head', 'frente', Rd('head', 'frente') * 0.75, Rd('head', 'frente') * 1.2);
  faixa('kneeL', 'kneeR', 0.09 * k, 9); faixa('ankleL', 'ankleR', 0.08 * k, 9);
  const dirRepouso = {};
  CADEIAS_DEF.forEach(([b, , a, c]) => { dirRepouso[b] = new T.Vector3().subVectors(pontosRepouso[c], pontosRepouso[a]).normalize(); });
  const M = {
    geo, k, repouso, inversas, pontosRepouso, hastes, dirRepouso,
    cadeias: CADEIAS_DEF.map(c => [c[0], c[1], c[2], c[3], c[4] * k]),
    raios: PONTOS_DEF.map(p => p[3] * k), pesos: PONTOS_DEF.map(p => p[5])
  };
  MODELOS_BONECO[tipo] = M;
  return M;
}

// ---------- Poses: funções do tempo que viram alvo para os músculos ----------
function perna(baixa, k) {
  const L1 = 0.40 * k, L2 = 0.415 * k, D0 = L1 + L2;
  const d = Math.min(D0 - 1e-4, Math.max(0.3 * k, D0 - baixa * k));
  const a = Math.acos((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d));
  const b = Math.acos((L2 * L2 + d * d - L1 * L1) / (2 * L2 * d));
  return [-a, a + b, -b];
}
function chaves(lista, t) {
  let i = 0;
  while (i < lista.length - 2 && t > lista[i + 1].t) i++;
  const a = lista[i], b = lista[i + 1];
  const kk = suave(a.t, b.t, t), r = {};
  for (const c in a) r[c] = mix(a[c], b[c] !== undefined ? b[c] : a[c], kk);
  return r;
}
function misturar(a, b, t, lista) {
  if (t <= 0) return a;
  const r = Object.assign({}, a);
  for (const n of (lista || NOMES.concat('_quadril'))) {
    const x = a[n] || ZERO3, y = b[n] || ZERO3;
    r[n] = t >= 1 ? y : [mix(x[0], y[0], t), mix(x[1], y[1], t), mix(x[2], y[2], t)];
  }
  return r;
}
const POSE = {
  parado: t => ({
    Chest: [0.02 * Math.sin(t * 1.6), 0, 0], Head: [0.02 * Math.sin(t * 0.8 + 1), 0.06 * Math.sin(t * 0.5), 0],
    LeftArm: [0, 0, 0.06], RightArm: [-0.2, 0, -0.06], LeftForeArm: [-0.15, 0, 0], RightForeArm: [-0.5, 0, 0]
  }),
  andar: t => {
    const p = {}, f = TAU * t, s = Math.sin(f), c = Math.cos(f), coxa = 0.42;
    p.LeftUpLeg = [-coxa * s, 0, 0]; p.RightUpLeg = [coxa * s, 0, 0];
    p.LeftLeg = [0.08 + 0.65 * pos0(c), 0, 0]; p.RightLeg = [0.08 + 0.65 * pos0(-c), 0, 0];
    p.LeftFoot = [0.15 * pos0(c) - 0.1 * pos0(-s), 0, 0]; p.RightFoot = [0.15 * pos0(-c) - 0.1 * pos0(s), 0, 0];
    p.LeftArm = [0.38 * s, 0, 0.07]; p.RightArm = [-0.38 * s - 0.15, 0, -0.07];
    p.LeftForeArm = [-0.3 - 0.15 * pos0(-s), 0, 0]; p.RightForeArm = [-0.45 - 0.15 * pos0(s), 0, 0];
    p.Hips = [0, -0.1 * s, 0]; p.Chest = [0, 0.18 * s, 0]; p.Spine = [0.04, 0, 0]; p.Head = [0, -0.08 * s, 0];
    p._quadril = [0, -0.815 * (1 - Math.cos(coxa * s)) + 0.01 * Math.cos(2 * f), 0];
    return p;
  },
  correr: t => {
    const p = {}, f = TAU * t, s = Math.sin(f), c = Math.cos(f);
    p.LeftUpLeg = [-0.75 * s - 0.2, 0, 0]; p.RightUpLeg = [0.75 * s - 0.2, 0, 0];
    p.LeftLeg = [0.3 + 1.3 * pos0(c), 0, 0]; p.RightLeg = [0.3 + 1.3 * pos0(-c), 0, 0];
    p.LeftFoot = [0.35 * pos0(c), 0, 0]; p.RightFoot = [0.35 * pos0(-c), 0, 0];
    p.LeftArm = [0.75 * s, 0, 0.12]; p.RightArm = [-0.75 * s, 0, -0.12];
    p.LeftForeArm = [-1.4, 0, 0]; p.RightForeArm = [-1.4, 0, 0];
    p.Hips = [0, -0.14 * s, 0]; p.Chest = [0, 0.22 * s, 0]; p.Spine = [0.18, 0, 0]; p.Head = [-0.12, -0.08 * s, 0];
    p._quadril = [0, -0.07 + 0.05 * Math.abs(s), 0];
    return p;
  }
};
const BRACO_D = ['RightArm', 'RightForeArm', 'RightHand', 'Chest', 'Spine'];
function poseAtaque(f) {
  const k = chaves([
    { t: 0, ax: -0.6, az: -0.1, fx: -0.6, cy: 0, sx: 0 },
    { t: 0.38, ax: -2.9, az: -0.35, fx: -1.3, cy: -0.35, sx: -0.12 },
    { t: 0.52, ax: -0.45, az: 0.3, fx: -0.15, cy: 0.38, sx: 0.28 },
    { t: 0.72, ax: -0.4, az: 0.1, fx: -0.4, cy: 0.2, sx: 0.15 },
    { t: 1, ax: -0.6, az: -0.1, fx: -0.6, cy: 0, sx: 0 }
  ], f);
  return { RightArm: [k.ax, 0, k.az], RightForeArm: [k.fx, 0, 0], Chest: [0, k.cy, 0], Spine: [k.sx, 0, 0] };
}
const BRACO_E = ['LeftArm', 'LeftForeArm', 'LeftHand'];
const POSE_ESCUDO = { LeftArm: [-0.4, 0, -0.22], LeftForeArm: [-1.2, 0, 0], LeftHand: [0, 0, 0] };
const BRACOS_ARCO = ['LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand', 'Chest', 'Head'];
function poseMirar(incl, puxada) {
  const ang = -(Math.PI / 2) - incl;
  return {
    LeftArm: [ang, 0, -0.12], LeftForeArm: [0, 0, 0], LeftHand: [0, 0, 0],
    RightArm: [ang + 0.05, 0, 0.42], RightForeArm: [-(0.35 + 1.75 * puxada), 0, 0], RightHand: [0, 0, 0],
    Chest: [0, -0.22, 0], Head: [incl * 0.4, 0.15, 0]
  };
}

// ---------- Física compartilhada ----------
const G = -9.8, PASSO = 1 / 90, ITER = 6, VMAX = 16;
const _d = new T.Vector3(), _f = new T.Vector3(), _seg = new T.Vector3(), _v = new T.Vector3(), _vg = new T.Vector3();
function resolverHastes(pts, hastes) {
  for (let n = 0; n < hastes.length; n++) {
    const h = hastes[n], pa = pts[h[0]], pb = pts[h[1]];
    _d.subVectors(pb, pa);
    const dist = _d.length() || 1e-6;
    const alvo = dist < h[2] ? h[2] : (dist > h[3] ? h[3] : dist);
    if (alvo === dist) continue;
    const corr = ((dist - alvo) / dist) * h[4] * 0.5;
    pa.addScaledVector(_d, corr);
    pb.addScaledVector(_d, -corr);
  }
}
// Empurra para fora das caixas (muralha, barricada); devolve 1 se ficou em cima de uma
function colidirCaixas(p, r) {
  let topo = 0;
  for (let i = 0; i < CAIXAS.length; i++) {
    const c = CAIXAS[i];
    if (!c.ativa) continue;
    if (p.x < c.x0 - r || p.x > c.x1 + r || p.z < c.z0 - r || p.z > c.z1 + r || p.y > c.y1 + r) continue;
    const dx0 = p.x - (c.x0 - r), dx1 = (c.x1 + r) - p.x, dz0 = p.z - (c.z0 - r), dz1 = (c.z1 + r) - p.z, dy = (c.y1 + r) - p.y;
    const m = Math.min(dx0, dx1, dz0, dz1, dy);
    if (m === dy) { p.y += dy; topo = 1; }
    else if (m === dz1) p.z += dz1;
    else if (m === dz0) p.z -= dz0;
    else if (m === dx1) p.x += dx1;
    else p.x -= dx0;
  }
  return topo;
}
function forcaMusculo(moleza) { return (0.002 + 0.05 * Math.pow(1 - moleza, 2)) * (PASSO * 120); }

// Integra um conjunto de partículas (com ou sem músculos)
function integrar(c, kb, kd, escalaVel) {
  const pts = c.pts, ant = c.ant, raios = c.raios, hPt = c.hPt, fora = c.fora, topo = c.topo;
  const n = pts.length, lim = VMAX * PASSO, lim2 = lim * lim;
  for (let i = 0; i < n; i++) {
    if (fora && fora[i]) continue;
    const p = pts[i], q = ant[i];
    hPt[i] = alturaCampo(p.x, p.z);
    _d.subVectors(p, q).multiplyScalar(0.996);
    const noChao = p.y <= hPt[i] + raios[i] + 0.004 || topo[i];
    const v2 = _d.lengthSq();
    if (noChao && v2 < (0.3 * PASSO) ** 2) _d.set(0, 0, 0);
    else if (v2 < (0.35 * PASSO) ** 2) _d.multiplyScalar(0.85);
    if (v2 > lim2) _d.multiplyScalar(lim / Math.sqrt(v2));
    q.copy(p);
    p.add(_d);
    p.y += G * PASSO * PASSO;
    if (noChao) { p.x = q.x + (p.x - q.x) * 0.9; p.z = q.z + (p.z - q.z) * 0.9; }
    if (kb > 0) {
      const w = c.pesos[i];
      p.lerp(c.alvos[i], kb * w);
      _v.subVectors(p, q);
      _vg.subVectors(c.alvos[i], c.alvosAnt[i]).multiplyScalar(escalaVel);
      _v.lerp(_vg, kd * w);
      q.subVectors(p, _v);
    }
  }
}
function chaoECaixas(c) {
  const pts = c.pts, raios = c.raios, hPt = c.hPt, fora = c.fora, topo = c.topo;
  for (let i = 0; i < pts.length; i++) {
    if (fora && fora[i]) continue;
    const p = pts[i], r = raios[i];
    if (p.y < hPt[i] + r) p.y = hPt[i] + r;
    topo[i] = colidirCaixas(p, r);
  }
}
function energia(c) {
  let m = 0;
  for (let i = 0; i < c.pts.length; i++) { if (c.fora && c.fora[i]) continue; const e = c.pts[i].distanceToSquared(c.ant[i]); if (e > m) m = e; }
  return Math.sqrt(m) / PASSO;
}

// ---------- Pedaço arrancado ----------
const PEDACOS = [];
class Pedaco {
  constructor(dono, nomeRaiz, ossosFrag, a, fragIdx, cadFrag) {
    this.dono = dono;
    this.osso = dono.ossos[nomeRaiz];
    this.pts = [dono.pts[a].clone()]; this.ant = [dono.ant[a].clone()]; this.raios = [dono.raios[a]];
    const mapa = {};
    fragIdx.forEach(i => { mapa[i] = this.pts.length; this.pts.push(dono.pts[i]); this.ant.push(dono.ant[i]); this.raios.push(dono.raios[i]); });
    this.hPt = new Float32Array(this.pts.length); this.topo = new Uint8Array(this.pts.length);
    this.hastes = [];
    for (const h of dono.hastes) if (mapa[h[0]] !== undefined && mapa[h[1]] !== undefined) this.hastes.push([mapa[h[0]], mapa[h[1]], h[2], h[3], h[4]]);
    const raizCad = cadFrag.find(c => c[0] === nomeRaiz);
    const dRaiz = dono.M.pontosRepouso[a].distanceTo(dono.M.pontosRepouso[raizCad[3]]);
    this.hastes.push([0, mapa[raizCad[3]], dRaiz, dRaiz, 1]);
    const porNome = {};
    this.cadeias = cadFrag.map(c => {
      const o = {
        nome: c[0], osso: dono.ossos[c[0]], pai: c[0] === nomeRaiz ? null : c[1],
        a: c[0] === nomeRaiz ? 0 : mapa[c[2]], c: mapa[c[3]], raio: c[4],
        W: new T.Quaternion(), dir: new T.Vector3()
      };
      o.osso.getWorldQuaternion(o.W);
      o.dir.subVectors(this.pts[o.c], this.pts[o.a]).normalize();
      porNome[c[0]] = o;
      return o;
    });
    this.porNome = porNome;
    this.dorme = false; this.tCalmo = 0; this.idade = 0;
    PEDACOS.push(this);
  }
  fisica() {
    integrar(this, 0, 0, 0);
    for (let it = 0; it < 4; it++) { resolverHastes(this.pts, this.hastes); chaoECaixas(this); }
  }
  aplicarOssos() {
    const inv = new T.Quaternion();
    for (const o of this.cadeias) {
      _c.subVectors(this.pts[o.c], this.pts[o.a]).normalize();
      if (_c.dot(o.dir) > -0.99) { _dq.setFromUnitVectors(o.dir, _c); o.W.premultiply(_dq); o.dir.copy(_c); }
      if (!o.pai) { o.osso.position.copy(this.pts[0]); o.osso.quaternion.copy(o.W); }
      else { inv.copy(this.porNome[o.pai].W).invert(); o.osso.quaternion.multiplyQuaternions(inv, o.W); }
    }
    this.osso.updateMatrixWorld(true);
  }
  centro() { return this.pts[Math.min(1, this.pts.length - 1)]; }
  esconder() {
    this.osso.scale.setScalar(0.0001);
    this.osso.updateMatrixWorld(true);
    const i = PEDACOS.indexOf(this); if (i >= 0) PEDACOS.splice(i, 1);
  }
}
const _c = new T.Vector3(), _dq = new T.Quaternion(), _rw = new T.Vector3(), _x = new T.Vector3(), _y = new T.Vector3(), _z = new T.Vector3(), _m4 = new T.Matrix4();
const _e = new T.Euler(), _qy = new T.Quaternion(), _off = new T.Vector3(), _up = new T.Vector3(0, 1, 0), _inv = new T.Quaternion(), _tu = new T.Vector3();

// ---------- Personagem (ragdoll ativo) ----------
const BONECOS = [];
class Boneco {
  constructor(tipo, x, z, rumo) {
    const D = TIPOS_BONECO[tipo], M = modeloDe(tipo);
    this.tipo = tipo; this.D = D; this.M = M; this.k = M.k; this.time = D.time;
    this.ossos = {};
    const lista = [];
    for (const [n, pai] of OSSOS_DEF) {
      const b = new T.Bone(); b.name = n; this.ossos[n] = b; lista.push(b);
      b.position.copy(M.repouso[n]);
      if (pai) { b.position.sub(M.repouso[pai]); this.ossos[pai].add(b); }
    }
    this.raizObj = new T.Group(); this.raizObj.add(this.ossos.Hips); cena.add(this.raizObj);
    this.malha = new T.SkinnedMesh(M.geo, MAT_BONECO);
    this.malha.frustumCulled = false;
    this.malha.bind(new T.Skeleton(lista, M.inversas), new T.Matrix4());
    cena.add(this.malha);
    this.anexado = new Set(NOMES);
    this.anexadosLista = NOMES.slice();
    this.pts = M.pontosRepouso.map(v => v.clone()); this.ant = this.pts.map(v => v.clone());
    this.alvos = this.pts.map(v => v.clone()); this.alvosAnt = this.pts.map(v => v.clone());
    this.raios = M.raios; this.pesos = M.pesos;
    this.hPt = new Float32Array(NP); this.topo = new Uint8Array(NP); this.fora = new Uint8Array(NP);
    this.hastes = M.hastes.map(h => h.slice());
    this.cadeias = M.cadeias.slice();
    this.W = { T: new T.Quaternion() };
    for (const c of this.cadeias) this.W[c[0]] = new T.Quaternion();
    this.pedacos = [];
    // controle
    this.raiz = new T.Vector3(x, 0, z); this.rumo = rumo; this.rumoAlvo = rumo;
    this.vel = 0; this.velAlvo = 0; this.fase = Math.random(); this.tempo = Math.random() * 10;
    this.estado = 'ativo'; this.forca = 1; this.tonto = 0; this.carencia = 0.6; this.tQueda = 0; this.tEstado = 0;
    this.vida = D.vida; this.danoOsso = {}; this.moleza = D.moleza * rnd(0.92, 1.08);
    this.acao = 'parado'; this.acaoT = 0; this.ataqueF = 0; this.alvo = null; this.mira = 0; this.puxada = 0; this.inclMira = 0;
    this.dorme = false; this.tCalmo = 0; this.tMorto = 0; this.afundando = false; this.perneta = false;
    this.semArma = !D.espada && !D.machado && !D.arco; this.temEscudo = !!D.escudo;
    this.tAtirar = rnd(1, 2.5); this.velVec = new T.Vector3(); this.ofsX = 0; this.linhaTiro = 28;
    this.poseFantasma(POSE.parado(0));
    for (let i = 0; i < NP; i++) { this.pts[i].copy(this.alvos[i]); this.ant[i].copy(this.alvos[i]); this.alvosAnt[i].copy(this.alvos[i]); }
    this.aplicarOssos();
    BONECOS.push(this);
  }
  vivo() { return this.estado !== 'morto'; }
  lerPontos(dest) {
    this.raizObj.updateMatrixWorld(true);
    for (let i = 0; i < NP; i++) {
      if (this.fora[i]) continue;
      const d = PONTOS_DEF[i], o = d[2];
      dest[i].set(o[0] * this.k, o[1] * this.k, o[2] * this.k).applyMatrix4(this.ossos[d[1]].matrixWorld);
    }
  }
  poseFantasma(pose) {
    _qy.setFromAxisAngle(_up, this.rumo);
    for (const n of this.anexadosLista) {
      const e = pose[n] || ZERO3;
      this.ossos[n].quaternion.setFromEuler(_e.set(e[0], e[1], e[2]));
    }
    this.ossos.Hips.quaternion.premultiply(_qy);
    const q = pose._quadril || ZERO3, k = this.k;
    _off.set(q[0] * k, 0, q[2] * k).applyQuaternion(_qy);
    const chaoY = chaoEm(this.raiz.x, this.raiz.z);
    this.ossos.Hips.position.set(this.raiz.x + _off.x, chaoY + QUADRIL_Y * k + q[1] * k, this.raiz.z + _off.z);
    const t = this.alvosAnt; this.alvosAnt = this.alvos; this.alvos = t;
    this.lerPontos(this.alvos);
  }
  quadros() {
    const p = this.pts;
    _x.subVectors(p[P.hipL], p[P.hipR]).normalize();
    _y.subVectors(p[P.neck], p[P.pelvis]);
    _y.addScaledVector(_x, -_x.dot(_y)).normalize();
    _z.crossVectors(_x, _y);
    this.W.T.setFromRotationMatrix(_m4.makeBasis(_x, _y, _z));
    for (const c of this.cadeias) {
      _rw.copy(this.M.dirRepouso[c[0]]).applyQuaternion(this.W[c[1]]);
      _c.subVectors(p[c[3]], p[c[2]]).normalize();
      if (_rw.dot(_c) < -0.995) continue;
      _dq.setFromUnitVectors(_rw, _c);
      this.W[c[0]].multiplyQuaternions(_dq, this.W[c[1]]);
    }
  }
  dobradicas() {
    this.quadros();
    const p = this.pts, fora = this.fora, MAXC = 0.006 * this.k;
    const empurra = (i, j, kk, dir, q) => { p[i].addScaledVector(dir, q * 0.5); p[j].addScaledVector(dir, q * 0.5); p[kk].addScaledVector(dir, -q * 0.5); };
    for (const s of ['L', 'R']) {
      const L = s === 'L' ? 'Left' : 'Right';
      if (this.anexado.has(L + 'ForeArm') && this.anexado.has(L + 'Hand')) {
        _f.set(0, 0, 1).applyQuaternion(this.W[L + 'Arm']);
        const d = _d.subVectors(p[P['wrist' + s]], p[P['elbow' + s]]).dot(_f);
        if (d < -0.01) empurra(P['wrist' + s], P['tip' + s], P['elbow' + s], _f, Math.min(-d, MAXC));
      }
      if (this.anexado.has(L + 'Leg') && this.anexado.has(L + 'Foot')) {
        _f.set(0, 0, 1).applyQuaternion(this.W[L + 'UpLeg']);
        let d = _d.subVectors(p[P['ankle' + s]], p[P['knee' + s]]).dot(_f);
        if (d > 0.01) empurra(P['ankle' + s], P['toe' + s], P['knee' + s], _f, -Math.min(d, MAXC));
        _f.set(0, 0, 1).applyQuaternion(this.W[L + 'Leg']);
        d = _d.subVectors(p[P['toe' + s]], p[P['ankle' + s]]).dot(_f);
        if (d < 0.05 * this.k) p[P['toe' + s]].addScaledVector(_f, Math.min(0.05 * this.k - d, MAXC));
      }
    }
  }
  colisaoTronco() {
    const p = this.pts, a = p[P.pelvis], b = p[P.neck];
    _seg.subVectors(b, a);
    const L2 = _seg.lengthSq(), rt = 0.12 * this.k;
    for (const i of MEMBROS) {
      if (this.fora[i]) continue;
      const q = p[i];
      const t = clamp(_d.subVectors(q, a).dot(_seg) / L2, 0, 1);
      _f.copy(a).addScaledVector(_seg, t);
      _d.subVectors(q, _f);
      const dist = _d.length(), min = rt + this.raios[i];
      if (dist < min && dist > 1e-6) q.addScaledVector(_d, Math.min(min - dist, 0.01) / dist);
    }
  }
  fisica(escalaVel) {
    const kb = forcaMusculo(this.moleza) * this.forca, kd = Math.min(0.4, kb * 0.9);
    integrar(this, kb, kd, escalaVel);
    for (let it = 0; it < ITER; it++) {
      resolverHastes(this.pts, this.hastes);
      if (it === 2 || it === ITER - 1) { this.dobradicas(); this.colisaoTronco(); }
      if (!this.afundando) chaoECaixas(this);
    }
  }
  aplicarOssos() {
    this.quadros();
    const o = this.ossos;
    o.Hips.position.copy(this.pts[P.pelvis]);
    o.Hips.quaternion.copy(this.W.T);
    for (const b of OSSOS_TRONCO) if (b !== 'Hips' && this.anexado.has(b)) o[b].quaternion.identity();
    for (const c of this.cadeias) {
      _inv.copy(this.W[c[1]]).invert();
      o[c[0]].quaternion.multiplyQuaternions(_inv, this.W[c[0]]);
    }
    this.raizObj.updateMatrixWorld(true);
  }
  // Arranca um osso (e tudo que vem depois dele)
  cortar(nome) {
    if (!this.anexado.has(nome) || !CORTAVEIS.has(nome)) return null;
    const ch = this.cadeias.find(c => c[0] === nome);
    if (!ch) return null;
    const ossosFrag = [];
    this.ossos[nome].traverse(o => { if (o.isBone && this.anexado.has(o.name)) ossosFrag.push(o.name); });
    const conj = new Set(ossosFrag), a = ch[2];
    const fragIdx = [];
    for (let i = 0; i < NP; i++) if (!this.fora[i] && i !== a && conj.has(PONTOS_DEF[i][1])) fragIdx.push(i);
    if (!fragIdx.length) return null;
    const cadFrag = this.cadeias.filter(c => conj.has(c[0]));
    this.raizObj.updateMatrixWorld(true);
    const ped = new Pedaco(this, nome, ossosFrag, a, fragIdx, cadFrag);
    for (const i of fragIdx) this.fora[i] = 1;
    this.hastes = this.hastes.filter(h => !(this.fora[h[0]] || this.fora[h[1]]));
    this.cadeias = this.cadeias.filter(c => !conj.has(c[0]));
    for (const n of ossosFrag) this.anexado.delete(n);
    this.anexadosLista = NOMES.filter(n => this.anexado.has(n));
    cena.attach(this.ossos[nome]);
    this.pedacos.push(ped);
    if (nome.indexOf('UpLeg') >= 0 || nome.indexOf('Leg') >= 0) this.perneta = true;
    if (nome === 'RightArm' || nome === 'RightForeArm' || nome === 'RightHand') this.semArma = true;
    if (nome === 'LeftArm' || nome === 'LeftForeArm' || nome === 'LeftHand') { this.temEscudo = false; if (this.D.arco) this.semArma = true; }
    this.acordar();
    return ped;
  }
  acordar() { this.dorme = false; this.tCalmo = 0; }
  remover() {
    cena.remove(this.malha); cena.remove(this.raizObj);
    for (const ped of this.pedacos) { cena.remove(ped.osso); const i = PEDACOS.indexOf(ped); if (i >= 0) PEDACOS.splice(i, 1); }
    const i = BONECOS.indexOf(this); if (i >= 0) BONECOS.splice(i, 1);
  }
  ponto(nome) { return this.pts[P[nome]]; }
}

// ---------- Controle: locomoção, queda, levantar, pose-alvo ----------
Boneco.prototype.levantar = function () {
  if (this.raizFixa) this.raiz.set(this.raizFixa.x, 0, this.raizFixa.z);
  else this.raiz.set(this.pts[P.pelvis].x, 0, this.pts[P.pelvis].z);
  _x.subVectors(this.pts[P.hipL], this.pts[P.hipR]);
  this.rumo = this.rumoAlvo = Math.atan2(-_x.z, _x.x);
  this.estado = 'levantando'; this.tEstado = 0; this.vel = 0;
};
Boneco.prototype.controlar = function (dt) {
  this.tempo += dt; this.tEstado += dt; this.carencia = Math.max(0, this.carencia - dt);
  if (this.estado === 'morto') { this.forca = 0; return; }
  if (this.estado === 'caido') {
    this.forca = 0;
    if (this.perneta) { if (this.tEstado > 2.6) this.morrer(); return; }
    if (this.tEstado > 2.2) this.levantar();
  } else if (this.estado === 'levantando') {
    this.forca = suave(0.1, 1.3, this.tEstado);
    if (this.tEstado > 1.5) { this.estado = 'ativo'; this.carencia = 0.8; this.forca = 1; }
  } else {
    this.tonto = Math.max(0, this.tonto - dt);
    this.forca = this.tonto > 0 ? 0.1 : Math.min(1, this.forca + dt * 2.5);
    if (!this.congelado && this.ia) this.ia(this, dt);
    this.rumo += clamp(angDif(this.rumo, this.rumoAlvo), -2.6 * dt, 2.6 * dt);
    this.vel += clamp(this.velAlvo - this.vel, -4 * dt, 4 * dt);
    this.raiz.x += Math.sin(this.rumo) * this.vel * dt;
    this.raiz.z += Math.cos(this.rumo) * this.vel * dt;
    const pel = this.pts[P.pelvis];
    _d.set(pel.x - this.raiz.x, 0, pel.z - this.raiz.z);
    const sep = _d.length(), lim = 0.45 * this.k;
    if (sep > lim) this.raiz.addScaledVector(_d, (sep - lim) / sep);
    if (this.raizFixa) this.raiz.set(this.raizFixa.x, 0, this.raizFixa.z);
    _tu.set(0, 1, 0).applyQuaternion(this.W.T);
    const altQ = pel.y - chaoEm(pel.x, pel.z);
    const desvio = this.pts[P.chest].distanceTo(this.alvos[P.chest]);
    if (this.carencia <= 0 && (_tu.y < 0.45 || altQ < 0.42 * this.k || desvio > 0.36 * this.k)) this.tQueda += dt; else this.tQueda = 0;
    if (this.tQueda > 0.15) { this.estado = 'caido'; this.tEstado = 0; this.forca = 0; this.vel = 0; this.ataqueF = 0; }
  }
  if (this.estado === 'caido') return;
  const w1 = suave(1.5, 3.0, this.vel), w0 = Math.min(1, this.vel / 1.4);
  this.fase = (this.fase + dt / mix(1.05, 0.64, w1)) % 1;
  let pose = misturar(POSE.parado(this.tempo), misturar(POSE.andar(this.fase), POSE.correr(this.fase), w1), w0);
  if (this.acao === 'atacar' || this.ataqueF > 0) pose = misturar(pose, poseAtaque(this.ataqueF), 1, BRACO_D);
  if (this.temEscudo) pose = misturar(pose, POSE_ESCUDO, 1, BRACO_E);
  if (this.D.arco && this.acao === 'mirar') pose = misturar(pose, poseMirar(this.inclMira, this.puxada), 1, BRACOS_ARCO);
  this.poseFantasma(pose);
};


// ---------- Acertos por cápsula ----------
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

// Morte: fica mole (o app decide pontos, sons etc. em cfg.aoMorrer)
Boneco.prototype.morrer = function () {
  if (this.estado === 'morto') return;
  this.estado = 'morto'; this.forca = 0; this.tMorto = 0; this.tEstado = 0;
  if (cfg.aoMorrer) cfg.aoMorrer(this);
};
// Empurrão: velocidade (m/s) nas partículas do tronco para cima
function empurrar(b, dir, forca, tontura) {
  const pesos = { head: 1.2, neck: 1.1, chest: 1.1, shoulderL: 1.1, shoulderR: 1.1, frente: 1.1, spine: 0.9, pelvis: 0.7, hipL: 0.7, hipR: 0.7, elbowL: 1, elbowR: 1 };
  for (const n in pesos) if (!b.fora[P[n]]) b.ant[P[n]].addScaledVector(dir, -forca * pesos[n] * PASSO);
  b.carencia = 0;
  if (tontura !== false) b.tonto = Math.max(b.tonto, Math.min(0.8, Math.max(0, forca - 3.5) * 0.09));
  b.acordar();
}
// Explosão: empurra tudo num raio
function explosao(c, raio, forca) {
  const R = raio || 4.5, F = forca || 16, todos = BONECOS.concat(PEDACOS);
  for (const corpo of todos) {
    let perto = false;
    for (let i = 0; i < corpo.pts.length; i++) {
      if (corpo.fora && corpo.fora[i]) continue;
      _d.subVectors(corpo.pts[i], c);
      const d = _d.length();
      if (d > R) continue;
      perto = true;
      _d.multiplyScalar(1 / (d || 1)); _d.y += 0.6; _d.normalize();
      corpo.ant[i].addScaledVector(_d, -F * (1 - d / R) * PASSO);
    }
    if (perto) { corpo.dorme = false; corpo.tCalmo = 0; if (corpo.tonto !== undefined) corpo.tonto = 1; }
  }
}
// Laço: chame uma vez por quadro com o dt em segundos
let acumulado = 0;
function simular(dt) {
  dt = Math.min(dt, 0.05);
  for (const b of BONECOS) if (!b.dorme && !b.afundando) b.controlar(dt);
  // quem está de pé não se empilha
  const vivos = BONECOS.filter(b => b.estado === 'ativo' && !b.raizFixa);
  for (let i = 0; i < vivos.length; i++) for (let j = i + 1; j < vivos.length; j++) {
    const a = vivos[i].raiz, c = vivos[j].raiz, dx = c.x - a.x, dz = c.z - a.z, d = Math.hypot(dx, dz), min = 0.38 * (vivos[i].k + vivos[j].k);
    if (d < min && d > 1e-4) { const e = (min - d) / (2 * d); a.x -= dx * e; a.z -= dz * e; c.x += dx * e; c.z += dz * e; }
  }
  acumulado += dt;
  const escalaVel = PASSO / Math.max(dt, 1e-4);
  let n = 0;
  while (acumulado >= PASSO && n < 4) {
    for (const b of BONECOS) if (!b.dorme && !b.afundando) b.fisica(escalaVel);
    for (const pd of PEDACOS) if (!pd.dorme) pd.fisica();
    acumulado -= PASSO; n++;
  }
  if (n >= 4) acumulado = 0;
  for (const b of BONECOS) {
    if (b.estado === 'morto') {
      b.tMorto += dt;
      if (!b.dorme) { if (energia(b) < 0.08) { b.tCalmo += dt; if (b.tCalmo > 1) b.dorme = true; } else b.tCalmo = 0; }
    }
    if (!b.dorme) b.aplicarOssos();
  }
  for (const pd of PEDACOS) {
    pd.idade += dt;
    if (!pd.dorme) { pd.aplicarOssos(); if (energia(pd) < 0.08) { pd.tCalmo += dt; if (pd.tCalmo > 1) pd.dorme = true; } else pd.tCalmo = 0; }
  }
}
function testarSegmento(A, B, filtro, extra) {
  ACERTO.s = 2; ACERTO.corpo = null; ACERTO.osso = null; ACERTO.escudo = false;
  for (const b of BONECOS) if (!filtro || filtro(b)) testarBoneco(b, A, B, extra || 0);
  return ACERTO;
}
return {
  Boneco, Pedaco, BONECOS, PEDACOS, TIPOS_BONECO, POSE, poseAtaque, poseMirar, POSE_ESCUDO, misturar, chaves, perna,
  simular, empurrar, explosao, testarBoneco, testarPedaco, testarSegmento, segSeg, ACERTO,
  NOMES, P, PONTOS_DEF, CADEIAS_DEF, CORTAVEIS, PASSO, modeloDe
};
};
})(typeof window !== 'undefined' ? window : globalThis);
