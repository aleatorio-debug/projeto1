#!/bin/bash
# Junta as partes em jogo/index.html (a página publicada) e confere a sintaxe do script.
set -e
cd "$(dirname "$0")"
cat 00_head.html 01_base.js 02_corpos.js 03_combate.js 04_jogo.js > ../index.html
python3 - <<'PY'
s = open('../index.html').read()
a = s.index('<script>\n(function'); b = s.rindex('</script>')
open('/tmp/_jogo_check.js', 'w').write(s[a + 8:b])
PY
node --check /tmp/_jogo_check.js && echo "MONTADO: jogo/index.html"
