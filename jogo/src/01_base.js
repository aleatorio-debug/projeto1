<script>
(function () {
'use strict';
// =====================================================================
//  BASE: renderizador leve, utilidades, terreno sorteado e cenário pronto
// =====================================================================
const T = THREE;
const $ = id => document.getElementById(id);
const CELULAR = window.matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 820;
const DPR_MAX = CELULAR ? 1.5 : 2;
const MOVIMENTO_REDUZIDO = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const canvas = $('cena');
let renderer;
try { renderer = new T.WebGLRenderer({ canvas, antialias: !CELULAR, alpha: true, powerPreference: 'high-performance' }); }
catch (e) {
  // alguns celulares recusam antialias/alto desempenho: tenta o modo mais simples antes de desistir
  try { renderer = new T.WebGLRenderer({ canvas, antialias: false, alpha: true }); }
  catch (e2) { if (window.__falhaJogo) window.__falhaJogo('Este aparelho não conseguiu ligar o 3D (WebGL).', 'Tente outro navegador (Chrome ou Safari atualizado) ou outro aparelho.'); throw e2; }
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, DPR_MAX));
renderer.outputEncoding = T.sRGBEncoding;
renderer.shadowMap.enabled = false; // sombras de verdade custam caro no celular: usamos sombras-disco

const cena = new T.Scene();
const COR_NEVOA = new T.Color('#d6e6ee');
cena.fog = new T.Fog(COR_NEVOA, 50, 125);
const camera = new T.PerspectiveCamera(55, 1, 0.1, 220);

cena.add(new T.HemisphereLight(0xfff3e0, 0x4a5a3c, 0.62));
const sol = new T.DirectionalLight(0xfff1dc, 0.62);
sol.position.set(-14, 30, -10);
cena.add(sol);
const luzExplosao = new T.PointLight(0xffa040, 0, 16, 2);
cena.add(luzExplosao);

// --- utilidades ---
const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const suave = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const rnd = (a, b) => a + Math.random() * (b - a);
const escolha = arr => arr[Math.floor(Math.random() * arr.length)];
const angDif = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const pos0 = x => Math.max(0, x);
const ZERO3 = [0, 0, 0];

let semente = Math.random() * 1000;
const fract = x => x - Math.floor(x);
const hash = (i, j, o) => fract(Math.sin(i * 127.1 + j * 311.7 + semente * 74.7 + o * 19.3) * 43758.5453);
function ruido(x, z, o) {
  const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash(i, j, o), b = hash(i + 1, j, o), c = hash(i, j + 1, o), d = hash(i + 1, j + 1, o);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, z, n) {
  let r = 0, a = 0.5, s = 0;
  for (let o = 0; o < n; o++) { r += ruido(x, z, o) * a; s += a; a *= 0.5; x *= 2.03; z *= 2.03; }
  return r / s;
}

// --- geometria fixa do castelo (escala dos modelos Kenney) ---
const ESC = 3;                       // 1 unidade Kenney = 3 m
const PASSARELA = 1.22 * ESC;        // altura onde o arqueiro pisa
const MURO_Z = 1.5;                  // metade da espessura da muralha
const BARR_Z = 8.8;                  // linha da barricada
const BARR_MEIA = 7;                 // meia largura da barricada
const PORTAO = new T.Vector3(0, 0, BARR_Z + 0.9); // onde os invasores batem
const POS_JOGADOR = new T.Vector3(0, PASSARELA, 0.65);

// Caixas sólidas (empurram as partículas para fora)
const CAIXAS = [
  { nome: 'muralha', x0: -16.5, x1: 16.5, y1: PASSARELA, z0: -MURO_Z, z1: MURO_Z, ativa: true },
  { nome: 'barricada', x0: -BARR_MEIA, x1: BARR_MEIA, y1: 1.25, z0: BARR_Z - 0.3, z1: BARR_Z + 0.3, ativa: true }
];

// --- terreno do campo de batalha, sorteado a cada partida ---
let caminhoFase = 0, ladeiraAmp = 7;
function caminhoX(z) { return Math.sin(z * 0.065 + caminhoFase) * 5 * suave(14, 40, z); }
// Arena (v4): círculo de muralhas no campo, chão plano de areia
const ARENA = { ativa: false, x: 0, z: 30, r: 15.3, rJogo: 14.2 };
function alturaCampo(x, z) {
  const h = alturaBase(x, z);
  if (!ARENA.ativa) return h;
  const d = Math.hypot(x - ARENA.x, z - ARENA.z);
  return d < ARENA.r + 8 ? h * suave(ARENA.r + 0.6, ARENA.r + 8, d) : h;
}
function alturaBase(x, z) {
  if (z < 4) return 0;
  const f = suave(13, 30, z);
  let h = (fbm(x * 0.045 + 3.1, z * 0.045 + 7.7, 3) - 0.5) * ladeiraAmp * f;
  const dc = Math.abs(x - caminhoX(z));
  h *= 0.35 + 0.65 * suave(2.5, 8, dc);
  h += (ruido(x * 0.5, z * 0.5, 4) - 0.5) * 0.22 * f;
  h *= 1 - suave(56, 64, z) * 0.65;
  return h;
}
// chão incluindo o topo das caixas (para a pose-alvo de quem está em cima da muralha)
function chaoEm(x, z) {
  let h = alturaCampo(x, z);
  for (const c of CAIXAS) if (c.ativa && x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1) h = Math.max(h, c.y1);
  return h;
}

const TER_X = 100, TER_Z = 140, TER_Z0 = -30;
const geoTerreno = new T.PlaneGeometry(TER_X, TER_Z, CELULAR ? 70 : 100, CELULAR ? 98 : 140);
geoTerreno.rotateX(-Math.PI / 2);
geoTerreno.translate(0, 0, TER_Z0 + TER_Z / 2);
geoTerreno.setAttribute('color', new T.BufferAttribute(new Float32Array(geoTerreno.attributes.position.count * 3), 3));
const terreno = new T.Mesh(geoTerreno, new T.MeshLambertMaterial({ vertexColors: true }));
cena.add(terreno);
const C_AREIA = new T.Color('#d8bf8a'), C_AREIA2 = new T.Color('#c4a46e');
const C_GRAMA = new T.Color('#5d9a3c'), C_GRAMA2 = new T.Color('#93a845'), C_TERRA = new T.Color('#a8865a'), C_PATIO = new T.Color('#8c7a5c');
function gerarTerreno() {
  semente = Math.random() * 1000;
  caminhoFase = Math.random() * TAU;
  ladeiraAmp = rnd(5, 9);
  const p = geoTerreno.attributes.position, c = geoTerreno.attributes.color, cor = new T.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = alturaCampo(x, z);
    p.setY(i, y);
    cor.copy(C_GRAMA).lerp(C_GRAMA2, clamp(fbm(x * 0.08, z * 0.08, 2) * 1.6 - 0.4 + y * 0.05, 0, 1));
    const dc = Math.abs(x - caminhoX(z));
    if (z > 10) cor.lerp(C_TERRA, (1 - suave(1.2, 3.2, dc)) * 0.75);
    if (z < 12) cor.lerp(C_PATIO, (1 - suave(4, 12, z)) * 0.55);
    if (ARENA.ativa) {
      const d = Math.hypot(x - ARENA.x, z - ARENA.z);
      if (d < ARENA.r + 1.5) { cor.copy(C_AREIA).lerp(C_AREIA2, clamp(fbm(x * 0.3, z * 0.3, 2) * 1.8 - 0.5, 0, 1)); if (d > ARENA.r - 1.2) cor.multiplyScalar(0.82); }
    }
    const k = 0.9 + ruido(x * 1.3, z * 1.3, 5) * 0.16;
    c.setXYZ(i, cor.r * k, cor.g * k, cor.b * k);
  }
  p.needsUpdate = true; c.needsUpdate = true;
  geoTerreno.computeVertexNormals();
  geoTerreno.computeBoundingSphere();
}

// =====================================================================
//  MODELOS PRONTOS (Kenney, CC0): carregados uma vez, juntados por material
// =====================================================================
const LISTA_MODELOS = {
  wall: 'castelo/wall.glb', doorway: 'castelo/wall-doorway.glb', door: 'castelo/door.glb',
  torreBase: 'castelo/tower-square-base.glb', torreMeio: 'castelo/tower-square-mid.glb', torreTeto: 'castelo/tower-square-roof.glb',
  bandeiraLonga: 'castelo/flag-banner-long.glb', bandeira: 'castelo/flag.glb',
  catapulta: 'castelo/siege-catapult.glb', balista: 'castelo/siege-ballista.glb', ariete: 'castelo/siege-ram.glb', torreCerco: 'castelo/siege-tower.glb',
  pedrasG: 'castelo/rocks-large.glb', pedrasP: 'castelo/rocks-small.glb', arvoreC: 'castelo/tree-large.glb',
  pinheiro: 'natureza/tree_pineDefaultA.glb', arvore: 'natureza/tree_default.glb', carvalho: 'natureza/tree_oak.glb', arvoreD: 'natureza/tree_detailed.glb',
  arbusto: 'natureza/plant_bushLarge.glb', capim: 'natureza/grass_large.glb',
  tenda: 'natureza/tent_detailedOpen.glb', tendaP: 'natureza/tent_smallClosed.glb', fogueira: 'natureza/campfire_logs.glb',
  lenha: 'natureza/log_stack.glb', toco: 'natureza/stump_round.glb', cerca: 'natureza/fence_planksDouble.glb', porteira: 'natureza/fence_gate.glb'
};
const MODELOS = {};
let ARMAS = null; // armas prontas (Kenney) com cor nos vértices, de modelos/armas.json
const matCastelo = new T.MeshLambertMaterial({ color: 0xffffff });
const matsCor = new Map();
function matDaCor(hex) {
  if (!matsCor.has(hex)) matsCor.set(hex, new T.MeshLambertMaterial({ color: hex }));
  return matsCor.get(hex);
}

// Todos os .glb vêm num único arquivo (um download só, melhor no celular)
function base64ParaBuffer(b64) {
  const bin = atob(b64), n = bin.length, u = new Uint8Array(n);
  for (let i = 0; i < n; i++) u[i] = bin.charCodeAt(i);
  return u.buffer;
}
function carregarModelos(progresso) {
  const loader = new T.GLTFLoader();
  const nomes = Object.keys(LISTA_MODELOS);
  let feitos = 0;
  const armasP = fetch('modelos/armas.json').then(r => r.json()).then(j => { ARMAS = j; }).catch(() => { ARMAS = null; });
  return armasP.then(() => fetch('modelos/modelos.json')).then(r => r.json()).catch(() => ({})).then(pacote => Promise.all(nomes.map(nome => new Promise(ok => {
    const arq = LISTA_MODELOS[nome], dados = pacote[arq];
    const falhou = () => { MODELOS[nome] = { partes: [], caixa: new T.Box3(new T.Vector3(), new T.Vector3()) }; progresso(++feitos / nomes.length); ok(); };
    if (!dados) { falhou(); return; }
    let buf;
    try { buf = base64ParaBuffer(dados); } catch (e) { falhou(); return; }
    loader.parse(buf, 'modelos/' + arq.slice(0, arq.lastIndexOf('/') + 1), g => { try {
      const raiz = g.scene;
      raiz.updateMatrixWorld(true);
      const partes = [];
      const caixa = new T.Box3().setFromObject(raiz);
      raiz.traverse(o => {
        if (!o.isMesh) return;
        let geo = o.geometry.clone().applyMatrix4(o.matrixWorld);
        const m = o.material;
        let chave, material;
        if (m.map) {
          if (!matCastelo.map) { matCastelo.map = m.map; matCastelo.needsUpdate = true; }
          chave = 'castelo'; material = matCastelo;
        } else {
          const hex = m.color.getHex();
          chave = 'c' + hex; material = matDaCor(hex);
        }
        const limpa = new T.BufferGeometry();
        limpa.setAttribute('position', geo.attributes.position);
        limpa.setAttribute('normal', geo.attributes.normal);
        if (chave === 'castelo') limpa.setAttribute('uv', geo.attributes.uv);
        if (geo.index) limpa.setIndex(geo.index);
        partes.push({ geo: limpa.index ? limpa.toNonIndexed() : limpa, chave, material });
      });
      MODELOS[nome] = { partes, caixa };
      progresso(++feitos / nomes.length);
      ok();
    } catch (e) { falhou(); } }, falhou);
  }))));
}

// Anel de muralhas com 4 portões, torres e bandeiras (modelos Kenney)
const PORTOES_ARENA = [0, 8, 16, 24];
function montarArena() {
  const N = 32, R = ARENA.r;
  for (let i = 0; i < N; i++) {
    const a = i * TAU / N, x = ARENA.x + Math.sin(a) * R, z = ARENA.z + Math.cos(a) * R;
    colocar(PORTOES_ARENA.includes(i) ? 'doorway' : 'wall', x, z, { y: 0, centro: true, rot: a });
  }
  for (const i of [4, 12, 20, 28]) {
    const a = i * TAU / N, x = ARENA.x + Math.sin(a) * (R + 1.6), z = ARENA.z + Math.cos(a) * (R + 1.6);
    colocar('torreBase', x, z, { y: 0, centro: true, rot: a });
    colocar('torreTeto', x, z, { y: 1.01 * ESC, centro: true, rot: a });
  }
  for (const i of PORTOES_ARENA) {
    const a = i * TAU / N;
    for (const s of [-1, 1]) {
      const aa = a + s * 0.1, x = ARENA.x + Math.sin(aa) * (R - 0.6), z = ARENA.z + Math.cos(aa) * (R - 0.6);
      colocar('bandeira', x, z, { y: 0, esc: 2.4, rot: a + Math.PI / 2 });
    }
  }
}

// Monta cenário estático: junta todas as cópias por material (poucas chamadas de desenho)
const grupoCenario = new T.Group();
cena.add(grupoCenario);
let baldes = new Map();
const _mtx = new T.Matrix4(), _q = new T.Quaternion(), _s = new T.Vector3(), _p = new T.Vector3(), _eixoY = new T.Vector3(0, 1, 0);
function colocar(nome, x, z, opc) {
  const m = MODELOS[nome];
  if (!m || !m.partes.length) return;
  const esc = (opc && opc.esc) || ESC;
  const rot = (opc && opc.rot) || 0;
  const y = (opc && opc.y !== undefined) ? opc.y : alturaCampo(x, z) - ((opc && opc.afunda) || 0);
  const cx = (opc && opc.centro) ? -(m.caixa.min.x + m.caixa.max.x) / 2 : 0;
  const cz = (opc && opc.centro) ? -(m.caixa.min.z + m.caixa.max.z) / 2 : 0;
  _q.setFromAxisAngle(_eixoY, rot);
  _s.set(esc, esc, esc);
  const desloc = new T.Matrix4().makeTranslation(cx, -m.caixa.min.y, cz);
  _mtx.compose(_p.set(x, y, z), _q, _s).multiply(desloc);
  for (const parte of m.partes) {
    if (!baldes.has(parte.chave)) baldes.set(parte.chave, { material: parte.material, geos: [] });
    baldes.get(parte.chave).geos.push(parte.geo.clone().applyMatrix4(_mtx));
  }
}
function fecharCenario() {
  while (grupoCenario.children.length) {
    const c = grupoCenario.children.pop();
    c.geometry.dispose();
  }
  for (const [, b] of baldes) {
    const geo = T.BufferGeometryUtils.mergeBufferGeometries(b.geos, false);
    b.geos.forEach(g => g.dispose());
    if (!geo) continue;
    grupoCenario.add(new T.Mesh(geo, b.material));
  }
  baldes = new Map();
}

// Peças que se mexem (portão da barricada)
let portaoMesh = null;
function malhaDe(nome, esc) {
  const m = MODELOS[nome];
  const g = new T.Group();
  if (!m) return g;
  for (const parte of m.partes) {
    const mesh = new T.Mesh(parte.geo, parte.material);
    mesh.scale.setScalar(esc || ESC);
    mesh.position.set(-(m.caixa.min.x + m.caixa.max.x) / 2 * (esc || ESC), -m.caixa.min.y * (esc || ESC), -(m.caixa.min.z + m.caixa.max.z) / 2 * (esc || ESC));
    g.add(mesh);
  }
  return g;
}

function montarCenario(modo) {
  const muralha = modo !== 'batalha';
  CAIXAS[1].ativa = muralha;
  gerarTerreno();
  // Muralha com porta no meio e torres nas pontas
  for (let i = -4; i <= 4; i++) colocar(i === 0 ? 'doorway' : 'wall', i * ESC, 0, { y: 0, centro: true });
  colocar('door', 0, 0.05, { y: 0, centro: true, rot: Math.PI / 2, esc: ESC * 1.0 });
  for (const s of [-1, 1]) {
    const x = s * 5 * ESC;
    colocar('torreBase', x, 0, { y: 0, centro: true });
    colocar('torreMeio', x, 0, { y: 1.01 * ESC, centro: true });
    colocar('torreTeto', x, 0, { y: 2.02 * ESC, centro: true });
    colocar('bandeiraLonga', s * 4.1 * ESC, MURO_Z + 0.05, { y: PASSARELA - 0.2, rot: Math.PI / 2, esc: 2.2 });
    colocar('bandeira', s * 2.2 * ESC, -0.9, { y: PASSARELA, esc: 2.4, rot: Math.PI / 2 });
  }
  if (muralha) {
    // Barricada de tábuas com porteira no meio
    for (const s of [-1, 1]) for (let k = 0; k < 2; k++) colocar('cerca', s * (2.6 + k * 2.9), BARR_Z, { centro: true, esc: 2.9, y: alturaCampo(s * 3, BARR_Z) - 0.05 });
    colocar('lenha', -8.4, BARR_Z - 0.6, { esc: 2.6, rot: 0.3 });
    colocar('lenha', 8.6, BARR_Z - 0.3, { esc: 2.4, rot: -0.4 });
    colocar('pedrasG', -10.5, BARR_Z + 0.4, { esc: 2.4 });
    colocar('pedrasG', 10.8, BARR_Z, { esc: 2.2, rot: 1.2 });
  }
  if (ARENA.ativa) montarArena();
  // Pátio entre a muralha e a barricada
  colocar('toco', -4.5, 5.2, { esc: 2.6 });
  colocar('lenha', 5.2, 4.6, { esc: 2.2, rot: 1.1 });
  colocar('balista', -11, 5.5, { esc: 2.2, rot: -Math.PI / 2 - 0.2 });

  // Acampamento inimigo ao fundo
  const campoZ = rnd(68, 74);
  for (let i = 0; i < 6; i++) colocar(i % 2 ? 'tenda' : 'tendaP', rnd(-20, 20), campoZ + rnd(-3, 8), { esc: rnd(3.4, 4.4), rot: Math.PI + rnd(-0.5, 0.5) });
  for (let i = 0; i < 3; i++) colocar('fogueira', rnd(-14, 14), campoZ - rnd(2, 5), { esc: 3 });
  colocar('catapulta', rnd(-16, -8), campoZ - 4, { esc: 2.6, rot: Math.PI / 2 + rnd(-0.3, 0.3) });
  colocar('catapulta', rnd(8, 16), campoZ - 3, { esc: 2.6, rot: Math.PI / 2 + rnd(-0.3, 0.3) });
  colocar('torreCerco', rnd(-4, 4), campoZ + 6, { esc: 2.8, rot: Math.PI / 2 });
  colocar('ariete', rnd(18, 24), campoZ - 1, { esc: 2.6, rot: Math.PI / 2 });
  colocar('bandeiraLonga', -6, campoZ - 1, { esc: 2.6, rot: Math.PI / 2 });
  colocar('bandeiraLonga', 6, campoZ - 1, { esc: 2.6, rot: Math.PI / 2 });

  // Natureza espalhada (evita o caminho e o pátio)
  const foraDaArena = (x, z) => !ARENA.ativa || Math.hypot(x - ARENA.x, z - ARENA.z) > ARENA.r + 4;
  const longeDoCaminho = (x, z, d) => Math.abs(x - caminhoX(z)) > d && foraDaArena(x, z);
  const arvores = ['pinheiro', 'arvore', 'carvalho', 'arvoreD', 'arvoreC', 'pinheiro'];
  let n = 0, guarda = 0;
  while (n < (CELULAR ? 34 : 48) && guarda++ < 600) {
    const z = rnd(12, 98), lado = Math.random() < 0.5 ? -1 : 1;
    const x = lado * rnd(z < 30 ? 13 : 9, 48);
    if (!longeDoCaminho(x, z, 6)) continue;
    colocar(escolha(arvores), x, z, { esc: rnd(3.2, 4.8), rot: rnd(0, TAU), afunda: 0.1 });
    n++;
  }
  for (let i = 0; i < 16; i++) {
    const z = rnd(14, 62), x = rnd(-26, 26);
    if (!longeDoCaminho(x, z, 4) || Math.abs(x) < 3) continue;
    colocar(escolha(['pedrasP', 'pedrasG', 'pedrasG']), x, z, { esc: rnd(2.2, 3.4), rot: rnd(0, TAU), afunda: 0.15 });
  }
  for (let i = 0; i < (CELULAR ? 40 : 70); i++) {
    const z = rnd(11, 66), x = rnd(-30, 30);
    if (!longeDoCaminho(x, z, 2)) continue;
    colocar(Math.random() < 0.6 ? 'capim' : 'arbusto', x, z, { esc: rnd(2.6, 4), rot: rnd(0, TAU), afunda: 0.05 });
  }
  fecharCenario();

  // Porteira separada (balança quando apanha)
  if (portaoMesh) cena.remove(portaoMesh);
  portaoMesh = malhaDe('porteira', 2.9);
  portaoMesh.position.set(0, alturaCampo(0, BARR_Z) - 0.05, BARR_Z);
  portaoMesh.visible = muralha;
  cena.add(portaoMesh);
}
