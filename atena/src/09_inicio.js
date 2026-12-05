
// =====================================================================
//  INÍCIO: carrega os modelos prontos, monta o cenário do menu e liga tudo
// =====================================================================
// Para testes automáticos
window.arqueiro = {
  jogo, passo, iniciar: m => iniciarPartida(m), cam: { base: camBase, alvo: camAlvo }, bonecos: BONECOS, pedacos: PEDACOS, flechas: FLECHAS, marcas: MARCAS,
  heroi: () => jogador, entrada, rede,
  tocar: (x, y) => { const info = mirarTela(x, y); disparar(info); return info; },
  atirarEm: (x, y, z, tipo) => { if (tipo) jogo.flecha = tipo; jogo.recarga = 0; disparar({ ponto: new T.Vector3(x, y, z), vel: new T.Vector3() }); },
  gerar: (tipo, x, z, time) => { const b = new Boneco(tipo, x, z, time === 'aliado' ? 0 : Math.PI, time || 'inimigo'); b.ofsX = 0; b.linhaTiro = 28; if (time === 'aliado') b.posto = b.raiz.clone(); return b; },
  ferir: (b, osso, energia, golpe) => ferir(b, osso, (osso === 'Head' ? b.pts[P.head] : b.pts[P.chest]).clone(), new T.Vector3(0, 0, -1), energia, golpe || 'corte', 'jogador'),
  explodir: (x, y, z) => explodir(new T.Vector3(x, y, z)),
  cortar: (b, nome) => cortarMembro(b, nome, 'jogador'),
  fim: motivo => fimDeJogo(motivo),
  chuva: (x, z) => chuvaDeFlechas(new T.Vector3(x, alturaCampo(x, z), z)),
  vista: sim => definirVista(sim),
  atacar: pesado => heroiAtaca(pesado), chutar: () => heroiChuta(), finalizar: () => heroiFinaliza(), recrutar: t => recrutar(t, false), ordem: o => darOrdem(o), pocas: POCAS, arena: ARENA, gerarNaArena: () => gerarNaArena()
};

definirVista(false);
gerarTerreno();
$('txtRecorde').textContent = textoRecorde();
const botoesModo = Array.from(document.querySelectorAll('[data-modo],[data-atena]'));
// Libera os botões mesmo se algum modelo falhar: o jogo roda com cenário mais simples
function liberarInicio(aviso) {
  $('txtCarregando').textContent = aviso || '';
  botoesModo.forEach(b => { b.disabled = false; });
  if (window.__jogoPronto) window.__jogoPronto();
  try { botoesModo[0].focus(); } catch (e) { /* sem foco */ }
}
let limiteCarga = setTimeout(() => liberarInicio('A arena demorou para baixar: dá para jogar com o cenário simples.'), 45000);
carregarModelos(f => { $('txtCarregando').textContent = 'Preparando a arena… ' + Math.round(f * 100) + '%'; })
  .then(() => {
    if (limiteCarga === null) return;
    clearTimeout(limiteCarga); limiteCarga = null;
    try { ARENA.ativa = true; montarCenario('batalha'); liberarInicio(''); }
    catch (e) { console.error(e); liberarInicio('Parte do cenário não carregou, mas dá para jogar.'); }
  })
  .catch(e => { console.error(e); clearTimeout(limiteCarga); limiteCarga = null; liberarInicio('Parte do cenário não carregou, mas dá para jogar.'); });
for (const b of botoesFlecha) b.disabled = b.dataset.flecha !== 'normal';
quadro();
})();
</script>
