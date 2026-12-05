// ============================================================================
// 12_armas.js — armas e escudos procedurais low-poly (espaço da MÃO DIREITA)
// Punho em (0,-0.07,0); arma aponta +Z; lâmina fina em X, larga em Y.
// Escudo: placa no plano XZ, espessura em Y, face externa virada para -Y.
// Geometria não indexada, sem uv, com normal + color (por vértice).
// ============================================================================

const _amY0 = -0.07;
const _amK = {
  aco: 0x9ba5b1, acoB: 0xc3ccd6, acoE: 0x4a5160, acoEB: 0x6a7388, acoM: 0x7f8999,
  bronze: 0xb9863a, bronzeC: 0xe3b65e, bronzeE: 0x7d5a24,
  ouro: 0xe2ad2a, mad: 0x8a5a2b, madE: 0x5a3a1c, couro: 0x4a2e1a, ferro: 0x5a5f68,
  verm: 0xa3201c, vermE: 0x7a1713
};

// ---------- núcleo: monta BufferGeometry final (não indexada, normal, color) ----------
function _amBuild(pos, col, fix, colv) {
  const out = [], oc = [];
  let vol = 0;
  for (let i = 0; i < pos.length; i += 9) {
    const ax = pos[i], ay = pos[i + 1], az = pos[i + 2];
    const ux = pos[i + 3] - ax, uy = pos[i + 4] - ay, uz = pos[i + 5] - az;
    const vx = pos[i + 6] - ax, vy = pos[i + 7] - ay, vz = pos[i + 8] - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nx * nx + ny * ny + nz * nz < 1e-14) continue;
    vol += ax * nx + ay * ny + az * nz;
    for (let k = 0; k < 9; k++) out.push(pos[i + k]);
    if (colv) for (let k = 0; k < 9; k++) oc.push(colv[i + k]);
  }
  if (fix && vol < 0) {
    for (let i = 0; i < out.length; i += 9) {
      for (let k = 0; k < 3; k++) {
        let t = out[i + 3 + k]; out[i + 3 + k] = out[i + 6 + k]; out[i + 6 + k] = t;
        if (colv) { t = oc[i + 3 + k]; oc[i + 3 + k] = oc[i + 6 + k]; oc[i + 6 + k] = t; }
      }
    }
  }
  const n = out.length / 3;
  const cArr = new Float32Array(n * 3);
  const tc = new T.Color();
  for (let v = 0; v < n; v++) {
    if (colv) { cArr[v * 3] = oc[v * 3]; cArr[v * 3 + 1] = oc[v * 3 + 1]; cArr[v * 3 + 2] = oc[v * 3 + 2]; }
    else {
      const h = (typeof col === 'function') ? col(out[v * 3], out[v * 3 + 1], out[v * 3 + 2]) : col;
      tc.setHex(h);
      cArr[v * 3] = tc.r; cArr[v * 3 + 1] = tc.g; cArr[v * 3 + 2] = tc.b;
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(out), 3));
  g.computeVertexNormals();
  g.setAttribute('color', new T.BufferAttribute(cArr, 3));
  return g;
}

function _amFromGeo(g, col, fix) {
  const gg = g.index ? g.toNonIndexed() : g;
  return _amBuild(Array.from(gg.attributes.position.array), col, fix);
}

function _amT(g, o) {
  if (!o) return g;
  if (o.sx !== undefined || o.sy !== undefined || o.sz !== undefined)
    g.scale(o.sx === undefined ? 1 : o.sx, o.sy === undefined ? 1 : o.sy, o.sz === undefined ? 1 : o.sz);
  if (o.rx) g.rotateX(o.rx);
  if (o.ry) g.rotateY(o.ry);
  if (o.rz) g.rotateZ(o.rz);
  if (o.x || o.y || o.z) g.translate(o.x || 0, o.y || 0, o.z || 0);
  return g;
}

// cor com leve variação (veios de madeira, brilho)
function _amVeio(hex, amp, freq) {
  const c = new T.Color(hex), r = new T.Color();
  return function (x, y, z) {
    const f = 1 + amp * Math.sin(z * freq + x * 7) ;
    r.setRGB(Math.min(1, c.r * f), Math.min(1, c.g * f), Math.min(1, c.b * f));
    return r.getHex();
  };
}

// ---------- primitivas ----------
function _amBox(sx, sy, sz, col, o) {
  const g = new T.BoxGeometry(sx, sy, sz);
  return _amFromGeo(_amT(g, o), col);
}
// cilindro/cone ao longo de +Z: raio r0 em z0, raio r1 em z1
function _amCil(r0, r1, z0, z1, seg, col, o, aberto) {
  const g = new T.CylinderGeometry(r1, r0, z1 - z0, seg, 1, !!aberto);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, (z0 + z1) / 2);
  return _amFromGeo(_amT(g, o), col);
}
function _amEsf(r, col, o, ws, hs) {
  const g = new T.SphereGeometry(r, ws || 8, hs || 6);
  return _amFromGeo(_amT(g, o), col);
}
// sólido de revolução em torno de Y: pts [[r,y],...] percorrido de modo que
// (dy,-dr) aponte para fora (a orientação global é corrigida pelo volume)
function _amTorno(pts, seg, col, o) {
  const g = new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), seg);
  return _amFromGeo(_amT(g, o), col, true);
}
// torno ao longo de +Z (perfil [[r,z],...])
function _amTornoZ(pts, seg, col, o) {
  const g = new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), seg);
  g.rotateX(Math.PI / 2);
  return _amFromGeo(_amT(g, o), col, true);
}
// anel (toro) no plano XZ
function _amAnel(R, r, col, o, seg, tseg) {
  const g = new T.TorusGeometry(R, r, tseg || 4, seg || 24);
  g.rotateX(Math.PI / 2);
  return _amFromGeo(_amT(g, o), col);
}
// extrusão de uma forma 2D desenhada em (z, y) com espessura em X
function _amExt(shape, prof, bev, col) {
  const g = new T.ExtrudeGeometry(shape, {
    depth: prof, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.8,
    bevelSegments: 1, curveSegments: 10
  });
  const a = g.attributes.position.array, pos = [];
  for (let i = 0; i < a.length; i += 3) {
    const sx = a[i], sy = a[i + 1], sz = a[i + 2] - prof / 2;
    pos.push(-sz, sy, sx); // (sx,sy,sz) -> (x=-sz, y=sy, z=sx): rotação própria
  }
  return _amBuild(pos, col, false);
}

// loft ao longo de Z. estações: {z, w (meia-largura em Y), t (meia-espessura em X), y, c, e}
function _amLoft(st, col, o) {
  o = o || {};
  const n = o.n || 4, pos = [], cv = [];
  const rings = st.map(s => {
    const y = s.y || 0, p = [], c = [];
    const base = new T.Color(s.c !== undefined ? s.c : col);
    const edge = new T.Color(s.e !== undefined ? s.e : (o.edge !== undefined ? o.edge : (s.c !== undefined ? s.c : col)));
    for (let k = 0; k < n; k++) {
      const a = k / n * 2 * Math.PI, ca = Math.cos(a), sa = Math.sin(a);
      p.push([s.t * sa, y + s.w * ca, s.z]);
      c.push(Math.abs(ca) > 0.9 ? edge : base);
    }
    return { p: p, c: c, y: y, z: s.z, w: s.w };
  });
  function tri(a, ca, b, cb, c, cc, ax, ay, az, hint) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    let d;
    if (hint) d = nx * hint[0] + ny * hint[1] + nz * hint[2];
    else d = nx * ((a[0] + b[0] + c[0]) / 3 - ax) + ny * ((a[1] + b[1] + c[1]) / 3 - ay) + nz * ((a[2] + b[2] + c[2]) / 3 - az);
    if (d < 0) { const tp = b; b = c; c = tp; const tc = cb; cb = cc; cc = tc; }
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    cv.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b);
  }
  for (let i = 0; i < rings.length - 1; i++) {
    const R0 = rings[i], R1 = rings[i + 1];
    const ay = (R0.y + R1.y) / 2, az = (R0.z + R1.z) / 2;
    for (let k = 0; k < n; k++) {
      const k2 = (k + 1) % n;
      tri(R0.p[k], R0.c[k], R0.p[k2], R0.c[k2], R1.p[k2], R1.c[k2], 0, ay, az);
      tri(R0.p[k], R0.c[k], R1.p[k2], R1.c[k2], R1.p[k], R1.c[k], 0, ay, az);
    }
  }
  const capIni = o.capIni !== false, capFim = o.capFim !== false;
  const R0 = rings[0], RN = rings[rings.length - 1];
  if (capIni && R0.w > 1e-5) for (let k = 0; k < n; k++) {
    const k2 = (k + 1) % n;
    tri([0, R0.y, R0.z], R0.c[0], R0.p[k], R0.c[k], R0.p[k2], R0.c[k2], 0, 0, 0, [0, 0, -1]);
  }
  if (capFim && RN.w > 1e-5) for (let k = 0; k < n; k++) {
    const k2 = (k + 1) % n;
    tri([0, RN.y, RN.z], RN.c[0], RN.p[k], RN.c[k], RN.p[k2], RN.c[k2], 0, 0, 0, [0, 0, 1]);
  }
  return _amBuild(pos, null, false, cv);
}

// painel curvo (cilíndrico em torno de Z) — escudo romano
function _amPainel(xa, xb, za, zb, off, esp, hw, sag, col) {
  const nx = Math.max(1, Math.ceil((xb - xa) / 0.075));
  const yf = function (x) { return -sag * (1 - (x / hw) * (x / hw)) - off; };
  const pos = [];
  const F = (x, z) => [x, yf(x), z], B = (x, z) => [x, yf(x) + esp, z];
  function q(a, b, c, d, h) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const dot = (uy * vz - uz * vy) * h[0] + (uz * vx - ux * vz) * h[1] + (ux * vy - uy * vx) * h[2];
    if (dot < 0) { const t = b; b = d; d = t; }
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    pos.push(a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2]);
  }
  for (let i = 0; i < nx; i++) {
    const x0 = xa + (xb - xa) * i / nx, x1 = xa + (xb - xa) * (i + 1) / nx;
    q(F(x0, za), F(x1, za), F(x1, zb), F(x0, zb), [0, -1, 0]);
    q(B(x0, za), B(x1, za), B(x1, zb), B(x0, zb), [0, 1, 0]);
    q(F(x0, zb), F(x1, zb), B(x1, zb), B(x0, zb), [0, 0, 1]);
    q(F(x0, za), F(x1, za), B(x1, za), B(x0, za), [0, 0, -1]);
  }
  q(F(xa, za), F(xa, zb), B(xa, zb), B(xa, za), [-1, 0, 0]);
  q(F(xb, za), F(xb, zb), B(xb, zb), B(xb, za), [1, 0, 0]);
  return _amBuild(pos, col, false);
}

function _amMerge(list) {
  let n = 0;
  list.forEach(g => { n += g.attributes.position.count; });
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3);
  let o = 0;
  list.forEach(g => {
    P.set(g.attributes.position.array, o); N.set(g.attributes.normal.array, o); C.set(g.attributes.color.array, o);
    o += g.attributes.position.count * 3;
  });
  const r = new T.BufferGeometry();
  r.setAttribute('position', new T.BufferAttribute(P, 3));
  r.setAttribute('normal', new T.BufferAttribute(N, 3));
  r.setAttribute('color', new T.BufferAttribute(C, 3));
  return r;
}

// junta as peças e põe o eixo da arma em y = -0.07
function _amArma(list) {
  const g = _amMerge(list);
  g.translate(0, _amY0, 0);
  return g;
}

// espinho cônico radial (porrete): ângulo th no plano XY, raio rb, altura z
function _amEspinho(th, rb, z, len, col) {
  const g = new T.CylinderGeometry(0, 0.012, len, 5, 1, true);
  g.translate(0, len / 2, 0);
  g.rotateZ(th - Math.PI / 2);
  g.translate(Math.cos(th) * rb, Math.sin(th) * rb, z);
  return _amFromGeo(g, col);
}

// ---------------------------------------------------------------------------
// Armas
// ---------------------------------------------------------------------------
function _amXiphos() {
  const K = _amK, p = [];
  p.push(_amEsf(0.03, K.bronze, { sx: 0.8, sy: 1.0, sz: 0.9, z: -0.085 }, 8, 6));        // pomo
  p.push(_amCil(0.016, 0.016, -0.07, 0.075, 8, _amVeio(K.couro, 0.12, 120)));            // empunhadura
  p.push(_amBox(0.026, 0.115, 0.022, K.bronze, { z: 0.085 }));                           // guarda em cruz
  p.push(_amEsf(0.016, K.bronzeC, { y: 0.058, z: 0.085, sx: 0.9 }, 6, 5));
  p.push(_amEsf(0.016, K.bronzeC, { y: -0.058, z: 0.085, sx: 0.9 }, 6, 5));
  const L = (z, w, t) => ({ z: z, w: w, t: t });
  p.push(_amLoft([L(0.095, 0.016, 0.007), L(0.15, 0.022, 0.0075), L(0.26, 0.036, 0.0075), L(0.37, 0.044, 0.007),
    L(0.50, 0.037, 0.006), L(0.62, 0.022, 0.0045), L(0.74, 0.0, 0.0)], K.aco, { edge: K.acoB }));
  return _amArma(p);
}

function _amGladius() {
  const K = _amK, p = [];
  p.push(_amEsf(0.03, K.madE, null, 9, 7)); p[0].translate(0, 0, -0.075);               // pomo esférico
  for (let i = 0; i < 4; i++) p.push(_amCil(0.0185, 0.0185, -0.05 + i * 0.03, -0.03 + i * 0.03, 8, i % 2 ? K.mad : K.madE)); // cabo com gomos
  p.push(_amCil(0.044, 0.044, 0.08, 0.1, 12, K.mad, { sx: 0.7, sy: 1.0 }));              // guarda redonda de madeira
  p.push(_amCil(0.046, 0.046, 0.1, 0.103, 12, K.bronze, { sx: 0.72, sy: 1.0 }));
  const L = (z, w, t) => ({ z: z, w: w, t: t });
  p.push(_amLoft([L(0.103, 0.022, 0.007), L(0.3, 0.0245, 0.0072), L(0.5, 0.026, 0.007), L(0.56, 0.0255, 0.0068),
    L(0.705, 0.0, 0.0)], K.aco, { edge: K.acoB }));
  return _amArma(p);
}

function _amPorrete() {
  const K = _amK, p = [];
  const r = z => z < 0.05 ? 0.02 : (z < 0.25 ? 0.02 + (z - 0.05) * 0.03 : (z < 0.6 ? 0.026 + (z - 0.25) * 0.09 : 0.058 + Math.min(0.01, (z - 0.6) * 0.07)));
  p.push(_amTornoZ([[0, -0.1], [0.03, -0.1], [0.032, -0.08], [0.021, -0.06], [0.02, 0.05], [0.026, 0.25], [0.040, 0.45],
    [0.058, 0.62], [0.066, 0.76], [0.06, 0.85], [0.0, 0.865]], 10, _amVeio(K.mad, 0.14, 38)));
  p.push(_amCil(0.0215, 0.0215, -0.06, 0.1, 8, _amVeio(K.couro, 0.15, 90)));              // fita de couro
  // nós de madeira
  [[0.0, 0.40, 0.04], [0.5, 0.52, 0.05], [3.6, 0.68, 0.062], [2.1, 0.78, 0.064]].forEach(a =>
    p.push(_amEsf(0.022, K.madE, { x: Math.cos(a[0]) * a[2], y: Math.sin(a[0]) * a[2], z: a[1], sz: 0.8 }, 6, 5)));
  // aros de ferro e cravos
  p.push(_amCil(0.055, 0.058, 0.56, 0.585, 10, K.ferro));
  p.push(_amCil(0.067, 0.064, 0.80, 0.825, 10, K.ferro));
  [[0.60, 6, 0], [0.70, 6, 0.52], [0.775, 6, 0.0]].forEach(row => {
    for (let k = 0; k < row[1]; k++) {
      const th = row[2] + k / row[1] * 2 * Math.PI;
      p.push(_amEspinho(th, r(row[0]) - 0.004, row[0], 0.05, K.acoEB));
    }
  });
  p.push(_amCil(0.016, 0.0, 0.855, 0.92, 6, K.acoEB));                                   // espigão no topo
  return _amArma(p);
}

function _amMachado() {
  const K = _amK, p = [];
  p.push(_amCil(0.019, 0.017, -0.1, 0.86, 8, _amVeio(K.mad, 0.14, 38)));                  // cabo
  p.push(_amCil(0.0215, 0.0215, -0.06, 0.1, 8, _amVeio(K.couro, 0.15, 90)));
  p.push(_amEsf(0.026, K.madE, { z: -0.1, sz: 0.7 }, 7, 5));
  const s = new T.Shape();
  s.moveTo(0.62, -0.02); s.lineTo(0.575, 0.10); s.lineTo(0.52, 0.185);
  s.quadraticCurveTo(0.70, 0.32, 0.92, 0.185);                                            // gume em arco
  s.lineTo(0.805, 0.10); s.lineTo(0.78, -0.02); s.lineTo(0.62, -0.02);
  p.push(_amExt(s, 0.012, 0.004, (x, y, z) => y > 0.13 ? K.acoB : (y > 0.06 ? K.aco : K.acoEB)));
  p.push(_amBox(0.04, 0.052, 0.17, K.acoEB, { z: 0.70 }));                                // soquete
  p.push(_amCil(0.022, 0.022, 0.81, 0.85, 8, K.bronze));
  p.push(_amCil(0.019, 0.0, 0.85, 0.94, 6, K.acoEB));
  return _amArma(p);
}

function _amBipene() {
  const K = _amK, p = [];
  p.push(_amCil(0.021, 0.018, -0.14, 1.14, 8, _amVeio(K.mad, 0.14, 38)));
  p.push(_amCil(0.0235, 0.0235, -0.06, 0.2, 8, _amVeio(K.couro, 0.15, 90)));
  p.push(_amEsf(0.03, K.bronze, { z: -0.14, sz: 0.7 }, 7, 5));
  [1, -1].forEach(m => {
    const s = new T.Shape();
    s.moveTo(0.86, -0.02 * m); s.lineTo(0.80, 0.12 * m); s.lineTo(0.70, 0.25 * m);
    s.quadraticCurveTo(0.95, 0.44 * m, 1.22, 0.25 * m);
    s.lineTo(1.09, 0.12 * m); s.lineTo(1.04, -0.02 * m); s.lineTo(0.86, -0.02 * m);
    p.push(_amExt(s, 0.014, 0.005, (x, y, z) => Math.abs(y) > 0.19 ? K.acoB : (Math.abs(y) > 0.09 ? K.aco : K.acoEB)));
  });
  p.push(_amBox(0.05, 0.07, 0.22, K.acoEB, { z: 0.96 }));                                 // cubo central
  p.push(_amCil(0.026, 0.026, 0.84, 0.88, 8, K.bronze));
  p.push(_amCil(0.026, 0.026, 1.04, 1.08, 8, K.bronze));
  p.push(_amCil(0.022, 0.0, 1.13, 1.28, 6, K.acoEB));
  return _amArma(p);
}

function _amLanca() {
  const K = _amK, p = [];
  p.push(_amCil(0.0155, 0.0155, -0.5, 1.58, 8, _amVeio(K.mad, 0.12, 30)));                // cabo ~2 m
  p.push(_amCil(0.0185, 0.0185, -0.08, 0.1, 8, _amVeio(K.couro, 0.15, 90)));
  p.push(_amCil(0.0185, 0.0185, -0.05, -0.045, 8, K.bronze));
  // sauroter (contrapeso)
  p.push(_amCil(0.022, 0.022, -0.62, -0.5, 8, K.bronze));
  p.push(_amCil(0.022, 0.0, -0.78, -0.62, 4, K.bronzeE));
  p.push(_amCil(0.026, 0.026, -0.545, -0.525, 8, K.bronzeC));
  // ponta de folha de bronze
  p.push(_amCil(0.022, 0.022, 1.50, 1.64, 8, K.bronze));
  p.push(_amCil(0.026, 0.026, 1.495, 1.515, 8, K.bronzeC));
  const L = (z, w, t) => ({ z: z, w: w, t: t });
  p.push(_amLoft([L(1.62, 0.02, 0.016), L(1.70, 0.044, 0.012), L(1.78, 0.048, 0.010), L(1.90, 0.030, 0.007), L(2.04, 0, 0)],
    K.bronzeC, { edge: K.bronze }));
  return _amArma(p);
}

function _amDente(y, zb, zt, p) {
  const K = _amK;
  const L = (z, w, t, c) => ({ z: z, w: w, t: t, y: y, c: c });
  p.push(_amLoft([L(zb, 0.0105, 0.0105), L(zt - 0.15, 0.0105, 0.0105)], K.acoE, { edge: K.acoEB }));
  p.push(_amLoft([L(zt - 0.15, 0.0105, 0.0105, K.acoE), L(zt - 0.13, 0.0105, 0.0105, K.acoM), L(zt - 0.122, 0.036, 0.013, K.acoM),
    L(zt - 0.06, 0.022, 0.011, K.aco), L(zt, 0.0, 0.0, K.acoB)], K.aco, { edge: K.acoB, capIni: false }));
  p.push(_amCil(0.0135, 0.0135, zb, zb + 0.03, 8, K.ouro, { y: y }));                      // colar dourado
  p.push(_amEsf(0.011, K.ouro, { y: y, z: zt - 0.135 }, 6, 4));
}

function _amTridente() {
  const K = _amK, p = [];
  p.push(_amCil(0.0155, 0.0155, -0.47, 1.36, 8, K.acoE));                                 // cabo longo
  p.push(_amCil(0.019, 0.019, -0.08, 0.1, 8, _amVeio(K.couro, 0.15, 90)));
  [-0.12, 0.2, 0.55, 0.95, 1.25].forEach(z => p.push(_amCil(0.0205, 0.0205, z, z + 0.022, 8, K.ouro)));
  p.push(_amCil(0.022, 0.0, -0.62, -0.46, 6, K.ouro));                                    // ponteira
  p.push(_amCil(0.0235, 0.0235, -0.47, -0.45, 8, K.ouro));
  // cubo e travessa
  p.push(_amCil(0.027, 0.027, 1.33, 1.42, 8, K.ouro));
  p.push(_amBox(0.026, 0.285, 0.026, K.acoE, { z: 1.405 }));
  p.push(_amEsf(0.02, K.ouro, { y: 0.147, z: 1.405 }, 6, 5));
  p.push(_amEsf(0.02, K.ouro, { y: -0.147, z: 1.405 }, 6, 5));
  p.push(_amEsf(0.022, K.ouro, { z: 1.425 }, 6, 5));
  // três dentes paralelos (o do meio mais longo), cada um com farpa
  _amDente(-0.115, 1.40, 1.80, p);
  _amDente(0.115, 1.40, 1.80, p);
  _amDente(0.0, 1.40, 2.0, p);
  return _amArma(p);
}

function _amMartelo() {
  const K = _amK, p = [];
  p.push(_amCil(0.02, 0.018, -0.1, 0.78, 8, _amVeio(K.mad, 0.14, 38)));
  p.push(_amCil(0.0225, 0.0225, -0.06, 0.1, 8, _amVeio(K.couro, 0.15, 90)));
  p.push(_amEsf(0.026, K.ferro, { z: -0.1, sz: 0.7 }, 7, 5));
  p.push(_amBox(0.075, 0.1, 0.095, K.acoEB, { z: 0.76 }));                                // cubo da cabeça
  // face de impacto (+Y), levemente mais larga
  p.push(_amBox(0.092, 0.07, 0.11, K.aco, { y: 0.085, z: 0.76 }));
  p.push(_amBox(0.1, 0.012, 0.118, K.acoM, { y: 0.125, z: 0.76 }));
  // bico (-Y)
  const bico = new T.CylinderGeometry(0.006, 0.04, 0.13, 4, 1, true);
  bico.rotateY(Math.PI / 4); bico.rotateX(Math.PI); bico.translate(0, -0.105, 0.76);
  p.push(_amFromGeo(bico, K.acoEB));
  p.push(_amCil(0.034, 0.034, 0.835, 0.86, 8, K.bronzeE));
  p.push(_amCil(0.026, 0.0, 0.84, 0.93, 6, K.acoEB));                                      // espigão superior
  return _amArma(p);
}

const ARMAS_ATENA = {
  xiphos:   { geo: _amXiphos(),   ponta: 0.74, ferir: 0.12, golpe: 'corte',      peso: 0.8, alcance: 0.74, maos: 1, nomeTela: 'Xiphos' },
  gladius:  { geo: _amGladius(),  ponta: 0.705, ferir: 0.12, golpe: 'perfuracao', peso: 0.85, alcance: 0.705, maos: 1, nomeTela: 'Gladius' },
  porrete:  { geo: _amPorrete(),  ponta: 0.92, ferir: 0.5,  golpe: 'impacto',    peso: 1.3, alcance: 0.92, maos: 1, nomeTela: 'Porrete' },
  machado:  { geo: _amMachado(),  ponta: 0.94, ferir: 0.52, golpe: 'corte',      peso: 1.3, alcance: 0.94, maos: 1, nomeTela: 'Machado' },
  bipene:   { geo: _amBipene(),   ponta: 1.28, ferir: 0.7,  golpe: 'corte',      peso: 2.1, alcance: 1.28, maos: 2, nomeTela: 'Bipene (Labrys)' },
  lanca:    { geo: _amLanca(),    ponta: 2.04, ferir: 1.6,  golpe: 'perfuracao', peso: 1.2, alcance: 2.04, maos: 1, nomeTela: 'Lança (Dory)' },
  tridente: { geo: _amTridente(), ponta: 2.0, ferir: 1.4,  golpe: 'perfuracao', peso: 1.4, alcance: 2.0, maos: 1, nomeTela: 'Tridente' },
  martelo:  { geo: _amMartelo(),  ponta: 0.93, ferir: 0.68, golpe: 'impacto',    peso: 1.7, alcance: 0.93, maos: 1, nomeTela: 'Martelo de Guerra' }
};

// ---------------------------------------------------------------------------
// Escudos (centro em (0.005,-0.1,0.005); face externa para -Y)
// ---------------------------------------------------------------------------
function _amAlca(p, zx, hy) {
  // alça de braço (porpax) por trás do disco
  const K = _amK;
  p.push(_amCil(0.011, 0.011, -0.07, 0.07, 8, K.couro, { rx: 0, ry: 0 }));
  p[p.length - 1].rotateX(0);
  const bar = p[p.length - 1];
  bar.translate(0, hy, 0);
  [-0.06, 0.06].forEach(z => p.push(_amBox(0.022, hy - 0.01, 0.02, K.couro, { y: hy / 2 + 0.004, z: z })));
}

function _amHoplon() {
  const K = _amK, p = [];
  // calota de bronze
  p.push(_amTorno([[0, -0.066], [0.1, -0.063], [0.2, -0.053], [0.3, -0.039], [0.37, -0.024], [0.405, -0.01], [0.42, 0.0],
    [0.42, 0.012], [0.4, 0.014], [0.3, 0.006], [0.15, -0.004], [0, -0.008]], 28,
    (x, y, z) => (Math.hypot(x, z) > 0.34 ? K.bronzeE : K.bronze)));
  p.push(_amAnel(0.418, 0.018, K.bronzeE, { y: 0.0 }, 28, 4));                            // borda
  p.push(_amAnel(0.36, 0.007, K.ouro, { y: -0.034 }, 28, 4));
  p.push(_amAnel(0.29, 0.006, K.ouro, { y: -0.046 }, 28, 4));
  // lambda em relevo
  [[-0.062, 0.4], [0.062, -0.4]].forEach(a =>
    p.push(_amBox(0.05, 0.016, 0.27, K.verm, { ry: a[1], x: a[0], y: -0.07, z: -0.02 })));
  p.push(_amEsf(0.03, K.bronzeC, { sy: 0.5, y: -0.068, z: -0.18 }, 8, 5));
  // alça interna
  const alca = [];
  _amAlca(alca, 0, 0.1);
  alca.forEach(g => p.push(g));
  const g = _amMerge(p);
  g.translate(0.005, -0.1, 0.005);
  return g;
}

function _amScutum() {
  const K = _amK, p = [];
  const hw = 0.3, hz = 0.475, sag = 0.075;
  p.push(_amPainel(-hw, hw, -hz, hz, 0, 0.016, hw, sag, K.verm));
  // moldura dourada
  p.push(_amPainel(-hw, hw, hz - 0.034, hz, 0.004, 0.008, hw, sag, K.ouro));
  p.push(_amPainel(-hw, hw, -hz, -hz + 0.034, 0.004, 0.008, hw, sag, K.ouro));
  p.push(_amPainel(-hw, -hw + 0.034, -hz, hz, 0.004, 0.008, hw, sag, K.ouro));
  p.push(_amPainel(hw - 0.034, hw, -hz, hz, 0.004, 0.008, hw, sag, K.ouro));
  // faixas: espinha vertical + faixa horizontal
  p.push(_amPainel(-0.02, 0.02, -hz + 0.03, hz - 0.03, 0.004, 0.008, hw, sag, K.ouro));
  p.push(_amPainel(-hw + 0.03, hw - 0.03, -0.02, 0.02, 0.004, 0.008, hw, sag, K.ouro));
  // bossa metálica
  p.push(_amEsf(0.1, K.bronzeC, { sy: 0.5, y: -sag - 0.004, sx: 1.0, sz: 1.0 }, 10, 6));
  p.push(_amEsf(0.032, K.acoB, { sy: 0.6, y: -sag - 0.052 }, 6, 4));
  const alca = [];
  _amAlca(alca, 0, 0.1);
  alca.forEach(g => p.push(g));
  const g = _amMerge(p);
  g.translate(0.005, -0.1, 0.005);
  return g;
}

function _amParma() {
  const K = _amK, p = [];
  p.push(_amTorno([[0, -0.052], [0.08, -0.05], [0.16, -0.042], [0.23, -0.027], [0.265, -0.012], [0.28, 0.0],
    [0.28, 0.012], [0.24, 0.013], [0.12, 0.005], [0, -0.004]], 22,
    (x, y, z) => (Math.hypot(x, z) > 0.2 ? K.madE : K.mad)));
  p.push(_amAnel(0.278, 0.014, K.bronze, { y: 0.0 }, 22, 4));
  p.push(_amAnel(0.2, 0.006, K.bronzeC, { y: -0.034 }, 22, 4));
  p.push(_amEsf(0.06, K.bronzeC, { sy: 0.5, y: -0.05 }, 8, 5));
  p.push(_amEsf(0.02, K.ouro, { sy: 0.7, y: -0.075 }, 6, 4));
  for (let k = 0; k < 6; k++) {
    const th = k / 6 * 2 * Math.PI;
    p.push(_amEsf(0.011, K.bronzeC, { sy: 0.6, x: Math.cos(th) * 0.13, z: Math.sin(th) * 0.13, y: -0.047 }, 5, 4));
  }
  const alca = [];
  _amAlca(alca, 0, 0.1);
  alca.forEach(g => p.push(g));
  const g = _amMerge(p);
  g.translate(0.005, -0.1, 0.005);
  return g;
}

const ESCUDOS_ATENA = {
  hoplon: { geo: _amHoplon(), centro: [0.005, -0.1, 0.005], raio: 0.42,  nomeTela: 'Hoplon' },
  scutum: { geo: _amScutum(), centro: [0.005, -0.1, 0.005], raio: 0.48,  nomeTela: 'Scutum' },
  parma:  { geo: _amParma(),  centro: [0.005, -0.1, 0.005], raio: 0.28,  nomeTela: 'Parma' }
};
