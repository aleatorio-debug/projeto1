const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1000, height: 560 }, deviceScaleFactor: 1 });
  for (const f of ['three.min.js','GLTFLoader.js','BufferGeometryUtils.js']) await p.route('**/' + f, r => r.fulfill({ path: __dirname + '/serve/' + f, contentType: 'application/javascript' }));
  await p.route('**fonts.googleapis**', r => r.abort());
  const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
  await p.goto('http://localhost:8765/index.html');
  await p.waitForFunction(() => !document.querySelector('[data-modo]').disabled, null, { timeout: 60000 });
  await p.click('[data-modo="muralha"]');
  await p.evaluate(() => {
    const A = window.arqueiro; A.jogo.fase = 'testes';
    for (const b of A.bonecos.slice()) if (b.time !== 'jogador') b.remover();
    const lista = [['bruto', 'inimigo'], ['soldado', 'inimigo'], ['lanceiro', 'inimigo'], ['escudeiro', 'inimigo'], ['arqueiro', 'inimigo'], ['heroi', 'jogador'], ['bruto', 'aliado']];
    window.__a = lista.map(([t, tm], i) => { const e = A.gerar(t, -4.8 + i * 1.6, 20, tm === 'jogador' ? 'aliado' : tm); e.congelado = true; e.acao = 'parado'; e.velAlvo = 0; e.carencia = 99; e.rumo = e.rumoAlvo = Math.PI; return e; });
    for (let i = 0; i < 60; i++) A.passo(1 / 60);
    A.cam.base.set(0.3, 1.8, 15.2); A.cam.alvo.set(0, 1.0, 20);
  });
  await p.waitForTimeout(350);
  await p.screenshot({ path: __dirname + '/v2_equip.png' });
  const r = await p.evaluate(() => {
    const A = window.arqueiro, a = window.__a, out = [];
    // ferimentos de cada nível em pontos diferentes
    const R = (b, osso, e, g) => { const r = A.ferir(b, osso, e, g); out.push(b.tipo + ' ' + osso + ' e=' + e + ' → ' + (r ? (r.desviou ? 'desviou' : ['raso', 'médio', 'profundo'][r.nivel] + ' ' + r.zona + ' ' + r.efeitos.join(',')) : 'nada')); };
    R(a[1], 'Chest', 0.5, 'corte'); R(a[1], 'LeftArm', 1.0, 'corte'); R(a[1], 'RightUpLeg', 1.0, 'impacto');
    R(a[2], 'LeftForeArm', 2.6, 'corte'); R(a[2], 'Spine', 2.4, 'corte');
    R(a[3], 'Head', 1.0, 'impacto'); R(a[3], 'LeftLeg', 2.5, 'impacto');
    R(a[4], 'RightForeArm', 2.5, 'corte'); R(a[4], 'Chest', 1.0, 'perfuracao');
    for (let i = 0; i < 70; i++) A.passo(1 / 60);
    return out.join('\n') + '\nestados: ' + a.map(b => b.tipo + ':' + b.estado + (b.naoLevanta ? '(não levanta)' : '') + ' vida ' + b.vida.toFixed(1) + ' sangria ' + b.sangria.toFixed(2)).join(' | ') + '\nmarcas ' + A.marcas.length;
  });
  console.log(r);
  await p.waitForTimeout(350);
  await p.screenshot({ path: __dirname + '/v2_feridas.png' });
  console.log(errs.slice(0, 5).join('\n---\n') || 'sem erros');
  await b.close();
})();
