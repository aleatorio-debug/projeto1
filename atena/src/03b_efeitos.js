
// =====================================================================
//  EFEITOS (v4): poças de sangue, osso exposto nos cortes, lascas de osso
//  e pedaços de carne, névoa de sangue, poeira, pausa no impacto (hit stop),
//  flash no corpo atingido, rastro da arma e sangue na tela
// =====================================================================

// ---------- Poças de sangue (1 malha instanciada, crescem devagar) ----------
const TEX_POCA = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(112,6,6,0.94)';
  g.beginPath(); g.arc(64, 64, 34, 0, TAU); g.fill();
  for (let i = 0; i < 16; i++) { const a = Math.random() * TAU, d = rnd(14, 34), r = rnd(7, 17); g.beginPath(); g.arc(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, r, 0, TAU); g.fill(); }
  for (let i = 0; i < 12; i++) { const a = Math.random() * TAU, d = rnd(44, 56), r = rnd(1.5, 4.5); g.beginPath(); g.arc(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, r, 0, TAU); g.fill(); }
  const gr = g.createRadialGradient(64, 64, 2, 64, 64, 40);
  gr.addColorStop(0, 'rgba(45,0,0,0.6)'); gr.addColorStop(1, 'rgba(45,0,0,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 40, 0, TAU); g.fill();
  const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t;
})();
const MAX_POCAS = CELULAR ? 80 : 140;
const geoPoca = new T.PlaneGeometry(1, 1); geoPoca.rotateX(-Math.PI / 2);
const malhaPocas = new T.InstancedMesh(geoPoca, new T.MeshLambertMaterial({ map: TEX_POCA, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), MAX_POCAS);
malhaPocas.instanceMatrix.setUsage(T.DynamicDrawUsage);
malhaPocas.frustumCulled = false; malhaPocas.renderOrder = 1;
for (let i = 0; i < MAX_POCAS; i++) malhaPocas.setMatrixAt(i, _escondida);
cena.add(malhaPocas);
const POCAS = Array.from({ length: MAX_POCAS }, () => ({ ativa: false, x: 0, y: 0, z: 0, r: 0, rAlvo: 0, vel: 0, rot: 0, corpo: null, suja: false }));
let proxPoca = 0;
function poca(x, z, rAlvo, vel, corpo) {
  if (corpo) for (const p of POCAS) {
    if (p.ativa && p.corpo === corpo && Math.hypot(p.x - x, p.z - z) < p.r * 0.7 + 0.25) { p.rAlvo = Math.min(2.3, Math.max(p.rAlvo, rAlvo) + rAlvo * 0.2); return p; }
  }
  const p = POCAS[proxPoca]; proxPoca = (proxPoca + 1) % MAX_POCAS;
  p.ativa = true; p.x = x; p.z = z; p.y = chaoEm(x, z) + 0.045 + Math.random() * 0.012;
  p.r = Math.min(rAlvo, 0.06); p.rAlvo = rAlvo; p.vel = vel || 0.25; p.rot = Math.random() * TAU; p.corpo = corpo || null; p.suja = true;
  return p;
}
const _pq = new T.Quaternion(), _ps = new T.Vector3(), _pp = new T.Vector3(), _pm = new T.Matrix4();
function atualizarPocas(dt) {
  let mudou = false;
  for (let i = 0; i < MAX_POCAS; i++) {
    const p = POCAS[i];
    if (!p.ativa) continue;
    if (p.r < p.rAlvo) { p.r = Math.min(p.rAlvo, p.r + p.vel * dt); p.suja = true; }
    if (!p.suja) continue;
    p.suja = false; mudou = true;
    _pq.setFromAxisAngle(_eixoY, p.rot);
    _ps.set(p.r * 2, 1, p.r * 2);
    malhaPocas.setMatrixAt(i, _pm.compose(_pp.set(p.x, p.y, p.z), _pq, _ps));
  }
  if (mudou) malhaPocas.instanceMatrix.needsUpdate = true;
}
function limparPocas() {
  for (let i = 0; i < MAX_POCAS; i++) { POCAS[i].ativa = false; POCAS[i].corpo = null; malhaPocas.setMatrixAt(i, _escondida); }
  malhaPocas.instanceMatrix.needsUpdate = true;
}

// ---------- Osso exposto no coto e no pedaço arrancado ----------
const GEO_COTO = (() => {
  const pintar = (g, hex) => {
    const c = new T.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new T.BufferAttribute(a, 3));
    return g;
  };
  const carne = pintar(new T.CylinderGeometry(0.066, 0.07, 0.022, 10), '#8e140f'); carne.translate(0, 0.0, 0);
  const miolo = pintar(new T.CylinderGeometry(0.05, 0.05, 0.026, 9), '#4a0303'); miolo.translate(0, 0.004, 0);
  const osso = pintar(new T.CylinderGeometry(0.021, 0.025, 0.075, 7), '#efe5cc'); osso.translate(0, 0.045, 0);
  const ponta = pintar(new T.ConeGeometry(0.027, 0.04, 5), '#f7f0dc'); ponta.rotateX(Math.PI); ponta.translate(0, 0.088, 0);
  const lasca = pintar(new T.ConeGeometry(0.012, 0.045, 4), '#f2ead4'); lasca.translate(0.016, 0.1, 0.004);
  return T.BufferGeometryUtils.mergeBufferGeometries([carne, miolo, osso, ponta, lasca], false);
})();
const MAT_COTO = new T.MeshLambertMaterial({ vertexColors: true });
const _cotoY = new T.Vector3(0, 1, 0), _cotoD = new T.Vector3();
function poeCoto(osso, pos, dir, esc) {
  const m = new T.Mesh(GEO_COTO, MAT_COTO);
  m.position.copy(pos);
  m.quaternion.setFromUnitVectors(_cotoY, _cotoD.copy(dir).normalize());
  m.scale.setScalar(esc);
  osso.add(m);
  return m;
}
// chamar ANTES de b.cortar(nome): usa a posição do osso no quadro do pai
function ossoExposto(b, nome) {
  const ob = b.ossos[nome], pai = ob && ob.parent;
  if (!pai || !pai.isBone) return;
  const off = ob.position.clone();
  if (off.lengthSq() < 1e-6) return;
  const dir = off.clone().normalize();
  const ch = b.cadeias.find(c => c[0] === nome);
  const esc = nome === 'Head' ? 1.05 * b.k : clamp((ch ? ch[4] : 0.06 * b.k) / 0.065, 0.6, 1.6);
  poeCoto(pai, off, dir, esc);                                   // no corpo: o osso aponta para fora do coto
  poeCoto(ob, new T.Vector3(), dir.negate(), esc * 0.95);        // no pedaço: aponta de volta
}

// ---------- Lascas de osso, pedaços de carne, névoa e poeira ----------
const lascas = new Particulas(CELULAR ? 140 : 240, 0.065, true);
const C_OSSO = new T.Color('#f3ead4'), C_OSSO2 = new T.Color('#d9caa6'), C_CARNE = new T.Color('#7a0d0a'), C_CARNE2 = new T.Color('#a8231a');
const C_NEVOA = new T.Color('#9b0e0e'), C_POEIRA = new T.Color('#b8a27c');
function lascasOsso(p, dir, n, carne) {
  for (let i = 0; i < n; i++) {
    const f = rnd(1.2, 3.4), osso = !carne || Math.random() < 0.45;
    lascas.emitir(p.x, p.y, p.z, (dir ? dir.x * f : 0) + rnd(-1.8, 1.8), rnd(1.2, 3.8), (dir ? dir.z * f : 0) + rnd(-1.8, 1.8), rnd(4, 8),
      osso ? (Math.random() < 0.5 ? C_OSSO : C_OSSO2) : (Math.random() < 0.5 ? C_CARNE : C_CARNE2));
  }
}
function nevoaSangue(p, n) {
  for (let i = 0; i < n; i++) fogo.emitir(p.x + rnd(-0.1, 0.1), p.y + rnd(-0.1, 0.1), p.z + rnd(-0.1, 0.1), rnd(-0.9, 0.9), rnd(0.1, 0.9), rnd(-0.9, 0.9), rnd(0.35, 0.7), C_NEVOA);
}
function poeira(p, n) {
  const y = chaoEm(p.x, p.z) + 0.05;
  for (let i = 0; i < n; i++) fogo.emitir(p.x + rnd(-0.3, 0.3), y, p.z + rnd(-0.3, 0.3), rnd(-1.1, 1.1), rnd(0.05, 0.5), rnd(-1.1, 1.1), rnd(0.5, 0.9), C_POEIRA);
}
// explosão de carne: decapitação, cabeça esmagada, membro arrancado
function explosaoGore(p, dir, forte) {
  jatoSangue(p, dir, forte ? 46 : 26, forte ? 4.6 : 3.4);
  nevoaSangue(p, forte ? 12 : 6);
  lascasOsso(p, dir, forte ? 16 : 8, true);
  poca(p.x + (dir ? dir.x * 0.6 : 0), p.z + (dir ? dir.z * 0.6 : 0), forte ? 0.75 : 0.45, 0.5, null);
}

// ---------- Pausa no impacto (hit stop) e flash no corpo ----------
let hitStopAte = 0;
function pararGolpe(ms) { if (!MOVIMENTO_REDUZIDO) hitStopAte = Math.max(hitStopAte, performance.now() + ms); }
function escalaHitStop() { return performance.now() < hitStopAte ? 0.06 : 1; }
function piscarCorpo(b, forte) {
  if (!b.malha) return;
  if (!b.matFlash) b.matFlash = MAT_BONECO.clone();
  b.matFlash.emissive.setRGB(forte ? 0.9 : 0.6, forte ? 0.75 : 0.5, forte ? 0.7 : 0.45);
  b.malha.material = b.matFlash;
  b.tFlash = forte ? 0.09 : 0.06;
}

// ---------- Rastro da arma (poucos, reutilizados) ----------
const N_RASTRO = 10;
class Rastro {
  constructor() {
    this.base = Array.from({ length: N_RASTRO }, () => new T.Vector3());
    this.ponta = Array.from({ length: N_RASTRO }, () => new T.Vector3());
    this.pos = new Float32Array(N_RASTRO * 2 * 3);
    const idx = [];
    for (let i = 0; i < N_RASTRO - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    this.geo = new T.BufferGeometry();
    this.geo.setAttribute('position', new T.BufferAttribute(this.pos, 3));
    this.geo.setIndex(idx);
    this.mat = new T.MeshBasicMaterial({ color: 0xfff6e8, transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false, fog: false });
    this.obj = new T.Mesh(this.geo, this.mat); this.obj.frustumCulled = false; this.obj.visible = false; this.obj.renderOrder = 3;
    cena.add(this.obj);
    this.dono = null; this.n = 0;
  }
  soltar() { this.dono = null; this.n = 0; this.mat.opacity = 0; this.obj.visible = false; }
}
const RASTROS = Array.from({ length: CELULAR ? 3 : 5 }, () => new Rastro());
const _rb = new T.Vector3(), _rp = new T.Vector3();
function golpeandoAgora(b) { return b.vivo() && b.estado === 'ativo' && !b.semArma && b.anexado.has('RightHand') && b.ataqueF > 0.28 && b.ataqueF < 0.8; }
function atualizarRastros(dt) {
  // distribui: herói primeiro, depois quem golpeia perto dele
  for (const r of RASTROS) if (r.dono && (r.dono.afundando || !BONECOS.includes(r.dono))) r.soltar();
  const centro = jogador ? jogador.pts[P.pelvis] : null;
  for (const b of BONECOS) {
    if (!golpeandoAgora(b) || RASTROS.some(r => r.dono === b)) continue;
    if (b !== jogador && (!centro || b.pts[P.pelvis].distanceTo(centro) > 12)) continue;
    const livre = RASTROS.find(r => !r.dono || (r.mat.opacity <= 0.01 && !golpeandoAgora(r.dono)));
    if (livre) { livre.soltar(); livre.dono = b; }
  }
  for (const r of RASTROS) {
    const b = r.dono;
    if (!b) continue;
    const ativo = golpeandoAgora(b);
    if (ativo) {
      const mao = b.ossos.RightHand, k = b.k, alc = b.M.pontaArma || 0.9 * k;
      _rb.set(0, -0.07 * k, alc * 0.4).applyMatrix4(mao.matrixWorld);
      _rp.set(0, -0.07 * k, alc * 1.02).applyMatrix4(mao.matrixWorld);
      for (let i = N_RASTRO - 1; i > 0; i--) { r.base[i].copy(r.base[i - 1]); r.ponta[i].copy(r.ponta[i - 1]); }
      r.base[0].copy(_rb); r.ponta[0].copy(_rp);
      if (r.n === 0) for (let i = 1; i < N_RASTRO; i++) { r.base[i].copy(_rb); r.ponta[i].copy(_rp); }
      r.n = Math.min(N_RASTRO, r.n + 1);
      r.mat.opacity = Math.min(b.golpePesado ? 0.62 : 0.45, r.mat.opacity + dt * 8);
      r.mat.color.setHex(b.golpePesado || b.tipo === 'bruto' ? 0xffd9b0 : 0xfff6e8);
    } else {
      r.mat.opacity = Math.max(0, r.mat.opacity - dt * 5);
      if (r.mat.opacity <= 0) { r.soltar(); continue; }
    }
    for (let i = 0; i < N_RASTRO; i++) {
      const t = i / (N_RASTRO - 1);
      _rb.lerpVectors(r.base[i], r.ponta[i], t * 0.85);   // a cauda afina
      r.pos.set([_rb.x, _rb.y, _rb.z, r.ponta[i].x, r.ponta[i].y, r.ponta[i].z], i * 6);
    }
    r.geo.attributes.position.needsUpdate = true;
    r.obj.visible = true;
  }
}

// ---------- Sangue na tela ----------
const sangueTela = (() => {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  const borda = () => { const lado = Math.floor(Math.random() * 4), t = Math.random() * 256; return lado === 0 ? [t, rnd(0, 40)] : lado === 1 ? [t, 256 - rnd(0, 40)] : lado === 2 ? [rnd(0, 40), t] : [256 - rnd(0, 40), t]; };
  for (let i = 0; i < 26; i++) {
    const [x, y] = borda(), r = rnd(6, 26);
    g.fillStyle = 'rgba(' + Math.floor(rnd(95, 150)) + ',0,0,' + rnd(0.55, 0.85).toFixed(2) + ')';
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + rnd(-r * 1.8, r * 1.8), y + rnd(-r * 1.8, r * 1.8), rnd(1.5, r * 0.35), 0, TAU); g.fill(); }
    if (y < 60 && Math.random() < 0.6) { g.fillRect(x - 2, y, rnd(2.5, 5), rnd(20, 70)); }
  }
  const el = document.createElement('div');
  el.setAttribute('aria-hidden', 'true');
  el.style.cssText = 'position:fixed;inset:0;pointer-events:none;opacity:0;background-size:100% 100%;background-repeat:no-repeat;mix-blend-mode:multiply;';
  el.style.backgroundImage = 'url(' + c.toDataURL() + ')';
  canvas.insertAdjacentElement('afterend', el);
  return { el, v: 0, escrito: -1 };
})();
function sangueNaTela(f) { sangueTela.v = Math.max(sangueTela.v, f); }
function atualizarSangueTela(dt) {
  sangueTela.v = Math.max(0, sangueTela.v - dt * 0.45);
  const v = Math.round(sangueTela.v * 50) / 50;
  if (v !== sangueTela.escrito) { sangueTela.escrito = v; sangueTela.el.style.opacity = String(v); }
}
// o herói perto de um golpe brutal leva respingos (mais forte em primeira pessoa)
function respingarPerto(p, forca) {
  if (!jogador || !jogador.ehHeroi) return;
  const d = jogador.pts[P.head].distanceTo(p);
  if (d < 2.2) sangueNaTela((primeiraPessoa ? 0.85 : 0.35) * forca * (1 - d / 2.6));
}

// ---------- Atualização por quadro ----------
function atualizarEfeitos(dt) {
  atualizarPocas(dt);
  lascas.atualizar(dt, true, false);
  atualizarRastros(dt);
  atualizarSangueTela(dt);
  for (const b of BONECOS) {
    if (b.tFlash > 0) { b.tFlash -= dt; if (b.tFlash <= 0) b.malha.material = MAT_BONECO; }
    if (b.reacaoT > 0) b.reacaoT = Math.max(0, b.reacaoT - dt);
    if (b.afundando) continue;
    const pel = b.pts[P.pelvis];
    // rastro de gotas de quem sangra
    if (b.vivo() && b.sangria > 0.04) {
      b.tGota = (b.tGota || 0) - dt;
      if (b.tGota <= 0) { b.tGota = rnd(0.5, 1.1) / Math.min(3, 1 + b.sangria); poca(pel.x + rnd(-0.25, 0.25), pel.z + rnd(-0.25, 0.25), 0.1 + Math.min(0.35, b.sangria * 0.3), 0.4, null); }
    }
    // poça grande embaixo de quem morreu ou caiu sem levantar
    if (!b.pocaFeita && ((b.estado === 'morto' && b.tMorto > 0.5) || (b.naoLevanta && b.estado === 'caido' && b.tEstado > 1))) {
      b.pocaFeita = true;
      const ch = b.pts[P.chest];
      if (ch.y - chaoEm(ch.x, ch.z) < 0.6) poca((ch.x + pel.x) / 2, (ch.z + pel.z) / 2, (0.55 + Math.random() * 0.35) * b.k + Math.min(0.6, b.sangria * 0.4), 0.11, b);
    }
  }
}
function limparEfeitos() {
  limparPocas(); lascas.limpar();
  for (const r of RASTROS) r.soltar();
  sangueTela.v = 0; hitStopAte = 0;
}
