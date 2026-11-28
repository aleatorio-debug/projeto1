#!/usr/bin/env python3
"""Assa a cor da textura (colormap) nos vertices de 6 armas Kenney (CC0) -> modelos/armas.json."""
import json, math, os, struct, sys
from collections import Counter
from PIL import Image

BASE = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'modelos'))
ARMAS = os.path.join(BASE, 'armas')
# nome -> (arquivo, pasta onde procurar a textura relativa ao GLB)
# As duas packs usam "Textures/colormap.png" com imagens DIFERENTES; a do survival-kit fica em armas/survival-kit/.
MODELOS = {
    'espada': ('weapon-sword.glb', ''),
    'lanca': ('weapon-spear.glb', ''),
    'escudoRedondo': ('shield-round.glb', ''),
    'escudoRetangular': ('shield-rectangle.glb', ''),
    'machado': ('tool-axe.glb', 'survival-kit'),
    'martelo': ('tool-hammer.glb', 'survival-kit'),
}
NCOMP = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
FMT = {5126: 'f', 5123: 'H', 5125: 'I', 5121: 'B', 5120: 'b', 5122: 'h'}
NORM = {5121: 255.0, 5123: 65535.0, 5120: 127.0, 5122: 32767.0}
TT_SEEN = []


def ler_glb(path):
    d = open(path, 'rb').read()
    magic, ver, total = struct.unpack('<4sII', d[:12])
    assert magic == b'glTF', 'nao e GLB'
    off, js, binc = 12, None, b''
    while off < total:
        ln, tp = struct.unpack('<II', d[off:off + 8])
        ch = d[off + 8:off + 8 + ln]
        if tp == 0x4E4F534A: js = json.loads(ch)
        elif tp == 0x004E4942 and not binc: binc = ch
        off += 8 + ln
    return js, binc


def acessor(js, binc, i):
    a = js['accessors'][i]
    bv = js['bufferViews'][a['bufferView']]
    n, ct = NCOMP[a['type']], a['componentType']
    sz = struct.calcsize('<' + FMT[ct])
    stride = bv.get('byteStride') or sz * n
    base = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    out = []
    for k in range(a['count']):
        o = base + k * stride
        v = struct.unpack_from('<' + FMT[ct] * n, binc, o)
        if a.get('normalized') and ct in NORM:
            v = tuple(max(x / NORM[ct], -1.0) for x in v)
        out.append(v)
    return out


def mmul(a, b):  # column-major 4x4
    return [sum(a[k * 4 + r] * b[c * 4 + k] for k in range(4)) for c in range(4) for r in range(4)]


def local(n):
    if 'matrix' in n: return list(n['matrix'])
    t = n.get('translation', [0, 0, 0]); q = n.get('rotation', [0, 0, 0, 1]); s = n.get('scale', [1, 1, 1])
    x, y, z, w = q
    r = [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
         [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
         [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]
    m = [0.0] * 16
    for c in range(3):
        for rr in range(3): m[c * 4 + rr] = r[rr][c] * s[c]
    m[12], m[13], m[14], m[15] = t[0], t[1], t[2], 1.0
    return m


def tpt(m, p):
    return [m[0 + r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r] for r in range(3)]


def tnor(m, p):  # parte rotacao (inversa transposta para escala nao uniforme)
    a = [[m[c * 4 + r] for c in range(3)] for r in range(3)]
    det = (a[0][0] * (a[1][1] * a[2][2] - a[1][2] * a[2][1]) - a[0][1] * (a[1][0] * a[2][2] - a[1][2] * a[2][0])
           + a[0][2] * (a[1][0] * a[2][1] - a[1][1] * a[2][0]))
    if abs(det) < 1e-12: M = a
    else:
        c = [[0] * 3 for _ in range(3)]
        for i in range(3):
            for j in range(3):
                mi = [[a[r][k] for k in range(3) if k != j] for r in range(3) if r != i]
                c[i][j] = ((-1) ** (i + j)) * (mi[0][0] * mi[1][1] - mi[0][1] * mi[1][0])
        M = [[c[i][j] / det for j in range(3)] for i in range(3)]  # inversa transposta = cofator/det
    v = [M[r][0] * p[0] + M[r][1] * p[1] + M[r][2] * p[2] for r in range(3)]
    l = math.sqrt(sum(x * x for x in v)) or 1.0
    return [x / l for x in v]


def imagem(js, glb_dir, tex_dir, cache, i):
    if i in cache: return cache[i]
    im = js['images'][i]
    if 'uri' in im:
        if im['uri'].startswith('data:'):
            import base64, io
            img = Image.open(io.BytesIO(base64.b64decode(im['uri'].split(',', 1)[1])))
        else:
            img = Image.open(os.path.join(glb_dir, tex_dir, im['uri']))
    else:
        raise SystemExit('imagem embutida nao esperada aqui')
    cache[i] = img.convert('RGB')
    return cache[i]


def uv_transform(u, v, tt):
    sx, sy = tt.get('scale', [1, 1]); rot = tt.get('rotation', 0.0); ox, oy = tt.get('offset', [0, 0])
    u, v = u * sx, v * sy
    c, s = math.cos(rot), math.sin(rot)
    return ox + c * u + s * v, oy - s * u + c * v  # R = [[cos,sin],[-sin,cos]] (spec), depois T


def assar(nome, arq, tex_dir):
    path = os.path.join(ARMAS, arq)
    js, binc = ler_glb(path)
    cache = {}
    P, N, C, I = [], [], [], []
    cena = js['scenes'][js.get('scene', 0)]

    def visita(ni, pai):
        n = js['nodes'][ni]
        m = mmul(pai, local(n))
        if 'mesh' in n:
            for prim in js['meshes'][n['mesh']]['primitives']:
                if prim.get('mode', 4) != 4: raise SystemExit(f'{arq}: primitiva nao-triangulo')
                at = prim['attributes']
                pos = acessor(js, binc, at['POSITION'])
                nor = acessor(js, binc, at['NORMAL']) if 'NORMAL' in at else [(0, 1, 0)] * len(pos)
                mat = js['materials'][prim['material']] if 'material' in prim else {}
                pbr = mat.get('pbrMetallicRoughness', {})
                fac = pbr.get('baseColorFactor', [1, 1, 1, 1])[:3]
                bt = pbr.get('baseColorTexture')
                uvs = img = tt = None
                if bt:
                    tc = bt.get('texCoord', 0)
                    tt = (bt.get('extensions') or {}).get('KHR_texture_transform')
                    if tt:
                        TT_SEEN.append((arq, tt))
                        tc = tt.get('texCoord', tc)
                    if f'TEXCOORD_{tc}' not in at: raise SystemExit(f'{arq}: sem TEXCOORD_{tc}')
                    uvs = acessor(js, binc, at[f'TEXCOORD_{tc}'])
                    img = imagem(js, os.path.dirname(path), tex_dir, cache, js['textures'][bt['index']]['source'])
                if 'indices' in prim: idx = [x[0] for x in acessor(js, binc, prim['indices'])]
                else: idx = list(range(len(pos)))
                off = len(P) // 3
                for k, p in enumerate(pos):
                    P.extend(tpt(m, p)); N.extend(tnor(m, nor[k]))
                    if img:
                        u, v = uvs[k]
                        if tt: u, v = uv_transform(u, v, tt)
                        w, h = img.size
                        px = img.getpixel((int(round((u % 1.0) * (w - 1))), int(round((v % 1.0) * (h - 1)))))
                        C.extend(px[j] / 255.0 * fac[j] for j in range(3))
                    else:
                        C.extend(fac)
                I.extend(i + off for i in idx)
        for c in n.get('children', []): visita(c, m)

    ident = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
    for r in cena['nodes']: visita(r, ident)
    xs, ys, zs = P[0::3], P[1::3], P[2::3]
    return {
        'pos': [round(x, 4) for x in P], 'nor': [round(x, 3) for x in N], 'cor': [round(x, 3) for x in C],
        'idx': I, 'min': [round(min(xs), 4), round(min(ys), 4), round(min(zs), 4)],
        'max': [round(max(xs), 4), round(max(ys), 4), round(max(zs), 4)],
    }


def main():
    out = {nome: assar(nome, a, t) for nome, (a, t) in MODELOS.items()}
    dest = os.path.join(BASE, 'armas.json')
    with open(dest, 'w') as f: json.dump(out, f, separators=(',', ':'))
    for nome, m in out.items():
        mn, mx = m['min'], m['max']
        ext = [mx[i] - mn[i] for i in range(3)]
        eixo = 'xyz'[ext.index(max(ext))]
        cores = Counter('#%02x%02x%02x' % tuple(round(m['cor'][i + j] * 255) for j in range(3)) for i in range(0, len(m['cor']), 3))
        print(f"{nome}: {len(m['pos']) // 3} verts, {len(m['idx']) // 3} tris, min={mn} max={mx}, eixo longo={eixo}")
        print('   cores:', ' '.join(f'{c} x{n}' for c, n in cores.most_common(5)))
    print('KHR_texture_transform:', sorted({(a, json.dumps(t, sort_keys=True)) for a, t in TT_SEEN}) or 'nao apareceu')
    print('armas.json bytes:', os.path.getsize(dest))


if __name__ == '__main__':
    main()
