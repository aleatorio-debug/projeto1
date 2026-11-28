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
    const A = window.arqueiro, J = A.jogo;
    J.fase = 'testes';
    for (const b of A.bonecos.slice()) if (b.time === 'aliado') b.remover();
    const arqs = [A.gerar('arqueiro', -3, 30), A.gerar('arqueiro', 4, 26)];
    arqs[0].linhaTiro = 27; arqs[1].linhaTiro = 22;
    const jog = A.bonecos.find(e => e.time === 'jogador');
    let tiros = 0, antes = A.flechas.filter(f => f.ativa && f.dono === 'i').length;
    const seen = new Set();
    for (let f = 0; f < 60 * 40; f++) {
      A.passo(1 / 60);
      for (const fl of A.flechas) if (fl.ativa && fl.dono === 'i' && !seen.has(fl.ordem)) { seen.add(fl.ordem); tiros++; }
      if (J.estado !== 'jogando') break;
    }
    const cravJog = A.flechas.filter(f => f.ativa && f.estado === 1 && f.corpo === jog).length;
    const naParede = A.flechas.filter(f => f.ativa && f.dono === 'i' && f.estado === 2).length;
    return `tiros inimigos ${tiros} | vida jogador ${jog.vida} | flechas no jogador ${cravJog} | no chão/muralha ${naParede} | estado ${J.estado} | arqueiros z ${arqs.map(a => a.raiz.z.toFixed(1))}`;
  });
  console.log(r);
  await p.waitForTimeout(300);
  await p.screenshot({ path: 'g_arq.png' });
  console.log(errs.slice(0, 5).join('\n'));
  await b.close();
})();
