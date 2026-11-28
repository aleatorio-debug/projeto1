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
  const r = await p.evaluate(() => {
    const A = window.arqueiro, out = [];
    A.jogo.fase = 'testes'; // sem ondas automáticas
    const alvos = [];
    for (let i = 0; i < 5; i++) { const e = A.gerar('soldado', -4 + i * 2, 22); e.acao = 'parado'; alvos.push(e); }
    for (let i = 0; i < 30; i++) A.passo(1/60);
    // atira em várias partes
    let tiros = 0;
    for (let rodada = 0; rodada < 12; rodada++) {
      for (const e of alvos) {
        const partes = ['head', 'elbowL', 'kneeR', 'chest', 'wristR', 'ankleL'];
        const nome = partes[(rodada + alvos.indexOf(e)) % partes.length];
        if (e.fora[ { head: 9, elbowL: 16, kneeR: 11, chest: 2, wristR: 19, ankleL: 12 }[nome] ]) continue;
        const pt = e.pts[{ head: 9, elbowL: 16, kneeR: 11, chest: 2, wristR: 19, ankleL: 12 }[nome]];
        A.atirarEm(pt.x, pt.y, pt.z, 'normal'); tiros++;
        for (let i = 0; i < 6; i++) A.passo(1/60);
      }
    }
    for (let i = 0; i < 120; i++) A.passo(1/60);
    out.push('tiros ' + tiros + ' abates ' + A.jogo.abates + ' pontos ' + A.jogo.pontos + ' pedacos ' + A.pedacos.length);
    out.push(alvos.map(e => e.estado + '/' + e.vida.toFixed(1) + '/cortes:' + (19 - e.anexado.size)).join('  '));
    const presas = A.flechas.filter(f => f.ativa && f.estado === 1).length, chao = A.flechas.filter(f => f.ativa && f.estado === 2).length;
    out.push('flechas cravadas em corpos ' + presas + ' no chão ' + chao);
    return out;
  });
  console.log(r.join('\n'));
  await p.waitForTimeout(500);
  await p.screenshot({ path: 'g_tiros.png' });
  console.log(errs.slice(0, 5).join('\n'));
  await b.close();
})();
