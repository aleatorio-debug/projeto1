// Partidas longas com robô nos dois modos. Uso: node v2c.js  (servidor em http://localhost:8765)
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 420, height: 860 }, deviceScaleFactor: 1 });
  for (const f of ['three.min.js', 'GLTFLoader.js', 'BufferGeometryUtils.js']) await p.route('**/' + f, r => r.fulfill({ path: __dirname + '/serve/' + f, contentType: 'application/javascript' }));
  await p.route('**fonts.googleapis**', r => r.abort());
  const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message + ' | ' + (e.stack || '').split('\n').slice(1, 3).join(' | ')));
  await p.goto('http://localhost:8765/index.html');
  await p.waitForFunction(() => !document.querySelector('[data-modo]').disabled, null, { timeout: 60000 });
  for (const modo of (process.argv[2] ? [process.argv[2]] : ['muralha', 'batalha'])) {
    await p.evaluate(m => window.arqueiro.iniciar(m), modo);
    for (let bloco = 0; bloco < 5; bloco++) {
      const r = await p.evaluate(([modo, bloco]) => {
        const A = window.arqueiro, J = A.jogo;
        let tAcao = 0, tmax = 0, ttot = 0, n = 0, recr = 0;
        const tipos = ['soldado', 'lanceiro', 'escudeiro', 'arqueiro', 'bruto'];
        for (let f = 0; f < 60 * 30; f++) {
          tAcao -= 1 / 60;
          if (J.estado === 'jogando' && tAcao <= 0) {
            if (modo === 'muralha') {
              let alvo = null, md = 1e9;
              for (const e of A.bonecos) if (e.time === 'inimigo' && e.vivo() && !e.naoLevanta && e.estado !== 'caido') { if (e.raiz.z < md) { md = e.raiz.z; alvo = e; } }
              if (alvo) { const c = alvo.pts[Math.random() < 0.3 ? 9 : 2]; const usar = J.explosiva > 0 && Math.random() < 0.08 ? 'explosiva' : (J.tripla > 0 && Math.random() < 0.15 ? 'tripla' : 'normal'); A.atirarEm(c.x + alvo.velVec.x * 0.7, c.y, c.z + alvo.velVec.z * 0.7, usar); }
              if (J.chuva >= 8 && alvo) { A.chuva(alvo.raiz.x, alvo.raiz.z); J.chuva = 0; }
              tAcao = 0.55;
            } else {
              const h = A.heroi();
              let alvo = null, md = 1e9;
              for (const e of A.bonecos) if (e.time === 'inimigo' && e.vivo() && !e.afundando) { const d = e.raiz.distanceTo(h.raiz); if (d < md) { md = d; alvo = e; } }
              if (alvo && md > 1.6 && md < 6) { const dx = alvo.raiz.x - h.raiz.x, dz = alvo.raiz.z - h.raiz.z, L = Math.hypot(dx, dz); A.entrada.x = dx / L; A.entrada.z = dz / L; }
              else { A.entrada.x = 0; A.entrada.z = 0; }
              if (alvo && md < 2.4) { if (Math.random() < 0.15) A.chutar(); else A.atacar(Math.random() < 0.3); }
              A.finalizar();
              const t = tipos[recr % tipos.length];
              if (J.ouro > 60) { if (A.recrutar(t)) recr++; else recr++; }
              if (f % (60 * 12) === 0) A.ordem(['seguir', 'atacar', 'segurar', 'seguir'][(bloco + f) % 4]);
              tAcao = 0.25;
            }
          }
          const t0 = performance.now();
          A.passo(1 / 60);
          const dt = performance.now() - t0; ttot += dt; n++; if (dt > tmax) tmax = dt;
          if (J.estado === 'fim') break;
        }
        const h = A.heroi();
        const nan = A.bonecos.some(e => e.pts.some(v => !isFinite(v.x) || !isFinite(v.y))) || A.pedacos.some(pd => pd.pts.some(v => !isFinite(v.y)));
        const aliados = A.bonecos.filter(e => e.time === 'aliado' && e.vivo() && !e.naoLevanta).map(e => e.tipo[0]).join('');
        const feridos = A.bonecos.filter(e => e.vivo() && e.efeitos.size).map(e => [...e.efeitos][0]).slice(0, 4).join(', ');
        return `${modo} t=${(bloco + 1) * 30}s onda=${J.onda} estado=${J.estado} pontos=${J.pontos} abates=${J.abates} ` +
          (modo === 'muralha' ? `portao=${J.portao} vidaArqueiro=${h ? h.vida.toFixed(1) : '-'}` : `ouro=${Math.floor(J.ouro)} vidaHeroi=${h ? h.vida.toFixed(1) : '-'} efeitosHeroi=[${h ? [...h.efeitos].join(', ') : ''}] aliados=${aliados}`) +
          ` bonecos=${A.bonecos.length} pedacos=${A.pedacos.length} marcas=${A.marcas.length} feridosVivos=[${feridos}] passo_medio=${(ttot / n).toFixed(2)}ms passo_max=${tmax.toFixed(1)}ms nan=${nan}`;
      }, [modo, bloco]);
      console.log(r);
      if (r.includes('estado=fim')) break;
    }
    await p.waitForTimeout(400);
    await p.screenshot({ path: __dirname + '/v2c_' + modo + '.png' });
  }
  console.log(errs.length ? errs.slice(0, 8).join('\n') : 'sem erros de página');
  await b.close();
})();
