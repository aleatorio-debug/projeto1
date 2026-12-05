/* =====================================================================
 *  animacao.js — animações de humanoide geradas por código + pés no terreno
 *  three.js r128+ (usa só Vector3/Quaternion/Euler). Sem arquivos de animação.
 *
 *  Uso rápido:
 *    const A = AnimacaoHumanoide;
 *    const rig = A.prepararRig(ossos);              // ossos: { Hips, Spine, ..., LeftFoot } (nomes Mixamo)
 *    // a cada quadro:
 *    const pose = A.locomocao(vel, fase, tempo);    // ou A.POSES.dancar.fn(t), A.gerarAleatoria().fn(t)...
 *    A.aplicarPose(rig, pose, { x, z, rumo, chaoY: altura(x, z) });
 *    A.pesNoTerreno(rig, altura, { dt, noAr: pulando });   // cada pé no chão que está embaixo dele
 *
 *  Convenções: o personagem olha para +Z, o lado esquerdo dele fica em +X, e a
 *  pose de repouso do rig é em pé com os braços para baixo (para rig em T,
 *  passe { correcoes: { LeftArm: [0, 0, -1.3], RightArm: [0, 0, 1.3] } } em prepararRig).
 * ===================================================================== */
(function (global) {
  'use strict';
  const T = global.THREE;
  const TAU = Math.PI * 2;
  const mix = (a, b, t) => a + (b - a) * t;
  const pos = x => Math.max(0, x);
  const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const ZERO = [0, 0, 0];
  const NOMES = ['Hips', 'Spine', 'Chest', 'Neck', 'Head',
    'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot',
    'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'RightUpLeg', 'RightLeg', 'RightFoot'];

  // ---------- Ferramentas de pose ----------
  // Pose = { NomeDoOsso: [rx, ry, rz] (radianos, Euler local), _quadril: [dx, dy, dz] (metros) }
  let L1 = 0.40, L2 = 0.415, D0 = L1 + L2;   // coxa e canela (prepararRig mede as do rig)
  // Dobra quadril, joelho e tornozelo para baixar o corpo "baixa" metros com o pé no chão
  function perna(baixa) {
    const d = Math.min(D0 - 1e-4, Math.max(0.3 * D0 / 0.815, D0 - baixa));
    const a = Math.acos((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d));
    const b = Math.acos((L2 * L2 + d * d - L1 * L1) / (2 * L2 * d));
    return [-a, a + b, -b];
  }
  function pernas(p, baixa, balE, balD) {
    for (const [lado, bal] of [['Left', balE || 0], ['Right', balD || 0]]) {
      const [c, j, pe] = perna(baixa);
      p[lado + 'UpLeg'] = [c + bal, 0, 0];
      p[lado + 'Leg'] = [j, 0, 0];
      p[lado + 'Foot'] = [pe, 0, 0];
    }
  }
  // Interpola uma lista de chaves { t, ...valores } com curva suave
  function chaves(lista, t) {
    let i = 0;
    while (i < lista.length - 2 && t > lista[i + 1].t) i++;
    const a = lista[i], b = lista[i + 1];
    const k = suave(a.t, b.t, t), r = {};
    for (const c in a) r[c] = mix(a[c], b[c] !== undefined ? b[c] : a[c], k);
    return r;
  }
  function misturar(a, b, t) {
    if (t <= 0) return a;
    if (t >= 1) return b;
    const r = {};
    for (const n of NOMES.concat('_quadril')) {
      const x = a[n] || ZERO, y = b[n] || ZERO;
      r[n] = [mix(x[0], y[0], t), mix(x[1], y[1], t), mix(x[2], y[2], t)];
    }
    return r;
  }

  // ---------- Movimentos prontos (cada um é uma função do tempo) ----------
  const POSES = {
    parado: { dur: 4, loop: true, fn: t => ({
      Chest: [0.02 * Math.sin(t * 1.6), 0, 0],
      Head: [0.02 * Math.sin(t * 0.8 + 1), 0.06 * Math.sin(t * 0.5), 0],
      LeftArm: [0, 0, 0.05], RightArm: [0, 0, -0.05],
      LeftForeArm: [-0.12, 0, 0], RightForeArm: [-0.12, 0, 0]
    }) },
    andar: { dur: 1.05, loop: true, vel: 1.3, fn: t => {
      const p = {}, f = TAU * t / 1.05, s = Math.sin(f), c = Math.cos(f), coxa = 0.42;
      p.LeftUpLeg = [-coxa * s, 0, 0]; p.RightUpLeg = [coxa * s, 0, 0];
      p.LeftLeg = [0.08 + 0.65 * pos(c), 0, 0]; p.RightLeg = [0.08 + 0.65 * pos(-c), 0, 0];
      p.LeftFoot = [0.15 * pos(c) - 0.1 * pos(-s), 0, 0]; p.RightFoot = [0.15 * pos(-c) - 0.1 * pos(s), 0, 0];
      p.LeftArm = [0.38 * s, 0, 0.07]; p.RightArm = [-0.38 * s, 0, -0.07];
      p.LeftForeArm = [-0.3 - 0.15 * pos(-s), 0, 0]; p.RightForeArm = [-0.3 - 0.15 * pos(s), 0, 0];
      p.Hips = [0, -0.1 * s, 0]; p.Chest = [0, 0.18 * s, 0]; p.Spine = [0.04, 0, 0]; p.Head = [0, -0.08 * s, 0];
      p._quadril = [0, -D0 * (1 - Math.cos(coxa * s)) + 0.01 * Math.cos(2 * f), 0];
      return p;
    } },
    correr: { dur: 0.64, loop: true, vel: 3.3, fn: t => {
      const p = {}, f = TAU * t / 0.64, s = Math.sin(f), c = Math.cos(f);
      p.LeftUpLeg = [-0.75 * s - 0.2, 0, 0]; p.RightUpLeg = [0.75 * s - 0.2, 0, 0];
      p.LeftLeg = [0.3 + 1.3 * pos(c), 0, 0]; p.RightLeg = [0.3 + 1.3 * pos(-c), 0, 0];
      p.LeftFoot = [0.35 * pos(c), 0, 0]; p.RightFoot = [0.35 * pos(-c), 0, 0];
      p.LeftArm = [0.75 * s, 0, 0.12]; p.RightArm = [-0.75 * s, 0, -0.12];
      p.LeftForeArm = [-1.4, 0, 0]; p.RightForeArm = [-1.4, 0, 0];
      p.Hips = [0, -0.14 * s, 0]; p.Chest = [0, 0.22 * s, 0]; p.Spine = [0.18, 0, 0]; p.Head = [-0.12, -0.08 * s, 0];
      p._quadril = [0, -0.07 + 0.05 * Math.abs(s), 0];
      return p;
    } },
    pular: { dur: 1.45, loop: false, noAr: [0.4, 1.0], fn: t => {
      const k = chaves([
        { t: 0.00, y: 0, b: 0, br: 0, co: 0, ab: 0, pe: 0 },
        { t: 0.32, y: -0.17, b: 0.17, br: 0.7, co: 0.38, ab: -0.3, pe: 0 },
        { t: 0.48, y: 0.10, b: 0, br: -2.7, co: 0.05, ab: 0, pe: 0.5 },
        { t: 0.72, y: 0.38, b: 0.2, br: -2.4, co: 0.1, ab: -0.2, pe: 0.2 },
        { t: 0.96, y: 0, b: 0, br: -0.6, co: 0.1, ab: -0.2, pe: 0 },
        { t: 1.12, y: -0.12, b: 0.12, br: 0.2, co: 0.3, ab: -0.4, pe: 0 },
        { t: 1.45, y: 0, b: 0, br: 0, co: 0, ab: 0, pe: 0 }
      ], t), p = {};
      pernas(p, k.b);
      p.LeftFoot[0] += k.pe; p.RightFoot[0] += k.pe;
      p.LeftArm = [k.br, 0, 0.1]; p.RightArm = [k.br, 0, -0.1];
      p.LeftForeArm = [k.ab, 0, 0]; p.RightForeArm = [k.ab, 0, 0];
      p.Spine = [k.co, 0, 0]; p.Head = [-k.co * 0.5, 0, 0];
      p._quadril = [0, k.y, 0];
      return p;
    } },
    agachar: { dur: 2.0, loop: false, fn: t => {
      const k = chaves([
        { t: 0, b: 0, br: 0, co: 0 }, { t: 0.5, b: 0.36, br: -1.5, co: 0.45 },
        { t: 1.5, b: 0.36, br: -1.5, co: 0.45 }, { t: 2.0, b: 0, br: 0, co: 0 }
      ], t), p = {};
      pernas(p, k.b);
      p.LeftArm = [k.br, 0, 0.05]; p.RightArm = [k.br, 0, -0.05];
      p.Spine = [k.co * 0.6, 0, 0]; p.Chest = [k.co * 0.4, 0, 0]; p.Head = [-k.co * 0.7, 0, 0];
      p._quadril = [0, -k.b, 0];
      return p;
    } },
    dancar: { dur: 1.0, loop: true, fn: t => {
      const p = {}, f = TAU * t, s = Math.sin(f);
      const baixa = 0.06 * (0.5 + 0.5 * Math.cos(2 * f));
      pernas(p, baixa);
      p.LeftArm = [-0.3, 0, 1.3 + 0.9 * pos(s)]; p.RightArm = [-0.3, 0, -(1.3 + 0.9 * pos(-s))];
      p.LeftForeArm = [0, 0, 0.6 + 0.6 * pos(s)]; p.RightForeArm = [0, 0, -(0.6 + 0.6 * pos(-s))];
      p.Hips = [0, 0, 0.06 * s]; p.Spine = [0, 0, -0.08 * s]; p.Chest = [0, 0.2 * s, -0.04 * s];
      p.Head = [0.05 * Math.cos(2 * f), 0.15 * s, 0.12 * Math.sin(2 * f)];
      p._quadril = [0.035 * s, -baixa, 0];
      return p;
    } },
    acenar: { dur: 2.6, loop: false, fn: t => {
      const e = suave(0, 0.3, t) * (1 - suave(2.3, 2.6, t));
      return {
        RightArm: [0, 0, -2.6 * e],
        RightForeArm: [0, 0, 0.4 * Math.sin(TAU * t / 0.6) * e],
        Head: [0, 0, 0.1 * e], Spine: [0, 0, 0.04 * e]
      };
    } }
  };

  // Movimento novo sorteado a cada chamada (limites de cada articulação evitam poses quebradas)
  function gerarAleatoria(aleatorio) {
    const R = aleatorio || Math.random;
    const LIM = {
      Hips: [[0, 0], [-0.4, 0.4], [-0.1, 0.1]], Spine: [[-0.15, 0.4], [-0.4, 0.4], [-0.25, 0.25]],
      Chest: [[-0.1, 0.3], [-0.4, 0.4], [-0.2, 0.2]], Neck: [[-0.3, 0.3], [-0.5, 0.5], [-0.2, 0.2]],
      Head: [[-0.3, 0.3], [-0.6, 0.6], [-0.3, 0.3]], Shoulder: [[0, 0], [-0.2, 0.2], [-0.15, 0.2]],
      Arm: [[-2.6, 0.8], [-0.6, 0.6], [0, 2.6]], ForeArm: [[-2.2, 0], [0, 0], [0, 0]], Hand: [[-0.6, 0.6], [0, 0], [-0.4, 0.4]]
    };
    const onda = ([lo, hi]) => {
      const c = mix(lo, hi, 0.2 + R() * 0.6);
      return { c, a: R() * Math.min(c - lo, hi - c) * 0.9, k: R() < 0.7 ? 1 : 2, fase: R() * TAU };
    };
    const val = (o, f, extra) => o.c + o.a * Math.sin(o.k * f + o.fase + (extra || 0));
    const dur = 0.8 + R() * 1.0;
    const modo = R() < 0.45 ? 'alternado' : R() < 0.75 ? 'espelhado' : 'livre';
    const centro = {}, lados = { Left: {}, Right: {} };
    for (const b of ['Hips', 'Spine', 'Chest', 'Neck', 'Head']) centro[b] = LIM[b].map(onda);
    for (const b of ['Shoulder', 'Arm', 'ForeArm', 'Hand']) {
      lados.Left[b] = LIM[b].map(onda);
      lados.Right[b] = modo === 'livre' ? LIM[b].map(onda) : lados.Left[b];
    }
    const baixa = onda([0, 0.22]);
    const desloc = modo === 'alternado' ? Math.PI : 0;
    return { dur, loop: true, modo, fn: t => {
      const p = {}, f = TAU * t / dur;
      for (const b in centro) p[b] = centro[b].map(o => val(o, f));
      for (const b in lados.Left) {
        p['Left' + b] = lados.Left[b].map(o => val(o, f));
        const d = lados.Right[b].map(o => val(o, f, modo === 'livre' ? 0 : desloc));
        p['Right' + b] = [d[0], -d[1], -d[2]];
      }
      const bx = Math.max(0, val(baixa, f));
      pernas(p, bx);
      p._quadril = [0, -bx, 0];
      return p;
    } };
  }

  // Parado → andar → correr conforme a velocidade (m/s). "fase" vai de 0 a 1 e avança com
  // fase = (fase + dt / A.duracaoPasso(vel)) % 1; tempo é o relógio para a respiração.
  const duracaoPasso = vel => mix(1.05, 0.64, suave(1.3, 3.3, vel));
  function locomocao(vel, fase, tempo) {
    const w1 = suave(1.3, 3.3, vel), w0 = Math.min(1, vel / 1.3);
    return misturar(POSES.parado.fn(tempo || 0), misturar(POSES.andar.fn(fase * 1.05), POSES.correr.fn(fase * 0.64), w1), w0);
  }

  // ---------- Rig ----------
  const _q2 = T ? new T.Quaternion() : null;
  const _v = T ? new T.Vector3() : null, _q = T ? new T.Quaternion() : null, _e = T ? new T.Euler() : null, _up = T ? new T.Vector3(0, 1, 0) : null;
  // Guarda a pose de repouso e mede o rig (precisa estar em pé, com os pés em y = 0 do objeto pai)
  function prepararRig(ossos, opcoes) {
    const op = opcoes || {};
    const rig = { ossos, repouso: {}, correcoes: op.correcoes || {}, raizRig: op.raizRig || ossos.Hips.parent,
      descida: 0, ajuste: 0, alturaTornozelo: {}, normalPe: op.alinharPe !== false };
    rig.raizRig.updateMatrixWorld(true);
    // As poses são escritas num referencial "canônico" (eixos do personagem em repouso).
    // Para rigs cujos ossos têm rotação própria (Mixamo, Blender), cada rotação da pose é
    // levada para o referencial do pai: local = (Wpai⁻¹ · E · Wpai) · repouso
    const qRaiz = rig.raizRig.getWorldQuaternion(new T.Quaternion()).invert();
    rig.wPai = {}; rig.wPaiInv = {};
    for (const n of NOMES) if (ossos[n]) {
      rig.repouso[n] = ossos[n].quaternion.clone();
      const w = qRaiz.clone().multiply(ossos[n].parent.getWorldQuaternion(new T.Quaternion()));
      rig.wPai[n] = w; rig.wPaiInv[n] = w.clone().invert();
    }
    const w = n => ossos[n].getWorldPosition(new T.Vector3());
    rig.quadrilY = ossos.Hips.position.y;
    for (const s of ['Left', 'Right']) {
      rig[s] = { coxa: w(s + 'UpLeg').distanceTo(w(s + 'Leg')), canela: w(s + 'Leg').distanceTo(w(s + 'Foot')) };
      rig.alturaTornozelo[s] = w(s + 'Foot').y - rig.raizRig.getWorldPosition(new T.Vector3()).y;
    }
    L1 = (rig.Left.coxa + rig.Right.coxa) / 2; L2 = (rig.Left.canela + rig.Right.canela) / 2; D0 = L1 + L2;
    rig.escala = D0 / 0.815;   // as poses de _quadril foram escritas para pernas de 0,815 m
    return rig;
  }
  // Põe a pose no rig. op: { x, z, rumo, chaoY } em coordenadas do objeto pai do Hips
  function aplicarPose(rig, pose, op) {
    const o = op || {};
    for (const n of NOMES) {
      const b = rig.ossos[n];
      if (!b) continue;
      const e = pose[n] || ZERO, c = rig.correcoes[n];
      _q.setFromEuler(_e.set(e[0], e[1], e[2]));
      if (c) _q.multiply(_q2.setFromEuler(_e.set(c[0], c[1], c[2])));
      b.quaternion.copy(rig.wPaiInv[n]).multiply(_q).multiply(rig.wPai[n]).multiply(rig.repouso[n]);
    }
    const rumo = o.rumo || 0, qy = _q.setFromAxisAngle(_up, rumo);
    rig.ossos.Hips.quaternion.premultiply(qy);
    const d = pose._quadril || ZERO;
    _v.set(d[0], 0, d[2]).multiplyScalar(rig.escala).applyQuaternion(qy);
    rig.ossos.Hips.position.set((o.x || 0) + _v.x, (o.chaoY || 0) + rig.quadrilY + d[1] * rig.escala, (o.z || 0) + _v.z);
    rig.chaoY = o.chaoY || 0; rig.rumo = rumo;
  }

  // ---------- Cinemática inversa de dois ossos (coxa + canela) ----------
  const _a = T ? new T.Vector3() : null, _b = T ? new T.Vector3() : null, _c = T ? new T.Vector3() : null;
  const _ac = T ? new T.Vector3() : null, _ab = T ? new T.Vector3() : null, _at = T ? new T.Vector3() : null, _ba = T ? new T.Vector3() : null, _bc = T ? new T.Vector3() : null;
  const _eixo = T ? new T.Vector3() : null, _qw = T ? new T.Quaternion() : null, _qp = T ? new T.Quaternion() : null, _qi = T ? new T.Quaternion() : null;
  // Gira o osso no espaço do mundo, mantendo a hierarquia (filhos acompanham)
  function girarNoMundo(osso, eixoMundo, angulo) {
    if (!angulo || !isFinite(angulo)) return;
    osso.parent.getWorldQuaternion(_qp);
    _qi.copy(_qp).invert();
    _qw.setFromAxisAngle(eixoMundo, angulo);
    osso.quaternion.premultiply(_qi.multiply(_qw).multiply(_qp));
    osso.updateMatrixWorld(true);
  }
  const angulo = (u, w) => Math.acos(Math.min(1, Math.max(-1, u.dot(w) / ((u.length() * w.length()) || 1))));
  // Leva a ponta (osso "pe") até "alvo" (mundo) dobrando "coxa" e "canela". O joelho
  // continua no plano em que já estava (para onde a pose mandava ele apontar).
  function ikDoisOssos(coxa, canela, pe, alvo) {
    coxa.updateMatrixWorld(true);
    coxa.getWorldPosition(_a); canela.getWorldPosition(_b); pe.getWorldPosition(_c);
    const lab = _a.distanceTo(_b), lcb = _b.distanceTo(_c);
    const lat = Math.min(lab + lcb - 1e-3, Math.max(Math.abs(lab - lcb) + 1e-3, _a.distanceTo(alvo)));
    _ac.subVectors(_c, _a); _ab.subVectors(_b, _a); _ba.subVectors(_a, _b); _bc.subVectors(_c, _b); _at.subVectors(alvo, _a);
    const ac_ab0 = angulo(_ac, _ab), ba_bc0 = angulo(_ba, _bc);
    const ac_ab1 = Math.acos(Math.min(1, Math.max(-1, (lcb * lcb - lab * lab - lat * lat) / (-2 * lab * lat))));
    const ba_bc1 = Math.acos(Math.min(1, Math.max(-1, (lat * lat - lab * lab - lcb * lcb) / (-2 * lab * lcb))));
    _eixo.crossVectors(_ac, _ab);
    if (_eixo.lengthSq() < 1e-10) _eixo.crossVectors(_ac, _v.set(Math.sin(rumoAtual), 0, Math.cos(rumoAtual)));   // perna reta: dobra para a frente
    _eixo.normalize();
    girarNoMundo(coxa, _eixo, ac_ab1 - ac_ab0);
    girarNoMundo(canela, _eixo, ba_bc1 - ba_bc0);
    pe.getWorldPosition(_c);
    _ac.subVectors(_c, _a);
    _eixo.crossVectors(_ac, _at);
    if (_eixo.lengthSq() > 1e-12) girarNoMundo(coxa, _eixo.normalize(), angulo(_ac, _at));
  }
  let rumoAtual = 0;

  // ---------- Pés no terreno ----------
  // Depois de aplicarPose (que supõe chão plano na altura chaoY), corrige para o chão de verdade:
  //  1) cada pé sobe/desce até o chão que está embaixo dele;
  //  2) o corpo inteiro desce até o pé mais baixo encostar (menos no ar: opcoes.noAr);
  //  3) o quadril desce o quanto for preciso para a perna mais baixa alcançar;
  //  4) joelhos por cinemática inversa e sola do pé inclinada junto com a rampa.
  // altura(x, z) devolve a altura do chão no espaço do pai do Hips. opcoes: { dt, noAr, peso }
  const _p = T ? new T.Vector3() : null, _n = T ? new T.Vector3() : null, _alvo = T ? new T.Vector3() : null;
  function pesNoTerreno(rig, altura, opcoes) {
    const o = opcoes || {}, dt = Math.min(o.dt || 1 / 60, 0.1), peso = o.peso === undefined ? 1 : o.peso;
    const vel = o.velAjuste || 4;   // m/s: quanto o corpo pode subir/descer por segundo (com ragdoll, use ~1,2)
    const os = rig.ossos, pai = rig.raizRig;
    rumoAtual = rig.rumo || 0;
    pai.updateMatrixWorld(true);
    const local = (b, v) => pai.worldToLocal(b.getWorldPosition(v));
    // 1) quanto cada tornozelo precisa subir ou descer, e a folga da sola
    const pe = {};
    let folga = Infinity;
    for (const s of ['Left', 'Right']) {
      const p = local(os[s + 'Foot'], new T.Vector3());
      const h = altura(p.x, p.z);
      pe[s] = { p, h, dh: (h - rig.chaoY) * peso };
      folga = Math.min(folga, p.y - rig.alturaTornozelo[s] - rig.chaoY);   // sola acima do chão "plano" da pose
    }
    // 2) encosta o pé mais baixo (suavizado, para não dar tranco)
    const alvoAjuste = o.noAr ? 0 : Math.min(0.25, Math.max(-0.05, folga)) * peso;
    rig.ajuste += Math.max(-vel * dt, Math.min(vel * dt, alvoAjuste - rig.ajuste));
    // 3) quadril desce para a perna mais baixa alcançar o chão
    const hip = local(os.Hips, new T.Vector3());
    let precisa = 0;
    for (const s of ['Left', 'Right']) {
      const up = local(os[s + 'UpLeg'], new T.Vector3()), P = pe[s];
      const ay = P.p.y + P.dh - rig.ajuste, lmax = (rig[s].coxa + rig[s].canela) * 0.985;
      const dxz2 = (P.p.x - up.x) ** 2 + (P.p.z - up.z) ** 2;
      precisa = Math.max(precisa, (up.y - rig.ajuste) - ay - Math.sqrt(Math.max(0, lmax * lmax - dxz2)));
    }
    precisa = Math.min(0.45, precisa);
    rig.descida += Math.max(-vel * 0.6 * dt, Math.min(vel * dt, precisa - rig.descida));
    os.Hips.position.y -= rig.ajuste + Math.max(0, rig.descida);
    os.Hips.updateMatrixWorld(true);
    // 4) cada perna alcança o seu ponto no chão; o pé mantém a inclinação que a pose
    //    dava a ele e ainda gira junto com a rampa
    for (const s of ['Left', 'Right']) {
      const P = pe[s], peOsso = os[s + 'Foot'];
      peOsso.getWorldQuaternion(_qf);
      _alvo.set(P.p.x, P.p.y + P.dh - rig.ajuste, P.p.z);
      pai.localToWorld(_alvo);
      ikDoisOssos(os[s + 'UpLeg'], os[s + 'Leg'], peOsso, _alvo);
      if (rig.normalPe && !o.noAr) rampa(altura, P.p.x, P.p.z, pai, peso, _qr); else _qr.identity();
      peOsso.parent.getWorldQuaternion(_qp);
      peOsso.quaternion.copy(_qp.invert()).multiply(_qr).multiply(_qf);
      peOsso.updateMatrixWorld(true);
    }
  }
  const _qf = T ? new T.Quaternion() : null, _qr = T ? new T.Quaternion() : null, _cima = T ? new T.Vector3() : null;
  // Rotação (no mundo) que leva o "cima" do chão plano até a normal do chão em (x, z)
  function rampa(altura, x, z, pai, peso, saida) {
    const e = 0.08;
    _n.set(altura(x - e, z) - altura(x + e, z), 2 * e, altura(x, z - e) - altura(x, z + e)).normalize();
    pai.getWorldQuaternion(_qp);
    _n.applyQuaternion(_qp);
    _cima.set(0, 1, 0).applyQuaternion(_qp);
    const ang = angulo(_cima, _n);
    if (ang < 1e-3 || ang > 0.7) return saida.identity();   // rampa forte demais: pé reto
    return saida.setFromAxisAngle(_eixo.crossVectors(_cima, _n).normalize(), ang * Math.min(1, peso));
  }

  const API = { NOMES, POSES, perna, pernas, chaves, misturar, gerarAleatoria, locomocao, duracaoPasso,
    prepararRig, aplicarPose, pesNoTerreno, ikDoisOssos, girarNoMundo, suave, mix };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  global.AnimacaoHumanoide = API;
})(typeof window !== 'undefined' ? window : globalThis);
