const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 900, height: 560 }, deviceScaleFactor: 1 });
  for (const f of ['three.min.js','GLTFLoader.js','BufferGeometryUtils.js']) await p.route('**/' + f, r => r.fulfill({ path: 'serve/' + f, contentType: 'application/javascript' }));
  await p.route('**fonts.googleapis**', r => r.abort());
  const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message + '\n' + e.stack));
  await p.goto('http://localhost:8765/index.html');
  await p.waitForFunction(() => !document.getElementById('btnComecar').disabled, null, { timeout: 60000 });
  await p.click('#btnComecar');
  await p.evaluate(() => {
    const A = window.arqueiro;
    A.jogo.fase = 'testes';
    for (const b of A.bonecos.slice()) if (b.time !== 'jogador') b.remover();
    const tipos = ['bruto', 'soldado', 'escudeiro', 'arqueiro', 'aliado'];
    window.__a = tipos.map((t, i) => { const e = A.gerar(t, -4 + i * 2, 20); e.congelado = true; e.acao = t === 'arqueiro' ? 'mirar' : 'parado'; e.inclMira = 0.15; e.puxada = 1; e.velAlvo = 0; e.carencia = 99; return e; });
    for (let i = 0; i < 60; i++) A.passo(1/60);
    A.cam.base.set(0.5, 1.9, 14.3); A.cam.alvo.set(0, 1.0, 20);
  });
  await p.waitForTimeout(300);
  await p.screenshot({ path: 'g_tipos.png' });
  await p.evaluate(() => {
    const A = window.arqueiro, a = window.__a;
    A.cortar(a[0], 'LeftArm'); A.cortar(a[1], 'Head'); A.cortar(a[2], 'RightUpLeg'); A.cortar(a[3], 'LeftForeArm'); A.cortar(a[4], 'RightLeg');
    for (let i = 0; i < 40; i++) A.passo(1/60);
  });
  await p.waitForTimeout(300);
  await p.screenshot({ path: 'g_cortes.png' });
  await p.evaluate(() => { const A = window.arqueiro; for (let i = 0; i < 120; i++) A.passo(1/60); });
  await p.waitForTimeout(300);
  await p.screenshot({ path: 'g_cortes2.png' });
  console.log(await p.evaluate(() => window.__a.map(e => e.tipo + ':' + e.estado).join(' ') + ' pedacos ' + window.arqueiro.pedacos.length));
  console.log(errs.slice(0, 5).join('\n'));
  await b.close();
})();
