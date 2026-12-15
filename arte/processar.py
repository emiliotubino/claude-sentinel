"""Prepara as imagens geradas para o widget (só biblioteca padrão do Python).

- Lê os PNGs (RGB 8 bits), reduz pela metade (vizinho mais próximo, mantém o pixel art).
- Remove o fundo magenta, separa os 4 quadros de cada folha e acha o ponto dos pés.
- Grava, por folha: cores em JPEG (via sips) + máscara de recorte em PNG (cinza+alfa).
- Grava o fundo em JPEG e um sprites.json com a posição e a âncora de cada quadro.

Uso: python3 -I arte/processar.py [tema...]   (sem argumento processa todos os temas que tiverem imagens)
"""
import json, os, struct, subprocess, sys, zlib

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'imagens-originais')
# perfil das imagens da ilha (metade do tamanho original, JPEG + máscara)
PERFIS = {
    'html':   {'out': 'assets', 'step': 2, 'step_fundo': 2, 'q': 88, 'q_fundo': 86},
}

# Temas: nome da folha na cena -> arquivo (4 quadros lado a lado, fundo magenta).
# 'local': True = as imagens ficam em arte/temas-locais/<tema>/ (fora do Git) e o resultado também.
TEMAS = {
    'cavaleiro': {
        'src': SRC, 'out': os.path.join(HERE, 'assets'), 'fundo': 'fundo.png',
        'folhas': {
            'luta': 'cavaleiro-golpe.png', 'acena': 'cavaleiro-acenando.png', 'triunfo': 'cavaleiro-triunfo.png',
            'afia': 'cavaleiro-afiando.png', 'escudo': 'cavaleiro-polindo.png',
            'orcAnda': 'orc-andando.png', 'orcCai': 'orc-caindo.png',
        },
    },
    'warhammer': {
        'local': True, 'fundo': 'cidadela.png',
        'folhas': {
            'luta': 'marine-golpe.png', 'tiro': 'marine-tiro.png', 'acena': 'marine-acena.png',
            'triunfo': 'marine-vitoria.png', 'afia': 'marine-limpa.png', 'escudo': 'marine-capacete.png',
            'orcAnda': 'ork-anda.png', 'orcCai': 'ork-cai.png',
        },
    },
}
LOCAIS = os.path.join(HERE, 'temas-locais')
for _n, _t in TEMAS.items():
    if _t.get('local'):
        _t['src'] = os.path.join(LOCAIS, _n); _t['out'] = os.path.join(LOCAIS, _n, 'assets')
ASPECTO = 1894 / 830  # proporção da cena; fundos mais largos são cortados nas laterais


def find(name, src=SRC):
    path = os.path.join(src, name)
    if not os.path.exists(path):
        raise SystemExit('não achei: ' + path)
    return path


def read_png(path):
    data = open(path, 'rb').read()
    assert data[:8] == b'\x89PNG\r\n\x1a\n'
    pos, idat = 8, b''
    while pos < len(data):
        ln, = struct.unpack('>I', data[pos:pos + 4]); typ = data[pos + 4:pos + 8]; body = data[pos + 8:pos + 8 + ln]
        if typ == b'IHDR': w, h, bd, ct, _, _, il = struct.unpack('>IIBBBBB', body); assert bd == 8 and ct == 2 and il == 0
        elif typ == b'IDAT': idat += body
        pos += 12 + ln
    raw = zlib.decompress(idat)
    bpp, stride = 3, w * 3
    out = bytearray(h * stride); prev = bytearray(stride)
    i = 0
    for y in range(h):
        f = raw[i]; line = bytearray(raw[i + 1:i + 1 + stride]); i += 1 + stride
        if f == 1:
            for x in range(bpp, stride): line[x] = (line[x] + line[x - bpp]) & 255
        elif f == 2:
            for x in range(stride): line[x] = (line[x] + prev[x]) & 255
        elif f == 3:
            for x in range(stride): line[x] = (line[x] + (((line[x - bpp] if x >= bpp else 0) + prev[x]) >> 1)) & 255
        elif f == 4:
            for x in range(stride):
                a = line[x - bpp] if x >= bpp else 0; b = prev[x]; c = prev[x - bpp] if x >= bpp else 0
                p = a + b - c; pa = abs(p - a); pb = abs(p - b); pc = abs(p - c)
                line[x] = (line[x] + (a if pa <= pb and pa <= pc else b if pb <= pc else c)) & 255
        out[y * stride:(y + 1) * stride] = line; prev = line
    return w, h, out


def shrink(w, h, px, STEP):
    nw, nh = w // STEP, h // STEP
    out = bytearray(nw * nh * 3)
    for y in range(nh):
        sy = y * STEP * w * 3
        for x in range(nw):
            s = sy + x * STEP * 3; d = (y * nw + x) * 3
            out[d:d + 3] = px[s:s + 3]
    return nw, nh, out


def write_png(path, w, h, px, ct):
    ch = {0: 1, 2: 3, 4: 2, 6: 4}[ct]; stride = w * ch
    raw = b''.join(b'\x00' + bytes(px[y * stride:(y + 1) * stride]) for y in range(h))
    chunk = lambda t, b: struct.pack('>I', len(b)) + t + b + struct.pack('>I', zlib.crc32(t + b) & 0xffffffff)
    open(path, 'wb').write(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, ct, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b''))


def to_jpeg(png, jpg, q):
    subprocess.run(['sips', '-s', 'format', 'jpeg', '-s', 'formatOptions', str(q), png, '--out', jpg], check=True, capture_output=True)
    os.remove(png)


def is_bg(r, g, b):
    # magenta e o "vazamento" rosado nas bordas; sangue e capa vermelha têm azul baixo
    return (r > 120 and b > 120 and g < 0.62 * min(r, b)) or (b > 110 and r > 110 and (r + b) / 2 - g > 85)


def separar_por_pecas(mask, w, h):
    """Rotula as peças conectadas e distribui em 4 quadros pela posição (folha com 4 quadros igualmente espaçados).
    Devolve (dono de cada pixel ou -1, [x0, x1] de cada quadro)."""
    rot = [-1] * (w * h); pecas = []
    for i in range(w * h):
        if not mask[i] or rot[i] >= 0: continue
        n = len(pecas); pilha = [i]; rot[i] = n; xs = []
        while pilha:
            j = pilha.pop(); x = j % w; xs.append(x); y = j // w
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    xx, yy = x + dx, y + dy
                    if 0 <= xx < w and 0 <= yy < h:
                        k = yy * w + xx
                        if mask[k] and rot[k] < 0: rot[k] = n; pilha.append(k)
        pecas.append((sum(xs) / len(xs), len(xs), min(xs), max(xs) + 1))
    # centros iniciais: quartos da largura ocupada; depois ajusta como k-médias (pesado pelo tamanho)
    lo = min(p[2] for p in pecas); hi = max(p[3] for p in pecas)
    centros = [lo + (hi - lo) * (k + .5) / 4 for k in range(4)]
    for _ in range(10):
        grupo = [min(range(4), key=lambda k: abs(p[0] - centros[k])) for p in pecas]
        for k in range(4):
            ps = [p for p, g in zip(pecas, grupo) if g == k]
            if ps: centros[k] = sum(p[0] * p[1] for p in ps) / sum(p[1] for p in ps)
    dono = [grupo[r] if r >= 0 else -1 for r in rot]
    caixas = []
    for k in range(4):
        ps = [p for p, g in zip(pecas, grupo) if g == k]
        caixas.append([min(p[2] for p in ps), max(p[3] for p in ps)])
    return dono, caixas


def crop_aspecto(w, h, px):
    nw = min(w, round(h * ASPECTO))
    x0 = (w - nw) // 2
    out = bytearray(nw * h * 3)
    for y in range(h):
        out[y * nw * 3:(y + 1) * nw * 3] = px[(y * w + x0) * 3:(y * w + x0 + nw) * 3]
    return nw, h, out


def processar(tema, perfil='html'):
    P = PERFIS[perfil]; T = TEMAS[tema]
    OUT = T['out']
    if not os.path.isdir(T['src']):
        print(tema, '(sem imagens, pulado)'); return
    os.makedirs(OUT, exist_ok=True)
    meta = {}
    for name, prefix in T['folhas'].items():
        w, h, px = shrink(*read_png(find(prefix, T['src'])), P['step'])
        mask = bytearray(w * h)
        for i in range(w * h):
            r, g, b = px[i * 3], px[i * 3 + 1], px[i * 3 + 2]
            mask[i] = 0 if is_bg(r, g, b) else 1
        # remove pontinhos soltos (ruído): precisa de pelo menos 2 vizinhos opacos
        clean = bytearray(mask)
        for y in range(1, h - 1):
            for x in range(1, w - 1):
                i = y * w + x
                if mask[i] and mask[i - 1] + mask[i + 1] + mask[i - w] + mask[i + w] < 2: clean[i] = 0
        mask = clean
        cols = [sum(mask[y * w + x] for y in range(h)) for x in range(w)]
        runs, x = [], 0
        while x < w:
            if cols[x] >= 2:
                s = x
                while x < w and cols[x] >= 2: x += 1
                runs.append([s, x])
            else: x += 1
        merged = []
        for r in runs:  # junta partes separadas por vãos pequenos
            if merged and r[0] - merged[-1][1] < 3: merged[-1][1] = r[1]
            else: merged.append(r)
        merged = [r for r in merged if sum(cols[r[0]:r[1]]) > 40]
        while len(merged) > 4:  # junta os vizinhos mais próximos até sobrarem 4 quadros
            gi = min(range(len(merged) - 1), key=lambda i: merged[i + 1][0] - merged[i][1])
            merged[gi] = [merged[gi][0], merged[gi + 1][1]]; del merged[gi + 1]
        dono = None  # quadros que se encostam: separa por peças (componentes conectados) em vez de colunas
        if len(merged) < 4:
            dono, merged = separar_por_pecas(mask, w, h)
        assert len(merged) == 4, (name, merged)
        no_quadro = (lambda s, q: mask[s]) if dono is None else (lambda s, q: mask[s] and dono[s] == q)

        frames, pad, ax = [], 2, 0
        crops = []
        for q, (x0, x1) in enumerate(merged):
            rows = [y for y in range(h) if any(no_quadro(y * w + x, q) for x in range(x0, x1))]
            y0, y1 = rows[0], rows[-1] + 1
            fw, fh = x1 - x0, y1 - y0
            low = [(x - x0) for y in range(y1 - max(4, fh // 4), y1) for x in range(x0, x1) if no_quadro(y * w + x, q)]
            anchor = sum(low) / len(low)
            crops.append((x0, y0, fw, fh, anchor))
        aw = sum(c[2] for c in crops) + pad * (len(crops) + 1); ah = max(c[3] for c in crops) + pad * 2
        rgb = bytearray(aw * ah * 3); alpha = bytearray(aw * ah * 2)
        for i in range(aw * ah): rgb[i * 3:i * 3 + 3] = b'\x16\x12\x1a'  # fundo escuro: borda do JPEG casa com o contorno
        cx = pad
        for q, (x0, y0, fw, fh, anchor) in enumerate(crops):
            for yy in range(fh):
                for xx in range(fw):
                    s = (y0 + yy) * w + x0 + xx; d = (pad + yy) * aw + cx + xx
                    if no_quadro(s, q):
                        rgb[d * 3:d * 3 + 3] = px[s * 3:s * 3 + 3]; alpha[d * 2 + 1] = 255
            frames.append({'x': cx, 'y': pad, 'w': fw, 'h': fh, 'ax': round(anchor, 1), 'ay': fh})
            cx += fw + pad
        write_png(os.path.join(OUT, name + '.png'), aw, ah, rgb, 2)
        to_jpeg(os.path.join(OUT, name + '.png'), os.path.join(OUT, name + '.jpg'), P['q'])
        write_png(os.path.join(OUT, name + '-mask.png'), aw, ah, alpha, 4)
        meta[name] = {'w': aw, 'h': ah, 'frames': frames}
        print(name, 'quadros:', [(f['w'], f['h']) for f in frames])

    w, h, px = crop_aspecto(*shrink(*read_png(find(T['fundo'], T['src'])), P['step_fundo']))
    write_png(os.path.join(OUT, 'fundo.png'), w, h, px, 2)
    to_jpeg(os.path.join(OUT, 'fundo.png'), os.path.join(OUT, 'fundo.jpg'), P['q_fundo'])
    meta['fundo'] = {'w': w, 'h': h}
    meta['escala'] = P['step']
    json.dump(meta, open(os.path.join(OUT, 'sprites.json'), 'w'), indent=1)
    print('fundo', w, h)
    total = sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT))
    print(tema, '->', os.path.relpath(OUT, HERE), round(total / 1024), 'KB')


if __name__ == '__main__':
    for tema in (sys.argv[1:] or TEMAS):
        processar(tema)
