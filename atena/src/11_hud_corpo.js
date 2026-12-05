// 11_hud_corpo.js — HUD de dano corporal (silhueta frente/costas, efeitos, kit medico)
const HUDCorpo = (function () {
  'use strict';
  var raiz = null, estado = {}, kitBtn = null, kitNum = null, efRow = null, kitN = 0;
  var COR = ['#9aa0a6', '#f2d43a', '#f08a24', '#e3262b', '#2a0d0d'];

  // Partes do lado direito da TELA (x>32) numa figura 64x180. O lado esquerdo e' espelhado (x -> 64-x).
  var LADO = {
    ombro:   'M37 32 L44 33 C50 34 54 38 54 45 L46 45 C46 42 44 40 42 39 L37 38 Z',
    braco:   'M46 47 L54 47 C55.5 58 56 66 55 72 L48 72 C47 64 46 56 46 47 Z',
    antebraco:'M48.5 74 L55 74 C56 84 57 92 57 100 L51 100 C50 92 49 84 48.5 74 Z',
    mao:     'M51 102 L57 102 C58.5 108 58 113 56 117 C54 118 52 116 51 112 Z',
    coxa:    'M33 82 L42 82 C44 94 44 108 42.5 118 L35 118 C34 106 33 94 33 82 Z',
    joelho:  'M35 120 L42.5 120 C42.7 124 42.5 127 42 130 L35.5 130 C35.2 127 35 124 35 120 Z',
    canela:  'M35.5 132 L42 132 C42 142 40.5 152 40 162 L36.5 162 C36 152 35 142 35.5 132 Z',
    panturr: 'M35.5 132 L42 132 C43.5 140 42 148 40 162 L36.5 162 C35 150 34.5 140 35.5 132 Z',
    pe:      'M36.5 164 L40 164 L41 172 C43 173 44 175 44 177 L35 177 C35 173 36 168 36.5 164 Z'
  };
  var CENTRO = {
    cabeca:  'M32 2 C37 2 40 6 40 12 C40 18 37 22 32 22 C27 22 24 18 24 12 C24 6 27 2 32 2 Z',
    pescoco: 'M28.5 24 L35.5 24 L36.5 31 L27.5 31 Z',
    peito:   'M24 41 L40 41 C41.5 41 42 42 42 44 L41 61 L23 61 L22 44 C22 42 22.5 41 24 41 Z',
    costas:  'M24 41 L40 41 C41.5 41 42 42 42 44 L41 61 L23 61 L22 44 C22 42 22.5 41 24 41 Z',
    abdomen: 'M23.5 63 L40.5 63 L40 80 L24 80 Z',
    lombar:  'M23.5 63 L40.5 63 L40 80 L24 80 Z'
  };

  function espelha(d) {
    return d.replace(/(-?\d+\.?\d*) (-?\d+\.?\d*)/g, function (m, x, y) {
      return (Math.round((64 - parseFloat(x)) * 100) / 100) + ' ' + y;
    });
  }
  function parte(id, d) {
    return '<path class="hc-p hc-n0" data-regiao="' + id + '" d="' + d + '"/>';
  }
  // ladoTela: qual lado (E/D do personagem) fica a direita da tela
  function figura(vista) {
    var frente = vista === 'f';
    var dirTela = frente ? 'E' : 'D', esqTela = frente ? 'D' : 'E';
    var s = '<svg class="hc-fig" viewBox="0 0 64 180" role="img" aria-label="' + (frente ? 'Frente' : 'Costas') + '">';
    ['cabeca', 'pescoco'].forEach(function (k) { s += parte(k, CENTRO[k]); });
    s += parte(frente ? 'peito' : 'costas', CENTRO[frente ? 'peito' : 'costas']);
    s += parte(frente ? 'abdomen' : 'lombar', CENTRO[frente ? 'abdomen' : 'lombar']);
    var nomes = [['ombro', 'ombro'], ['braco', 'braco'], ['antebraco', 'antebraco'], ['mao', 'mao'],
      ['coxa', 'coxa'], ['joelho', 'joelho'], [frente ? 'canela' : 'panturr', frente ? 'canela' : 'panturrilha'], ['pe', 'pe']];
    nomes.forEach(function (n) {
      var d = LADO[n[0]];
      s += parte(n[1] + dirTela, d);
      s += parte(n[1] + esqTela, espelha(d));
    });
    return s + '</svg>';
  }

  var ICONES = {
    sangramento: ['Sangramento', '<path d="M12 3 C12 3 5.5 10.5 5.5 15 a6.5 6.5 0 0 0 13 0 C18.5 10.5 12 3 12 3 Z" fill="#e3262b" stroke="#fff" stroke-width="1"/><path d="M9 15 a3 3 0 0 0 2.5 3" stroke="#fff" stroke-opacity=".6" fill="none" stroke-width="1.2" stroke-linecap="round"/>'],
    fratura: ['Fratura', '<g stroke="#f1ead8" stroke-width="3.4" stroke-linecap="round"><path d="M4.5 19.5 L10 14"/><path d="M14 10 L19.5 4.5"/></g><g fill="#f1ead8"><circle cx="4" cy="17.5" r="2"/><circle cx="6.5" cy="20" r="2"/><circle cx="17.5" cy="4" r="2"/><circle cx="20" cy="6.5" r="2"/></g><path d="M9.5 9 L12 12 L10.5 13 L13 16" fill="none" stroke="#e3262b" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>'],
    lento: ['Lento', '<path d="M6 3 H12 V11 L19 14 C20 14.5 20 16 20 17 V18 H5 V3 Z" fill="#c9ced6" stroke="#fff" stroke-width=".8" stroke-linejoin="round"/><path d="M5 18 H20 V20 H5 Z" fill="#6b7280"/><path d="M19 6 V11 M16.5 8.5 L19 11.5 L21.5 8.5" fill="none" stroke="#f08a24" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" transform="translate(0 0)"/>'],
    mira: ['Mira tremida', '<circle cx="12" cy="12" r="7" fill="none" stroke="#fff" stroke-width="1.4"/><circle cx="13.5" cy="11" r="7" fill="none" stroke="#f08a24" stroke-opacity=".7" stroke-width="1" stroke-dasharray="2 2"/><path d="M12 2 V7 M12 17 V22 M2 12 H7 M17 12 H22" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/><circle cx="12" cy="12" r="1.2" fill="#e3262b"/>'],
    folego: ['Folego', '<path d="M12 4 V12" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/><path d="M11 7 C8 6 4 10 4 16 C4 19 5 20 7 20 C9.5 20 11 18.5 11 16 Z" fill="#7fc4ff" stroke="#fff" stroke-width=".8"/><path d="M13 7 C16 6 20 10 20 16 C20 19 19 20 17 20 C14.5 20 13 18.5 13 16 Z" fill="#7fc4ff" stroke="#fff" stroke-width=".8"/>'],
    atordoado: ['Atordoado', '<g fill="#f2d43a" stroke="#fff" stroke-width=".5" stroke-linejoin="round"><path d="M12 2 L13.6 7.4 L19 9 L13.6 10.6 L12 16 L10.4 10.6 L5 9 L10.4 7.4 Z"/><path d="M5.5 14 L6.4 16.6 L9 17.5 L6.4 18.4 L5.5 21 L4.6 18.4 L2 17.5 L4.6 16.6 Z"/><path d="M18.5 14 L19.4 16.6 L22 17.5 L19.4 18.4 L18.5 21 L17.6 18.4 L15 17.5 L17.6 16.6 Z"/></g>'],
    furia: ['Furia', '<path d="M12 2 C13 6 18 8 18 14 C18 18 15.5 21.5 12 21.5 C8.5 21.5 6 18.5 6 15 C6 12.5 7.5 11 8.5 9.5 C9 11 10 12 11 12 C10.5 8 10.5 5 12 2 Z" fill="#f08a24" stroke="#fff" stroke-width=".8" stroke-linejoin="round"/><path d="M12 12.5 C13.5 14.5 15 15.5 15 17.5 C15 19.5 13.5 20.5 12 20.5 C10.5 20.5 9 19.5 9 17.5 C9 16 11 15 12 12.5 Z" fill="#f2d43a"/>'],
    egide: ['Egide', '<path d="M12 2.5 L20 5.5 V12 C20 17 16.5 20.5 12 22 C7.5 20.5 4 17 4 12 V5.5 Z" fill="#3f7fd9" stroke="#fff" stroke-width="1" stroke-linejoin="round"/><circle cx="9.3" cy="10" r="2.3" fill="#fff"/><circle cx="14.7" cy="10" r="2.3" fill="#fff"/><circle cx="9.3" cy="10" r="1" fill="#1b2a44"/><circle cx="14.7" cy="10" r="1" fill="#1b2a44"/><path d="M10.8 12.2 H13.2 L12 14.8 Z" fill="#f2d43a"/>'],
    cura: ['Cura', '<path d="M9 3 H15 V9 H21 V15 H15 V21 H9 V15 H3 V9 H9 Z" fill="#3fcf6b" stroke="#fff" stroke-width="1" stroke-linejoin="round"/>'],
    veneno: ['Veneno', '<path d="M12 2.5 C7 2.5 4.5 6 4.5 10 C4.5 12.5 5.5 14 7 15 V19 H17 V15 C18.5 14 19.5 12.5 19.5 10 C19.5 6 17 2.5 12 2.5 Z" fill="#9be15d" stroke="#fff" stroke-width=".8" stroke-linejoin="round"/><circle cx="8.8" cy="10.5" r="2.2" fill="#1b2a14"/><circle cx="15.2" cy="10.5" r="2.2" fill="#1b2a14"/><path d="M12 13 L10.8 15 H13.2 Z" fill="#1b2a14"/><path d="M9.5 19 V16.8 M12 19 V16.8 M14.5 19 V16.8" stroke="#1b2a14" stroke-width="1"/>']
  };

  var CSS = [
    '.hc-raiz{display:flex;flex-direction:column;align-items:center;gap:4px;pointer-events:none;user-select:none;-webkit-user-select:none;width:124px;max-width:100%}',
    '.hc-figs{display:flex;gap:6px;justify-content:center;filter:drop-shadow(0 2px 3px rgba(0,0,0,.55))}',
    '.hc-fig{width:58px;height:auto;aspect-ratio:64/180;overflow:visible;display:block}',
    '.hc-p{fill:#9aa0a6;fill-opacity:.35;stroke:#fff;stroke-opacity:.85;stroke-width:.8;stroke-linejoin:round;transition:fill .25s ease,fill-opacity .25s ease,stroke .25s ease,stroke-opacity .25s ease}',
    '.hc-n1{fill:#f2d43a;fill-opacity:.8}',
    '.hc-n2{fill:#f08a24;fill-opacity:.85}',
    '.hc-n3{fill:#e3262b;fill-opacity:.9;animation:hc-pulso 1.6s ease-in-out infinite}',
    '.hc-n4{fill:#2a0d0d;fill-opacity:.95;stroke:#8a1414;stroke-opacity:1;animation:hc-pulso 2.2s ease-in-out infinite}',
    '@keyframes hc-pulso{0%,100%{opacity:1}50%{opacity:.62}}',
    '.hc-ef{display:flex;flex-wrap:wrap;gap:3px;justify-content:center;min-height:0}',
    '.hc-ef svg{width:18px;height:18px;filter:drop-shadow(0 1px 1.5px rgba(0,0,0,.7))}',
    '.hc-kit{pointer-events:auto;position:relative;min-width:44px;min-height:44px;padding:0;border:0;background:transparent;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation;display:none}',
    '.hc-kit.hc-on{display:block}',
    '.hc-kit .hc-cx{position:absolute;left:6px;top:6px;width:32px;height:32px;border-radius:6px;background:#c81e24;border:1.5px solid #fff;box-shadow:0 2px 4px rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center}',
    '.hc-kit .hc-cx svg{width:20px;height:20px}',
    '.hc-kit .hc-num{position:absolute;right:0;bottom:0;min-width:16px;height:16px;line-height:16px;padding:0 3px;border-radius:8px;background:#111;color:#fff;font:700 11px/16px system-ui,sans-serif;text-align:center;border:1px solid #fff}',
    '.hc-kit:active .hc-cx{transform:scale(.92)}',
    '.hc-kit[disabled]{opacity:.4;cursor:default}'
  ].join('');

  function montar(elPai) {
    if (raiz || !elPai) return;
    if (!document.getElementById('hc-style')) {
      var st = document.createElement('style');
      st.id = 'hc-style'; st.textContent = CSS;
      document.head.appendChild(st);
    }
    raiz = document.createElement('div');
    raiz.className = 'hc-raiz';
    raiz.innerHTML = '<div class="hc-figs">' + figura('f') + figura('c') + '</div><div class="hc-ef"></div>' +
      '<button type="button" class="hc-kit" aria-label="Kit medico" disabled><span class="hc-cx"><svg viewBox="0 0 24 24"><path d="M9 3 H15 V9 H21 V15 H15 V21 H9 V15 H3 V9 H9 Z" fill="#fff"/></svg></span><span class="hc-num">0</span></button>';
    elPai.appendChild(raiz);
    efRow = raiz.querySelector('.hc-ef');
    kitBtn = raiz.querySelector('.hc-kit');
    kitNum = raiz.querySelector('.hc-num');
    kitBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (kitN > 0 && typeof HUDCorpo.aoUsarKit === 'function') HUDCorpo.aoUsarKit();
    });
  }

  function els(regiao) {
    return raiz ? raiz.querySelectorAll('[data-regiao="' + regiao + '"]') : [];
  }

  function definir(regiao, nivel) {
    if (!raiz) return;
    var n = Math.max(0, Math.min(4, Math.round(+nivel) || 0));
    estado[regiao] = n;
    var l = els(regiao);
    for (var i = 0; i < l.length; i++) l[i].setAttribute('class', 'hc-p hc-n' + n);
  }

  function piscar(regiao) {
    if (!raiz) return;
    var l = els(regiao);
    for (var i = 0; i < l.length; i++) {
      var e = l[i];
      if (!e.animate) continue;
      try {
        e.animate([
          { filter: 'drop-shadow(0 0 0 rgba(255,255,255,0)) brightness(1)' },
          { filter: 'drop-shadow(0 0 3px #fff) drop-shadow(0 0 5px #ff3030) brightness(2.2)', offset: 0.3 },
          { filter: 'drop-shadow(0 0 0 rgba(255,255,255,0)) brightness(1)' }
        ], { duration: 350, easing: 'ease-out' });
      } catch (x) {}
    }
  }

  function efeitos(lista) {
    if (!raiz) return;
    var h = '';
    (lista || []).forEach(function (id) {
      var ic = ICONES[id];
      if (ic) h += '<svg viewBox="0 0 24 24" role="img" data-ef="' + id + '"><title>' + ic[0] + '</title>' + ic[1] + '</svg>';
    });
    efRow.innerHTML = h;
  }

  function kits(n) {
    if (!raiz) return;
    kitN = Math.max(0, Math.floor(+n) || 0);
    kitNum.textContent = kitN;
    kitBtn.disabled = kitN === 0;
    kitBtn.classList.add('hc-on');
  }

  function reset() {
    if (!raiz) return;
    var l = raiz.querySelectorAll('.hc-p');
    for (var i = 0; i < l.length; i++) l[i].setAttribute('class', 'hc-p hc-n0');
    estado = {};
    efRow.innerHTML = '';
    kitN = 0; kitNum.textContent = '0'; kitBtn.disabled = true;
    kitBtn.classList.remove('hc-on');
  }

  return { montar: montar, definir: definir, piscar: piscar, efeitos: efeitos, kits: kits, reset: reset, aoUsarKit: null };
})();
