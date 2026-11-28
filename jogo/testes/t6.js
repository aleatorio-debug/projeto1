const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 420, height: 860 }, deviceScaleFactor: 1 });
  for (const f of ['three.min.js','GLTFLoader.js','BufferGeometryUtils.js']) await p.route('**/' + f, r => r.fulfill({ path: 'serve/' + f, contentType: 'application/javascript' }));
  await p.route('**fonts.googleapis**', r => r.abort());
  const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message + '\n' + e.stack));
  await p.goto('http://localhost:8765/index.html');
  await p.waitForFunction(() => !document.getElementById('btnComecar').disabled, null, { timeout: 60000 });
  await p.click('#btnComecar');
  const shots = [];
  for (let bloco = 0; bloco < 6; bloco++) {
    const r = await p.evaluate((bloco) => {
      const A = window.arqueiro, J = A.jogo;
      let tTiro = 0, tmax = 0, ttot = 0, n = 0;
      const log = [];
      for (let f = 0; f < 60 * 25; f++) {
        // robô: atira no inimigo vivo mais próximo da barricada, mirando no peito com antecedência
        tTiro -= 1 / 60;
        if (tTiro <= 0 && J.estado === 'jogando') {
          let alvo = null, md = 1e9;
          for (const e of A.bonecos) if (e.time === 'inimigo' && e.vivo() && e.estado !== 'caido') { const d = e.raiz.z; if (d < md) { md = d; alvo = e; } }
          if (alvo) {
            const usar = J.explosiva > 0 && Math.random() < 0.08 ? 'explosiva' : (J.tripla > 0 && Math.random() < 0.15 ? 'tripla' : 'normal');
            const c = alvo.pts[Math.random() < 0.3 ? 9 : 2];
            J.flecha = usar; J.recarga = 0;
            A.atirarEm(c.x + alvo.velVec.x * 0.7, c.y, c.z + alvo.velVec.z * 0.7, usar);
          }
          if (J.chuva >= 8 && alvo) A.chuva(alvo.raiz.x, alvo.raiz.z), J.chuva = 0;
          tTiro = 0.55;
        }
        const t0 = performance.now();
        A.passo(1 / 60);
        const dt = performance.now() - t0; ttot += dt; n++; if (dt > tmax) tmax = dt;
        if (J.estado === 'fim') break;
      }
      const vivos = A.bonecos.filter(e => e.time === 'inimigo' && e.vivo()).length;
      const mortos = A.bonecos.filter(e => !e.vivo()).length;
      const aliados = A.bonecos.filter(e => e.time === 'aliado' && e.vivo()).length;
      const nan = A.bonecos.some(e => e.pts.some(v => !isFinite(v.x) || !isFinite(v.y)));
      return `t=${(bloco + 1) * 25}s onda=${J.onda} fase=${J.fase} estado=${J.estado} pontos=${J.pontos} abates=${J.abates} portao=${J.portao} vidaJog=${A.bonecos.find(e=>e.time==='jogador')?.vida} inimigosVivos=${vivos} corpos=${mortos} aliados=${aliados} pedacos=${A.pedacos.length} bonecos=${A.bonecos.length} | passo medio ${(ttot / n).toFixed(2)}ms max ${tmax.toFixed(1)}ms nan=${nan}`;
    }, bloco);
    console.log(r);
    await p.waitForTimeout(300);
    await p.screenshot({ path: `g_batalha${bloco}.png` });
    if (r.includes('estado=fim')) break;
  }
  console.log(errs.slice(0, 5).join('\n'));
  await b.close();
})();
