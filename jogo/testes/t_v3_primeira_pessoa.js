const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 420, height: 860 }, deviceScaleFactor: 1, hasTouch: true });
  for (const f of ['three.min.js','GLTFLoader.js','BufferGeometryUtils.js']) await p.route('**/' + f, r => r.fulfill({ path: __dirname + '/serve/' + f, contentType: 'application/javascript' }));
  await p.route('**fonts.googleapis**', r => r.abort());
  const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message + ' | ' + (e.stack || '').split('\n').slice(1, 3).join(' | ')));
  await p.goto('http://localhost:8765/index.html');
  await p.waitForFunction(() => !document.querySelector('[data-modo]').disabled, null, { timeout: 60000 });
  await p.click('[data-modo="batalha"]');
  await p.click('#btnVista');
  await p.evaluate(() => { const A = window.arqueiro; for (let i = 0; i < 60 * 9; i++) A.passo(1 / 60); A.entrada.z = 1; for (let i = 0; i < 60 * 2; i++) A.passo(1 / 60); A.entrada.z = 0; for (let i = 0; i < 30; i++) A.passo(1 / 60); });
  await p.waitForTimeout(500);
  await p.screenshot({ path: __dirname + '/v3_fp_batalha.png' });
  // arrastar para olhar
  const antes = await p.evaluate(() => window.arqueiro.heroi().rumo);
  await p.mouse.move(250, 400); await p.mouse.down(); for (let i = 1; i <= 8; i++) await p.mouse.move(250 + i * 15, 400); await p.mouse.up();
  await p.evaluate(() => { for (let i = 0; i < 60; i++) window.arqueiro.passo(1 / 60); });
  const depois = await p.evaluate(() => window.arqueiro.heroi().rumo);
  // toque rápido = ataque
  await p.mouse.click(210, 380);
  const atk = await p.evaluate(() => window.arqueiro.heroi().ataqueF > 0);
  console.log('rumo antes', antes.toFixed(2), 'depois do arraste', depois.toFixed(2), '| toque atacou:', atk, '| mira visível:', await p.evaluate(() => getComputedStyle(document.querySelector('.mira')).display));
  await p.evaluate(() => window.arqueiro.iniciar('muralha'));
  await p.evaluate(() => { const A = window.arqueiro; for (let i = 0; i < 60 * 13; i++) A.passo(1 / 60); const e = A.bonecos.find(x => x.time === 'inimigo' && x.vivo()); if (e) { const c = e.pts[2]; A.atirarEm(c.x, c.y, c.z, 'normal'); } for (let i = 0; i < 40; i++) A.passo(1 / 60); });
  await p.waitForTimeout(500);
  await p.screenshot({ path: __dirname + '/v3_fp_muralha.png' });
  console.log(errs.join('\n') || 'sem erros');
  await b.close();
})();
