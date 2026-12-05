// =====================================================================
//  ATENA: A IRA DOS DEUSES — modo arena (todos contra todos) e chefe Minotauro.
//  Gerador de golpes em várias direções, esquiva, defesa, contra-ataque,
//  agachar, ginga, armas soltas no chão, armadura com brechas, poderes de Atena,
//  corpo tingido de vermelho onde apanha e HUD de dano por região.
// =====================================================================
const ATENA = { armasChao: [], projeteis: [], atacante: null, lado: 'R', brecha: false, armaJogador: 'xiphos', poderJogador: 'raio', tHud: 0, reg: {}, handles: [], kits: 2, camZoom: 0, chefe: null };
const TIPOS_GLAD = ['murmillo', 'retiario', 'hoplita', 'tracio', 'carrasco', 'barbaro', 'bruto2'];
const PODERES = { raio: 'Raio de Zeus', onda: 'Onda de Atena', egide: 'Égide', lanca: 'Lança de Luz', furia: 'Fúria Divina' };
const ICONE_PODER = { raio: '⚡', onda: '◎', egide: '⛨', lanca: '➶', furia: '🔥' };
const MAT_ARMA = new T.MeshLambertMaterial({ vertexColors: true });
const rede = { sala: null };   // sem online neste jogo
function estadoRede() {}
let proxTime = 0;

// ---------- Equipar, soltar e pegar armas ----------
function equiparArma(b, nome) {
  const A = ARMAS_ATENA[nome];
  if (!A || !b.anexado.has('RightHand')) return false;
  if (b.malhaArma) soltarArma(b, true);
  const m = new T.Mesh(A.geo, MAT_ARMA); m.scale.setScalar(b.k); b.ossos.RightHand.add(m);
  b.malhaArma = m; b.armaNome = nome; b.A = A; b.semArma = false;
  b.M.arma = nome; b.M.pontaArma = A.ponta * b.k; b.M.ferirArma = A.ferir * b.k; b.M.golpeArma = A.golpe;
  return true;
}
function equiparEscudo(b, nome) {
  const E = ESCUDOS_ATENA[nome];
  if (!E || !b.anexado.has('LeftHand') || (b.A && b.A.maos === 2)) return false;
  if (b.malhaEscudo) soltarEscudo(b);
  const m = new T.Mesh(E.geo, MAT_ARMA); m.scale.setScalar(b.k); b.ossos.LeftHand.add(m);
  b.malhaEscudo = m; b.escudoNome = nome; b.temEscudo = true;
  b.M.escudo = { centro: E.centro.map(x => x * b.k), raio: E.raio * b.k };
  return true;
}
const _wp = new T.Vector3(), _wq = new T.Quaternion();
function largarNoChao(malha, nome, escudo, impulso) {
  malha.getWorldPosition(_wp); malha.getWorldQuaternion(_wq);
  const s = malha.scale.x;
  malha.parent.remove(malha);
  malha.position.copy(_wp); malha.quaternion.copy(_wq); malha.scale.setScalar(s);
  cena.add(malha);
  const it = { malha, nome, escudo, vel: new T.Vector3(rnd(-1, 1), rnd(1, 2.5), rnd(-1, 1)).multiplyScalar(impulso ? 1.4 : 0.6), giro: new T.Vector3(rnd(-6, 6), rnd(-4, 4), rnd(-6, 6)), parado: false, idade: 0 };
  ATENA.armasChao.push(it);
  while (ATENA.armasChao.length > 14) { const v = ATENA.armasChao.shift(); cena.remove(v.malha); }
  return it;
}
function soltarArma(b, impulso) {
  if (!b.malhaArma) return;
  largarNoChao(b.malhaArma, b.armaNome, false, impulso);
  b.malhaArma = null; b.armaNome = null; b.A = null; b.semArma = true;
  b.M.pontaArma = 0.45 * b.k; b.M.ferirArma = 0.1 * b.k; b.M.golpeArma = 'impacto'; b.M.arma = null;
}
function soltarEscudo(b) {
  if (!b.malhaEscudo) return;
  largarNoChao(b.malhaEscudo, b.escudoNome, true, true);
  b.malhaEscudo = null; b.escudoNome = null; b.temEscudo = false; b.M.escudo = null;
}
function armaNoChao(nome, x, z) {
  const A = ARMAS_ATENA[nome]; if (!A) return;
  const m = new T.Mesh(A.geo, MAT_ARMA);
  m.position.set(x, chaoEm(x, z) + 0.05, z); m.rotation.set(-Math.PI / 2 + 0.02, 0, rnd(0, TAU), 'YXZ'); m.rotation.y = rnd(0, TAU);
  cena.add(m);
  ATENA.armasChao.push({ malha: m, nome, escudo: false, vel: new T.Vector3(), giro: new T.Vector3(), parado: true, idade: 0 });
}
function armaPerto(b, raio, soEscudo) {
  let melhor = null, md = raio;
  const p = b.pts[P.pelvis];
  for (const it of ATENA.armasChao) {
    if (!it.parado || (soEscudo !== undefined && it.escudo !== soEscudo)) continue;
    const d = Math.hypot(it.malha.position.x - p.x, it.malha.position.z - p.z);
    if (d < md) { md = d; melhor = it; }
  }
  return melhor;
}
function pegar(b, it) {
  if (!it) return false;
  const i = ATENA.armasChao.indexOf(it); if (i < 0) return false;
  if (it.escudo ? !b.anexado.has('LeftHand') : !b.anexado.has('RightHand')) return false;
  ATENA.armasChao.splice(i, 1); cena.remove(it.malha);
  const ok = it.escudo ? equiparEscudo(b, it.nome) : equiparArma(b, it.nome);
  if (ok && !it.escudo && b.A && b.A.maos === 2 && b.malhaEscudo) soltarEscudo(b);
  som('metal', 0.4);
  if (b === jogador) { estalo((it.escudo ? ESCUDOS_ATENA : ARMAS_ATENA)[it.nome].nomeTela.toUpperCase()); atualizarBotoesAtena(); }
  return ok;
}
const _ag = new T.Euler();
function atualizarArmasChao(dt) {
  for (const it of ATENA.armasChao) {
    it.idade += dt;
    if (it.parado) continue;
    const m = it.malha;
    it.vel.y -= 9.8 * dt;
    m.position.addScaledVector(it.vel, dt);
    m.rotation.x += it.giro.x * dt; m.rotation.y += it.giro.y * dt; m.rotation.z += it.giro.z * dt;
    const chao = chaoEm(m.position.x, m.position.z) + 0.05;
    if (m.position.y <= chao) {
      m.position.y = chao;
      if (Math.abs(it.vel.y) > 1.5) { it.vel.y *= -0.3; it.vel.x *= 0.5; it.vel.z *= 0.5; it.giro.multiplyScalar(0.4); som('metal', 0.25); }
      else {   // deita no chão: a arma (eixo Z) fica na horizontal
        it.parado = true;
        _ag.set(-Math.PI / 2 + (it.escudo ? Math.PI / 2 : 0.02), rnd(0, TAU), 0, 'YXZ'); _ag.y = Math.atan2(it.vel.x, it.vel.z) + rnd(-1, 1);
        m.rotation.copy(_ag);
      }
    }
    const R = ARENA.rJogo, dx = m.position.x - ARENA.x, dz = m.position.z - ARENA.z, d = Math.hypot(dx, dz);
    if (d > R) { m.position.x = ARENA.x + dx * R / d; m.position.z = ARENA.z + dz * R / d; it.vel.x *= -0.3; it.vel.z *= -0.3; }
  }
}

// ---------- Corpo tingido de vermelho onde apanha ----------
function vertsPorOsso(geo) {
  if (geo.userData.vertsOsso) return geo.userData.vertsOsso;
  const si = geo.attributes.skinIndex, n = si.count, listas = NOMES.map(() => []);
  for (let i = 0; i < n; i++) listas[si.getX(i)].push(i);
  geo.userData.vertsOsso = listas.map(l => Uint32Array.from(l));
  return geo.userData.vertsOsso;
}
function prepararTinta(b) {
  const base = b.M.geo, g = base.clone();
  g.userData = { vertsOsso: vertsPorOsso(base) };
  b.malha.geometry = g;
  b.corOrig = Float32Array.from(g.attributes.color.array);
  b.tinta = new Float32Array(NOMES.length); b.flashOsso = new Float32Array(NOMES.length);
}
const OSSO_TINTA = { Hips: ['Hips'], Spine: ['Spine'], Chest: ['Chest'], Neck: ['Neck', 'Head'], Head: ['Head'] };
function tingir(b, osso, q) {
  if (!b.tinta) return;
  for (const n of (OSSO_TINTA[osso] || [osso])) {
    const i = IDX_OSSO[n]; if (i === undefined) continue;
    b.tinta[i] = Math.min(0.82, b.tinta[i] + q); b.flashOsso[i] = 0.22;
  }
  b.tintaSuja = true;
}
function atualizarTinta(b, dt) {
  if (!b.tinta || (!b.tintaSuja && !b.flashAtivo)) return;
  const g = b.malha.geometry, cor = g.attributes.color.array, o = b.corOrig, listas = g.userData.vertsOsso;
  let algum = false;
  for (let i = 0; i < NOMES.length; i++) {
    const fl = b.flashOsso[i];
    if (fl <= 0 && !b.tintaSuja) continue;
    if (fl > 0) { b.flashOsso[i] = Math.max(0, fl - dt); algum = true; }
    const t = b.tinta[i], f = fl > 0 ? fl / 0.22 : 0;
    const r = mix(0.42, 1.0, f), gg = mix(0.015, 0.12, f), bb = mix(0.015, 0.08, f), w = Math.min(1, t + f * 0.9);
    const l = listas[i];
    for (let j = 0; j < l.length; j++) {
      const v = l[j] * 3;
      cor[v] = mix(o[v], r, w); cor[v + 1] = mix(o[v + 1], gg, w); cor[v + 2] = mix(o[v + 2], bb, w);
    }
  }
  b.tintaSuja = false; b.flashAtivo = algum;
  g.attributes.color.needsUpdate = true;
}

// ---------- Criar lutadores ----------
function configurarLutador(b) {
  b.M = Object.assign({}, b.M);
  b.firmeza = 1.55; b.tLevantar = 1.15;   // pouco ragdoll: músculos firmes, levanta rápido
  b.folego = 100; b.favor = rnd(0, 40); b.poder = b.D.poder || escolha(Object.keys(PODERES));
  b.estilo = { ginga: rnd(0.7, 1.25), tempo: rnd(1.5, 2.1), fase: rnd(0, TAU), base: rnd(0.04, 0.11), guarda: rnd(-0.15, 0.2) };
  b.habil = b.D.habil || 0.6; b.tPensar = rnd(0.2, 0.8); b.estadoIA = 'rodear'; b.tEstadoIA = 0; b.ladoRodear = Math.random() < 0.5 ? -1 : 1;
  b.swingId = 0; b.acertados = new Set(); b.lateral = 0; b.agachado = false; b.invul = 0; b.tEsquiva = 0;
  b.defendendo = false; b.tDefesa = 0; b.contraAte = 0; b.tPoder = 0; b.furia = 0; b.egide = null; b.comboIdx = 0; b.tUltimoGolpe = -9;
  prepararTinta(b);
  if (b.D.armaA) equiparArma(b, b.D.armaA);
  if (b.D.escudoA) equiparEscudo(b, b.D.escudoA);
  return b;
}
function gerarGladiador(tipo, x, z) {
  const time = 'g' + (proxTime++ % 10);
  const b = new Boneco(tipo, x, z, Math.atan2(ARENA.x - x, ARENA.z - z), time);
  b.time = 'glad' + proxTime;   // cada um por si: todos contra todos
  b.iaPropria = b.D.chefe ? iaMinotauro : iaGladiador;
  configurarLutador(b);
  b.carencia = 1.2;
  for (let k = 0; k < 4; k++) poeira(_d.set(x + rnd(-0.6, 0.6), 0, z + rnd(-0.6, 0.6)), 2);
  return b;
}

// ---------- Gerador aleatório de golpes direcionais ----------
// direção do braço: (sin yaw, cos yaw·sin el, cos yaw·cos el) → RightArm = [-(π/2+el), 0, yaw]
const GOLPES = {
  diagDir:   { a: [-1.25, 1.05], b: [0.75, -0.55], tor: [-0.6, 0.55], alt: 'alto', alvo: ['Head', 'LeftArm', 'Chest', 'Spine'], lado: 'L' },
  diagEsq:   { a: [0.9, 1.0], b: [-1.15, -0.5], tor: [0.55, -0.55], alt: 'alto', alvo: ['Head', 'RightArm', 'Chest', 'Spine'], lado: 'R' },
  horizDir:  { a: [-1.55, 0.2], b: [0.95, 0.05], tor: [-0.7, 0.65], alt: 'medio', alvo: ['Chest', 'Spine', 'LeftArm', 'LeftForeArm', 'Head'], lado: 'L' },
  horizEsq:  { a: [0.95, 0.25], b: [-1.5, 0.1], tor: [0.6, -0.7], alt: 'medio', alvo: ['Chest', 'Spine', 'RightArm', 'RightForeArm', 'Head'], lado: 'R' },
  pescoco:   { a: [-1.5, 0.55], b: [0.9, 0.45], tor: [-0.7, 0.6], alt: 'alto', alvo: ['Head', 'Head', 'Chest'], lado: 'L' },
  vertical:  { a: [-0.15, 1.55], b: [0.05, -0.75], tor: [-0.1, 0.1], alt: 'alto', alvo: ['Head', 'Chest', 'LeftArm', 'RightArm'], lado: '' },
  ascend:    { a: [-0.9, -0.85], b: [0.35, 1.05], tor: [-0.4, 0.35], alt: 'medio', alvo: ['Spine', 'Chest', 'RightArm', 'Head'], lado: '' },
  rasteira:  { a: [-1.45, -0.6], b: [0.85, -0.7], tor: [-0.6, 0.6], alt: 'baixo', alvo: ['LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg'], lado: 'L', agacha: 1 },
  estocAlta: { a: [-0.35, 0.3], b: [0.02, 0.22], tor: [-0.45, 0.25], alt: 'alto', alvo: ['Chest', 'Head', 'Spine'], lado: '', estoc: 1 },
  estocBaixa:{ a: [-0.3, -0.25], b: [0.02, -0.3], tor: [-0.45, 0.25], alt: 'medio', alvo: ['Spine', 'Hips', 'LeftUpLeg', 'RightUpLeg'], lado: '', estoc: 1 }
};
const SEQ_COMBO = ['diagDir', 'diagEsq', 'horizDir', 'estocAlta', 'vertical'];
function sortearGolpe(b, pedido) {
  const A = b.A || {};
  let nome = pedido;
  if (!nome) {
    const fura = A.golpe === 'perfuracao', imp = A.golpe === 'impacto';
    nome = sortear(fura ? [['estocAlta', 3], ['estocBaixa', 2], ['horizDir', 0.6], ['diagDir', 0.5], ['ascend', 0.4]]
      : imp ? [['vertical', 2], ['diagDir', 1.5], ['diagEsq', 1], ['horizDir', 1], ['ascend', 0.6], ['rasteira', 0.3]]
      : [['diagDir', 1.4], ['diagEsq', 1.2], ['horizDir', 1.1], ['horizEsq', 1], ['pescoco', 0.6], ['vertical', 0.8], ['ascend', 0.7], ['estocAlta', 0.6], ['estocBaixa', 0.5], ['rasteira', 0.35]]);
  }
  const G = GOLPES[nome], j = 0.22;   // variação aleatória: nunca dois golpes iguais
  return { nome, G, a: [G.a[0] + rnd(-j, j), G.a[1] + rnd(-j, j)], b: [G.b[0] + rnd(-j, j), G.b[1] + rnd(-j, j)], tor: G.tor, estoc: G.estoc, agacha: G.agacha };
}
function bracoPara(yaw, el) { return [-(Math.PI / 2 + el), 0, yaw]; }
function poseGolpeDirecional(b, f) {
  const g = b.golpeAtual, pes = b.golpePesado ? 1.25 : 1;
  // 0–0.36 prepara, 0.36–0.56 golpe, 0.56–0.75 acompanha, 0.75–1 volta à guarda
  const prep = suave(0, 0.36, f), golpe = suave(0.36, 0.56, f), volta = suave(0.75, 1, f);
  const yaw = mix(mix(-0.2, g.a[0] * pes, prep), g.b[0] * pes, golpe), el = mix(mix(0.1, g.a[1], prep), g.b[1], golpe);
  let fx, hx, tor = mix(mix(0, g.tor[0] * pes, prep), g.tor[1] * pes, golpe);
  if (g.estoc) { fx = mix(mix(-1.2, -2.0, prep), -0.05, golpe); hx = mix(1.35, 1.5, golpe); }
  else { fx = mix(mix(-1.0, -1.5, prep), -0.25, golpe); hx = mix(mix(0.6, 0.25, prep), 1.3, golpe); }
  const arm = bracoPara(yaw, el);
  const p = {
    RightArm: [mix(arm[0], -0.95, volta), 0, mix(arm[2], -0.28, volta)],
    RightForeArm: [mix(fx, -1.25, volta), 0, 0], RightHand: [mix(hx, 0.2, volta), 0, 0],
    Chest: [0, mix(tor * 0.6, 0, volta), 0], Spine: [mix(0.18 * golpe - 0.08 * prep * (1 - golpe), 0, volta), mix(tor * 0.4, 0, volta), 0]
  };
  if (b.A && b.A.maos === 2 && b.anexado.has('LeftArm')) {   // arma de duas mãos: a esquerda acompanha
    const la = bracoPara(yaw - 0.45, el - 0.1);
    p.LeftArm = [mix(la[0], -0.9, volta), 0, mix(la[2], 0.4, volta)]; p.LeftForeArm = [mix(fx * 0.9, -1.3, volta), 0, 0];
  }
  return p;
}
function iniciarGolpe(b, pesado, pedido) {
  if (!emCombate(b) || b.estado !== 'ativo' || b.ataqueF > 0 || b.tEsquiva > 0) return false;
  const custo = pesado ? 22 : 11;
  if (b.folego < custo * 0.5) { if (b === jogador) estalo('SEM FÔLEGO'); return false; }
  b.folego = Math.max(0, b.folego - custo);
  if (b.semArma) { chutar(b); return true; }
  b.golpeAtual = sortearGolpe(b, pedido);
  b.golpePesado = !!pesado; b.ataqueF = 0.001; b.swingId++; b.acertados.clear(); b.pontaAnt = null; b.segAnt = null;
  b.defendendo = false; b.tUltimoGolpe = b.tempo;
  som('vento', pesado ? 1 : 0.6);
  return true;
}
// cadência: peso da arma, braço ferido, fúria, combo
function duracaoGolpe(b) {
  const A = b.A || { peso: 0.8 };
  let c = (b.D.cadencia || 0.9) * (0.62 + 0.38 * A.peso) * (b.golpePesado ? 1.55 : 1);
  if (b.furia > 0) c *= 0.72;
  if (b.precisao !== undefined) c /= mix(0.7, 1, b.precisao);
  if (b === jogador) c *= Math.max(0.72, 1 - 0.07 * (b.comboIdx || 0));
  if (b.D.chefe && b.enfurecido) c *= 0.78;
  return Math.max(0.42, c);
}
const _sa = new T.Vector3(), _sb = new T.Vector3(), _sc = new T.Vector3(), _sd = new T.Vector3();
function atualizarAtaqueAtena(b, dt) {
  if (!(b.ataqueF > 0)) return;
  const f0 = b.ataqueF;
  b.ataqueF += dt / duracaoGolpe(b);
  const mao = b.ossos.RightHand, k = b.k;
  if (!b.anexado.has('RightHand')) { b.ataqueF = 0; return; }
  _sa.set(0, -0.07 * k, b.M.ferirArma || 0.1 * k).applyMatrix4(mao.matrixWorld);
  _sb.set(0, -0.07 * k, b.M.pontaArma || 0.45 * k).applyMatrix4(mao.matrixWorld);
  if (b.pontaAnt && dt > 0) b.velPonta = mix(b.velPonta || 0, b.pontaAnt.distanceTo(_sb) / dt, 0.5);
  if (!b.pontaAnt) { b.pontaAnt = _sb.clone(); b.baseAnt = _sa.clone(); }
  // janela ativa: colisão de verdade da lâmina (varre entre o quadro anterior e o atual)
  if (b.ataqueF > 0.36 && f0 < 0.64) {
    for (let s = 1; s <= 3; s++) {
      const t = s / 3;
      _sc.lerpVectors(b.baseAnt, _sa, t); _sd.lerpVectors(b.pontaAnt, _sb, t);
      acertarCom(b, _sc, _sd, false);
    }
  }
  b.pontaAnt.copy(_sb); b.baseAnt.copy(_sa);
  // fim da janela sem acertar: ajuda (alvo perto e na frente) para o combate não ficar travado
  if (f0 < 0.6 && b.ataqueF >= 0.6 && b.acertados.size === 0) acertoAssistido(b);
  if (b.ataqueF >= 1) { b.ataqueF = 0; b.golpePesado = false; b.golpeAtual = null; }
}
function acertarCom(b, A, B, assist, ossoForcado) {
  const pc = b.pts[P.chest];
  if (b.acertados.has('fim')) return false;
  for (const o of BONECOS) {
    if (o === b || o.afundando || b.acertados.has(o) || !ehInimigoDe(b)(o)) continue;
    if (o.pts[P.chest].distanceTo(pc) > 3.4 * Math.max(b.k, o.k)) continue;
    let osso = ossoForcado, ponto = null, escudo = false;
    if (!osso) {
      ACERTO.s = 2; ACERTO.corpo = null; ACERTO.osso = null; ACERTO.escudo = false;
      testarBoneco(o, A, B, 0.04);
      if (ACERTO.corpo !== o) continue;
      osso = ACERTO.osso; escudo = ACERTO.escudo;
      ponto = new T.Vector3().lerpVectors(A, B, ACERTO.s);
    } else {
      const c = o.cadeias.find(c => c[0] === osso);
      ponto = osso === 'Head' ? o.pts[P.head].clone() : c ? new T.Vector3().lerpVectors(o.pts[c[2]], o.pts[c[3]], rnd(0.3, 0.75)) : o.pts[P.chest].clone();
    }
    b.acertados.add(o);
    aplicarGolpe(b, o, osso, ponto, escudo);
    if (!b.golpePesado && !(b.D.chefe || b.tipo === 'barbaro' || b.tipo === 'bruto2')) b.acertados.add('fim');
    return true;
  }
  return false;
}
function acertoAssistido(b) {
  const g = b.golpeAtual; if (!g) return;
  const alvo = b.alvo;
  if (!alvo || !emCombate(alvo) && alvo.estado !== 'caido') return;
  const alc = (b.M.pontaArma || 0.5 * b.k) + 0.45 * b.k;
  _d.subVectors(alvo.pts[P.chest], b.pts[P.chest]); _d.y = 0;
  const dist = _d.length();
  if (dist > alc + 0.3) return;
  _f.set(Math.sin(b.rumo), 0, Math.cos(b.rumo));
  if (_d.dot(_f) < dist * 0.45) return;
  if (alvo.agachado && g.G.alt === 'alto') { if (alvo === jogador) estalo('DESVIOU!'); return; }
  if (alvo.tEsquiva > 0) return;
  let chance = b === jogador ? 0.78 : 0.38 + b.habil * 0.25;
  if (b.precisao !== undefined) chance *= mix(0.45, 1, b.precisao);
  if (b.contraAte > b.tempo) chance = 1;
  if (Math.random() > chance) return;
  let opcoes = g.G.alvo.filter(n => alvo.anexado.has(n));
  if (alvo.estado === 'caido') opcoes = ['Head', 'Chest', 'Spine'].filter(n => alvo.anexado.has(n));
  if (!opcoes.length) opcoes = ['Chest'];
  // escudo na frente? estocadas e golpes frontais batem nele
  if (alvo.temEscudo && alvo.estado === 'ativo' && Math.random() < (alvo.defendendo ? 0.85 : 0.35) * (g.G.alt === 'baixo' ? 0.4 : 1)) {
    b.acertados.add(alvo); aplicarGolpe(b, alvo, 'LeftHand', alvo.ossos.LeftHand.getWorldPosition(new T.Vector3()), true); return;
  }
  acertarCom(b, null, null, true, escolha(opcoes));
}
// energia do golpe e efeito em quem levou
function aplicarGolpe(b, alvo, osso, ponto, escudo) {
  const A = b.A || { peso: 0.6, golpe: 'impacto' }, pesado = !!b.golpePesado;
  const impulso = clamp(0.65 + (b.velPonta || 0) / 10 + Math.abs(b.vel) * 0.08, 0.8, 1.6);
  let energia = (b.D.golpe || 1.2) * b.golpeMult * (0.75 + 0.35 * A.peso) * (pesado ? 1.8 : 1) * impulso * (b.furia > 0 ? 1.6 : 1);
  if (b.contraAte > b.tempo) { energia *= 2.2; b.contraAte = 0; if (b === jogador) { estalo('CONTRA-ATAQUE!'); jogo.lento = Math.max(jogo.lento, 0.45); } }
  if (alvo.estado === 'caido') energia *= 1.6;   // golpe no caído: execução
  if (b === jogador && b.comboIdx >= 2) energia *= 1 + 0.12 * b.comboIdx;
  let golpe = A.golpe || 'corte';
  if (b.golpeAtual && b.golpeAtual.estoc && golpe === 'corte') golpe = 'perfuracao';
  const dir = new T.Vector3().subVectors(alvo.pts[P.chest], b.pts[P.chest]).setY(0.12).normalize();
  b.favor = Math.min(100, b.favor + 7);
  if (escudo) {   // o escudo segurou
    som('madeira', 0.9); faisca(ponto);
    alvo.folego = Math.max(0, (alvo.folego || 0) - energia * 14);
    empurrarCorpo(alvo, ponto, dir, pesado ? 8 : 3);
    if (pesado || alvo.folego <= 0) { alvo.tonto = Math.max(alvo.tonto, 0.9); if (alvo === jogador) estalo('GUARDA QUEBRADA'); }
    if (alvo.egide) alvo.egide.pulsar && alvo.egide.pulsar();
    return;
  }
  ATENA.atacante = b;
  som('metal', 0.35);
  empurrarCorpo(alvo, ponto, dir, (pesado ? 11 : 5) * Math.min(1.3, impulso) * (b.D.chefe ? 1.8 : 1));
  if (pesado) { alvo.tonto = Math.max(alvo.tonto, 0.6); tremor = Math.max(tremor, b === jogador || alvo === jogador ? 0.18 : 0.05); }
  ferir(alvo, osso, ponto, dir, energia, golpe, fonteDe(b));
  ATENA.atacante = null;
}

// ---------- Ferir: esquiva, defesa, aparar, égide, brecha, tinta e HUD ----------
const _ferirBase = ferir;
const _protBase = protecao;
protecao = function (b, zona, golpe) {
  if (!jogo.atena || !b.D.prot) return _protBase(b, zona, golpe);
  const pr = b.D.prot[zona + '_' + ATENA.lado] || b.D.prot[zona];
  if (!pr) return { f: 1, metal: false };
  let f = pr[0], cob = pr[1] - (golpe === 'perfuracao' ? 0.18 : 0);
  if (Math.random() > cob) { ATENA.brecha = true; return { f: 1.15, metal: false }; }   // passou pela brecha da armadura
  if (golpe === 'impacto') f = mix(f, 1, 0.5);
  return { f, metal: true };
};
ferir = function (b, osso, ponto, dir, energia, golpe, fonte) {
  if (!jogo.atena || !b || b.afundando) return _ferirBase(b, osso, ponto, dir, energia, golpe, fonte);
  const at = ATENA.atacante, vivo = b.vivo();
  if (vivo && b.invul > 0 && golpe !== 'explosao') { if (b === jogador) estalo('ESQUIVOU!'); return null; }
  _f.set(Math.sin(b.rumo), 0, Math.cos(b.rumo));
  const deFrente = dir ? dir.x * _f.x + dir.z * _f.z < -0.15 : true;
  if (vivo && b.egide && golpe !== 'explosao') {
    b.egide.pulsar && b.egide.pulsar(); faisca(ponto); som('metal', 0.9);
    if (at) { at.tonto = Math.max(at.tonto, 1.1); empurrarCorpo(at, at.pts[P.chest], _d.copy(dir || _f).multiplyScalar(-1).setY(0.3).normalize(), 9); }
    return null;
  }
  if (vivo && b.defendendo && b.estado === 'ativo' && deFrente && golpe !== 'explosao') {
    const aparou = b.tempo - b.tDefesa < 0.28;
    if (aparou) {   // aparar no tempo certo: atordoa quem atacou e abre o contra-ataque
      faisca(ponto); faisca(ponto); som('metal', 1); tremor = Math.max(tremor, 0.12);
      if (at) { at.tonto = Math.max(at.tonto, 1.3); at.ataqueF = 0; at.golpeAtual = null; }
      b.contraAte = b.tempo + 1.1; b.favor = Math.min(100, b.favor + 12);
      if (b === jogador) { estalo('APAROU!'); jogo.lento = Math.max(jogo.lento, 0.35); pararGolpe(90); }
      return null;
    }
    const custo = energia * (b.temEscudo ? 10 : 18);
    b.folego -= custo;
    if (b.folego > 0) {
      faisca(ponto); som(b.temEscudo ? 'madeira' : 'metal', 0.8);
      energia *= b.temEscudo ? 0.08 : 0.25;
      if (energia < 0.35) return null;
    } else { b.folego = 0; b.defendendo = false; b.tonto = Math.max(b.tonto, 1); if (b === jogador) estalo('GUARDA QUEBRADA'); }
  }
  ATENA.lado = osso.indexOf('Left') === 0 ? 'L' : 'R'; ATENA.brecha = false;
  const fezBrecha = () => { if (ATENA.brecha && (fonte === 'jogador' || b === jogador) && b.D.prot && Object.keys(b.D.prot).length) estalo(b === jogador ? 'ATINGIDO NA BRECHA' : 'NA BRECHA!'); };
  let r;
  if (b.D.chefe) r = ferirChefe(b, osso, ponto, dir, energia, golpe, fonte);
  else {
    const semArmaAntes = b.semArma;
    r = _ferirBase(b, osso, ponto, dir, energia, golpe, fonte);
    if (!semArmaAntes && b.semArma && b.malhaArma) soltarArma(b, true);
  }
  fezBrecha();
  if (r && r.nivel >= 0) {
    tingir(b, osso, [0.18, 0.32, 0.55][r.nivel] || 0.2);
    b.favor = Math.min(100, b.favor + 4);
    if (at && b.estado !== 'morto') b.ultimoAgressor = at;
    if (b === jogador) marcarRegiao(b, osso, ponto, r);
  }
  return r;
};
// O Minotauro aguenta muito: só perde braços com golpes profundos e só é decapitado quando está fraco
function ferirChefe(b, osso, ponto, dir, energia, golpe, fonte) {
  const zona = zonaDe(b, osso, ponto), prot = protecao(b, zona, golpe);
  const e = energia * rnd(0.8, 1.2) * prot.f * 0.6;
  const nivel = e < 0.6 ? 0 : e < 1.5 ? 1 : 2;
  const r = { zona, nivel, efeitos: [], dir };
  if (!b.vivo()) { criarMarca(b, osso, ponto, nivel, golpe === 'impacto'); if (dir) jatoSangue(ponto, dir, 10, 3); return r; }
  criarMarca(b, osso, ponto, nivel, golpe === 'impacto');
  if (dir) jatoSangue(ponto, dir, [6, 14, 26][nivel], [1.6, 2.8, 4][nivel]);
  piscarCorpo(b, nivel === 2);
  som(nivel === 2 ? 'corte' : 'carne', 0.5 + nivel * 0.25);
  const mult = { cerebro: 2, pescoco: 1.8, peito: 1.2, costas: 1.3, abdomen: 1.1 }[zona] || 0.8;
  b.vida -= [0.6, 1.8, 4][nivel] * mult;
  if (fonte === 'jogador') pararGolpe([40, 70, 110][nivel]);
  if (nivel === 2) {
    nevoaSangue(ponto, 4);
    const fraco = b.vida < b.D.vida * 0.18;
    if ((zona === 'pescoco' || zona === 'cerebro') && golpe === 'corte' && fraco && b.anexado.has('Head')) { cortarMembro(b, 'Head', fonte); b.vida = 0; r.efeitos.push('decapitado'); }
    else if ((osso.indexOf('Arm') >= 0 || osso.indexOf('Hand') >= 0) && golpe === 'corte' && Math.random() < 0.3) { cortarMembro(b, osso, fonte); sangrar(b, 0.12, true); r.efeitos.push('amputado'); }
    else sangrar(b, 0.05);
  }
  if (b.vida <= 0) { morrer(b, fonte, zona === 'cerebro', r.efeitos[0] || 'chefe'); }
  else if (nivel === 2 && Math.random() < 0.3) b.tonto = Math.max(b.tonto, 0.5);
  return r;
}

// ---------- HUD de dano corporal do jogador ----------
function regiaoHUD(b, osso, ponto, zona) {
  const lado = osso.indexOf('Left') === 0 ? 'E' : 'D';
  if (zona === 'cerebro') return 'cabeca';
  if (zona === 'pescoco' || zona === 'peito' || zona === 'abdomen') return zona;
  if (zona === 'costas') return ponto.y - b.pts[P.pelvis].y > 0.3 * b.k ? 'costas' : 'lombar';
  const c = b.cadeias.find(c => c[0] === osso) || jogador.M.cadeias.find(c => c[0] === osso);
  let t = 0.5;
  if (c) { const a = b.pts[c[2]], e = b.pts[c[3]]; _seg.subVectors(e, a); t = clamp(_d.subVectors(ponto, a).dot(_seg) / (_seg.lengthSq() || 1), 0, 1); }
  if (zona === 'braco') return (t < 0.3 ? 'ombro' : 'braco') + lado;
  if (zona === 'antebraco') return 'antebraco' + lado;
  if (zona === 'mao') return 'mao' + lado;
  if (zona === 'coxa') return (t > 0.82 ? 'joelho' : 'coxa') + lado;
  if (zona === 'canela') {
    if (t < 0.15) return 'joelho' + lado;
    _f.set(Math.sin(b.rumo), 0, Math.cos(b.rumo));
    const cc = c ? _sc.lerpVectors(b.pts[c[2]], b.pts[c[3]], t) : ponto;
    return ((ponto.x - cc.x) * _f.x + (ponto.z - cc.z) * _f.z < 0 ? 'panturrilha' : 'canela') + lado;
  }
  if (zona === 'pe') return 'pe' + lado;
  return 'peito';
}
const ABAIXO = { braco: ['antebraco', 'mao'], antebraco: ['mao'], coxa: ['joelho', 'canela', 'panturrilha', 'pe'], canela: ['panturrilha', 'pe'] };
function nivelDe(pontos) { return pontos >= 99 ? 4 : pontos >= 4.5 ? 3 : pontos >= 2.4 ? 2 : pontos > 0 ? 1 : 0; }
function marcarRegiao(b, osso, ponto, r) {
  const id = regiaoHUD(b, osso, ponto, r.zona);
  ATENA.reg[id] = (ATENA.reg[id] || 0) + [0.9, 1.7, 3.2][r.nivel];
  if (!b.anexado.has(osso)) {   // membro arrancado: a região e o que vem depois ficam escuras
    ATENA.reg[id] = 99;
    const base = id.replace(/[ED]$/, ''), lado = id.slice(-1);
    for (const n of (ABAIXO[base] || [])) ATENA.reg[n + lado] = 99;
  }
  HUDCorpo.definir(id, nivelDe(ATENA.reg[id]));
  for (const k in ATENA.reg) HUDCorpo.definir(k, nivelDe(ATENA.reg[k]));
  HUDCorpo.piscar(id);
}
const NIVEL = id => nivelDe(ATENA.reg[id] || 0);
function efeitosDoCorpo(b) {
  const pernas = ['coxa', 'joelho', 'canela', 'panturrilha', 'pe'].reduce((s, n) => s + NIVEL(n + 'E') + NIVEL(n + 'D'), 0);
  const bracoD = ['ombroD', 'bracoD', 'antebracoD', 'maoD'].reduce((s, n) => s + NIVEL(n), 0);
  const tronco = ['peito', 'abdomen', 'costas', 'lombar'].reduce((s, n) => s + NIVEL(n), 0);
  b.lentAtena = clamp(1 - pernas * 0.045, 0.45, 1);
  b.precisao = clamp(1 - bracoD * 0.08, 0.3, 1);
  b.folegoMax = clamp(100 - tronco * 9, 40, 100);
  const ef = [];
  if (b.sangria > 0.02) ef.push('sangramento');
  if (b.fraturas.size) ef.push('fratura');
  if (pernas >= 3) ef.push('lento');
  if (bracoD >= 3) ef.push('mira');
  if (tronco >= 3 || b.folego < 20) ef.push('folego');
  if (b.tonto > 0.3) ef.push('atordoado');
  if (b.furia > 0) ef.push('furia');
  if (b.egide) ef.push('egide');
  if (ATENA.tCura > 0) ef.push('cura');
  HUDCorpo.efeitos(ef);
}
function usarKit() {
  const h = jogador;
  if (!h || !emCombate(h) || ATENA.kits <= 0) return;
  ATENA.kits--;
  curar(h, 5);
  for (const k in ATENA.reg) { if (ATENA.reg[k] < 99) ATENA.reg[k] = Math.max(0, ATENA.reg[k] - 3.5); HUDCorpo.definir(k, nivelDe(ATENA.reg[k])); }
  if (h.tinta) { h.tinta.fill(0); h.tintaSuja = true; }
  ATENA.tCura = 2; HUDCorpo.kits(ATENA.kits);
  som('trombeta', 0.3); estalo('CURADO');
}
HUDCorpo.aoUsarKit = usarKit;

// ---------- Esquiva, defesa, agachar ----------
function esquivar(b, dx, dz) {
  if (!emCombate(b) || b.estado !== 'ativo' || b.tEsquiva > 0 || b.folego < 14) return false;
  b.folego -= 18;
  if (Math.hypot(dx, dz) < 0.2) { dx = -Math.sin(b.rumo); dz = -Math.cos(b.rumo); }
  const n = Math.hypot(dx, dz); dx /= n; dz /= n;
  b.empurraoX = dx * 7.5; b.empurraoZ = dz * 7.5;
  b.invul = 0.32; b.tEsquiva = 0.42; b.ataqueF = 0; b.golpeAtual = null; b.defendendo = false;
  b.dirEsq = { f: dx * Math.sin(b.rumo) + dz * Math.cos(b.rumo), l: dx * Math.cos(b.rumo) - dz * Math.sin(b.rumo) };
  som('vento', 0.6); poeira(b.pts[P.pelvis].clone().setY(0), 2);
  return true;
}
function defender(b, sim) {
  if (sim && !b.defendendo && emCombate(b)) b.tDefesa = b.tempo;
  b.defendendo = !!sim && emCombate(b) && b.ataqueF <= 0;
}

// ---------- Postura ATENA: ginga, agachar, esquiva, defesa ----------
function posturaAtena(b, pose, dt) {
  if (!b.estilo) return pose;
  pose = Object.assign({}, pose);
  const E = b.estilo, mov = Math.min(1, (Math.abs(b.vel) + Math.abs(b.latVel || 0)) / 1.6);
  const parado = (1 - mov) * (b.ataqueF > 0 ? 0.35 : 1) * (b.tonto > 0 ? 0.3 : 1);
  // ginga (estilo reggaeton/perreo de lutador): quadril balança e rola, joelhos quicam na batida
  const w = (b.tempo * E.tempo + E.fase) * TAU * 0.5, s = Math.sin(w), s2 = Math.sin(w * 2);
  const g = E.ginga * parado;
  let baixa = (E.base + 0.04 * Math.abs(s2)) * g + (b.D.chefe ? 0.08 : 0);
  const q = pose._quadril || ZERO3;
  let qx = q[0] + 0.045 * s * g, qz = q[2];
  somar(pose, 'Hips', 0.04 * g, 0.1 * s * g, 0.11 * s * g);
  somar(pose, 'Spine', 0.05 * g, -0.06 * s * g, -0.09 * s * g);
  somar(pose, 'Chest', 0, -0.05 * s * g, -0.05 * s * g);
  somar(pose, 'Head', -0.03 * g, 0.05 * s * g, 0.06 * s * g);
  if (!b.temEscudo) somar(pose, 'LeftArm', -0.35 * g + 0.08 * s2 * g, 0, 0.18 * g);
  if (!b.temEscudo) somar(pose, 'LeftForeArm', -0.7 * g, 0, 0);
  // agachado
  if (b.agachado) { baixa = Math.max(baixa, 0.34); somar(pose, 'Spine', 0.3, 0, 0); somar(pose, 'Head', -0.2, 0, 0); }
  if (b.golpeAtual && b.golpeAtual.agacha && b.ataqueF > 0.2 && b.ataqueF < 0.8) { baixa = Math.max(baixa, 0.28); somar(pose, 'Spine', 0.35, 0, 0); }
  // esquiva: corpo baixa e inclina para onde vai
  if (b.tEsquiva > 0) {
    const t = b.tEsquiva / 0.42, d = b.dirEsq || { f: -1, l: 0 };
    baixa = Math.max(baixa, 0.22 * t);
    somar(pose, 'Spine', -0.35 * d.f * t, 0, 0.45 * d.l * t); somar(pose, 'Chest', 0, 0, 0.2 * d.l * t);
  }
  // defesa: escudo alto ou arma atravessada na frente
  if (b.defendendo) {
    if (b.temEscudo) { pose.LeftArm = [-1.35, 0, -0.35]; pose.LeftForeArm = [-1.5, 0, 0]; pose.LeftHand = [0.1, 0, 0]; }
    else if (b.ataqueF <= 0) { pose.RightArm = [-1.75, 0, 0.55]; pose.RightForeArm = [-1.35, 0, 0]; pose.RightHand = [0.15, 0, -0.9]; }
  }
  // Minotauro em investida: cabeça baixa com os chifres para a frente
  if (b.investida) { somar(pose, 'Spine', 0.55, 0, 0); somar(pose, 'Chest', 0.2, 0, 0); somar(pose, 'Head', 0.35, 0, 0); }
  if (b.D.chefe) { somar(pose, 'Spine', 0.15, 0, 0); somar(pose, 'Head', -0.1, 0, 0); }
  if (baixa > 0.005 && b.estado === 'ativo') {
    const [a1, a2, a3] = perna(baixa, 1);
    for (const L of ['Left', 'Right']) { somar(pose, L + 'UpLeg', a1, 0, 0); somar(pose, L + 'Leg', a2, 0, 0); somar(pose, L + 'Foot', a3, 0, 0); }
    qz -= baixa * 0.15;
  }
  pose._quadril = [qx, q[1] - baixa, qz];
  return pose;
}

// ---------- IA dos gladiadores (todos contra todos) ----------
function escolherAlvo(b) {
  let melhor = null, nota = Infinity;
  const caçandoJogador = BONECOS.filter(o => o !== b && o.alvo === jogador && o.vivo() && o.iaPropria).length;
  const limite = 2 + Math.floor((jogo.onda || 1) / 3);
  for (const o of BONECOS) {
    if (o === b || !emCombate(o) && o.estado !== 'caido' || !ehInimigoDe(b)(o) || o.afundando || o.naoLevanta && o.estado === 'caido' && Math.random() < 0.5) continue;
    let n = o.raiz.distanceTo(b.raiz);
    if (o === b.ultimoAgressor) n -= 3;
    if (o === jogador) n += caçandoJogador >= limite ? 6 : -0.8;
    if (o.estado === 'caido') n -= 0.8;
    if (o.D.chefe) n += 2;
    n += rnd(0, 1.2);
    if (n < nota) { nota = n; melhor = o; }
  }
  return melhor;
}
function ameaca(b) {   // alguém está preparando um golpe em mim?
  for (const o of BONECOS) {
    if (o === b || o.alvo !== b || !(o.ataqueF > 0.04 && o.ataqueF < 0.4) || !emCombate(o)) continue;
    const alc = (o.M.pontaArma || 0.5) + 0.7 * o.k;
    if (o.raiz.distanceTo(b.raiz) < alc + 0.4) return o;
  }
  return null;
}
function moverPara(b, tx, tz, vel) {
  const dx = tx - b.raiz.x, dz = tz - b.raiz.z;
  b.rumoAlvo = Math.atan2(dx, dz); b.velAlvo = vel; b.lateral = 0;
}
function iaGladiador(b, dt) {
  b.tEstadoIA += dt; b.tPensar -= dt;
  const vel = b.D.vel * (b.lentidao || 1) * (b.furia > 0 ? 1.25 : 1);
  b.acao = 'andar';
  // sem arma: corre pegar a mais perto
  if (b.semArma && b.anexado.has('RightHand')) {
    const it = armaPerto(b, 14, false);
    if (it) {
      const d = Math.hypot(it.malha.position.x - b.raiz.x, it.malha.position.z - b.raiz.z);
      if (d < 0.9) { pegar(b, it); b.velAlvo = 0; }
      else moverPara(b, it.malha.position.x, it.malha.position.z, vel);
      atualizarAtaqueAtena(b, dt); atualizarChute(b, dt);
      return;
    }
  }
  if (!b.alvo || (!emCombate(b.alvo) && b.alvo.estado !== 'caido') || b.alvo.afundando || b.tPensar <= 0) {
    if (b.tPensar <= 0) b.tPensar = rnd(1.2, 3);
    const novo = escolherAlvo(b);
    if (novo !== b.alvo || !b.alvo || !b.alvo.vivo()) b.alvo = novo;
  }
  const alvo = b.alvo;
  if (!alvo) {   // ninguém: ginga no meio da arena
    const d = Math.hypot(ARENA.x - b.raiz.x, ARENA.z - b.raiz.z);
    if (d > 4) moverPara(b, ARENA.x, ARENA.z, vel * 0.5); else { b.velAlvo = 0; b.lateral = 0; b.acao = 'parado'; }
    atualizarAtaqueAtena(b, dt); atualizarChute(b, dt);
    return;
  }
  const dx = alvo.raiz.x - b.raiz.x, dz = alvo.raiz.z - b.raiz.z, dist = Math.hypot(dx, dz);
  const alc = (b.M.pontaArma || 0.45 * b.k) + 0.42 * b.k;
  b.rumoAlvo = Math.atan2(dx, dz);
  // reação a golpe vindo: esquiva, defesa ou contra-golpe
  const am = ameaca(b);
  if (am && am.swingId !== b.reagiuA) {
    b.reagiuA = am.swingId;
    const r = Math.random(), h = b.habil;
    if (r < h * (b.temEscudo ? 0.65 : 0.35)) { defender(b, true); b.tSoltarDefesa = rnd(0.35, 0.7); }
    else if (r < h * 0.8 && b.folego > 25) esquivar(b, -dx + rnd(-1, 1) * dist, -dz + rnd(-1, 1) * dist);
    else if (r < h * 0.9 && am.golpeAtual && am.golpeAtual.G.alt === 'alto') { b.agachado = true; b.tAgachar = 0.6; }
  }
  if (b.tSoltarDefesa > 0) { b.tSoltarDefesa -= dt; if (b.tSoltarDefesa <= 0) defender(b, false); }
  if (b.tAgachar > 0) { b.tAgachar -= dt; if (b.tAgachar <= 0) b.agachado = false; }
  // poder de Atena
  if (b.favor >= 100 && b.tempo > b.tPoder + 3) tentarPoderIA(b, alvo, dist);
  // máquina de estados: rodear (gingando de lado) → atacar (combo de 1 a 3) → recuar
  const ocupado = b.ataqueF > 0 || b.tEsquiva > 0;
  if (b.estadoIA === 'rodear') {
    const ideal = alc + 0.55 + (1 - b.habil) * 0.4;
    if (dist > ideal + 1.2) { b.velAlvo = vel * (dist > 6 ? 1 : 0.65); b.lateral = 0; }
    else {
      b.velAlvo = (dist - ideal) * 1.6;
      b.lateral = b.ladoRodear * vel * 0.38;
      if (Math.random() < dt * 0.4) b.ladoRodear *= -1;
      b.acao = 'parado';
    }
    if (dist < ideal + 0.8 && b.tEstadoIA > rnd(0.5, 1.6) * (1.25 - b.habil) && !b.defendendo) {
      b.estadoIA = 'atacar'; b.tEstadoIA = 0; b.golpesRestantes = 1 + Math.floor(Math.random() * (1 + b.habil * 2.5));
    }
  } else if (b.estadoIA === 'atacar') {
    b.lateral = 0;
    if (dist > alc * 0.92) { b.velAlvo = vel; }
    else {
      b.velAlvo = 0.3;
      if (!ocupado) {
        if (b.golpesRestantes <= 0) { b.estadoIA = 'recuar'; b.tEstadoIA = 0; }
        else {
          b.golpesRestantes--;
          const angOk = Math.abs(angDif(b.rumo, b.rumoAlvo)) < 0.6;
          if (angOk) {
            if ((alvo.defendendo || alvo.temEscudo && Math.random() < 0.25) && Math.random() < 0.5) chutar(b);
            else iniciarGolpe(b, Math.random() < 0.18 + (alvo.estado === 'caido' ? 0.5 : 0), alvo.estado === 'caido' ? 'vertical' : null);
          }
        }
      }
    }
    if (b.tEstadoIA > 4) { b.estadoIA = 'rodear'; b.tEstadoIA = 0; }
  } else if (b.estadoIA === 'recuar') {
    b.velAlvo = -vel * 0.55; b.lateral = b.ladoRodear * vel * 0.3;
    if (b.tEstadoIA > rnd(0.4, 1.1)) { b.estadoIA = 'rodear'; b.tEstadoIA = 0; }
  }
  if (b.agachado) b.velAlvo *= 0.5;
  atualizarAtaqueAtena(b, dt); atualizarChute(b, dt);
}

// ---------- Poderes de Atena ----------
function inimigoMaisPerto(b, raio) {
  let m = null, md = raio;
  for (const o of BONECOS) { if (o === b || !emCombate(o) || !ehInimigoDe(b)(o)) continue; const d = o.raiz.distanceTo(b.raiz); if (d < md) { md = d; m = o; } }
  return m;
}
function tentarPoderIA(b, alvo, dist) {
  const p = b.poder;
  const perto = BONECOS.filter(o => o !== b && emCombate(o) && ehInimigoDe(b)(o) && o.raiz.distanceTo(b.raiz) < 3.5).length;
  if ((p === 'raio' && dist < 10) || (p === 'lanca' && dist > 2.5 && dist < 12) || (p === 'onda' && perto >= 2) || (p === 'egide' && (b.vida < b.D.vida * 0.6 || ameaca(b))) || (p === 'furia' && dist < 4)) usarPoder(b);
}
function usarPoder(b) {
  if (!emCombate(b) || b.favor < 100) return false;
  b.favor = 0; b.tPoder = b.tempo;
  const p = b.poder, cor = b === jogador ? 0xffd27a : 0xbfe6ff;
  const nome = PODERES[p];
  if (b === jogador) estalo(nome.toUpperCase());
  else if (b.raiz.distanceTo(jogador ? jogador.raiz : b.raiz) < 14) aviso(nome, '', 900);
  if (p === 'raio') {
    const alvo = (b.alvo && emCombate(b.alvo) && b.alvo.raiz.distanceTo(b.raiz) < 12) ? b.alvo : inimigoMaisPerto(b, 12);
    if (!alvo) { b.favor = 100; return false; }
    const c = alvo.raiz.clone(); c.y = chaoEm(c.x, c.z) + 0.03;
    VFX.circulo(c, 1.6, 0xbfe6ff, 0.7);
    setTimeout(() => {
      if (!alvo.afundando && jogo.estado !== 'menu') {
        const topo = alvo.pts[P.chest].clone(); topo.y += 14; topo.x += rnd(-2, 2);
        VFX.raio(topo, alvo.pts[P.chest].clone(), 0xbfe6ff); VFX.brilho(alvo.pts[P.chest].clone(), 0xbfe6ff, 2.5);
        som('explosao', 0.8); tremor = Math.max(tremor, 0.3);
        for (const o of BONECOS) if (o !== b && !o.afundando && ehInimigoDe(b)(o) && o.raiz.distanceTo(alvo.raiz) < 1.8) {
          ATENA.atacante = b;
          ferir(o, 'Chest', o.pts[P.chest].clone(), new T.Vector3(rnd(-0.3, 0.3), -1, rnd(-0.3, 0.3)).normalize(), 2.4, 'explosao', fonteDe(b));
          ATENA.atacante = null;
          o.tonto = Math.max(o.tonto, 1.6); tingir(o, 'Chest', 0.3);
          empurrarCorpo(o, o.pts[P.chest], _d.subVectors(o.pts[P.chest], alvo.pts[P.pelvis]).setY(0.8).normalize(), 8);
        }
      }
    }, 650);
  } else if (p === 'onda') {
    const c = b.raiz.clone(); c.y = chaoEm(c.x, c.z) + 0.03;
    VFX.onda(c, 4.5, 0xffd27a); som('explosao', 0.6); tremor = Math.max(tremor, 0.35);
    for (const o of BONECOS) if (o !== b && !o.afundando && ehInimigoDe(b)(o)) {
      const d = o.raiz.distanceTo(b.raiz); if (d > 4.5) continue;
      const dir = _d.subVectors(o.pts[P.chest], b.pts[P.pelvis]).setY(0.6).normalize().clone();
      empurrarCorpo(o, o.pts[P.chest], dir, 16 * (1 - d / 5) + 4);
      o.tonto = Math.max(o.tonto, 1.4);
      ATENA.atacante = b; ferir(o, 'Spine', o.pts[P.spine].clone(), dir, 0.9, 'impacto', fonteDe(b)); ATENA.atacante = null;
    }
  } else if (p === 'egide') {
    const ref = b.pts[P.chest];
    b.egide = VFX.egide(ref, 1.0 * b.k, 5); ATENA.handles.push(b.egide);
    setTimeout(() => { if (b.egide) { b.egide.parar && b.egide.parar(); b.egide = null; } }, 5000);
  } else if (p === 'lanca') {
    const o = b.pts[P.chest].clone(); o.y += 0.15;
    const dir = new T.Vector3(Math.sin(b.rumo), 0, Math.cos(b.rumo));
    if (b.alvo && emCombate(b.alvo)) dir.subVectors(b.alvo.pts[P.chest], o).normalize();
    ATENA.projeteis.push({ pos: o, dir, vel: 24, dono: b, vida: 1.2 });
    VFX.brilho(o, 0xfff2c0, 1.5); som('vento', 1);
  } else if (p === 'furia') {
    b.furia = 6;
    b.aura = VFX.aura(b.raiz, 0xff5a2a, 6); ATENA.handles.push(b.aura);
    som('dor', 0.8);
  }
  return true;
}
function atualizarProjeteis(dt) {
  for (const pr of ATENA.projeteis.slice()) {
    pr.vida -= dt;
    const passo = pr.vel * dt;
    _sa.copy(pr.pos); pr.pos.addScaledVector(pr.dir, passo);
    VFX.rastro(pr.pos, 0xfff2c0);
    let acertou = false;
    for (const o of BONECOS) {
      if (o === pr.dono || o.afundando || !ehInimigoDe(pr.dono)(o) || o.estado === 'morto') continue;
      ACERTO.s = 2; ACERTO.corpo = null; testarBoneco(o, _sa, pr.pos, 0.12);
      if (ACERTO.corpo !== o) continue;
      const ponto = new T.Vector3().lerpVectors(_sa, pr.pos, ACERTO.s);
      VFX.brilho(ponto, 0xfff2c0, 2); som('corte', 1);
      ATENA.atacante = pr.dono;
      ferir(o, ACERTO.escudo ? 'Chest' : ACERTO.osso, ponto, pr.dir.clone(), 2.8, 'perfuracao', fonteDe(pr.dono));
      ATENA.atacante = null;
      empurrarCorpo(o, ponto, pr.dir, 14); o.tonto = Math.max(o.tonto, 1.2);
      acertou = true; break;
    }
    if (acertou || pr.vida <= 0 || pr.pos.y < chaoEm(pr.pos.x, pr.pos.z)) ATENA.projeteis.splice(ATENA.projeteis.indexOf(pr), 1);
  }
}

// ---------- Minotauro (chefe) ----------
function iaMinotauro(b, dt) {
  b.tEstadoIA += dt; b.tPensar -= dt;
  if (!b.enfurecido && b.vida < b.D.vida * 0.5) {
    b.enfurecido = true; rugir(b); aviso('O Minotauro enfureceu!', 'Mais rápido e mais forte', 2000);
    b.aura = VFX.aura(b.raiz, 0xff3010, 9999); ATENA.handles.push(b.aura);
  }
  const vel = b.D.vel * (b.enfurecido ? 1.3 : 1) * (b.lentidao || 1);
  if (!b.alvo || !emCombate(b.alvo) || b.tPensar <= 0) { b.tPensar = rnd(2, 4); b.alvo = escolherAlvo(b) || b.alvo; if (jogador && emCombate(jogador) && Math.random() < 0.6) b.alvo = jogador; }
  const alvo = b.alvo;
  b.lateral = 0;
  if (!alvo || !emCombate(alvo)) { b.velAlvo = 0; atualizarAtaqueAtena(b, dt); return; }
  const dx = alvo.raiz.x - b.raiz.x, dz = alvo.raiz.z - b.raiz.z, dist = Math.hypot(dx, dz);
  const alc = (b.M.pontaArma || 1) + 0.5 * b.k;
  b.cdInvestida = (b.cdInvestida || 3) - dt; b.cdPisao = (b.cdPisao || 6) - dt;
  if (b.estadoIA === 'preparaInvestida') {
    b.velAlvo = 0; b.rumoAlvo = Math.atan2(dx, dz); b.investida = true;
    if (Math.random() < dt * 8) poeira(b.pts[P.ankleR].clone(), 1);
    if (b.tEstadoIA > 0.85) { b.estadoIA = 'investida'; b.tEstadoIA = 0; b.atropelados = new Set(); som('chao', 1); }
  } else if (b.estadoIA === 'investida') {
    b.investida = true; b.velAlvo = 9.5 * (b.enfurecido ? 1.15 : 1); b.vel = Math.max(b.vel, 6);
    if (Math.random() < dt * 20) poeira(b.raiz.clone(), 1);
    for (const o of BONECOS) {
      if (o === b || o.afundando || !emCombate(o) || b.atropelados.has(o)) continue;
      if (o.raiz.distanceTo(b.raiz) < 1.25 * b.k) {
        b.atropelados.add(o);
        const dir = new T.Vector3(Math.sin(b.rumo), 0.45, Math.cos(b.rumo)).normalize();
        if (o.invul > 0) continue;
        ATENA.atacante = b;
        ferir(o, 'Chest', o.pts[P.chest].clone(), dir, 2.2, Math.random() < 0.5 ? 'perfuracao' : 'impacto', 'inimigo');
        ATENA.atacante = null;
        empurrarCorpo(o, o.pts[P.chest], dir, 20); o.tonto = Math.max(o.tonto, 2); tremor = Math.max(tremor, 0.4);
        if (o === jogador) estalo('CHIFRADA!');
      }
    }
    const dc = Math.hypot(b.raiz.x - ARENA.x, b.raiz.z - ARENA.z);
    if (dc > ARENA.rJogo - 1.2) {   // bateu no muro: fica tonto e vulnerável
      b.estadoIA = 'atordoado'; b.tEstadoIA = 0; b.investida = false; b.velAlvo = 0; b.vel = 0; b.tonto = 2.4;
      tremor = 0.5; som('explosao', 0.7); aviso('Minotauro atordoado!', 'Ataque agora', 1500);
    } else if (b.tEstadoIA > 1.6) { b.estadoIA = 'perseguir'; b.tEstadoIA = 0; b.investida = false; b.cdInvestida = rnd(4, 7); }
  } else if (b.estadoIA === 'atordoado') {
    b.velAlvo = 0;
    if (b.tEstadoIA > 2.4) { b.estadoIA = 'perseguir'; b.tEstadoIA = 0; b.cdInvestida = rnd(4, 6); }
  } else if (b.estadoIA === 'pisao') {
    b.velAlvo = 0;
    if (b.tEstadoIA > 0.55 && !b.pisou) {
      b.pisou = true;
      const c = b.raiz.clone(); c.y = chaoEm(c.x, c.z) + 0.03;
      VFX.onda(c, 5, 0xff7a3a); som('explosao', 1); tremor = 0.55;
      for (const o of BONECOS) if (o !== b && !o.afundando && emCombate(o) && o.raiz.distanceTo(b.raiz) < 5 && o.invul <= 0) {
        const dir = _d.subVectors(o.pts[P.chest], b.pts[P.pelvis]).setY(0.7).normalize().clone();
        empurrarCorpo(o, o.pts[P.chest], dir, 14); o.tonto = Math.max(o.tonto, 1.3);
        ATENA.atacante = b; ferir(o, 'Spine', o.pts[P.spine].clone(), dir, 1, 'impacto', 'inimigo'); ATENA.atacante = null;
      }
    }
    if (b.tEstadoIA > 1.2) { b.estadoIA = 'perseguir'; b.tEstadoIA = 0; b.pisou = false; b.cdPisao = rnd(6, 9); }
  } else {   // perseguir e atacar
    b.rumoAlvo = Math.atan2(dx, dz); b.investida = false;
    const cercado = BONECOS.filter(o => o !== b && emCombate(o) && o.raiz.distanceTo(b.raiz) < 3.2).length;
    if (b.cdPisao <= 0 && cercado >= 2) { b.estadoIA = 'pisao'; b.tEstadoIA = 0; rugir(b); }
    else if (b.cdInvestida <= 0 && dist > 4.5 && dist < 13 && b.ataqueF <= 0) { b.estadoIA = 'preparaInvestida'; b.tEstadoIA = 0; rugir(b); }
    else if (dist > alc * 0.9) b.velAlvo = vel;
    else {
      b.velAlvo = 0;
      if (b.ataqueF <= 0 && Math.abs(angDif(b.rumo, b.rumoAlvo)) < 0.5 && b.tEstadoIA > (b.enfurecido ? 0.35 : 0.7)) {
        b.folego = 100;
        iniciarGolpe(b, Math.random() < 0.35, escolha(['horizDir', 'horizEsq', 'vertical', 'diagDir', 'pescoco']));
        b.tEstadoIA = 0;
      }
      if (b.cdPisao <= 0 && Math.random() < dt * 0.6) { b.estadoIA = 'pisao'; b.tEstadoIA = 0; rugir(b); }
    }
  }
  atualizarAtaqueAtena(b, dt);
}
function rugir(b) {
  if (!audio || !somLigado) return;
  const t = audio.currentTime, g = audio.createGain(); g.connect(audio.destination);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.1); g.gain.exponentialRampToValueAtTime(0.001, t + 1.2);
  const f = audio.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700; f.connect(g);
  for (const fr of [70, 104, 141]) { const o = audio.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(fr, t); o.frequency.exponentialRampToValueAtTime(fr * 0.6, t + 1.1); o.connect(f); o.start(t); o.stop(t + 1.2); }
  const s = audio.createBufferSource(); s.buffer = ruidoBuf; s.connect(f); s.start(t, 0, 1.1);
  tremor = Math.max(tremor, 0.2);
}

// ---------- Jogador: controle ----------
const btnEsquiva = $('btnEsquiva'), btnDefesa = $('btnDefesa'), btnAgachar = $('btnAgachar'), btnPoder = $('btnPoder'), btnPegar = $('btnPegar');
iaHeroi = function (b, dt) {
  if (!jogo.atena) return;
  const t = entrada.teclas;
  const ix = entrada.x + (t.a ? 1 : 0) - (t.d ? 1 : 0), iz = entrada.z + (t.w ? 1 : 0) - (t.s ? 1 : 0);
  const mag = Math.min(1, Math.hypot(ix, iz));
  if (!b.alvo || !emCombate(b.alvo) && b.alvo.estado !== 'caido' || b.alvo.raiz.distanceTo(b.raiz) > 4.5 || Math.random() < dt * 2) b.alvo = alvoDoHeroiAtena(b);
  const vel = b.D.vel * (b.lentAtena || 1) * (b.furia > 0 ? 1.25 : 1) * (b.agachado ? 0.5 : 1) * (b.defendendo ? 0.55 : 1) * (b.ataqueF > 0 ? 0.45 : 1);
  const travado = b.alvo && b.alvo.raiz.distanceTo(b.raiz) < 3.6;
  if (travado) {   // trava no inimigo: anda de lado e de costas sem virar
    b.rumoAlvo = Math.atan2(b.alvo.raiz.x - b.raiz.x, b.alvo.raiz.z - b.raiz.z);
    const s = Math.sin(b.rumo), c = Math.cos(b.rumo);
    b.velAlvo = (ix * s + iz * c) * vel * (mag > 0.12 ? 1 : 0);
    b.lateral = (ix * c - iz * s) * vel * 0.85 * (mag > 0.12 ? 1 : 0);
  } else if (mag > 0.12) { b.rumoAlvo = Math.atan2(ix, iz); b.velAlvo = vel * mag; b.lateral = 0; }
  else { b.velAlvo = 0; b.lateral = 0; }
  b.acao = mag > 0.12 ? 'andar' : 'parado';
  atualizarAtaqueAtena(b, dt);
  atualizarChute(b, dt);
};
function alvoDoHeroiAtena(b) {
  let melhor = null, nota = Infinity;
  _f.set(Math.sin(b.rumo), 0, Math.cos(b.rumo));
  for (const o of BONECOS) {
    if (o === b || o.afundando || (!emCombate(o) && o.estado !== 'caido') || !ehInimigoDe(b)(o)) continue;
    _d.subVectors(o.raiz, b.raiz); _d.y = 0;
    const d = _d.length(); if (d > 6) continue;
    const n = d - _d.dot(_f) / (d || 1) * 1.2 + (o.estado === 'caido' ? 0.8 : 0);
    if (n < nota) { nota = n; melhor = o; }
  }
  return melhor;
}
heroiAtaca = function (pesado) {
  const h = jogador;
  if (!h || !jogo.atena) return;
  if (h.ataqueF > 0.55 && h.ataqueF < 1) { h.filaGolpe = pesado ? 2 : 1; return; }   // guarda o próximo golpe do combo
  if (h.ataqueF > 0) return;
  if (h.alvo) h.rumoAlvo = h.rumo = mix(h.rumo, h.rumo + angDif(h.rumo, Math.atan2(h.alvo.raiz.x - h.raiz.x, h.alvo.raiz.z - h.raiz.z)), 0.7);
  h.comboIdx = h.tempo - h.tUltimoGolpe < 1.25 ? (h.comboIdx + 1) % SEQ_COMBO.length : 0;
  // o joystick escolhe a direção: para frente estoca, para o lado corta na horizontal, para trás sobe
  let pedido = SEQ_COMBO[h.comboIdx];
  const mag = Math.hypot(entrada.x, entrada.z);
  if (mag > 0.5 && h.alvo) {
    const s = Math.sin(h.rumo), c = Math.cos(h.rumo), fr = (entrada.x * s + entrada.z * c) / mag, la = (entrada.x * c - entrada.z * s) / mag;
    if (fr > 0.7) pedido = h.A && h.A.golpe === 'impacto' ? 'vertical' : 'estocAlta';
    else if (fr < -0.7) pedido = 'ascend';
    else pedido = la > 0 ? 'horizEsq' : 'horizDir';
  }
  if (h.agachado) pedido = 'rasteira';
  if (Math.random() < 0.3 && mag <= 0.5) pedido = null;   // um pouco do gerador aleatório
  iniciarGolpe(h, pesado, pedido);
};
heroiFinaliza = function () {
  const h = jogador, alvo = jogo.alvoExecucao;
  if (!h || !alvo || h.ataqueF > 0 || !emCombate(h)) return;
  h.rumoAlvo = Math.atan2(alvo.raiz.x - h.raiz.x, alvo.raiz.z - h.raiz.z);
  h.execucao = alvo; iniciarGolpe(h, true, 'vertical');
  h.folego = Math.min(h.folego + 22, 100);
};
// execução: golpear() antigo não roda mais; dispara no meio do golpe vertical
function atualizarExecucao(h) {
  if (h.execucao && h.ataqueF > 0.5) { const a = h.execucao; h.execucao = null; if (a.vivo() && !a.afundando && a.pts[P.pelvis].distanceTo(h.pts[P.pelvis]) < 2.6) finalizar(h, a); }
}

// ---------- Botões ----------
function apertar(el, desce, sobe) {
  if (!el) return;
  el.addEventListener('pointerdown', e => { e.preventDefault(); iniciarAudio(); try { el.setPointerCapture(e.pointerId); } catch (x) { /* ok */ } desce(); });
  if (sobe) { el.addEventListener('pointerup', sobe); el.addEventListener('pointercancel', sobe); }
}
apertar(btnEsquiva, () => { if (jogador) esquivar(jogador, entrada.x, entrada.z); });
apertar(btnDefesa, () => { if (jogador) defender(jogador, true); btnDefesa.classList.add('ativo'); }, () => { if (jogador) defender(jogador, false); btnDefesa.classList.remove('ativo'); });
apertar(btnAgachar, () => { if (jogador) { jogador.agachado = !jogador.agachado; btnAgachar.setAttribute('aria-pressed', String(jogador.agachado)); } });
apertar(btnPoder, () => { if (jogador && !usarPoder(jogador)) som('madeira', 0.3); });
apertar(btnPegar, () => { if (jogador) pegar(jogador, armaPerto(jogador, 1.5)); });
window.addEventListener('keydown', e => {
  if (!jogo.atena || jogo.estado !== 'jogando' || !jogador || e.repeat) return;
  const k = e.key.toLowerCase();
  if (k === 'shift') esquivar(jogador, entrada.x + (entrada.teclas.a ? 1 : 0) - (entrada.teclas.d ? 1 : 0), entrada.z + (entrada.teclas.w ? 1 : 0) - (entrada.teclas.s ? 1 : 0));
  else if (k === 'q') defender(jogador, true);
  else if (k === 'c') jogador.agachado = !jogador.agachado;
  else if (k === 'r') usarPoder(jogador);
  else if (k === 'f') pegar(jogador, armaPerto(jogador, 1.5));
  else if (k === 'h') usarKit();
});
window.addEventListener('keyup', e => { if (jogo.atena && jogador && e.key.toLowerCase() === 'q') defender(jogador, false); });

// ---------- HUD de barras ----------
const barraVida = $('barraVida'), barraFolego = $('barraFolego'), barraFavor = $('barraFavor'), barraChefe = $('barraChefe');
function atualizarBotoesAtena() {
  const h = jogador; if (!h) return;
  const it = armaPerto(h, 1.5);
  btnPegar.hidden = !it || !(it.escudo ? h.anexado.has('LeftHand') : h.anexado.has('RightHand'));
  if (it) $('nomePegar').textContent = (it.escudo ? ESCUDOS_ATENA : ARMAS_ATENA)[it.nome].nomeTela;
  btnPoder.classList.toggle('pronto', h.favor >= 100);
  $('txtPoder').textContent = ICONE_PODER[h.poder] + ' ' + PODERES[h.poder];
  btnFinalizar.hidden = !jogo.alvoExecucao;
}
function atualizarHudAtena(dt) {
  const h = jogador; if (!h) return;
  barraVida.style.width = clamp(h.vida / h.D.vida, 0, 1) * 100 + '%';
  barraFolego.style.width = clamp(h.folego / 100, 0, 1) * 100 + '%';
  barraFavor.style.width = clamp(h.favor / 100, 0, 1) * 100 + '%';
  const c = ATENA.chefe;
  $('caixaChefe').hidden = !c || c.afundando || !c.vivo();
  if (c) barraChefe.style.width = clamp(c.vida / c.D.vida, 0, 1) * 100 + '%';
  ATENA.tHud -= dt;
  if (ATENA.tHud <= 0) {
    ATENA.tHud = 0.2;
    efeitosDoCorpo(h); atualizarBotoesAtena();
    $('txtOnda').textContent = jogo.modoEscolhido === 'minotauro' ? 'Chefe' : 'Onda ' + Math.max(1, jogo.onda);
    $('txtPontos').textContent = jogo.pontos;
    $('txtCombo').textContent = jogo.combo >= 2 && jogo.tCombo > 0 ? 'combo ×' + Math.min(jogo.combo, 6) : '';
    $('txtVivos').textContent = 'Vivos ' + BONECOS.filter(o => o !== h && emCombate(o)).length;
  }
}

// ---------- Atualização de cada lutador (fôlego, poderes, tempos, arma solta) ----------
function atualizarLutadores(dt) {
  for (const b of BONECOS) {
    if (!b.estilo) continue;
    atualizarTinta(b, dt);
    if (b.malhaArma && (b.semArma || !b.anexado.has('RightHand') || (b.estado === 'morto' && b.tMorto > 0.4))) soltarArma(b, true);
    if (b.malhaEscudo && (!b.temEscudo || !b.anexado.has('LeftHand') || (b.estado === 'morto' && b.tMorto > 0.6))) soltarEscudo(b);
    if (!b.vivo()) { if (b.egide) { b.egide.parar(); b.egide = null; } if (b.aura) { b.aura.parar(); b.aura = null; } continue; }
    const max = b === jogador ? (b.folegoMax || 100) : 100;
    if (!(b.ataqueF > 0) && !b.defendendo) b.folego = Math.min(max, b.folego + dt * (b === jogador ? 26 : 22));
    b.favor = Math.min(100, b.favor + dt * (b === jogador ? 2.6 : 1.6));
    b.invul = Math.max(0, b.invul - dt); b.tEsquiva = Math.max(0, b.tEsquiva - dt);
    if (b.furia > 0) { b.furia -= dt; if (b.furia <= 0 && b.aura && !b.D.chefe) { b.aura.parar(); b.aura = null; } }
    if (b.estado !== 'ativo') { b.defendendo = false; b.ataqueF = b.estado === 'caido' ? 0 : b.ataqueF; }
    if (b === jogador) {
      atualizarExecucao(b);
      if (b.filaGolpe && !(b.ataqueF > 0)) { const p = b.filaGolpe === 2; b.filaGolpe = 0; heroiAtaca(p); }
    }
  }
}

// ---------- Ondas da arena e chefe ----------
function iniciarAtena(modo) {
  jogo.atena = true; jogo.pvp = true; jogo.arena = true; jogo.onda = 0; jogo.fase = 'intervalo'; jogo.tOnda = 1.5; jogo.alvoExecucao = null;
  for (const h of ATENA.handles) { try { h.parar(); } catch (e) { /* já parado */ } }
  ATENA.handles.length = 0;
  proxTime = 0; ATENA.reg = {}; ATENA.kits = 2; ATENA.chefe = null; ATENA.tCura = 0;
  for (const it of ATENA.armasChao) cena.remove(it.malha);
  ATENA.armasChao.length = 0; ATENA.projeteis.length = 0;
  HUDCorpo.reset(); HUDCorpo.kits(ATENA.kits);
  jogador = new Boneco('campeao', ARENA.x, ARENA.z - 3, 0, 'jogador');
  jogador.ehHeroi = true; jogador.carencia = 2;
  configurarLutador(jogador);
  jogador.poder = ATENA.poderJogador; jogador.favor = 60;
  if (ATENA.armaJogador !== 'xiphos') equiparArma(jogador, ATENA.armaJogador);
  if (jogador.A && jogador.A.maos === 2) soltarEscudo(jogador);
  for (let i = 0; i < 4; i++) { const a = rnd(0, TAU), r = rnd(4, 11); armaNoChao(escolha(Object.keys(ARMAS_ATENA)), ARENA.x + Math.sin(a) * r, ARENA.z + Math.cos(a) * r); }
  entrada.x = entrada.z = 0; entrada.teclas = {}; entrada.atacarDesde = -1;
  if (modo === 'minotauro') {
    jogo.fase = 'chefe';
    const m = gerarGladiador('minotauro', ARENA.x, ARENA.z + 7);
    ATENA.chefe = m; m.vida = m.D.vida;
    gerarGladiador(escolha(TIPOS_GLAD), ARENA.x - 8, ARENA.z + 2);
    gerarGladiador(escolha(TIPOS_GLAD), ARENA.x + 8, ARENA.z + 2);
    setTimeout(() => rugir(m), 400);
    aviso('O MINOTAURO', 'Esquive da investida: se ele bater no muro, fica tonto', 3200);
  } else aviso('ATENA: A IRA DOS DEUSES', 'Todos contra todos. Sobreviva.', 2600);
  ATENA.camIni = true;
  som('trombeta', 0.9);
}
function atualizarAtena(dt) {
  atualizarArmasChao(dt); atualizarProjeteis(dt); VFX.atualizar(dt); atualizarLutadores(dt);
  ATENA.tCura = Math.max(0, (ATENA.tCura || 0) - dt);
  const vivos = BONECOS.filter(o => o !== jogador && emCombate(o) && o.estilo).length;
  if (jogo.fase === 'chefe') {
    if (ATENA.chefe && !ATENA.chefe.vivo() && !ATENA.chefeMorto) { ATENA.chefeMorto = true; jogo.pontos += 3000; estalo('MINOTAURO ABATIDO!'); jogo.lento = 1.2; setTimeout(() => { if (jogo.estado === 'jogando') fimDeJogo('vitoria'); }, 3500); }
  } else if (jogo.fase === 'intervalo') {
    jogo.tOnda -= dt;
    if (jogo.tOnda <= 0) iniciarOndaAtena();
  } else if (jogo.fase === 'combate') {
    jogo.tSpawn -= dt;
    if (jogo.restante > 0 && vivos < jogo.maxSimult && jogo.tSpawn <= 0) {
      const a = escolha(PORTOES_ARENA) * TAU / 32 + rnd(-0.06, 0.06), r = ARENA.rJogo - 0.8;
      let tipo = escolha(jogo.onda < 2 ? ['murmillo', 'retiario', 'tracio', 'hoplita'] : TIPOS_GLAD);
      if (jogo.onda % 5 === 0 && !jogo.chefeDaOnda) { tipo = 'minotauro'; jogo.chefeDaOnda = true; }
      const b = gerarGladiador(tipo, ARENA.x + Math.sin(a) * r, ARENA.z + Math.cos(a) * r);
      if (tipo === 'minotauro') { ATENA.chefe = b; rugir(b); aviso('O MINOTAURO ENTROU NA ARENA', '', 2200); }
      jogo.restante--; jogo.tSpawn = rnd(0.8, 2);
    }
    if (jogo.restante <= 0 && vivos === 0) {
      jogo.fase = 'intervalo'; jogo.tOnda = 5;
      ATENA.kits++; HUDCorpo.kits(ATENA.kits);
      if (jogador && emCombate(jogador)) { curar(jogador, 3); jogador.favor = Math.min(100, jogador.favor + 30); }
      for (let i = 0; i < 2; i++) { const a = rnd(0, TAU), r = rnd(3, 10); armaNoChao(escolha(Object.keys(ARMAS_ATENA)), ARENA.x + Math.sin(a) * r, ARENA.z + Math.cos(a) * r); }
      aviso('Onda ' + jogo.onda + ' vencida', '+1 kit médico · a multidão grita seu nome', 2400);
      som('trombeta', 0.7);
    }
  }
  jogo.alvoExecucao = jogador && emCombate(jogador) ? acharCaido(jogador) : null;
  atualizarHudAtena(dt);
}
function iniciarOndaAtena() {
  jogo.onda++; jogo.fase = 'combate'; jogo.chefeDaOnda = false;
  jogo.restante = 2 + jogo.onda + (jogo.onda % 5 === 0 ? 1 : 0);
  jogo.maxSimult = Math.min(CELULAR ? 6 : 8, 3 + Math.floor(jogo.onda / 2));
  jogo.tSpawn = 0.3;
  aviso('Onda ' + jogo.onda, jogo.onda === 1 ? 'Eles também lutam entre si' : jogo.onda % 5 === 0 ? 'Algo enorme se aproxima…' : 'Mais gladiadores', 2200);
  som('trombeta', 0.8);
}
const _atualizarBatalhaBase = atualizarBatalha;
atualizarBatalha = function (dt) {
  if (!jogo.atena) { _atualizarBatalhaBase(dt); return; }
  atualizarAtena(dt);
};

// ---------- Câmera cinematográfica (retrato) ----------
const _camFoco = new T.Vector3(), _camP = new T.Vector3(), _camO = new T.Vector3();
cameraBatalha = function (dt) {
  if (ATENA.camFixa) { camera.position.copy(ATENA.camFixa.p); camera.lookAt(ATENA.camFixa.o); return; }
  const h = jogador, p = h.pts[P.pelvis];
  // enquadra quem está brigando perto (e o chefe)
  _camFoco.set(p.x, 0, p.z); let n = 1, longe = 0;
  for (const o of BONECOS) {
    if (o === h || !emCombate(o)) continue;
    const d = o.raiz.distanceTo(h.raiz);
    if (d < 7 || o === ATENA.chefe) { const w = o === ATENA.chefe ? 0.8 : 0.35; _camFoco.x += o.raiz.x * w; _camFoco.z += o.raiz.z * w; n += w; longe = Math.max(longe, Math.min(d, 12)); }
  }
  _camFoco.multiplyScalar(1 / n);
  const retrato = camera.aspect < 0.85;
  ATENA.camZoom = Math.max(0, ATENA.camZoom - dt);
  const zoom = 1 - 0.3 * suave(0, 0.4, ATENA.camZoom);   // câmera chega perto nas mortes do jogador
  const dist = (retrato ? 6.0 : 5.6) * zoom + longe * 0.3;
  const chao = chaoEm(_camFoco.x, _camFoco.z);
  _camO.set(_camFoco.x, chao + 0.7, _camFoco.z + (retrato ? -0.2 : 1.0));
  _camP.set(_camFoco.x * 0.92 + ARENA.x * 0.08, chao + dist * (retrato ? 1.15 : 0.7), _camFoco.z - dist * (retrato ? 0.85 : 1.05));
  if (ATENA.camIni || jogo.estado === 'menu') { camB.copy(_camP); olharB.copy(_camO); ATENA.camIni = false; }
  const k = 1 - Math.exp(-dt * 3.5);
  camB.lerp(_camP, k); olharB.lerp(_camO, k);
  camera.position.copy(camB); camera.lookAt(olharB);
};
const _contarBase = contarAbate;
contarAbate = function (b, fonte, cabeca, motivo) {
  if (jogo.atena && fonte === 'jogador' && !b.contado) ATENA.camZoom = cabeca || motivo === 'decapitado' || motivo === 'execução' ? 1.2 : 0.6;
  _contarBase(b, fonte, cabeca, motivo);
};
const _mostrarFimBase = mostrarFim;
mostrarFim = function () {
  _mostrarFimBase();
  if (!jogo.atena) return;
  if (jogo.motivoFim === 'vitoria') { $('txtFimTitulo').textContent = 'VITÓRIA!'; $('txtFimSub').textContent = 'O Minotauro caiu. Atena sorri para você.'; }
  else { $('txtFimTitulo').textContent = 'Você caiu na arena'; $('txtFimSub').textContent = 'Depois de ' + jogo.abates + ' abates. Os deuses querem mais.'; }
};

// ---------- Menu ----------
const _iniciarPartidaBase = iniciarPartida;
iniciarPartida = function (modo) {
  modo = modo || jogo.modoEscolhido || 'atena';
  if (modo !== 'atena' && modo !== 'minotauro') { jogo.atena = false; _iniciarPartidaBase(modo); return; }
  jogo.atena = true; ATENA.chefeMorto = false; jogo.modoPedido = modo;
  _iniciarPartidaBase('arena');
  jogo.modoEscolhido = modo; jogo.recorde = lerRecorde(modo);
  document.body.classList.add('modo-atena', 'jogando');
};
const _iniciarArenaBase = iniciarArena;
iniciarArena = function () { if (jogo.atena) iniciarAtena(jogo.modoPedido); else _iniciarArenaBase(); };
document.querySelectorAll('[data-atena]').forEach(b => b.addEventListener('click', () => { iniciarAudio(); iniciarPartida(b.dataset.atena); }));
function montarEscolhas() {
  const ca = $('escolhaArma'), cp = $('escolhaPoder');
  for (const n of Object.keys(ARMAS_ATENA)) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = ARMAS_ATENA[n].nomeTela;
    b.setAttribute('aria-pressed', String(n === ATENA.armaJogador));
    b.onclick = () => { ATENA.armaJogador = n; ca.querySelectorAll('.chip').forEach(x => x.setAttribute('aria-pressed', String(x === b))); };
    ca.appendChild(b);
  }
  for (const n of Object.keys(PODERES)) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = ICONE_PODER[n] + ' ' + PODERES[n];
    b.setAttribute('aria-pressed', String(n === ATENA.poderJogador));
    b.onclick = () => { ATENA.poderJogador = n; cp.querySelectorAll('.chip').forEach(x => x.setAttribute('aria-pressed', String(x === b))); };
    cp.appendChild(b);
  }
}
montarEscolhas();
HUDCorpo.montar($('hudCorpo'));
window.atena = { ATENA, atualizar: (b, dt) => atualizarAtaqueAtena(b, dt), gerar: (t, x, z) => gerarGladiador(t, x, z), golpe: (b, p, n) => iniciarGolpe(b, p, n), poder: b => { b.favor = 100; return usarPoder(b); }, esquivar, defender, pegar, armaPerto, usarKit };
