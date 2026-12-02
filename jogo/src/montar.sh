#!/bin/bash
# Junta as partes em jogo/index.html (a página publicada) e confere a sintaxe do script.
set -e
cd "$(dirname "$0")"
cat 00_head.html 01_base.js 02_corpos.js 03_combate.js 03b_efeitos.js 05_feridas.js 04_jogo.js 06_batalha.js 06b_arena.js 07_primeira_pessoa.js 08_online.js 08b_p2p.js 09_inicio.js > ../index.html
python3 - <<'PY'
s = open('../index.html').read()
a = s.index('<script>\n(function'); b = s.rindex('</script>')
open('/tmp/claude-0/_jogo_check.js', 'w').write(s[a + 8:b])
PY
node --check /tmp/claude-0/_jogo_check.js && echo "MONTADO: jogo/index.html"
