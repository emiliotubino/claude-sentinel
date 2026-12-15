"""Gera a página que o app da ilha mostra, a partir de arte/src e das imagens processadas de cada tema.

- macos/Recursos/ilha.html: só os temas do repositório (vai para o Git);
- macos/Recursos/ilha-local.html: também os temas de arte/temas-locais/ (fora do Git), quando houver.
  O empacotar.sh usa esta quando ela existe.

Uso: python3 -I arte/processar.py   (só quando as imagens mudarem)
     python3 -I arte/build.py
"""
import base64, json, os

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SRC = os.path.join(HERE, 'src')
TEMAS = [('cavaleiro', os.path.join(HERE, 'assets'), False)]
LOCAIS = os.path.join(HERE, 'temas-locais')
if os.path.isdir(LOCAIS):
    for nome in sorted(os.listdir(LOCAIS)):
        pasta = os.path.join(LOCAIS, nome, 'assets')
        if os.path.exists(os.path.join(pasta, 'sprites.json')):
            TEMAS.append((nome, pasta, True))


def ler(nome):
    return open(os.path.join(SRC, nome), encoding='utf-8').read()


def b64(caminho):
    return base64.b64encode(open(caminho, 'rb').read()).decode()


def montar(temas):
    metas, imgs = {}, []
    for tema, pasta, _ in temas:
        meta = json.load(open(os.path.join(pasta, 'sprites.json')))
        metas[tema] = meta
        prefixo = 'a-' if tema == 'cavaleiro' else f'a-{tema}-'
        nomes = ['fundo'] + [n for k in meta if k not in ('fundo', 'escala') for n in (k, k + '-mask')]
        for nome in nomes:
            png = nome.endswith('-mask')
            arq = os.path.join(pasta, nome + ('.png' if png else '.jpg'))
            imgs.append(f'<img id="{prefixo}{nome}" alt="" src="data:image/{"png" if png else "jpeg"};base64,{b64(arq)}">')
    js = ler('sentinela.js').replace('__META__', json.dumps(metas, separators=(',', ':'))).replace('__FONTE__', 'ilha')
    assert '</script' not in js.lower()
    cena = ler('sentinela.html').replace('<!--IMAGENS-->', '\n'.join(imgs))
    icone = 'data:image/png;base64,' + b64(os.path.join(HERE, 'icone.png'))
    return ('<!doctype html>\n<meta charset="utf-8">\n<!-- Claude Sentinel: ilha do Mac. Gerado por arte/build.py. -->\n'
            + '<style>\n' + ler('sentinela.css') + ler('ilha.css') + '</style>\n'
            + ler('ilha.html').replace('<!--CENA-->', cena).replace('<!--ICONE-->', icone)
            + '\n<script>\n' + js + '</script>\n<script>\n' + ler('ilha.js') + '</script>\n')


def gravar(nome, html, temas):
    out = os.path.join(ROOT, 'macos', 'Recursos', nome)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    open(out, 'w', encoding='utf-8').write(html)
    print('Ilha do Mac:', os.path.relpath(out, ROOT), round(len(html.encode()) / 1024), 'KB, temas:', ', '.join(t[0] for t in temas))


publicos = [t for t in TEMAS if not t[2]]
gravar('ilha.html', montar(publicos), publicos)
local = os.path.join(ROOT, 'macos', 'Recursos', 'ilha-local.html')
if len(publicos) < len(TEMAS):
    gravar('ilha-local.html', montar(TEMAS), TEMAS)
elif os.path.exists(local):
    os.remove(local)
