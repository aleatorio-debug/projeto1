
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
const CORES_G = { g0: '#8a1f1a', g1: '#1f4e8a', g2: '#2f6b2a', g3: '#6b2a7a', g4: '#b8741c', g5: '#1c7470', g6: '#3a3a42', g7: '#9a3a5a', g8: '#a08a3a', g9: '#5a2a1a', inimigo: '#8a1f1a', aliado: '#1f4e8a' };
// Tipos: cores por time (inimigo/aliado), armadura e arma. custo = ouro para recrutar no modo Batalha.
const TIPOS_BONECO = {
  soldado:   { vida: 3, k: 1.0, moleza: 0.5, vel: 3.0, cor: { inimigo: '#a8473a', aliado: '#3b66b5' }, capacete: '#5b6068', armadura: 'leve', arma: 'espada', golpe: 1.25, dano: 4, cadencia: 1.0, pontos: 100, custo: 30 },
  lanceiro:  { vida: 3, k: 1.0, moleza: 0.48, vel: 2.8, cor: { inimigo: '#9a5a2e', aliado: '#2f7a8a' }, capacete: '#5b6068', armadura: 'couro', arma: 'lanca', golpe: 1.35, dano: 3, cadencia: 1.05, pontos: 120, custo: 35 },
  escudeiro: { vida: 3.5, k: 1.02, moleza: 0.45, vel: 1.6, cor: { inimigo: '#8e3b33', aliado: '#33579b' }, capacete: '#4b5057', armadura: 'media', arma: 'espada', escudo: 'redondo', golpe: 1.1, dano: 4, cadencia: 1.1, pontos: 150, custo: 45 },
  arqueiro:  { vida: 2, k: 0.97, moleza: 0.5, vel: 2.6, cor: { inimigo: '#7a5a36', aliado: '#4f6f3a' }, capuz: { inimigo: '#55402a', aliado: '#3a5230' }, armadura: 'couro', arco: 1, aljava: 1, dano: 1, cadencia: 3.6, pontos: 150, custo: 40 },
  bruto:     { vida: 8, k: 1.32, moleza: 0.38, vel: 1.35, cor: { inimigo: '#64281f', aliado: '#283f78' }, capacete: '#3c4046', chifres: 1, armadura: 'pesada', arma: { inimigo: 'machado', aliado: 'martelo' }, golpe: 2.7, dano: 11, cadencia: 1.5, pontos: 300, custo: 90 },
  heroi:     { vida: 14, k: 1.06, moleza: 0.3, vel: 3.6, cor: { aliado: '#2a4f9c', jogador: '#2a4f9c', p1: '#a3322a', p2: '#2f8a46', p3: '#7b3aa0', p4: '#c27a1a', p5: '#1f8a8a', p6: '#4d4d55', p7: '#b0487a' }, capacete: '#d9dee6', crista: '#c8352a', armadura: 'pesada', arma: 'espada', escudo: 'retangular', golpe: 1.9, cadencia: 0.62, pontos: 0 },
  // ---- ATENA: gladiadores (arma e escudo vão em malhas separadas: dá para soltar e pegar) ----
  murmillo:  { vida: 7, k: 1.04, moleza: 0.16, vel: 2.7, cor: CORES_G, peitoNu: 1, elmo: 'murmillo', manica: 'R', grevas: 'L', armaA: 'gladius', escudoA: 'scutum', golpe: 1.3, dano: 4, cadencia: 0.95, pontos: 150, poder: 'egide', habil: 0.6, prot: { cerebro: [0.35, 0.9], braco_R: [0.5, 0.85], antebraco_R: [0.5, 0.9], canela_L: [0.45, 0.9] } },
  retiario:  { vida: 5.5, k: 1.0, moleza: 0.18, vel: 3.3, cor: CORES_G, peitoNu: 1, bracoNu: 1, galero: 1, manica: 'L', armaA: 'tridente', golpe: 1.25, dano: 3, cadencia: 0.9, pontos: 150, poder: 'raio', habil: 0.7, prot: { braco_L: [0.5, 0.85], antebraco_L: [0.5, 0.9] } },
  hoplita:   { vida: 7, k: 1.03, moleza: 0.17, vel: 2.8, cor: CORES_G, elmo: 'corintio', peitoral: 1, grevas: 'LR', armaA: 'lanca', escudoA: 'hoplon', golpe: 1.3, dano: 3, cadencia: 1.0, pontos: 160, poder: 'lanca', habil: 0.6, prot: { cerebro: [0.35, 0.8], peito: [0.45, 0.82], costas: [0.5, 0.8], abdomen: [0.55, 0.7], canela_L: [0.45, 0.9], canela_R: [0.45, 0.9] } },
  tracio:    { vida: 6, k: 1.02, moleza: 0.18, vel: 3.1, cor: CORES_G, peitoNu: 1, elmo: 'tracio', manica: 'R', grevas: 'LR', armaA: 'xiphos', escudoA: 'parma', golpe: 1.35, dano: 4, cadencia: 0.85, pontos: 150, poder: 'furia', habil: 0.75, prot: { cerebro: [0.4, 0.85], braco_R: [0.5, 0.85], canela_L: [0.45, 0.9], canela_R: [0.45, 0.9] } },
  barbaro:   { vida: 9, k: 1.18, moleza: 0.15, vel: 2.6, cor: CORES_G, peitoNu: 1, bracoNu: 1, pele: 1, armaA: 'bipene', golpe: 2.1, dano: 9, cadencia: 1.3, pontos: 260, poder: 'onda', habil: 0.45, prot: {} },
  carrasco:  { vida: 8, k: 1.12, moleza: 0.16, vel: 2.7, cor: CORES_G, peitoNu: 1, bracoNu: 1, capuzC: 1, armaA: 'machado', golpe: 1.8, dano: 7, cadencia: 1.15, pontos: 220, poder: 'furia', habil: 0.5, prot: {} },
  bruto2:    { vida: 9, k: 1.22, moleza: 0.15, vel: 2.5, cor: CORES_G, peitoNu: 1, bracoNu: 1, elmo: 'murmillo', armaA: 'porrete', golpe: 2.2, dano: 9, cadencia: 1.3, pontos: 240, poder: 'onda', habil: 0.45, prot: { cerebro: [0.4, 0.85] } },
  campeao:   { vida: 16, k: 1.06, moleza: 0.14, vel: 3.7, cor: { jogador: '#e8e2d2', aliado: '#e8e2d2' }, elmo: 'corintio', crista: '#c8352a', peitoral: 1, grevas: 'LR', armaA: 'xiphos', escudoA: 'hoplon', golpe: 1.9, cadencia: 0.6, pontos: 0, prot: { cerebro: [0.4, 0.8], peito: [0.5, 0.82], costas: [0.5, 0.8], abdomen: [0.6, 0.7], canela_L: [0.45, 0.9], canela_R: [0.45, 0.9] } },
  minotauro: { vida: 90, k: 1.6, moleza: 0.1, vel: 3.0, cor: '#4a2c1c', touro: 1, peitoNu: 1, bracoNu: 1, armaA: 'bipene', golpe: 3.4, dano: 14, cadencia: 1.15, pontos: 3000, chefe: 1, habil: 0.8, prot: { cerebro: [0.55, 1], peito: [0.7, 1], costas: [0.7, 1], abdomen: [0.75, 1] } },
  jogador:   { vida: 5, k: 1.0, moleza: 0.25, vel: 0, cor: { jogador: '#3d7a59', aliado: '#3d7a59' }, capuz: { jogador: '#2e5c44', aliado: '#2e5c44' }, armadura: 'couro', arco: 1, aljava: 1, time: 'jogador' }
};
// Como cada arma pronta (Kenney) vai na mão: comprimento final (m), ponto de pegada no eixo Y do modelo,
// giro para o fio cortar na direção do golpe, onde começa a parte que fere e tipo de golpe
const ARMAS_DEF = {
  espada:  { comp: 0.95, fino: 0.42, pega: -0.05, giro: Math.PI / 2, ferir: 0.18, golpe: 'corte' },
  lanca:   { comp: 1.9, fino: 0.38, pega: 0.21, giro: 0, ferir: 0.95, golpe: 'perfuracao' },
  machado: { comp: 0.9, fino: 0.7, pega: 0.04, giro: Math.PI / 2, ferir: 0.5, golpe: 'corte' },
  martelo: { comp: 0.9, fino: 0.5, pega: 0.02, giro: Math.PI / 2, ferir: 0.55, golpe: 'impacto' }
};
function corDoTime(v, time) { return v && typeof v === 'object' ? (v[time] || v.aliado || v.inimigo) : v; }
const COR_PELE = '#e1bf9c', COR_BOTA = '#4a3526', COR_METAL = '#cfd4dc', COR_MADEIRA = '#7a5230', COR_CORDA = '#efe6d2';
const METAL_CLARO = '#b7bec8', METAL_ESCURO = '#7d848e', COURO = '#6b4a2e', COURO_CLARO = '#8a6340';

const MAT_BONECO = new T.MeshLambertMaterial({ vertexColors: true, skinning: true });
const _cor = new T.Color();
function pintar(geo, hex, osso) {
  geo.deleteAttribute('uv');
  const n = geo.attributes.position.count;
  const si = new Float32Array(n * 4), sw = new Float32Array(n * 4);
  const idx = IDX_OSSO[osso];
  for (let i = 0; i < n; i++) { si[i * 4] = idx; sw[i * 4] = 1; }
  if (hex !== null || !geo.attributes.color) {
    _cor.set(hex || '#888888');
    const cor = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { cor[i * 3] = _cor.r; cor[i * 3 + 1] = _cor.g; cor[i * 3 + 2] = _cor.b; }
    geo.setAttribute('color', new T.BufferAttribute(cor, 3));
  }
  geo.setAttribute('skinIndex', new T.BufferAttribute(si, 4));
  geo.setAttribute('skinWeight', new T.BufferAttribute(sw, 4));
  return geo;
}

const MODELOS_BONECO = {};
function geoArma(nome) {
  const A = (typeof ARMAS !== 'undefined' && ARMAS) ? ARMAS[nome] : null;
  if (!A) return null;
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(A.pos, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(A.nor, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(A.cor, 3));
  g.setIndex(A.idx);
  return g;
}
function modeloDe(tipo, time) {
  const chave = tipo + ':' + time;
  if (MODELOS_BONECO[chave]) return MODELOS_BONECO[chave];
  const D = TIPOS_BONECO[tipo], k = D.k;
  const arma = corDoTime(D.arma, time);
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
  const cilindro = (a, b, ra, rb, osso, cor) => {
    const dir = new T.Vector3().subVectors(b, a), len = dir.length();
    const g = new T.CylinderGeometry(rb, ra, len, 8, 1, false);
    g.applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize())));
    const m = new T.Vector3().addVectors(a, b).multiplyScalar(0.5);
    g.translate(m.x, m.y, m.z); add(g, osso, cor);
  };
  const entre = (a, b, t) => new T.Vector3().lerpVectors(R[a], R[b], t);

  const C = corDoTime(D.cor, time);
  const PELE = D.touro ? '#3b2416' : D.pele ? '#c99872' : COR_PELE, CT = D.peitoNu ? PELE : C, CB = D.bracoNu ? PELE : C;
  tronco([[0, 0.86], [0.12, 0.87], [0.155, 0.92], [0.16, 0.99], [0.14, 1.07], [0.128, 1.10], [0, 1.10]], 'Hips', C);
  tronco([[0, 1.04], [0.152, 1.04], [0.14, 1.07], [0.128, 1.12], [0.142, 1.21], [0.146, 1.23], [0, 1.23]], 'Spine', CT, 0.985);
  tronco([[0, 1.19], [0.138, 1.19], [0.142, 1.21], [0.165, 1.31], [0.172, 1.38], [0.15, 1.44], [0.09, 1.475], [0.05, 1.485], [0, 1.49]], 'Chest', CT);
  if (D.peitoNu && !D.touro) {   // músculos marcados: peitoral e abdômen
    for (const s of [-1, 1]) esfera(v(0.065 * s, 1.355, 0.105), 0.07, 'Chest', PELE, [1.1, 0.75, 0.55]);
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) esfera(v(0.035 * s, 1.17 - i * 0.055, 0.118 - i * 0.004), 0.03, 'Spine', PELE, [1, 0.8, 0.5]);
  }
  segmento(v(0, 1.46), v(0, 1.56), D.touro ? 0.075 : 0.048, D.touro ? 0.07 : 0.044, 'Neck', PELE);
  if (D.touro) {
    // cabeça de touro: crânio, focinho, narinas com argola, orelhas e chifres curvos
    esfera(v(0, 1.66, -0.01), 0.125, 'Head', PELE, [1, 1.05, 1.1]);
    esfera(v(0, 1.62, 0.12), 0.085, 'Head', PELE, [1, 0.85, 1.4]);
    esfera(v(0, 1.6, 0.215), 0.065, 'Head', '#2a1a12', [1.25, 0.8, 0.7]);
    for (const s of [-1, 1]) {
      esfera(v(0.03 * s, 1.61, 0.262), 0.014, 'Head', '#0d0806');
      esfera(v(0.07 * s, 1.705, 0.085), 0.018, 'Head', '#ff3a1a');
      esfera(v(0.14 * s, 1.71, -0.02), 0.035, 'Head', PELE, [1.6, 0.6, 1]);
      const curva = new T.CatmullRomCurve3([v(0.1 * s, 1.74, 0), v(0.24 * s, 1.78, 0.02), v(0.33 * s, 1.88, 0.06), v(0.32 * s, 2.0, 0.12)]);
      const g = new T.TubeGeometry(curva, 10, 0.03, 6, false);
      const pos = g.attributes.position;   // afina até a ponta
      for (let i = 0; i < pos.count; i++) { const y = pos.getY(i); const t = clamp((y - 1.74) / 0.26, 0, 1); const c = curva.getPoint(t); pos.setXYZ(i, c.x + (pos.getX(i) - c.x) * (1 - 0.8 * t), y, c.z + (pos.getZ(i) - c.z) * (1 - 0.8 * t)); }
      add(g, 'Head', '#e9e0c8');
    }
    const arg = new T.TorusGeometry(0.03, 0.006, 4, 12); arg.translate(0, 1.565, 0.265); add(arg, 'Head', '#d4a640');
  } else {
    esfera(v(0, 1.655, 0.005), 0.105, 'Head', PELE, [0.92, 1.18, 1.02]);
    esfera(v(0, 1.585, 0.045), 0.06, 'Head', PELE, [1.1, 0.8, 0.9]);
  }
  for (const [L, s] of [['Left', 1], ['Right', -1]]) {
    esfera(v(0.17 * s, 1.41), D.touro ? 0.08 : 0.062, L + 'Arm', CB, [1.15, 0.9, 1]);
    segmento(R[L + 'Arm'], R[L + 'ForeArm'], D.touro ? 0.062 : 0.048, D.touro ? 0.05 : 0.038, L + 'Arm', CB);
    segmento(R[L + 'ForeArm'], R[L + 'Hand'], D.touro ? 0.05 : 0.037, D.touro ? 0.038 : 0.028, L + 'ForeArm', CB);
    esfera(v(0.245 * s, 0.81, 0.025), 0.04, L + 'Hand', PELE, [0.65, 1.55, 1.05]);
    segmento(R[L + 'UpLeg'], R[L + 'Leg'], 0.075, 0.05, L + 'UpLeg', C);
    segmento(R[L + 'Leg'], R[L + 'Foot'], 0.048, 0.034, L + 'Leg', D.armaA ? PELE : COR_BOTA);
    esfera(v(0.085 * s, 0.04, 0.05), 0.046, L + 'Foot', D.touro ? '#151010' : D.armaA ? '#6b4a2e' : COR_BOTA, [0.85, 0.75, 2.4]);
    const sd = s > 0 ? 'L' : 'R';
    if (D.grevas && D.grevas.indexOf(sd) >= 0) cilindro(entre(L + 'Leg', L + 'Foot', 0.05), entre(L + 'Leg', L + 'Foot', 0.78), 0.06, 0.045, L + 'Leg', '#c8a24a');
    if (D.manica === sd) {
      for (let i = 0; i < 4; i++) cilindro(entre(L + 'Arm', L + 'ForeArm', 0.1 + i * 0.22), entre(L + 'Arm', L + 'ForeArm', 0.3 + i * 0.22), 0.056, 0.052, L + 'Arm', METAL_CLARO);
      for (let i = 0; i < 3; i++) cilindro(entre(L + 'ForeArm', L + 'Hand', 0.05 + i * 0.3), entre(L + 'ForeArm', L + 'Hand', 0.3 + i * 0.3), 0.045, 0.04, L + 'ForeArm', METAL_CLARO);
    }
  }
  if (D.armaA) {   // saiote/tanga de gladiador e cinto largo
    const sai = new T.CylinderGeometry(0.165, 0.2, 0.2, 12, 1, true); sai.scale(1, 1, 0.72); sai.translate(0, 0.9, 0); add(sai, 'Hips', D.touro ? '#2a1a10' : C);
    const cin = new T.CylinderGeometry(0.162, 0.165, 0.07, 12, 1, true); cin.scale(1, 1, 0.7); cin.translate(0, 1.0, 0); add(cin, 'Hips', D.touro ? '#5a3a1a' : '#8a6a2a');
  }
  if (D.peitoral) {   // couraça de bronze (deixa brechas nas axilas, pescoço e cintura)
    tronco([[0.15, 1.2], [0.156, 1.24], [0.178, 1.31], [0.185, 1.38], [0.16, 1.44], [0.11, 1.47]], 'Chest', '#c39a45');
    tronco([[0.155, 1.06], [0.15, 1.12], [0.147, 1.2]], 'Spine', '#b08a3a', 0.99);
  }
  if (D.galero) { const g = new T.BoxGeometry(0.03, 0.2, 0.16); g.rotateZ(-0.35); g.translate(0.2, 1.52, 0); add(g, 'LeftArm', METAL_CLARO); }
  if (D.elmo === 'murmillo') {
    const g = new T.SphereGeometry(0.128, 12, 7, 0, TAU, 0, Math.PI * 0.62); g.scale(1, 1.1, 1.08); g.translate(0, 0.095, 0); local(g, 'Head', METAL_CLARO);
    const aba = new T.CylinderGeometry(0.2, 0.2, 0.012, 16); aba.translate(0, 0.05, 0); local(aba, 'Head', METAL_CLARO);
    const gr = new T.BoxGeometry(0.16, 0.12, 0.02); gr.translate(0, 0.0, 0.118); local(gr, 'Head', '#3a3d42');
    const cr = new T.BoxGeometry(0.025, 0.12, 0.3); cr.translate(0, 0.25, -0.02); local(cr, 'Head', METAL_ESCURO);
  } else if (D.elmo === 'corintio') {
    const g = new T.SphereGeometry(0.13, 12, 9); g.scale(0.98, 1.22, 1.08); g.translate(0, 0.03, 0); local(g, 'Head', '#c8a24a');
    const fenda = new T.BoxGeometry(0.11, 0.025, 0.02); fenda.translate(0, 0.045, 0.135); local(fenda, 'Head', '#140c06');
    const nariz = new T.BoxGeometry(0.025, 0.1, 0.02); nariz.translate(0, -0.005, 0.138); local(nariz, 'Head', '#140c06');
    const cr = new T.CylinderGeometry(0.15, 0.15, 0.04, 14, 1, false, -Math.PI / 2, Math.PI); cr.rotateZ(Math.PI / 2); cr.translate(0, 0.17, -0.02); local(cr, 'Head', D.crista || '#b02a22');
  } else if (D.elmo === 'tracio') {
    const g = new T.SphereGeometry(0.128, 12, 7, 0, TAU, 0, Math.PI * 0.7); g.scale(1, 1.12, 1.08); g.translate(0, 0.085, 0); local(g, 'Head', METAL_CLARO);
    const curva = new T.CatmullRomCurve3([new T.Vector3(0, 0.2, -0.1), new T.Vector3(0, 0.29, 0), new T.Vector3(0, 0.26, 0.12), new T.Vector3(0, 0.2, 0.16)]);
    const c = new T.TubeGeometry(curva, 8, 0.022, 5, false); local(c, 'Head', '#c8a24a');
    const gr = new T.BoxGeometry(0.15, 0.13, 0.02); gr.translate(0, 0.0, 0.12); local(gr, 'Head', '#3a3d42');
  }
  if (D.capuzC) { const g = new T.SphereGeometry(0.13, 12, 8, 0, TAU, 0, Math.PI * 0.8); g.scale(1, 1.2, 1.1); g.translate(0, 0.05, -0.005); local(g, 'Head', '#1a1414'); }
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
    g.scale(1, 1.15, 1.1); g.translate(0, 0.1, -0.012); local(g, 'Head', corDoTime(D.capuz, time));
  }
  // ---- arma pronta (Kenney) na mão direita: eixo Y do modelo vira o "para a frente" da mão ----
  let pontaArma = 0, ferirArma = 0, golpeArma = 'corte';
  if (arma) {
    const AD = ARMAS_DEF[arma], g = geoArma(arma), A = (typeof ARMAS !== 'undefined' && ARMAS) ? ARMAS[arma] : null;
    if (g && A) {
      const e = AD.comp / (A.max[1] - A.min[1]);
      g.scale(e * AD.fino, e, e * AD.fino);   // modelo estilizado é grosso: afina a seção, mantém o comprimento
      g.rotateX(Math.PI / 2);
      if (AD.giro) g.rotateZ(AD.giro);
      g.translate(0, -0.07, -AD.pega * e);
      local(g, 'RightHand', null);
      pontaArma = (A.max[1] - AD.pega) * e;
    } else {
      const lam = new T.BoxGeometry(0.012, 0.05, 0.78); lam.translate(0, -0.07, 0.5); local(lam, 'RightHand', COR_METAL);
      const guarda = new T.BoxGeometry(0.035, 0.2, 0.04); guarda.translate(0, -0.07, 0.1); local(guarda, 'RightHand', '#8a6a2a');
      pontaArma = 0.89;
    }
    ferirArma = AD.ferir; golpeArma = AD.golpe;
  }
  // ---- escudo pronto na mão esquerda: a face aponta para onde o punho aponta ----
  let escudo = null;
  if (D.escudo) {
    const nome = D.escudo === 'retangular' ? 'escudoRetangular' : 'escudoRedondo';
    const g = geoArma(nome), A = (typeof ARMAS !== 'undefined' && ARMAS) ? ARMAS[nome] : null;
    if (g && A && D.escudo === 'retangular') {
      const e = 0.62 / (A.max[1] - A.min[1]);
      g.scale(e, e, e * 0.5); g.rotateX(Math.PI / 2); g.translate(0.005, -0.1, -((A.max[1] + A.min[1]) / 2) * e);
      local(g, 'LeftHand', null);
      escudo = { centro: [0.005, -0.1, 0.0], raio: 0.33 };
    } else if (g && A) {
      const e = 0.31 / (A.max[0] - A.min[0]) * 2;
      g.scale(e, e, e * 0.45); g.rotateX(Math.PI / 2); g.translate(0.005, -0.1, 0.005);
      local(g, 'LeftHand', null);
      escudo = { centro: [0.005, -0.1, 0.005], raio: 0.31 };
    } else {
      const ge = new T.CylinderGeometry(0.31, 0.31, 0.04, 14); ge.translate(0.005, -0.1, 0.005); local(ge, 'LeftHand', COR_MADEIRA);
      escudo = { centro: [0.005, -0.1, 0.005], raio: 0.31 };
    }
  }
  // ---- armadura ----
  if (D.armadura) {
    const Ar = D.armadura;
    const placa = Ar === 'couro' ? COURO : Ar === 'leve' ? METAL_ESCURO : METAL_CLARO;
    tronco([[0.147, 1.16], [0.152, 1.21], [0.177, 1.31], [0.184, 1.38], [0.161, 1.445], [0.1, 1.479], [0.07, 1.486]], 'Chest', placa);
    const cinto = new T.TorusGeometry(0.152, 0.022, 4, 16); cinto.rotateX(Math.PI / 2); cinto.scale(1, 1, 0.66); cinto.translate(0, 1.0, 0); add(cinto, 'Hips', COURO);
    const fivela = new T.BoxGeometry(0.05, 0.04, 0.02); fivela.translate(0, 1.0, 0.1); add(fivela, 'Hips', '#c9a24a');
    if (Ar === 'media' || Ar === 'pesada') for (const [L, s] of [['Left', 1], ['Right', -1]]) {
      const o = new T.SphereGeometry(0.09, 8, 5, 0, TAU, 0, Math.PI * 0.55); o.scale(1.12, 0.85, 1.05); o.translate(0.175 * s, 1.425, 0); add(o, L + 'Arm', placa);
    }
    for (const L of ['Left', 'Right']) {
      if (Ar === 'pesada') {
        cilindro(entre(L + 'ForeArm', L + 'Hand', 0.2), entre(L + 'ForeArm', L + 'Hand', 0.85), 0.047, 0.04, L + 'ForeArm', METAL_ESCURO);
        cilindro(entre(L + 'Leg', L + 'Foot', 0.12), entre(L + 'Leg', L + 'Foot', 0.8), 0.063, 0.05, L + 'Leg', METAL_CLARO);
      } else cilindro(entre(L + 'ForeArm', L + 'Hand', 0.45), entre(L + 'ForeArm', L + 'Hand', 0.9), 0.042, 0.035, L + 'ForeArm', COURO_CLARO);
    }
  }
  if (D.crista) { const c = new T.BoxGeometry(0.03, 0.09, 0.24); c.translate(0, 0.235, -0.01); local(c, 'Head', D.crista); }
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
    raios: PONTOS_DEF.map(p => p[3] * k), pesos: PONTOS_DEF.map(p => p[5]),
    arma, pontaArma: pontaArma * k, ferirArma: ferirArma * k, golpeArma,
    escudo: escudo ? { centro: escudo.centro.map(x => x * k), raio: escudo.raio * k } : null
  };
  MODELOS_BONECO[chave] = M;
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
let iterAtual = ITER;   // cai para 4 ou 3 quando há muitos corpos acordados (sem limite de inimigos)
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
      const w = c.pesos[i] * (c.fraqueza ? c.fraqueza[i] : 1);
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
  constructor(tipo, x, z, rumo, time) {
    const D = TIPOS_BONECO[tipo], tm = time || D.time || 'inimigo', M = modeloDe(tipo, tm);
    this.tipo = tipo; this.D = D; this.M = M; this.k = M.k; this.time = tm;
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
    this.dorme = false; this.tCalmo = 0; this.tMorto = 0; this.afundando = false;
    this.semArma = !D.arma && !D.arco; this.temEscudo = !!D.escudo;
    // estado dos ferimentos
    this.fraqueza = new Float32Array(NP).fill(1); this.fraturas = new Set(); this.efeitos = new Set();
    this.sangria = 0; this.naoLevanta = false; this.paralisia = null; this.hemi = null; this.concussao = 0;
    this.lentidao = 1; this.golpeMult = 1; this.contado = false; this.molezaBase = this.moleza;
    this.ultimaFonte = null; this.ultimaMarca = null; this.ehHeroi = tipo === 'heroi';
    this.chuteF = 0; this.golpePesado = false; this.execucao = null; this.slotIdx = 0;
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
      if (this.anexado.has(L + 'ForeArm') && this.anexado.has(L + 'Hand') && !this.fraturas.has(L + 'ForeArm') && !this.fraturas.has(L + 'Arm')) {
        _f.set(0, 0, 1).applyQuaternion(this.W[L + 'Arm']);
        const d = _d.subVectors(p[P['wrist' + s]], p[P['elbow' + s]]).dot(_f);
        if (d < -0.01) empurra(P['wrist' + s], P['tip' + s], P['elbow' + s], _f, Math.min(-d, MAXC));
      }
      if (this.anexado.has(L + 'Leg') && this.anexado.has(L + 'Foot') && !this.fraturas.has(L + 'Leg') && !this.fraturas.has(L + 'UpLeg')) {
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
    for (let it = 0; it < iterAtual; it++) {
      resolverHastes(this.pts, this.hastes);
      if (it === 2 || it === iterAtual - 1) { this.dobradicas(); this.colisaoTronco(); }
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
    if (nome.indexOf('UpLeg') >= 0 || nome.indexOf('Leg') >= 0) this.naoLevanta = true;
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
