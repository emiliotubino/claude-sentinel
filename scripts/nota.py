#!/usr/bin/env python3
"""MindNote do Claude Sentinel: anotações separadas por arquivo, que aparecem na aba MindNote da ilha do Mac.

Cada nota é um arquivo .md em ~/.claude-sentinel/notas/ (o nome do arquivo é o título da nota). Uso:
  nota.py lista                     # notas, fixadas primeiro, depois as mais recentes
  nota.py ler <nota>                # mostra o texto (aceita parte do nome)
  nota.py anotar <nota> "<texto>"   # acrescenta no fim; cria a nota se não existir
  nota.py criar <nota> ["<texto>"]  # cria uma nota nova (falha se já existir)
  nota.py buscar "<termo>"          # procura no nome e no texto, sem ligar para acentos
"""
import json
import os
import re
import sys
import time
import unicodedata

PASTA = os.path.join(os.path.expanduser('~'), '.claude-sentinel', 'notas')
FIXADAS = os.path.join(os.path.expanduser('~'), '.claude-sentinel', 'notas.json')


def sem_acento(t):
    return ''.join(c for c in unicodedata.normalize('NFD', t.lower()) if unicodedata.category(c) != 'Mn')


def nome_limpo(nome):
    """O mesmo que a ilha faz: sem barras, sem ponto no começo, até 80 letras."""
    nome = re.sub(r'[/\\:\x00-\x1f]', ' ', nome)
    nome = re.sub(r'\s+', ' ', nome).strip().lstrip('.').strip()
    nome = nome[:-3] if nome.lower().endswith('.md') else nome
    return nome[:80].strip()


def notas():
    try:
        arquivos = [a for a in os.listdir(PASTA) if a.endswith('.md') and not a.startswith('.')]
    except OSError:
        return []
    try:
        fixadas = set(json.load(open(FIXADAS, encoding='utf-8')).get('fixadas', []))
    except (OSError, ValueError, AttributeError):
        fixadas = set()
    lista = []
    for a in arquivos:
        caminho = os.path.join(PASTA, a)
        lista.append({'nome': a[:-3], 'caminho': caminho, 'em': os.path.getmtime(caminho), 'fixada': a[:-3] in fixadas})
    return sorted(lista, key=lambda n: (not n['fixada'], -n['em']))


def achar(alvo, criar=False):
    alvo_limpo = nome_limpo(alvo)
    if not alvo_limpo:
        sys.exit('Diga o nome da nota.')
    todas = notas()
    for n in todas:
        if n['nome'].lower() == alvo_limpo.lower():
            return n
    achadas = [n for n in todas if sem_acento(alvo_limpo) in sem_acento(n['nome'])]
    if len(achadas) == 1:
        return achadas[0]
    if criar:
        return {'nome': alvo_limpo, 'caminho': os.path.join(PASTA, alvo_limpo + '.md'), 'nova': True}
    nomes = ', '.join(n['nome'] for n in achadas) or 'nenhuma'
    sys.exit(f'Nenhuma nota única com "{alvo}" (encontradas: {nomes}). Use `lista`.')


def ler_texto(caminho):
    try:
        return open(caminho, encoding='utf-8').read()
    except OSError:
        return ''


def gravar(caminho, texto):
    os.makedirs(PASTA, exist_ok=True)
    tmp = os.path.join(PASTA, '.gravando.tmp')
    with open(tmp, 'w', encoding='utf-8') as f:
        f.write(texto)
    os.replace(tmp, caminho)


def quando(t):
    return time.strftime('%d/%m %H:%M', time.localtime(t))


def main(args):
    if not args or args[0] in ('-h', '--help'):
        print(__doc__)
        return
    cmd, resto = args[0], args[1:]
    if cmd == 'lista':
        todas = notas()
        if not todas:
            print('Nenhuma nota ainda.')
        for n in todas:
            linhas = len(ler_texto(n['caminho']).splitlines())
            print(f"{'📌 ' if n['fixada'] else ''}{n['nome']}  ({linhas} linhas, {quando(n['em'])})")
    elif cmd == 'ler' and resto:
        n = achar(resto[0])
        print(f"# {n['nome']}\n")
        print(ler_texto(n['caminho']))
    elif cmd in ('anotar', 'criar') and resto:
        n = achar(resto[0], criar=True)
        if cmd == 'criar' and not n.get('nova'):
            sys.exit(f'Já existe a nota "{n["nome"]}". Use `anotar` para acrescentar.')
        texto = ' '.join(resto[1:]).strip()
        antes = ler_texto(n['caminho'])
        if texto:
            novo = (antes.rstrip('\n') + '\n' if antes.strip() else '') + texto + '\n'
        else:
            novo = antes
        gravar(n['caminho'], novo)
        print(f"{'Criei' if n.get('nova') else 'Anotei em'} \"{n['nome']}\" ({n['caminho']}).")
    elif cmd == 'buscar' and resto:
        termo = sem_acento(' '.join(resto))
        achou = False
        for n in notas():
            texto = ler_texto(n['caminho'])
            linhas = [l for l in texto.splitlines() if termo in sem_acento(l)]
            if termo in sem_acento(n['nome']) or linhas:
                achou = True
                print(f"{n['nome']}:")
                for l in linhas[:5]:
                    print(f'  {l.strip()}')
        if not achou:
            print('Nada encontrado.')
    else:
        print(__doc__)
        sys.exit(1)


if __name__ == '__main__':
    main(sys.argv[1:])
