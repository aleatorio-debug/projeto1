# Junta src/*.js dentro de src/00_shell.html e gera o HTML único.
import glob, os, sys
root=os.path.dirname(os.path.abspath(__file__))
shell=open(os.path.join(root,'src','00_shell.html'),encoding='utf-8').read()
js='\n'.join(open(f,encoding='utf-8').read() for f in sorted(glob.glob(os.path.join(root,'src','*.js'))))
body=shell.replace('/*__JS__*/',js)
out=sys.argv[1] if len(sys.argv)>1 else os.path.join(root,'minisociedade_v1.html')
full='<!doctype html>\n<html lang="pt-BR">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'+body.replace('<div id="app">','</head>\n<body>\n<div id="app">',1)+'\n</body>\n</html>\n'
open(out,'w',encoding='utf-8').write(full)
if len(sys.argv)>2: open(sys.argv[2],'w',encoding='utf-8').write(body)  # versão artifact (sem doctype/head/body)
print('ok',len(full)//1024,'KB')
