
// =====================================================================
//  INÍCIO: carrega os modelos prontos, monta o cenário do menu e liga tudo
// =====================================================================
// Para testes automáticos
window.arqueiro = {
  jogo, passo, iniciar: m => iniciarPartida(m), cam: { base: camBase, alvo: camAlvo }, bonecos: BONECOS, pedacos: PEDACOS, flechas: FLECHAS, marcas: MARCAS,
  heroi: () => jogador, entrada,
  tocar: (x, y) => { const info = mirarTela(x, y); disparar(info); return info; },
  atirarEm: (x, y, z, tipo) => { if (tipo) jogo.flecha = tipo; jogo.recarga = 0; disparar({ ponto: new T.Vector3(x, y, z), vel: new T.Vector3() }); },
  gerar: (tipo, x, z, time) => { const b = new Boneco(tipo, x, z, time === 'aliado' ? 0 : Math.PI, time || 'inimigo'); b.ofsX = 0; b.linhaTiro = 28; if (time === 'aliado') b.posto = b.raiz.clone(); return b; },
  ferir: (b, osso, energia, golpe) => ferir(b, osso, (osso === 'Head' ? b.pts[P.head] : b.pts[P.chest]).clone(), new T.Vector3(0, 0, -1), energia, golpe || 'corte', 'jogador'),
  explodir: (x, y, z) => explodir(new T.Vector3(x, y, z)),
  cortar: (b, nome) => cortarMembro(b, nome, 'jogador'),
  fim: motivo => fimDeJogo(motivo),
  chuva: (x, z) => chuvaDeFlechas(new T.Vector3(x, alturaCampo(x, z), z)),
  vista: sim => definirVista(sim),
  atacar: pesado => heroiAtaca(pesado), chutar: () => heroiChuta(), finalizar: () => heroiFinaliza(), recrutar: t => recrutar(t, false), ordem: o => darOrdem(o)
};

definirVista(lerVista());
gerarTerreno();
$('txtRecorde').textContent = textoRecorde();
const botoesModo = Array.from(document.querySelectorAll('[data-modo]'));
carregarModelos(f => { $('txtCarregando').textContent = 'Baixando o castelo e as armas… ' + Math.round(f * 100) + '%'; })
  .then(() => {
    montarCenario('muralha');
    $('txtCarregando').textContent = '';
    botoesModo.forEach(b => { b.disabled = false; });
    botoesModo[0].focus();
  });
for (const b of botoesFlecha) b.disabled = b.dataset.flecha !== 'normal';
quadro();
})();
</script>
