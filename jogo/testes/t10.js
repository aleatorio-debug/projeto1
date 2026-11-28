const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 400, height: 820 }, deviceScaleFactor: 1 });
  for (const f of ['three.min.js','GLTFLoader.js','BufferGeometryUtils.js']) await p.route('**/' + f, r => r.fulfill({ path: 'serve/' + f, contentType: 'application/javascript' }));
  await p.route('**fonts.googleapis**', r => r.abort());
  const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await p.goto('http://localhost:8765/index.html');
  await p.waitForFunction(() => !document.getElementById('btnComecar').disabled, null, { timeout: 60000 });
  await p.click('#btnComecar');
  await p.evaluate(() => { const A = window.arqueiro; for (let f = 0; f < 60 * 3; f++) A.passo(1 / 60); A.jogo.pontos = 4321; A.jogo.abates = 17; A.fim('barricada'); for (let f = 0; f < 60 * 3; f++) A.passo(1 / 60); });
  await p.waitForTimeout(400);
  await p.screenshot({ path: 'g_fim.png' });
  await p.click('#btnDeNovo');
  await p.evaluate(() => { const A = window.arqueiro; for (let f = 0; f < 60 * 2; f++) A.passo(1 / 60); });
  console.log('depois de jogar de novo:', await p.evaluate(() => JSON.stringify({ e: window.arqueiro.jogo.estado, p: window.arqueiro.jogo.pontos, bonecos: window.arqueiro.bonecos.length, rec: window.arqueiro.jogo.recorde })), errs.join(' | '));
  await b.close();
})();
