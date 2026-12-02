// =====================================================================
//  ONLINE FORA DO CLAUDE.AI (app Android): a mesma interface de salas,
//  por WebRTC com o PeerJS. Quem cria a sala vira o centro: guarda a
//  presença de todos e repassa para os outros jogadores.
// =====================================================================
const P2P_PREFIXO = 'arqueiro-muralha-v5-';
function salaP2P() {
  let peer = null, eu = null, centro = false, conn = null, codigoAtual = null, pronto = null;
  const conexoes = new Map(), salas = new Map(), estado = new Map();
  const estadoDe = nome => { let m = estado.get(nome); if (!m) { m = new Map(); estado.set(nome, m); } return m; };
  function avisar(R) {
    R.snap = Object.freeze([...R.peers].map(([id, v]) => Object.freeze({ peer: id, by: null, isMe: id === eu, sameTab: id === eu, kind: 'viewer', guest: false, presence: v.presence, updatedAt: v.updatedAt })));
    if (R.agendado) return;
    R.agendado = true;
    setTimeout(() => { R.agendado = false; for (const cb of R.cbs.slice()) { try { cb({ peers: R.snap, joined: [], left: [], updated: [] }); } catch (e) { /* erro na página */ } } }, 0);
  }
  function por(R, id, presence) { R.peers.set(id, { presence: Object.freeze(presence && typeof presence === 'object' ? presence : {}), updatedAt: Date.now() }); avisar(R); }
  function enviar(c, m) { try { if (c && c.open) c.send(m); } catch (e) { /* canal fechando */ } }
  function difundir(m, menos) { for (const [id, c] of conexoes) if (id !== menos) enviar(c, m); }
  // ---- centro ----
  function doJogador(id, m) {
    if (!m || typeof m !== 'object' || typeof m.sala !== 'string' || m.sala.length > 48) return;
    const R = salas.get(m.sala);
    if (m.t === 'entrar') {
      const st = estadoDe(m.sala);
      enviar(conexoes.get(id), { t: 'estado', sala: m.sala, peers: [...st] });
      st.set(id, {}); difundir({ t: 'pres', sala: m.sala, id, presence: {} }, id);
      if (R) por(R, id, {});
    } else if (m.t === 'pres' && m.presence && typeof m.presence === 'object') {
      if (JSON.stringify(m.presence).length > 4096) return;
      estadoDe(m.sala).set(id, m.presence); difundir({ t: 'pres', sala: m.sala, id, presence: m.presence }, id);
      if (R) por(R, id, m.presence);
    } else if (m.t === 'sair') {
      estadoDe(m.sala).delete(id); difundir({ t: 'sair', sala: m.sala, id }, id);
      if (R && R.peers.delete(id)) avisar(R);
    }
  }
  function jogadorSaiu(id) {
    if (!conexoes.has(id)) return;
    conexoes.delete(id);
    for (const [nome, st] of estado) if (st.delete(id)) difundir({ t: 'sair', sala: nome, id });
    for (const R of salas.values()) if (R.peers.delete(id)) avisar(R);
  }
  // ---- jogador ----
  function doCentro(m) {
    if (!m || typeof m !== 'object') return;
    const R = salas.get(m.sala);
    if (!R) return;
    if (m.t === 'estado' && Array.isArray(m.peers)) { for (const par of m.peers) if (Array.isArray(par) && par[0] !== eu) por(R, String(par[0]), par[1]); }
    else if (m.t === 'pres' && m.id !== eu) por(R, String(m.id), m.presence);
    else if (m.t === 'sair' && R.peers.delete(m.id)) avisar(R);
  }
  function caiu() {
    if (!conn) return;
    conn = null;
    const erros = []; for (const R of salas.values()) erros.push(...R.erros);
    encerrar();
    for (const f of erros) { try { f({ code: 'upstream_error', message: 'conexão perdida' }); } catch (e) { /* erro na página */ } }
  }
  function encerrar() {
    const p = peer;
    peer = null; conn = null; centro = false; eu = null; pronto = null; codigoAtual = null;
    conexoes.clear(); salas.clear(); estado.clear();
    if (p) { try { p.destroy(); } catch (e) { /* já fechado */ } }
  }
  function conectar(codigo) {
    if (pronto && codigoAtual === codigo) return pronto;
    if (peer) encerrar();
    codigoAtual = codigo;
    const querCentro = rede.papel === 'host';
    pronto = new Promise((ok, falha) => {
      const cfg = Object.assign({ debug: 0 }, window.__P2P_CONFIG || {});
      const p = peer = querCentro ? new Peer(P2P_PREFIXO + codigo, cfg) : new Peer(cfg);
      let feito = false;
      const fim = (erro) => { if (feito) return; feito = true; clearTimeout(tempo); if (erro) falha(erro); else ok(); };
      const tempo = setTimeout(() => fim({ code: 'sem_rede', message: 'sem resposta' }), 15000);
      p.on('error', e => {
        const t = e && e.type;
        fim({ code: t === 'peer-unavailable' ? 'nao_achou' : t === 'unavailable-id' ? 'em_uso' : t === 'network' || t === 'server-error' || t === 'socket-error' ? 'sem_rede' : 'upstream_error', message: String(t) });
      });
      p.on('disconnected', () => { if (peer === p && !p.destroyed) { try { p.reconnect(); } catch (e) { /* tenta depois */ } } });
      p.on('open', id => {
        if (peer !== p) return;
        eu = id;
        if (querCentro) {
          centro = true;
          p.on('connection', c => {
            if (conexoes.size >= 15) { c.on('open', () => c.close()); return; }
            conexoes.set(c.peer, c);
            c.on('data', m => doJogador(c.peer, m));
            c.on('close', () => jogadorSaiu(c.peer));
            c.on('error', () => jogadorSaiu(c.peer));
          });
          fim(null);
        } else {
          const c = conn = p.connect(P2P_PREFIXO + codigo, { reliable: true, serialization: 'json' });
          c.on('open', () => fim(null));
          c.on('data', doCentro);
          c.on('close', () => { if (conn === c) caiu(); });
          c.on('error', () => { if (conn === c) caiu(); });
        }
      });
    });
    pronto.catch(() => { if (codigoAtual === codigo) encerrar(); });
    return pronto;
  }
  async function join(nome) {
    const mm = /^arq-([a-z0-9]{4})/.exec(String(nome));
    if (!mm) throw { code: 'invalid_argument', message: 'nome de sala' };
    await conectar(mm[1]);
    const R = { nome, peers: new Map(), cbs: [], erros: [], snap: Object.freeze([]), agendado: false, minha: {}, timer: null };
    salas.set(nome, R);
    por(R, eu, {});
    if (centro) { const st = estadoDe(nome); st.set(eu, {}); for (const [k, v] of st) if (k !== eu) por(R, k, v); difundir({ t: 'pres', sala: nome, id: eu, presence: {} }); }
    else enviar(conn, { t: 'entrar', sala: nome });
    const mandar = () => {
      R.timer = null;
      if (salas.get(nome) !== R) return;
      if (centro) { estadoDe(nome).set(eu, R.minha); difundir({ t: 'pres', sala: nome, id: eu, presence: R.minha }); }
      else enviar(conn, { t: 'pres', sala: nome, presence: R.minha });
    };
    return {
      presence(patch) {
        const cur = Object.assign({}, R.minha);
        for (const k in patch) if (patch[k] === null) delete cur[k]; else cur[k] = patch[k];
        if (JSON.stringify(cur).length > 4096) return Promise.reject({ code: 'invalid_argument', message: 'presença grande demais' });
        R.minha = cur; por(R, eu, cur);
        if (!R.timer) R.timer = setTimeout(mandar, 33);
        return Promise.resolve();
      },
      peers: () => R.snap,
      onPeers(fn, erro) { R.cbs.push(fn); if (erro) R.erros.push(erro); avisar(R); return () => { const i = R.cbs.indexOf(fn); if (i >= 0) R.cbs.splice(i, 1); }; },
      leave() {
        if (salas.get(nome) !== R) return;
        salas.delete(nome);
        if (centro) { estadoDe(nome).delete(eu); difundir({ t: 'sair', sala: nome, id: eu }); }
        else enviar(conn, { t: 'sair', sala: nome });
        if (!salas.size) setTimeout(() => { if (!salas.size) encerrar(); }, 400);
      },
      emit: () => Promise.resolve(), on: () => () => {},
      connected: () => centro ? !!peer : !!(conn && conn.open)
    };
  }
  return { join, peers: () => [], presence: () => Promise.resolve(), onPeers: () => () => {}, connected: () => true };
}
