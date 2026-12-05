#!/bin/bash
# Junta as partes em atena/index.html e confere a sintaxe do script.
set -e
cd "$(dirname "$0")"
cat 00_head.html 01_base.js 02_corpos.js 03_combate.js 03b_efeitos.js 05_feridas.js 04_jogo.js 06_batalha.js 06b_arena.js 07_primeira_pessoa.js 11_hud_corpo.js 12_armas.js 13_vfx.js 10_atena.js 09_inicio.js > ../index.html
python3 - <<'PY'
s = open('../index.html').read()
a = s.index('<script>\n(function'); b = s.rindex('</script>')
open('/tmp/claude-0/_atena_check.js', 'w').write(s[a + 8:b])
PY
node --check /tmp/claude-0/_atena_check.js && echo "MONTADO: atena/index.html"
