"""Gera macos/Recursos/ilha.html (a página que o app da ilha mostra) a partir de arte/src e arte/assets.

Uso: python3 -I arte/processar.py   (só quando as imagens mudarem)
     python3 -I arte/build.py
"""
import base64, json, os

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SRC = os.path.join(HERE, 'src')
ASSETS = os.path.join(HERE, 'assets')


def ler(nome):
    return open(os.path.join(SRC, nome), encoding='utf-8').read()


def b64(caminho):
    return base64.b64encode(open(caminho, 'rb').read()).decode()


meta = json.load(open(os.path.join(ASSETS, 'sprites.json')))
nomes = ['fundo'] + [n for k in meta if k not in ('fundo', 'escala') for n in (k, k + '-mask')]
imgs = []
for nome in nomes:
    png = nome.endswith('-mask')
    arq = os.path.join(ASSETS, nome + ('.png' if png else '.jpg'))
    imgs.append(f'<img id="a-{nome}" alt="" src="data:image/{"png" if png else "jpeg"};base64,{b64(arq)}">')
js = ler('sentinela.js').replace('__META__', json.dumps(meta, separators=(',', ':'))).replace('__FONTE__', 'ilha')
assert '</script' not in js.lower()
cena = ler('sentinela.html').replace('<!--IMAGENS-->', '\n'.join(imgs))
icone = 'data:image/png;base64,' + b64(os.path.join(HERE, 'icone.png'))
html = ('<!doctype html>\n<meta charset="utf-8">\n<!-- Claude Sentinel: ilha do Mac. Gerado por arte/build.py. -->\n'
        + '<style>\n' + ler('sentinela.css') + ler('ilha.css') + '</style>\n'
        + ler('ilha.html').replace('<!--CENA-->', cena).replace('<!--ICONE-->', icone)
        + '\n<script>\n' + js + '</script>\n<script>\n' + ler('ilha.js') + '</script>\n')
out = os.path.join(ROOT, 'macos', 'Recursos', 'ilha.html')
os.makedirs(os.path.dirname(out), exist_ok=True)
open(out, 'w', encoding='utf-8').write(html)
print('Ilha do Mac:', os.path.relpath(out, ROOT), round(len(html.encode()) / 1024), 'KB')
