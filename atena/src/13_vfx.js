// ======================= 13_vfx.js — Poderes de Atena =======================
// Requer globais: T (THREE r128) e cena. Tudo em pool, ~400 particulas em 1 T.Points.
const VFX = {
  escalaPx: 0, // altura em px do canvas (0 = usa window.innerHeight)

  atualizar(dt) {
    const S = _vxS; if (!S) return;
    if (!(dt > 0)) dt = 0.016; if (dt > 0.1) dt = 0.1;
    S.t += dt;
    _vxUpPart(S, dt); _vxUpBolts(S, dt); _vxUpOndas(S, dt); _vxUpSprites(S, dt);
    _vxUpAuras(S, dt); _vxUpEgides(S, dt); _vxUpCirculos(S, dt);
    if (S.lt > 0) {
      S.lt -= dt; const k = Math.max(0, S.lt / S.ld);
      S.luz.intensity = S.lp * k * k; if (S.lt <= 0) S.luz.intensity = 0;
    }
  },

  raio(de, para, cor) {
    const S = _vxIni(); if (cor === undefined) cor = 0xbfe6ff;
    let s = null, old = S.bolts[0];
    for (const b of S.bolts) { if (!b.on) { s = b; break; } if (b.t > old.t) old = b; }
    if (!s) s = old;
    s.on = true; s.t = 0; s.dur = 0.3; s.gt = -1; s.de.copy(de); s.para.copy(para);
    s.mat.uniforms.uColor.value.setHex(cor); s.mesh.visible = true;
    _vxGenBolt(S, s);
    VFX.brilho(para, cor, 1.6); VFX.brilho(de, cor, 0.7);
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * 6.283, h = 1 + Math.random() * 3, sp = 1.5 + Math.random() * 3;
      _vxP(para.x, para.y, para.z, Math.cos(a) * sp, h * 1.5, Math.sin(a) * sp, 0.25 + Math.random() * 0.3,
        0.14, 0.02, cor, 9, 1.2, 1, 0.55);
    }
    _vxFlash(S, para, cor, 5, 0.25);
  },

  onda(centro, raio, cor) {
    const S = _vxIni(); if (cor === undefined) cor = 0xffd27a; if (!(raio > 0)) raio = 3;
    let s = null, old = S.ondas[0];
    for (const o of S.ondas) { if (!o.on) { s = o; break; } if (o.t > old.t) old = o; }
    if (!s) s = old;
    s.on = true; s.t = 0; s.dur = 0.6; s.R = raio; s.mesh.visible = true;
    s.mesh.position.set(centro.x, centro.y + 0.06, centro.z);
    s.mat.uniforms.uColor.value.setHex(cor); s.mat.uniforms.uFill.value = 0.5;
    s.mesh.scale.setScalar(0.01);
    const v = raio / 0.45;
    for (let i = 0; i < 18; i++) { // poeira
      const a = Math.random() * 6.283, r0 = raio * 0.15, sp = v * (0.35 + Math.random() * 0.5);
      _vxP(centro.x + Math.cos(a) * r0, centro.y + 0.1, centro.z + Math.sin(a) * r0,
        Math.cos(a) * sp, 0.8 + Math.random() * 1.6, Math.sin(a) * sp, 0.6 + Math.random() * 0.5,
        0.35, 0.9, cor, -0.6, 3, 0.35, 0.8);
    }
    for (let i = 0; i < 20; i++) { // faiscas
      const a = Math.random() * 6.283, sp = v * (0.5 + Math.random() * 0.5);
      _vxP(centro.x, centro.y + 0.1, centro.z, Math.cos(a) * sp, 1.5 + Math.random() * 3.5, Math.sin(a) * sp,
        0.4 + Math.random() * 0.4, 0.1, 0.02, 0xffffff, 8, 2, 1, 0.8);
    }
    VFX.brilho(centro, cor, Math.min(raio, 3) * 0.8);
    _vxFlash(S, centro, cor, 3, 0.2);
  },

  brilho(pos, cor, tamanho) {
    const S = _vxIni(); if (cor === undefined) cor = 0xffffff; if (tamanho === undefined) tamanho = 1;
    let s = null, old = S.sprs[0];
    for (const b of S.sprs) { if (!b.on) { s = b; break; } if (b.t > old.t) old = b; }
    if (!s) s = old;
    s.on = true; s.t = 0; s.dur = 0.2; s.size = tamanho;
    s.spr.position.copy(pos); s.mat.color.setHex(cor); s.spr.visible = true; s.mat.opacity = 1;
    s.spr.scale.setScalar(tamanho * 0.5);
  },

  rastro(pos, cor) {
    _vxIni(); if (cor === undefined) cor = 0xffe9a8;
    const n = Math.random() < 0.5 ? 1 : 2;
    for (let i = 0; i < n; i++) {
      _vxP(pos.x + (Math.random() - 0.5) * 0.12, pos.y + (Math.random() - 0.5) * 0.12, pos.z + (Math.random() - 0.5) * 0.12,
        (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4 + 0.2, (Math.random() - 0.5) * 0.4,
        0.3 + Math.random() * 0.1, 0.3, 0.05, cor, 0, 1, 1, 0.9);
    }
  },

  aura(posRef, cor, duracao) {
    const S = _vxIni(); if (cor === undefined) cor = 0xffd27a;
    let s = null, old = S.auras[0];
    for (const a of S.auras) { if (!a.on) { s = a; break; } if (a.t > old.t) old = a; }
    if (!s) s = old;
    const g = ++s.gen;
    s.on = true; s.stop = false; s.ref = posRef; s.t = 0; s.fade = 0; s.acc = 0; s.dur = duracao > 0 ? duracao : 1e9;
    s.col = cor; s.mat.uniforms.uColor.value.setHex(cor); s.mat.uniforms.uFill.value = 0.6; s.mesh.visible = true;
    return { parar() { if (s.gen === g) s.stop = true; } };
  },

  egide(posRef, raio, duracao) {
    const S = _vxIni(); if (!(raio > 0)) raio = 1.1;
    let s = null, old = S.egs[0];
    for (const a of S.egs) { if (!a.on) { s = a; break; } if (a.t > old.t) old = a; }
    if (!s) s = old;
    const g = ++s.gen;
    s.on = true; s.stop = false; s.ref = posRef; s.R = raio; s.t = 0; s.fade = 0; s.pulse = 0;
    s.dur = duracao > 0 ? duracao : 1e9; s.mesh.visible = true;
    return {
      parar() { if (s.gen === g) s.stop = true; },
      pulsar() {
        if (s.gen !== g || !s.on) return; s.pulse = 1;
        for (let i = 0; i < 10; i++) {
          const a = Math.random() * 6.283, y = Math.random() * 2 - 1, r = Math.sqrt(1 - y * y) * s.R;
          _vxP(s.ref.x + Math.cos(a) * r, s.ref.y + y * s.R, s.ref.z + Math.sin(a) * r,
            Math.cos(a) * 1.2, 0.5 + Math.random(), Math.sin(a) * 1.2, 0.35, 0.16, 0.02, 0xfff1c0, 2, 1.5, 1, 0.5);
        }
        _vxFlash(_vxS, s.ref, 0xffd27a, 3, 0.2);
      }
    };
  },

  circulo(centro, raio, cor, duracao) {
    const S = _vxIni(); if (!(raio > 0)) raio = 3; if (cor === undefined) cor = 0xffd27a; if (!(duracao > 0)) duracao = 1.2;
    let s = null, old = S.circs[0];
    for (const c of S.circs) { if (!c.on) { s = c; break; } if (c.t > old.t) old = c; }
    if (!s) s = old;
    s.on = true; s.t = 0; s.dur = duracao; s.R = raio; s.acc = 0;
    s.grp.position.set(centro.x, centro.y + 0.05, centro.z); s.grp.visible = true;
    s.mA.color.setHex(cor); s.mB.color.setHex(cor); s.ring.mat.uniforms.uColor.value.setHex(cor);
    s.col = cor;
    return { parar() { s.dur = Math.min(s.dur, s.t + 0.3); } };
  }
};

// ----------------------------------------------------------------------------
let _vxS = null;
const _vxC = { r: 0, g: 0, b: 0 };
function _vxEO(k) { k = 1 - Math.min(Math.max(k, 0), 1); return 1 - k * k * k; }
function _vxRgb(h) { _vxC.r = ((h >> 16) & 255) / 255; _vxC.g = ((h >> 8) & 255) / 255; _vxC.b = (h & 255) / 255; }
function _vxAdd(m) { m.transparent = true; m.depthWrite = false; m.blending = T.AdditiveBlending; return m; }

function _vxFlash(S, pos, cor, pico, dur) {
  if (S.lt > 0 && S.lp * (S.lt / S.ld) > pico) return;
  S.luz.position.copy(pos); S.luz.color.setHex(cor); S.lp = pico; S.ld = dur; S.lt = dur; S.luz.intensity = pico;
}

// ---------- particulas ----------
function _vxP(x, y, z, vx, vy, vz, life, s0, s1, cor, grav, drag, a0, brancura) {
  const S = _vxS; if (!S) return;
  const N = S.N; let i = -1;
  for (let k = 0; k < N; k++) { const j = (S.cur + k) % N; if (S.life[j] <= 0) { i = j; break; } }
  if (i < 0) i = S.cur;
  S.cur = (i + 1) % N;
  const o = i * 3, p = S.pos.array;
  p[o] = x; p[o + 1] = y; p[o + 2] = z;
  S.vel[o] = vx; S.vel[o + 1] = vy; S.vel[o + 2] = vz;
  _vxRgb(cor); const w = (brancura || 0) * Math.random();
  const c = S.col.array; c[o] = _vxC.r + (1 - _vxC.r) * w; c[o + 1] = _vxC.g + (1 - _vxC.g) * w; c[o + 2] = _vxC.b + (1 - _vxC.b) * w;
  S.life[i] = life; S.max[i] = life; S.s0[i] = s0; S.s1[i] = s1; S.grav[i] = grav; S.drag[i] = drag; S.a0[i] = a0;
  S.size.array[i] = s0; S.alpha.array[i] = 0.001;
}

function _vxUpPart(S, dt) {
  const N = S.N, p = S.pos.array, v = S.vel, sz = S.size.array, al = S.alpha.array;
  let vivos = 0;
  for (let i = 0; i < N; i++) {
    if (S.life[i] <= 0) continue;
    S.life[i] -= dt;
    if (S.life[i] <= 0) { sz[i] = 0; al[i] = 0; S.sujo = true; continue; }
    vivos++;
    const o = i * 3, k = 1 - S.life[i] / S.max[i];
    const d = Math.max(0, 1 - S.drag[i] * dt);
    v[o] *= d; v[o + 1] = v[o + 1] * d - S.grav[i] * dt; v[o + 2] *= d;
    p[o] += v[o] * dt; p[o + 1] += v[o + 1] * dt; p[o + 2] += v[o + 2] * dt;
    sz[i] = S.s0[i] + (S.s1[i] - S.s0[i]) * k;
    const f = 1 - k;
    al[i] = S.a0[i] * f * f * Math.min(1, k * 15 + 0.1);
  }
  S.pts.visible = vivos > 0 || S.sujo;
  if (S.pts.visible) { S.pos.needsUpdate = true; S.size.needsUpdate = true; S.alpha.needsUpdate = true; S.col.needsUpdate = true; }
  if (vivos === 0) S.sujo = false;
  const h = VFX.escalaPx > 0 ? VFX.escalaPx : (typeof window !== 'undefined' ? window.innerHeight * Math.min(window.devicePixelRatio || 1, 2) : 800);
  S.pm.uniforms.uPx.value = h * 0.5;
}

// ---------- raios ----------
function _vxSeg(g, n, ax, ay, az, bx, by, bz, w0, w1, k) {
  const A = g.attributes.position.array, B = g.attributes.aB.array, W = g.attributes.aW.array, K = g.attributes.aK.array;
  for (let v = 0; v < 4; v++) {
    const i = n * 4 + v, o = i * 3;
    A[o] = ax; A[o + 1] = ay; A[o + 2] = az; B[o] = bx; B[o + 1] = by; B[o + 2] = bz;
    W[i] = v < 2 ? w0 : w1; K[i] = k;
  }
}
function _vxGenBolt(S, s) {
  const g = s.g, de = s.de, pa = s.para;
  let dx = pa.x - de.x, dy = pa.y - de.y, dz = pa.z - de.z;
  const len = Math.max(Math.hypot(dx, dy, dz), 0.01); dx /= len; dy /= len; dz /= len;
  let ux, uy, uz; // u = dir x up
  if (Math.abs(dy) > 0.9) { ux = 0; uy = -dz; uz = dy; } else { ux = dz; uy = 0; uz = -dx; }
  const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
  const vx = dy * uz - dz * uy, vy = dz * ux - dx * uz, vz = dx * uy - dy * ux;
  const N = 11, P = S.tmp, wsc = 0.8 + Math.min(len, 15) * 0.03;
  for (let i = 0; i <= N; i++) {
    const f = i / N, amp = len * 0.07 * Math.pow(Math.sin(Math.PI * f), 0.6), j1 = (Math.random() - 0.5) * 2 * amp, j2 = (Math.random() - 0.5) * 2 * amp;
    P[i * 3] = de.x + (pa.x - de.x) * f + ux * j1 + vx * j2;
    P[i * 3 + 1] = de.y + (pa.y - de.y) * f + uy * j1 + vy * j2;
    P[i * 3 + 2] = de.z + (pa.z - de.z) * f + uz * j1 + vz * j2;
  }
  let n = 0;
  for (let i = 0; i < N; i++) {
    const a = i * 3, b = a + 3;
    _vxSeg(g, n++, P[a], P[a + 1], P[a + 2], P[b], P[b + 1], P[b + 2], 0.2 * wsc, 0.2 * wsc, 0);
    _vxSeg(g, n++, P[a], P[a + 1], P[a + 2], P[b], P[b + 1], P[b + 2], 0.045 * wsc, 0.045 * wsc, 1);
  }
  for (let br = 0; br < 3; br++) {
    const i = 2 + Math.floor(Math.random() * (N - 3));
    let cx = P[i * 3], cy = P[i * 3 + 1], cz = P[i * 3 + 2];
    const r1 = (Math.random() - 0.5) * 2, r2 = (Math.random() - 0.5) * 2;
    let bx = dx * 0.6 + ux * r1 + vx * r2, by = dy * 0.6 + uy * r1 + vy * r2, bz = dz * 0.6 + uz * r1 + vz * r2;
    const bl = Math.hypot(bx, by, bz) || 1, sl = len * (0.05 + Math.random() * 0.04) / bl; bx *= sl; by *= sl; bz *= sl;
    const m = 4;
    for (let j = 0; j < m; j++) {
      const q1 = (Math.random() - 0.5) * 0.6, q2 = (Math.random() - 0.5) * 0.6;
      const nx = cx + bx + (ux * q1 + vx * q2) * len * 0.05, ny = cy + by + (uy * q1 + vy * q2) * len * 0.05, nz = cz + bz + (uz * q1 + vz * q2) * len * 0.05;
      const t0 = 1 - j / m, t1 = 1 - (j + 1) / m;
      _vxSeg(g, n++, cx, cy, cz, nx, ny, nz, 0.11 * wsc * t0, 0.11 * wsc * t1, 0);
      _vxSeg(g, n++, cx, cy, cz, nx, ny, nz, 0.026 * wsc * t0, 0.026 * wsc * t1, 1);
      cx = nx; cy = ny; cz = nz;
    }
  }
  g.setDrawRange(0, n * 6);
  const at = g.attributes; at.position.needsUpdate = true; at.aB.needsUpdate = true; at.aW.needsUpdate = true; at.aK.needsUpdate = true;
}
function _vxUpBolts(S, dt) {
  for (const s of S.bolts) {
    if (!s.on) continue;
    s.t += dt;
    if (s.t >= s.dur) { s.on = false; s.mesh.visible = false; continue; }
    if (s.t - s.gt > 0.05) { s.gt = s.t; _vxGenBolt(S, s); }
    const f = 1 - s.t / s.dur;
    s.mat.uniforms.uA.value = Math.pow(f, 0.6) * (0.75 + Math.random() * 0.25);
  }
}

// ---------- ondas ----------
function _vxUpOndas(S, dt) {
  for (const s of S.ondas) {
    if (!s.on) continue;
    s.t += dt;
    if (s.t >= s.dur) { s.on = false; s.mesh.visible = false; continue; }
    const k = s.t / 0.45, e = _vxEO(k), f = 1 - Math.min(1, s.t / s.dur);
    s.mesh.scale.setScalar(Math.max(0.01, s.R * e));
    s.mat.uniforms.uW.value = 0.3 - 0.18 * e;
    s.mat.uniforms.uA.value = f * f * 1.3;
  }
}

// ---------- sprites ----------
function _vxUpSprites(S, dt) {
  for (const s of S.sprs) {
    if (!s.on) continue;
    s.t += dt;
    if (s.t >= s.dur) { s.on = false; s.spr.visible = false; continue; }
    const k = s.t / s.dur;
    s.spr.scale.setScalar(s.size * (0.5 + 1.7 * _vxEO(k)));
    s.mat.opacity = Math.pow(1 - k, 1.5);
  }
}

// ---------- aura ----------
function _vxUpAuras(S, dt) {
  for (const s of S.auras) {
    if (!s.on) continue;
    s.t += dt;
    if (s.stop || s.t >= s.dur) s.fade -= dt / 0.4; else s.fade = Math.min(1, s.fade + dt / 0.3);
    if (s.fade <= 0 && (s.stop || s.t >= s.dur)) { s.on = false; s.mesh.visible = false; continue; }
    const r = s.ref, f = Math.max(0, s.fade);
    s.mesh.position.set(r.x, r.y + 0.04, r.z);
    const rr = 0.62 * (1 + 0.06 * Math.sin(S.t * 3 + s.gen));
    s.mesh.scale.setScalar(rr);
    s.mat.uniforms.uW.value = 0.14; s.mat.uniforms.uA.value = (0.7 + 0.2 * Math.sin(S.t * 4)) * f;
    s.acc += dt * 30 * f;
    while (s.acc >= 1) {
      s.acc -= 1;
      const a = Math.random() * 6.283, rad = 0.3 + Math.random() * 0.25;
      _vxP(r.x + Math.cos(a) * rad, r.y + 0.05 + Math.random() * 0.2, r.z + Math.sin(a) * rad,
        -Math.sin(a) * 0.35, 1.4 + Math.random() * 0.8, Math.cos(a) * 0.35, 1.2 + Math.random() * 0.4,
        0.5, 0.12, s.col, 0, 0.1, 1, 0.5);
    }
  }
}

// ---------- egide ----------
function _vxUpEgides(S, dt) {
  for (const s of S.egs) {
    if (!s.on) continue;
    s.t += dt;
    const fim = s.stop || s.t >= s.dur;
    if (fim) s.fade -= dt / 0.3; else s.fade = Math.min(1, s.fade + dt / 0.25);
    if (fim && s.fade <= 0) { s.on = false; s.mesh.visible = false; continue; }
    if (s.pulse > 0) s.pulse = Math.max(0, s.pulse - dt * 3);
    const f = Math.max(0, s.fade), r = s.ref;
    s.mesh.position.set(r.x, r.y, r.z);
    s.mesh.scale.setScalar(s.R * (0.8 + 0.2 * _vxEO(f)) * (1 + s.pulse * 0.1 + 0.015 * Math.sin(S.t * 3)));
    const u = s.mat.uniforms; u.uTime.value = S.t; u.uA.value = f; u.uPulse.value = s.pulse;
  }
}

// ---------- circulo ----------
function _vxUpCirculos(S, dt) {
  for (const s of S.circs) {
    if (!s.on) continue;
    s.t += dt;
    if (s.t >= s.dur) { s.on = false; s.grp.visible = false; continue; }
    const fi = Math.min(1, s.t / 0.3), fo = Math.min(1, (s.dur - s.t) / Math.min(0.35, s.dur * 0.3));
    const a = Math.min(fi, fo), pul = 0.85 + 0.15 * Math.sin(s.t * 9);
    s.grp.scale.setScalar(s.R * (0.7 + 0.3 * _vxEO(fi)));
    s.mA.opacity = a * pul; s.mB.opacity = a * pul;
    s.mesh1.rotation.y = s.t * 0.6; s.mesh2.rotation.y = -s.t * 0.9;
    s.ring.mat.uniforms.uA.value = a * 0.9; s.ring.mat.uniforms.uW.value = 0.05;
    s.acc += dt * 14 * a;
    while (s.acc >= 1) {
      s.acc -= 1;
      const an = Math.random() * 6.283, rr = s.R * (0.55 + Math.random() * 0.4);
      _vxP(s.grp.position.x + Math.cos(an) * rr, s.grp.position.y, s.grp.position.z + Math.sin(an) * rr,
        0, 0.8 + Math.random() * 0.8, 0, 0.8, 0.14, 0.03, s.col, 0, 0.3, 0.8, 0.5);
    }
  }
}

// ---------- texturas ----------
function _vxTexGlow() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.15, 'rgba(255,255,255,0.85)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.25)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 2; i++) { // brilho em cruz
    const h = x.createLinearGradient(0, 0, 128, 0);
    h.addColorStop(0, 'rgba(255,255,255,0)'); h.addColorStop(0.5, 'rgba(255,255,255,0.7)'); h.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = h; if (i) { x.translate(64, 64); x.rotate(Math.PI / 2); x.translate(-64, -64); } x.fillRect(0, 62, 128, 4);
  }
  return new T.CanvasTexture(c);
}
function _vxTexCirculo(interno) {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d');
  x.translate(256, 256); x.strokeStyle = '#fff'; x.fillStyle = '#fff'; x.shadowColor = '#fff'; x.shadowBlur = 6;
  const ring = (r, w) => { x.lineWidth = w; x.beginPath(); x.arc(0, 0, r, 0, 6.2832); x.stroke(); };
  if (!interno) {
    ring(252, 4); ring(244, 1.5); ring(202, 2.5); ring(196, 1.2);
    // meandro grego
    const n = 40, cw = 6.2832 * 220 / n, h = 36, pts = [[0, 1], [0, 0], [1, 0], [1, 0.7], [0.3, 0.7], [0.3, 0.35], [0.65, 0.35]];
    x.lineWidth = 2.2; x.lineJoin = 'miter';
    for (let i = 0; i < n; i++) {
      x.save(); x.rotate(i / n * 6.2832); x.translate(0, -238);
      x.beginPath(); x.moveTo(-cw / 2, h);
      for (let k = 0; k < pts.length; k++) x.lineTo(-cw / 2 + pts[k][0] * cw, pts[k][1] * h);
      x.moveTo(-cw / 2, h); x.lineTo(cw / 2, h); x.stroke(); x.restore();
    }
    ring(238, 1.2);
    // runas (letras gregas)
    const L = 'ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ'; x.font = 'bold 26px serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (let i = 0; i < 24; i++) { x.save(); x.rotate(i / 24 * 6.2832); x.translate(0, -170); x.fillText(L[i], 0, 0); x.restore(); }
    ring(188, 1.5); ring(150, 3);
  } else {
    ring(140, 3); ring(132, 1.2); ring(48, 2.5); ring(30, 1.5);
    x.lineWidth = 2.5; // estrela {8/3}
    x.beginPath(); for (let i = 0; i <= 8; i++) { const a = i * 3 / 8 * 6.2832 - 1.5708; x[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 132, Math.sin(a) * 132); } x.stroke();
    x.beginPath(); for (let i = 0; i <= 8; i++) { const a = i / 8 * 6.2832 - 1.5708; x[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 132, Math.sin(a) * 132); } x.lineWidth = 1.5; x.stroke();
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.2832 - 1.5708; x.beginPath(); x.arc(Math.cos(a) * 132, Math.sin(a) * 132, 7, 0, 6.2832); x.fill(); }
    for (let i = 0; i < 48; i++) { x.save(); x.rotate(i / 48 * 6.2832); x.lineWidth = 1.5; x.beginPath(); x.moveTo(0, -140); x.lineTo(0, -(i % 2 ? 148 : 156)); x.stroke(); x.restore(); }
    x.beginPath(); x.arc(0, 0, 8, 0, 6.2832); x.fill();
  }
  const t = new T.CanvasTexture(c); t.anisotropy = 4; return t;
}

// ---------- shaders ----------
const _vxVsRing = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const _vxFsRing = 'varying vec2 vUv;uniform vec3 uColor;uniform float uA,uW,uFill;' +
  'void main(){float r=length(vUv-.5)*2.;float cut=1.-smoothstep(.96,1.,r);' +
  'float e=smoothstep(1.-uW,1.,r)*cut;float fl=r*r*cut*uFill;float a=(e+fl*.5)*uA;if(a<.003)discard;' +
  'gl_FragColor=vec4(mix(uColor,vec3(1.),e*.6),a);}';

function _vxMkRing() {
  const m = _vxAdd(new T.ShaderMaterial({
    uniforms: { uColor: { value: new T.Color(0xffd27a) }, uA: { value: 0 }, uW: { value: 0.15 }, uFill: { value: 0 } },
    vertexShader: _vxVsRing, fragmentShader: _vxFsRing, side: T.DoubleSide
  }));
  const mesh = new T.Mesh(_vxS.gPlane, m); mesh.visible = false; mesh.renderOrder = 10; mesh.frustumCulled = false;
  return { mesh, mat: m };
}

function _vxIni() {
  if (_vxS) return _vxS;
  const S = _vxS = { t: 0, lt: 0, ld: 1, lp: 0, sujo: false };
  S.grp = new T.Group(); S.grp.name = 'VFX'; cena.add(S.grp);
  S.gPlane = new T.PlaneGeometry(2, 2); S.gPlane.rotateX(-Math.PI / 2);
  S.luz = new T.PointLight(0xffffff, 0, 14, 2); S.grp.add(S.luz);

  // particulas
  const N = S.N = 400;
  S.pos = new T.BufferAttribute(new Float32Array(N * 3), 3); S.col = new T.BufferAttribute(new Float32Array(N * 3), 3);
  S.size = new T.BufferAttribute(new Float32Array(N), 1); S.alpha = new T.BufferAttribute(new Float32Array(N), 1);
  for (const a of [S.pos, S.col, S.size, S.alpha]) a.setUsage(T.DynamicDrawUsage);
  for (let i = 0; i < N; i++) S.pos.array[i * 3 + 1] = -1000;
  S.vel = new Float32Array(N * 3); S.life = new Float32Array(N); S.max = new Float32Array(N);
  S.s0 = new Float32Array(N); S.s1 = new Float32Array(N); S.grav = new Float32Array(N); S.drag = new Float32Array(N); S.a0 = new Float32Array(N);
  S.cur = 0;
  const pg = new T.BufferGeometry();
  pg.setAttribute('position', S.pos); pg.setAttribute('aColor', S.col); pg.setAttribute('aSize', S.size); pg.setAttribute('aAlpha', S.alpha);
  S.pm = _vxAdd(new T.ShaderMaterial({
    uniforms: { uPx: { value: 400 } },
    vertexShader: 'attribute vec3 aColor;attribute float aSize,aAlpha;uniform float uPx;varying vec3 vC;varying float vA;' +
      'void main(){vC=aColor;vA=aAlpha;vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;' +
      'gl_PointSize=min(aSize*uPx*projectionMatrix[1][1]/max(-mv.z,.1),96.);}',
    fragmentShader: 'varying vec3 vC;varying float vA;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;' +
      'float a=1.-d;a*=a;gl_FragColor=vec4(mix(vC,vec3(1.),a*a*.6),a*vA);}'
  }));
  S.pts = new T.Points(pg, S.pm); S.pts.frustumCulled = false; S.pts.renderOrder = 12; S.pts.visible = false; S.grp.add(S.pts);

  // raios
  S.tmp = new Float32Array(3 * 12);
  const MQ = 64, bm = {
    uniforms: { uColor: { value: new T.Color(0xbfe6ff) }, uA: { value: 1 } },
    vertexShader: 'attribute vec3 aB;attribute float aT,aS,aW,aK;varying float vS,vK;' +
      'void main(){vec3 p=mix(position,aB,aT);vec3 d=aB-position;vec3 sd=normalize(cross(d,cameraPosition-p)+vec3(1e-6));' +
      'p+=sd*aS*aW;vS=aS;vK=aK;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
    fragmentShader: 'varying float vS,vK;uniform vec3 uColor;uniform float uA;void main(){float d=abs(vS);' +
      'float glow=pow(1.-d,2.)*.45;float core=smoothstep(1.,.15,d);float a=mix(glow,core,vK);' +
      'vec3 c=mix(uColor,vec3(1.),vK*.9);gl_FragColor=vec4(c,a*uA);}'
  };
  const idx = new Uint16Array(MQ * 6), at = new Float32Array(MQ * 4), as = new Float32Array(MQ * 4);
  for (let q = 0; q < MQ; q++) {
    const b = q * 4; idx.set([b, b + 1, b + 2, b + 1, b + 3, b + 2], q * 6);
    at.set([0, 0, 1, 1], b); as.set([-1, 1, -1, 1], b);
  }
  S.bolts = [];
  for (let i = 0; i < 6; i++) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(MQ * 12), 3).setUsage(T.DynamicDrawUsage));
    g.setAttribute('aB', new T.BufferAttribute(new Float32Array(MQ * 12), 3).setUsage(T.DynamicDrawUsage));
    g.setAttribute('aT', new T.BufferAttribute(at, 1)); g.setAttribute('aS', new T.BufferAttribute(as, 1));
    g.setAttribute('aW', new T.BufferAttribute(new Float32Array(MQ * 4), 1).setUsage(T.DynamicDrawUsage));
    g.setAttribute('aK', new T.BufferAttribute(new Float32Array(MQ * 4), 1).setUsage(T.DynamicDrawUsage));
    g.setIndex(new T.BufferAttribute(idx, 1)); g.setDrawRange(0, 0);
    const mat = _vxAdd(new T.ShaderMaterial({
      uniforms: { uColor: { value: new T.Color() }, uA: { value: 1 } },
      vertexShader: bm.vertexShader, fragmentShader: bm.fragmentShader, side: T.DoubleSide
    }));
    const mesh = new T.Mesh(g, mat); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 11; S.grp.add(mesh);
    S.bolts.push({ on: false, t: 0, dur: 0.3, gt: 0, g, mat, mesh, de: new T.Vector3(), para: new T.Vector3() });
  }

  // aneis (ondas e auras)
  S.ondas = []; S.auras = [];
  for (let i = 0; i < 4; i++) { const r = _vxMkRing(); S.grp.add(r.mesh); S.ondas.push({ on: false, t: 0, dur: 1, R: 1, mesh: r.mesh, mat: r.mat }); }
  for (let i = 0; i < 6; i++) { const r = _vxMkRing(); S.grp.add(r.mesh); S.auras.push({ on: false, t: 0, gen: 0, fade: 0, acc: 0, stop: false, ref: null, col: 0xffd27a, dur: 1, mesh: r.mesh, mat: r.mat }); }

  // sprites de clarao
  S.texGlow = _vxTexGlow(); S.sprs = [];
  for (let i = 0; i < 12; i++) {
    const mat = _vxAdd(new T.SpriteMaterial({ map: S.texGlow, color: 0xffffff }));
    const spr = new T.Sprite(mat); spr.visible = false; spr.renderOrder = 13; S.grp.add(spr);
    S.sprs.push({ on: false, t: 0, dur: 0.2, size: 1, spr, mat });
  }

  // egide
  const gs = new T.SphereGeometry(1, 24, 16);
  const vsE = 'varying vec3 vN,vV;varying vec2 vUv;varying vec3 vP;void main(){vUv=uv;vP=position;vN=normalize(normalMatrix*normal);' +
    'vec4 mv=modelViewMatrix*vec4(position,1.);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}';
  const fsE = 'varying vec3 vN,vV;varying vec2 vUv;varying vec3 vP;uniform float uTime,uA,uPulse;' +
    'void main(){float f=pow(1.-abs(dot(normalize(vN),normalize(vV))),2.2);' +
    'vec2 p=vec2(vUv.x*20.,vUv.y*5.8);vec2 r=vec2(1.,1.7320508);vec2 h=r*.5;vec2 a=mod(p,r)-h;vec2 b=mod(p-h,r)-h;' +
    'vec2 g=dot(a,a)<dot(b,b)?a:b;g=abs(g);float d=max(dot(g,vec2(.5,.866)),g.x);float e=smoothstep(.42,.475,d);' +
    'e*=smoothstep(0.,.12,min(vUv.y,1.-vUv.y));' +
    'float w=.5+.5*sin(uTime*2.-vP.y*4.+vP.x*2.);' +
    'float al=.05+f*.55+e*(.3+.4*f)*(.4+.6*w)+uPulse*(.3+f*.5+e*.6);' +
    'vec3 gold=vec3(1.,.82,.48),cel=vec3(.6,.85,1.);vec3 c=mix(gold,cel,f*.7);c=mix(c,vec3(1.),e*.35+uPulse*.5);' +
    'gl_FragColor=vec4(c,al*uA);}';
  S.egs = [];
  for (let i = 0; i < 4; i++) {
    const mat = _vxAdd(new T.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uA: { value: 0 }, uPulse: { value: 0 } },
      vertexShader: vsE, fragmentShader: fsE, side: T.DoubleSide
    }));
    const mesh = new T.Mesh(gs, mat); mesh.visible = false; mesh.renderOrder = 14; mesh.frustumCulled = false; S.grp.add(mesh);
    S.egs.push({ on: false, t: 0, gen: 0, fade: 0, pulse: 0, stop: false, ref: null, R: 1, dur: 1, mesh, mat });
  }

  // circulo magico
  S.texA = _vxTexCirculo(false); S.texB = _vxTexCirculo(true); S.circs = [];
  for (let i = 0; i < 4; i++) {
    const mA = _vxAdd(new T.MeshBasicMaterial({ map: S.texA, side: T.DoubleSide, opacity: 0 }));
    const mB = _vxAdd(new T.MeshBasicMaterial({ map: S.texB, side: T.DoubleSide, opacity: 0 }));
    const grp = new T.Group(); grp.visible = false;
    const mesh1 = new T.Mesh(S.gPlane, mA), mesh2 = new T.Mesh(S.gPlane, mB), ring = _vxMkRing();
    mesh1.renderOrder = 9; mesh2.renderOrder = 9; mesh2.position.y = 0.01; ring.mesh.visible = true; ring.mesh.position.y = -0.01;
    ring.mat.uniforms.uFill.value = 0.2;
    mesh1.frustumCulled = mesh2.frustumCulled = false;
    grp.add(ring.mesh); grp.add(mesh1); grp.add(mesh2); S.grp.add(grp);
    S.circs.push({ on: false, t: 0, dur: 1, R: 1, acc: 0, col: 0xffd27a, grp, mesh1, mesh2, mA, mB, ring });
  }
  return S;
}
