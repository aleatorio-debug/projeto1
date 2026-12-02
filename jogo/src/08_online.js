
// =====================================================================
//  ONLINE (v5): salas com código de 4 letras, cooperativo contra a horda
//  ou duelo entre jogadores. Usa a "presença" do recurso room do claude.ai
//  (funciona para quem tem acesso à página, até só leitura):
//   - o anfitrião simula tudo e publica um retrato compacto dos corpos
//     (posição, rumo, estado, golpe, membros cortados) ~10 vezes por segundo;
//   - cada jogador simula o próprio herói e publica posição e golpes;
//   - ferimentos viram eventos curtos para o sangue sair igual em todo lugar.
// =====================================================================
const rede = {
  papel: null, modo: 'coop', codigo: '', sala: null, partes: [], nick: '', slot: 0,
  jogadores: [],            // anfitrião: { peer, nick, slot, heroi, kills, tRenascer, a, k, f, aV, kV, fV, h, p }
  ev: [], seqEv: 0, vistoEv: 0, tEnvio: 0, proxId: 1, atacante: null,
  locais: new Map(),        // jogador: netId -> boneco
  meta: null, tSemHost: 0, aSeq: 0, kSeq: 0, fSeq: 0, pesado: 0, meuNetId: -1, ultimaParte: [], tEnvioCli: 0, comecou: false
};
const ESTADOS_REDE = ['ativo', 'caido', 'levantando', 'morto'];
const TIPOS_REDE = Object.keys(TIPOS_BONECO);
const GOLPES_REDE = ['corte', 'perfuracao', 'impacto', 'explosao'];
const LISTA_CORTE = ['Head', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot'];
const MAX_PARTES = 3, CAP_PARTE = 3600;

let roomPronto = null;
function pegarRoom() {
  if (!roomPronto) {
    const c = window.claude;
    const plataforma = c && typeof c.use === 'function' ? Promise.resolve(c.use('room')).catch(() => null) : Promise.resolve(null);
    // fora do claude.ai (APK): salas por WebRTC, se o PeerJS veio junto
    roomPronto = plataforma.then(r => r || (typeof Peer === 'function' ? salaP2P() : null));
  }
  return roomPronto;
}
const telaOnline = $('telaOnline'), inNick = $('inNick'), inCodigo = $('inCodigo');
const erroRede = msg => { const e = $('txtErroRede'); e.textContent = msg || ''; e.hidden = !msg; };
function lerNick() { try { return localStorage.getItem('arqueiro-nick') || ''; } catch (e) { return ''; } }
function salvarNick(v) { try { localStorage.setItem('arqueiro-nick', v); } catch (e) { /* sem armazenamento */ } }
const limparTexto = (s, n) => String(s || '').replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁠-⁯﻿]/g, '').trim().slice(0, n);
function gerarCodigo() { const L = 'abcdefghjkmnpqrstuvwxyz23456789'; let c = ''; for (let i = 0; i < 4; i++) c += L[Math.floor(Math.random() * L.length)]; return c; }

// ---------- Telas ----------
$('btnOnline').addEventListener('click', () => {
  iniciarAudio();
  inNick.value = inNick.value || lerNick() || ('Gladiador' + Math.floor(rnd(10, 99)));
  erroRede(''); $('painelEntrada').hidden = false; $('painelSala').hidden = true;
  $('telaInicio').hidden = true; telaOnline.hidden = false;
  if (typeof Peer === 'function' && !(window.claude && window.claude.use)) $('notaSala').textContent = 'Os dois precisam estar com internet e com o app aberto. Passe o código da sala para o amigo.';
});
$('btnVoltarRede').addEventListener('click', () => { sairDaSala(); telaOnline.hidden = true; $('telaInicio').hidden = false; });
document.querySelectorAll('[data-criar]').forEach(b => b.addEventListener('click', () => criarSala(b.dataset.criar)));
$('btnEntrarSala').addEventListener('click', () => entrarSala(inCodigo.value));
inCodigo.addEventListener('keydown', e => { if (e.key === 'Enter') entrarSala(inCodigo.value); });
$('btnComecarRede').addEventListener('click', () => { if (rede.papel === 'host') comecarRede(); });
$('btnSairSala').addEventListener('click', () => { sairDaSala(); voltarAoMenu(); });

function voltarAoMenu() {
  jogo.estado = 'menu'; jogo.rede = null; jogo.pvp = false;
  document.body.classList.remove('modo-rede');
  $('telaPausa').hidden = true; $('telaFim').hidden = true; telaOnline.hidden = true; $('telaInicio').hidden = false;
  $('txtRecorde').textContent = textoRecorde();
}
async function prepararSala(codigo) {
  const botoes = [$('btnEntrarSala')].concat([...document.querySelectorAll('[data-criar]')]);
  const textoAntes = $('btnEntrarSala').textContent;
  botoes.forEach(x => { x.disabled = true; }); $('btnEntrarSala').textContent = 'Conectando…';
  try { return await prepararSala2(codigo); }
  finally { botoes.forEach(x => { x.disabled = false; }); $('btnEntrarSala').textContent = textoAntes; }
}
async function prepararSala2(codigo) {
  const room = await pegarRoom();
  if (!room) { erroRede('O online não está disponível aqui. No navegador, abra o jogo pelo claude.ai com a sua conta; no celular, use o app do jogo.'); return false; }
  rede.nick = limparTexto(inNick.value, 14) || 'Gladiador'; salvarNick(rede.nick);
  rede.codigo = codigo;
  try { rede.sala = await room.join('arq-' + codigo); }
  catch (e) { erroRede(e && e.code === 'nao_achou' ? 'Sala não encontrada. Confira o código e se quem criou ainda está na sala.' : e && e.code === 'em_uso' ? 'Esse código já está em uso. Tente criar a sala de novo.' : e && e.code === 'sem_rede' ? 'Sem conexão com o servidor de salas. Confira a internet e tente de novo.' : e && e.code === 'not_permitted' ? 'Sua conta não pode entrar em salas aqui. Peça para o dono compartilhar a página com você.' : 'Não deu para abrir a sala agora. Tente de novo em instantes.'); return false; }
  rede.sala.onPeers(() => desenharLobby(), () => { if (jogo.rede) { aviso('Conexão perdida', 'Voltando ao menu', 2200); sairDaSala(); voltarAoMenu(); } });
  $('painelEntrada').hidden = true; $('painelSala').hidden = false;
  $('txtCodigo').textContent = codigo;
  return true;
}
async function criarSala(modo) {
  if (rede.sala) return;
  erroRede('');
  rede.papel = 'host'; rede.modo = modo === 'pvp' ? 'pvp' : 'coop';
  if (!(await prepararSala(gerarCodigo()))) { rede.papel = null; return; }
  rede.jogadores = [{ peer: null, nick: rede.nick, slot: 0, heroi: null, kills: 0, tRenascer: 0 }];
  publicarMeta();
  desenharLobby();
}
async function entrarSala(cod) {
  if (rede.sala) return;
  const codigo = limparTexto(cod, 4).toLowerCase();
  if (!/^[a-z0-9]{4}$/.test(codigo)) { erroRede('O código tem 4 letras ou números.'); return; }
  erroRede('');
  rede.papel = 'cli';
  if (!(await prepararSala(codigo))) { rede.papel = null; return; }
  rede.sala.presence({ papel: 'cli', nick: rede.nick });
  rede.tSemHost = 0;
  desenharLobby();
  setTimeout(() => { if (rede.papel === 'cli' && !hostDaSala() && !rede.comecou) erroRede('Ninguém criou essa sala ainda. Confira o código com quem criou.'); }, 7000);
}
function sairDaSala() {
  for (const r of [rede.sala].concat(rede.partes)) if (r) { try { r.leave(); } catch (e) { /* já saiu */ } }
  rede.sala = null; rede.partes = []; rede.papel = null; rede.comecou = false; rede.meta = null;
  rede.locais.clear(); rede.jogadores = []; rede.ev = []; rede.ultimaParte = [];
  for (const et of ETIQUETAS.slice()) removerEtiqueta(et);
  if (jogo.rede) { jogo.rede = null; jogo.pvp = false; jogo.estado = 'menu'; document.body.classList.remove('modo-rede'); }
}
function hostDaSala() { return rede.sala ? rede.sala.peers().find(p => p.presence && p.presence.papel === 'host') : null; }
function desenharLobby() {
  if (!rede.sala || telaOnline.hidden) return;
  const lista = $('listaJog'); lista.textContent = '';
  const pessoas = rede.sala.peers().filter(p => p.presence && (p.presence.papel === 'host' || p.presence.papel === 'cli'));
  for (const p of pessoas) {
    const li = document.createElement('li');
    li.textContent = limparTexto(p.presence.nick, 14) || 'Gladiador';
    const s = document.createElement('small'); s.textContent = (p.presence.papel === 'host' ? 'anfitrião' : '') + (p.isMe && p.sameTab ? ' (você)' : '');
    li.appendChild(s); lista.appendChild(li);
  }
  const host = hostDaSala();
  const modo = rede.papel === 'host' ? rede.modo : host && host.presence.modo;
  $('txtModoSala').textContent = modo === 'pvp' ? 'Duelo entre jogadores' : modo === 'coop' ? 'Cooperativo contra a horda' : 'Procurando a sala…';
  $('btnComecarRede').hidden = rede.papel !== 'host';
  $('txtEsperaRede').textContent = rede.papel === 'host' ? (pessoas.length < 2 ? 'Passe o código para os amigos. Dá para começar sozinho e eles entram depois.' : '') : (host ? 'Esperando o anfitrião começar…' : 'Conectando…');
  // jogador: a partida do anfitrião já começou → entra
  if (rede.papel === 'cli' && host && host.presence.est === 'jogo' && !rede.comecou) comecarCliente(host.presence.modo);
}

// ---------- Começar ----------
function prepararPartidaRede(modo) {
  rede.modo = modo === 'pvp' ? 'pvp' : 'coop';
  iniciarPartida('arena');
  jogo.rede = rede.papel; jogo.pvp = rede.modo === 'pvp';
  document.body.classList.add('modo-rede');
  telaOnline.hidden = true;
  rede.comecou = true;
}
function comecarRede() {
  prepararPartidaRede(rede.modo);
  rede.jogadores[0].heroi = jogador; jogador.donoSlot = 0; rede.jogadores[0].kills = 0;
  rede.proxId = 1; rede.ev = []; rede.seqEv = 0;
  if (jogo.pvp) aviso('Duelo', 'Derrube os outros gladiadores', 2200);
  publicarMeta();
}
function comecarCliente(modo) {
  prepararPartidaRede(modo);
  // o herói de verdade chega no primeiro retrato do anfitrião
  if (jogador) { jogador.remover(); jogador = null; }
  rede.locais.clear(); rede.meuNetId = -1; rede.vistoEv = -1; rede.slot = -1; rede.ultimaParte = [];
  aviso('Sala ' + rede.codigo, modo === 'pvp' ? 'Duelo entre jogadores' : 'Juntos contra a horda', 2000);
}

// ---------- Anfitrião: eventos de ferimento, golpes e abates ----------
function idDe(b) { if (!b.netId) b.netId = rede.proxId++; return b.netId; }
function evento(dados) {
  rede.ev.push([++rede.seqEv].concat(dados));
  if (rede.ev.length > 22) rede.ev.shift();
}
const _ferirBase = ferir;
ferir = function (b, osso, ponto, dir, energia, golpe, fonte) {
  if (jogo.rede === 'cli') return null;     // no jogador, só o anfitrião decide o dano
  if (jogo.rede === 'host' && b && rede.atacante && rede.atacante !== b) b.ultimoAtacante = rede.atacante;
  const r = _ferirBase(b, osso, ponto, dir, energia, golpe, fonte);
  if (jogo.rede === 'host' && r && ponto && b) {
    const d = dir || _d.set(0, 0, 1);
    evento([idDe(b), Math.max(0, NOMES.indexOf(osso)), r.nivel, Math.max(0, GOLPES_REDE.indexOf(golpe)), Math.round(ponto.x * 100), Math.round(ponto.y * 100), Math.round(ponto.z * 100), Math.round(d.x * 100), Math.round(d.z * 100)]);
  }
  return r;
};
const _esmagarBase = esmagarCabeca;
esmagarCabeca = function (b, fonte, dir) { const ok = _esmagarBase(b, fonte, dir); if (ok) b.cabecaEsmagada = true; return ok; };
const _golpearRede = golpear;
golpear = function (b) {
  if (jogo.rede === 'cli') return;          // o anfitrião resolve o golpe
  rede.atacante = b; try { _golpearRede(b); } finally { rede.atacante = null; }
};
const _chuteRede = atualizarChute;
atualizarChute = function (b, dt) { rede.atacante = b; try { _chuteRede(b, dt); } finally { rede.atacante = null; } };
function creditarAbate(b) {
  if (jogo.rede !== 'host' || b.creditado) return;
  b.creditado = true;
  const a = b.ultimoAtacante;
  if (!a || a === b || !(a.donoSlot >= 0)) return;
  const j = rede.jogadores.find(x => x.slot === a.donoSlot);
  if (j) j.kills++;
}
const _morrerRede = morrer;
morrer = function (b, fonte, cabeca, motivo) {
  if (jogo.rede === 'cli') { if (b.vivo()) { b.estado = 'morto'; b.forca = 0; b.tMorto = 0; b.tEstado = 0; } return; }
  const vivo = b.vivo();
  _morrerRede(b, fonte, cabeca, motivo);
  if (vivo) creditarAbate(b);
};
const _incapacitarRede = incapacitar;
incapacitar = function (b, fonte, motivo) {
  if (jogo.rede === 'cli') return;
  _incapacitarRede(b, fonte, motivo);
  if (!b.ehHeroi) creditarAbate(b);
};
const _fimRede = fimDeJogo;
fimDeJogo = function (motivo) { if (jogo.rede) return; _fimRede(motivo); };   // online: quem cai renasce
const _batalhaRede = atualizarBatalha;
atualizarBatalha = function (dt) {
  if (jogo.rede === 'cli') {
    jogo.alvoExecucao = jogador && emCombate(jogador) ? acharCaido(jogador) : null;
    tHudBatalha -= dt; if (tHudBatalha <= 0) { tHudBatalha = 0.2; atualizarHud(); }
    return;
  }
  _batalhaRede(dt);
};
// golpes do jogador: anima aqui e conta para o anfitrião
const _ataRede = heroiAtaca;
heroiAtaca = function (pesado) {
  const antes = jogador ? jogador.ataqueF : 0, chuteAntes = jogador ? jogador.chuteF : 0;
  _ataRede(pesado);
  if (jogo.rede === 'cli' && jogador) {
    if (antes <= 0 && jogador.ataqueF > 0) { rede.aSeq++; rede.pesado = pesado ? 1 : 0; }
    else if (!(chuteAntes > 0) && jogador.chuteF > 0) rede.kSeq++;
  }
};
const _chutaRede = heroiChuta;
heroiChuta = function () { const antes = jogador ? jogador.chuteF : 0; _chutaRede(); if (jogo.rede === 'cli' && jogador && !(antes > 0) && jogador.chuteF > 0) rede.kSeq++; };
const _finRede = heroiFinaliza;
heroiFinaliza = function () { const ok = jogador && jogo.alvoExecucao && !(jogador.ataqueF > 0); _finRede(); if (jogo.rede === 'cli' && ok) rede.fSeq++; };

// ---------- Anfitrião: heróis dos outros jogadores ----------
function pontoDeEntrada() {
  const i = escolha(PORTOES_ARENA), a = i * TAU / 32 + rnd(-0.1, 0.1), r = jogo.pvp ? ARENA.rJogo - 2 : rnd(2, 5);
  return jogo.pvp ? { x: ARENA.x + Math.sin(a) * r, z: ARENA.z + Math.cos(a) * r } : { x: ARENA.x + rnd(-3, 3), z: ARENA.z + rnd(-4, 0) };
}
function criarHeroiDe(j) {
  const pe = pontoDeEntrada();
  const time = j.slot === 0 ? 'jogador' : 'p' + (((j.slot - 1) % 7) + 1);
  const h = new Boneco('heroi', pe.x, pe.z, Math.atan2(ARENA.x - pe.x, ARENA.z - pe.z), time);
  h.donoSlot = j.slot; h.carencia = 2; h.jogadorRede = j;
  if (j.slot !== 0) h.iaPropria = iaRemoto; else jogador = h;
  j.heroi = h; j.tRenascer = 0;
  return h;
}
function iaRemoto(b, dt) {
  const j = b.jogadorRede, h = j && j.h;
  b.alvo = alvoDoHeroi(b);
  if (h) {
    const dx = h[0] - b.raiz.x, dz = h[1] - b.raiz.z, d = Math.hypot(dx, dz);
    if (d > 3) moverCorpo(b, dx, dz);
    else { const k = Math.min(1, dt * 6); b.raiz.x += dx * k; b.raiz.z += dz * k; }
    b.rumoAlvo = h[2]; b.velAlvo = h[3]; b.acao = h[3] > 0.2 ? 'andar' : 'parado';
  } else { b.velAlvo = 0; b.acao = 'parado'; }
  if (j) {
    if (j.a > j.aV) { j.aV = j.a; if (b.semArma) chutar(b); else if (b.ataqueF <= 0 && b.estado === 'ativo') { b.golpePesado = !!j.p; b.ataqueF = 0.001; som('vento', 0.6); } }
    if (j.k > j.kV) { j.kV = j.k; chutar(b); }
    if (j.f > j.fV) { j.fV = j.f; const alvo = acharCaido(b); if (alvo && b.ataqueF <= 0) { b.execucao = alvo; b.golpePesado = true; b.ataqueF = 0.001; } }
  }
  atualizarAtaque(b, dt);
  atualizarChute(b, dt);
}
function moverCorpo(b, dx, dz) {
  b.raiz.x += dx; b.raiz.z += dz;
  for (const arr of [b.pts, b.ant, b.alvos, b.alvosAnt]) for (let i = 0; i < NP; i++) if (!b.fora[i]) { arr[i].x += dx; arr[i].z += dz; }
  b.acordar();
}
function atualizarHost(dt) {
  // jogadores que entraram ou saíram
  const pessoas = rede.sala.peers().filter(p => !(p.isMe && p.sameTab) && p.presence && p.presence.papel === 'cli');
  for (const p of pessoas) {
    let j = rede.jogadores.find(x => x.peer === p.peer);
    if (!j) {
      const usados = new Set(rede.jogadores.map(x => x.slot));
      let slot = 1; while (usados.has(slot)) slot++;
      j = { peer: p.peer, nick: limparTexto(p.presence.nick, 14) || 'Gladiador', slot, heroi: null, kills: 0, tRenascer: 0, a: 0, k: 0, f: 0, aV: 0, kV: 0, fV: 0, h: null, p: 0 };
      rede.jogadores.push(j);
      j.aV = +p.presence.a || 0; j.kV = +p.presence.k || 0; j.fV = +p.presence.f || 0;
      criarHeroiDe(j);
      aviso(j.nick + ' entrou', '', 1500);
    }
    const pr = p.presence;
    if (Array.isArray(pr.h) && pr.h.length >= 4 && pr.h.every(v => typeof v === 'number' && isFinite(v))) {
      j.h = [clamp(pr.h[0], -60, 60), clamp(pr.h[1], -40, 110), pr.h[2], clamp(pr.h[3], 0, 6)];
    }
    j.a = +pr.a || 0; j.k = +pr.k || 0; j.f = +pr.f || 0; j.p = pr.p ? 1 : 0;
    j.nick = limparTexto(pr.nick, 14) || j.nick;
  }
  for (const j of rede.jogadores.slice()) {
    if (j.slot === 0 || pessoas.some(p => p.peer === j.peer)) continue;
    if (j.heroi && j.heroi.vivo()) morrer(j.heroi, null, false, 'saiu');
    if (j.heroi) j.heroi.donoSlot = -1;
    rede.jogadores.splice(rede.jogadores.indexOf(j), 1);
    aviso(j.nick + ' saiu', '', 1500);
  }
  // quem caiu de vez renasce em 5 s
  for (const j of rede.jogadores) {
    const h = j.heroi;
    if (h && h.vivo() && h.naoLevanta && !(h.tAdrenalina > 0) && h.estado === 'caido' && h.tEstado > 4) morrer(h, h.ultimaFonte, false, 'sangrou');
    if (!h || !h.vivo()) {
      j.tRenascer += dt;
      if (j.tRenascer > 5) {
        if (h) { h.donoSlot = -1; if (h.time === 'jogador') h.time = 'aliado'; h.iaPropria = null; }
        criarHeroiDe(j);
        if (j.slot === 0) aviso('De volta à arena', '', 1400);
      }
    }
  }
  rede.tEnvio -= dt;
  if (rede.tEnvio <= 0) { rede.tEnvio = 0.1; publicarMeta(); publicarRetrato(); }
}
function publicarMeta() {
  if (!rede.sala || rede.papel !== 'host') return;
  const jg = rede.jogadores.map(j => [j.peer || '', j.nick, j.kills, j.heroi && j.heroi.vivo() ? Math.round(clamp(j.heroi.vida / j.heroi.D.vida, 0, 1) * 100) : 0, j.slot]);
  rede.sala.presence({ papel: 'host', nick: rede.nick, modo: rede.modo, est: rede.comecou ? 'jogo' : 'lobby', nv: jogo.onda || 1, pts: jogo.pontos || 0, partes: rede.partes.length, seq: rede.seqEv, ev: rede.ev, jg }).catch(() => {});
}
function registro(b) {
  const caido = b.estado !== 'ativo' && b.estado !== 'levantando';
  const px = caido ? b.pts[P.pelvis].x : b.raiz.x, pz = caido ? b.pts[P.pelvis].z : b.raiz.z;
  let corte = 0;
  for (let i = 0; i < LISTA_CORTE.length; i++) if (!b.anexado.has(LISTA_CORTE[i])) corte |= 1 << i;
  if (b.cabecaEsmagada) corte |= 1 << 13;
  const tc = b.ehHeroi ? 2 : b.time === 'inimigo' ? 0 : 1;
  const n = [idDe(b), TIPOS_REDE.indexOf(b.tipo), tc, Math.round(px * 100), Math.round(pz * 100), Math.round(angDif(0, b.rumo) * 1000), Math.round(b.vel * 10),
    ESTADOS_REDE.indexOf(b.estado), Math.round(clamp(b.ataqueF, 0, 1) * 100), (b.golpePesado ? 1 : 0) | (b.semArma ? 2 : 0), Math.round(clamp(b.chuteF || 0, 0, 1) * 100), corte, b.donoSlot >= 0 ? b.donoSlot : -1];
  return n.map(v => v.toString(36)).join(',');
}
async function garantirParte(i) {
  if (rede.partes[i] || rede['_juntando' + i]) return;
  rede['_juntando' + i] = true;
  try { const room = await pegarRoom(); if (room && rede.sala) rede.partes[i] = await room.join('arq-' + rede.codigo + '-s' + (i + 1)); }
  catch (e) { /* tenta de novo no próximo envio */ }
  rede['_juntando' + i] = false;
}
function publicarRetrato() {
  const herois = rede.jogadores.map(j => j.heroi).filter(Boolean);
  const dist = b => { let m = 1e9; for (const h of herois) m = Math.min(m, h.raiz.distanceTo(b.raiz)); return m; };
  const corpos = BONECOS.filter(b => !b.afundando).sort((a, c) => (c.ehHeroi - a.ehHeroi) || (dist(a) - dist(c)));
  const blocos = [''];
  for (const b of corpos) {
    const r = registro(b);
    let k = blocos.length - 1;
    if (blocos[k].length + r.length + 1 > CAP_PARTE) { if (blocos.length >= MAX_PARTES) break; blocos.push(''); k++; }
    blocos[k] += (blocos[k] ? ';' : '') + r;
  }
  for (let i = 0; i < MAX_PARTES; i++) {
    if (i < blocos.length) garantirParte(i);
    const parte = rede.partes[i];
    if (!parte) continue;
    const s = i < blocos.length ? blocos[i] : '';
    if (s !== rede.ultimaParte[i]) { rede.ultimaParte[i] = s; parte.presence({ papel: 'host', s }).catch(() => {}); }
  }
}

// ---------- Jogador: segue o retrato do anfitrião ----------
function estadoRede(b, dt) {
  const s = b.net;
  if (!s) return;
  const e = s.e;
  if (e === 'morto') { if (b.estado !== 'morto') { b.estado = 'morto'; b.forca = 0; b.tMorto = 0; b.tEstado = 0; } }
  else if (e === 'caido') { if (b.estado === 'ativo' || b.estado === 'levantando') { b.estado = 'caido'; b.tEstado = 0; b.forca = 0; b.vel = 0; b.ataqueF = 0; poeira(b.pts[P.pelvis], 4); } }
  else if (b.estado === 'caido' && b.tEstado > 0.4 && b !== jogador) b.levantar();
  if (b.estado !== 'ativo' && b.estado !== 'levantando' && b !== jogador) {
    const p = b.pts[P.pelvis], dx = s.x - p.x, dz = s.z - p.z;
    if (dx * dx + dz * dz > 2.25) moverCorpo(b, dx * 0.5, dz * 0.5);
  }
}
function iaRede(b, dt) {
  const s = b.net;
  if (!s) { b.velAlvo = 0; return; }
  const dx = s.x - b.raiz.x, dz = s.z - b.raiz.z, d = Math.hypot(dx, dz);
  if (d > 3) moverCorpo(b, dx, dz);
  else { const k = Math.min(1, dt * 5); b.raiz.x += dx * k; b.raiz.z += dz * k; }
  b.rumoAlvo = s.r; b.velAlvo = s.v; b.acao = s.v > 0.2 ? 'andar' : 'parado';
  b.ataqueF = s.a; b.golpePesado = s.p; b.chuteF = s.c;
}
function aplicarCortes(b, mascara) {
  for (let i = 0; i < LISTA_CORTE.length; i++) if ((mascara & (1 << i)) && b.anexado.has(LISTA_CORTE[i])) cortarMembro(b, LISTA_CORTE[i], null);
  if ((mascara & (1 << 13)) && !b.cabecaEsmagada) {
    b.cabecaEsmagada = true;
    const ped = b.pedacos.find(pd => pd.osso === b.ossos.Head);
    if (ped) { const p = ped.pts[0].clone(); ped.esconder(); explosaoGore(p, null, true); lascasOsso(p, null, 14, false); }
  }
}
function aplicarRetrato(txt, agora) {
  if (!txt) return;
  for (const r of txt.split(';')) {
    const n = r.split(',').map(v => parseInt(v, 36));
    if (n.length < 13 || n.some(v => !isFinite(v))) continue;
    const [id, ti, tc, x100, z100, rm, v10, ei, a100, fl, c100, corte, dono] = n;
    const tipo = TIPOS_REDE[ti];
    if (!tipo) continue;
    const s = { x: x100 / 100, z: z100 / 100, r: rm / 1000, v: v10 / 10, e: ESTADOS_REDE[ei] || 'ativo', a: a100 / 100, p: !!(fl & 1), c: c100 / 100 };
    const meu = dono >= 0 && dono === rede.slot;
    let b = rede.locais.get(id);
    if (!b) {
      if (Math.abs(s.x) > 80 || s.z < -40 || s.z > 120) continue;
      const time = tc === 0 ? 'inimigo' : tc === 1 ? 'aliado' : dono === 0 ? 'jogador' : dono > 0 ? 'p' + (((dono - 1) % 7) + 1) : 'aliado';
      b = new Boneco(tipo, s.x, s.z, s.r, time);
      b.netId = id; b.carencia = 1;
      rede.locais.set(id, b);
      if (meu && s.e !== 'morto') { b.iaPropria = IA.jogador; jogador = b; rede.meuNetId = id; fpYaw = b.rumo; }
      else { b.iaPropria = iaRede; b.net = s; if (tc === 2) etiquetar(b, dono); }
    }
    b.vistoEm = agora;
    if (b === jogador && !meu) { b.iaPropria = iaRede; b.net = s; }   // renasceu: o corpo velho vira de todos
    if (b === jogador && meu) {
      // o próprio herói: só estado e cortes vêm do anfitrião
      if (s.e === 'morto' && b.vivo()) { b.estado = 'morto'; b.forca = 0; b.tMorto = 0; }
      else if (s.e === 'caido' && b.estado === 'ativo') { b.estado = 'caido'; b.tEstado = 0; b.forca = 0; b.vel = 0; b.ataqueF = 0; }
    } else if (b.net) { b.net = s; b.donoSlot = dono; }
    if (fl & 2) b.semArma = true;
    if (corte) aplicarCortes(b, corte);
    if (meu && id !== rede.meuNetId && s.e !== 'morto') {
      // anfitrião criou um herói novo para mim
      const velho = jogador;
      if (velho && velho !== b) { velho.iaPropria = iaRede; velho.net = velho.net || { x: velho.raiz.x, z: velho.raiz.z, r: velho.rumo, v: 0, e: 'morto', a: 0, p: false, c: 0 }; }
      b.net = null; b.iaPropria = IA.jogador; jogador = b; rede.meuNetId = id; fpYaw = b.rumo; camIniciada = false;
      removerEtiquetaDe(b);
    }
  }
}
function ferirVisual(e) {
  const [, id, oi, nivel, gi, x, y, z, dx, dz] = e;
  const b = rede.locais.get(id);
  if (!b || b.afundando || !b.anexado) return;
  const osso = NOMES[oi] || 'Chest', ponto = new T.Vector3(x / 100, y / 100, z / 100), dir = new T.Vector3(dx / 100, 0.15, dz / 100).normalize();
  if (nivel < 0) { faisca(ponto); som('metal', 0.7); return; }
  const golpe = GOLPES_REDE[gi] || 'corte';
  if (b.anexado.has(osso) || osso === 'Chest' || osso === 'Spine' || osso === 'Hips') criarMarca(b, osso, ponto, nivel, golpe === 'impacto');
  jatoSangue(ponto, dir, [4, 12, 24][nivel], [1.4, 2.6, 3.8][nivel]);
  if (nivel === 2) { nevoaSangue(ponto, 4); lascasOsso(ponto, dir, 4, true); }
  piscarCorpo(b, nivel === 2); reagir(b, dir, 0.25 + nivel * 0.12);
  som(nivel === 2 ? 'corte' : 'carne', 0.4 + nivel * 0.3);
  const m = b.ultimaMarca;
  if (nivel > 0 && m && m.corpo === b) m.sangra = Math.min(2, m.sangra + nivel * 0.6);
  if (b === jogador) { piscarDano(); sangueNaTela(nivel === 0 ? 0.2 : nivel === 1 ? 0.45 : 0.75); empurrarCorpo(b, ponto, dir, 2.5 + nivel * 2); if (nivel > 0) som('dor', 0.7); }
  else respingarPerto(ponto, nivel === 2 ? 0.6 : 0.3);
}
function atualizarCliente(dt) {
  const agora = performance.now();
  const host = hostDaSala();
  if (!host) { rede.tSemHost += dt; if (rede.tSemHost > 5) { aviso('O anfitrião saiu', 'A sala fechou', 2600); sairDaSala(); voltarAoMenu(); } return; }
  rede.tSemHost = 0;
  const meta = host.presence;
  rede.meta = meta;
  // meu lugar na lista do anfitrião
  const meuPeer = rede.sala.peers().find(p => p.isMe && p.sameTab);
  const eu = Array.isArray(meta.jg) && meuPeer ? meta.jg.find(j => Array.isArray(j) && j[0] === meuPeer.peer) : null;
  if (eu) rede.slot = eu[4];
  else { enviarMeu(dt); return; }      // o anfitrião ainda não me pôs na partida
  // eventos novos (ferimentos)
  if (Array.isArray(meta.ev)) {
    if (rede.vistoEv < 0) rede.vistoEv = +meta.seq || 0;
    for (const e of meta.ev) if (Array.isArray(e) && e.length >= 10 && e[0] > rede.vistoEv) { rede.vistoEv = e[0]; if (e[1] === undefined) continue; ferirVisual(e.slice(0, 1).concat(e.slice(1))); }
  }
  // retratos (partes em salas separadas)
  const nPartes = clamp(+meta.partes || 1, 1, MAX_PARTES);
  for (let i = 0; i < nPartes; i++) {
    garantirParte(i);
    const parte = rede.partes[i];
    if (!parte) continue;
    const hp = parte.peers().find(p => p.peer === host.peer);
    const s = hp && hp.presence && typeof hp.presence.s === 'string' ? hp.presence.s : null;
    if (s !== null && s !== rede.ultimaParte[i]) { rede.ultimaParte[i] = s; aplicarRetrato(s, agora); }
    else if (s) for (const r of s.split(';')) { const b = rede.locais.get(parseInt(r, 36)); if (b) b.vistoEm = agora; }
  }
  for (const [id, b] of rede.locais) if (b !== jogador && agora - (b.vistoEm || 0) > 2500) { removerEtiquetaDe(b); b.remover(); rede.locais.delete(id); }
  // HUD com o que o anfitrião sabe
  jogo.onda = +meta.nv || 1; jogo.pontos = +meta.pts || 0;
  if (eu && jogador) { jogador.vida = jogador.D.vida * clamp(+eu[3] || 0, 0, 100) / 100; jogo.abates = +eu[2] || 0; }
  enviarMeu(dt);
}
function enviarMeu(dt) {
  rede.tEnvioCli -= dt;
  if (rede.tEnvioCli > 0) return;
  rede.tEnvioCli = 1 / 15;
  const h = jogador && jogador.ehHeroi && !jogador.net ? jogador : null;
  const d = { papel: 'cli', nick: rede.nick, a: rede.aSeq, p: rede.pesado, k: rede.kSeq, f: rede.fSeq };
  d.h = h ? [Math.round(h.raiz.x * 100) / 100, Math.round(h.raiz.z * 100) / 100, Math.round(h.rumo * 1000) / 1000, Math.round(h.vel * 10) / 10] : null;
  rede.sala.presence(d).catch(() => {});
}

// ---------- Nomes acima dos heróis ----------
const ETIQUETAS = [];
function etiquetar(b, slot) {
  const nome = rede.papel === 'host' ? (rede.jogadores.find(j => j.slot === slot) || {}).nick : (Array.isArray(rede.meta && rede.meta.jg) ? (rede.meta.jg.find(j => j[4] === slot) || [])[1] : '');
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.font = '700 30px Inter, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,.75)'; g.fillStyle = '#fdf7ea';
  const t = limparTexto(nome, 14) || 'Gladiador';
  g.strokeText(t, 128, 32); g.fillText(t, 128, 32);
  const tex = new T.CanvasTexture(c);
  const sp = new T.Sprite(new T.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  sp.scale.set(1.6, 0.4, 1); sp.renderOrder = 5;
  cena.add(sp);
  const et = { b, sp }; ETIQUETAS.push(et); b.etiqueta = et;
}
function removerEtiqueta(et) { cena.remove(et.sp); et.sp.material.map.dispose(); et.sp.material.dispose(); const i = ETIQUETAS.indexOf(et); if (i >= 0) ETIQUETAS.splice(i, 1); if (et.b) et.b.etiqueta = null; }
function removerEtiquetaDe(b) { if (b && b.etiqueta) removerEtiqueta(b.etiqueta); }
function atualizarEtiquetas() {
  for (const et of ETIQUETAS.slice()) {
    const b = et.b;
    if (!BONECOS.includes(b) || b === jogador || !b.vivo()) { removerEtiqueta(et); continue; }
    const p = b.anexado.has('Head') ? b.pts[P.head] : b.pts[P.chest];
    et.sp.position.set(p.x, p.y + 0.55, p.z);
  }
}
function placarRede() {
  const el = $('placarRede');
  let linhas = [];
  if (rede.papel === 'host') linhas = rede.jogadores.map(j => [j.nick, j.kills]);
  else if (rede.meta && Array.isArray(rede.meta.jg)) linhas = rede.meta.jg.map(j => [limparTexto(j[1], 14), +j[2] || 0]);
  linhas.sort((a, b) => b[1] - a[1]);
  const txt = 'Sala ' + rede.codigo + '\n' + linhas.slice(0, 6).map(l => l[0] + ' · ' + l[1]).join('\n');
  if (el.textContent !== txt) el.textContent = txt;
}

// ---------- Laço do online (chamado a cada quadro) ----------
let tPlacar = 0;
function atualizarRede(dt) {
  if (!jogo.rede || !rede.sala) return;
  if (jogo.rede === 'host') {
    // heróis dos outros sem dono de entrada também ganham etiqueta
    for (const j of rede.jogadores) if (j.heroi && j.slot !== 0 && !j.heroi.etiqueta && j.heroi.vivo()) etiquetar(j.heroi, j.slot);
    atualizarHost(dt);
  } else atualizarCliente(dt);
  atualizarEtiquetas();
  tPlacar -= dt; if (tPlacar <= 0) { tPlacar = 0.5; placarRede(); }
}

const _passoRede = passo;
passo = function (dtReal) { _passoRede(dtReal); if (jogo.estado === 'jogando') atualizarRede(dtReal); };
