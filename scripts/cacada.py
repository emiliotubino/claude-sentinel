#!/usr/bin/env python3
"""HUNTINGS do Claude Sentinel: a lista de caçadas (tarefas) que aparece na ilha do Mac.

Guarda tudo em ~/.claude-sentinel/cacadas.json. Uso:
  cacada.py nova "Corrigir o login" [--prioridade baixa|media|alta|urgente] [--projeto nome]
  cacada.py lista                 # caçadas abertas (e as concluídas hoje)
  cacada.py concluir <id|texto>   # marca como feita (aceita parte do título)
  cacada.py apagar <id|texto>

Recompensa em hours, pela prioridade: baixa 1, média 2, alta 4, urgente 8.
Uma caçada aberta continua valendo para o dia seguinte até ser concluída.
"""
import json
import os
import secrets
import sys
import time

ARQUIVO = os.path.join(os.path.expanduser('~'), '.claude-sentinel', 'cacadas.json')
HOURS = {'baixa': 1, 'media': 2, 'alta': 4, 'urgente': 8}
SINONIMOS = {'média': 'media', 'low': 'baixa', 'medium': 'media', 'high': 'alta', 'urgent': 'urgente'}


def hoje():
    return time.strftime('%Y-%m-%d')


def ler():
    try:
        dados = json.load(open(ARQUIVO, encoding='utf-8'))
        if isinstance(dados.get('cacadas'), list):
            return dados
    except (OSError, ValueError, AttributeError):
        pass
    return {'cacadas': []}


def gravar(dados):
    os.makedirs(os.path.dirname(ARQUIVO), exist_ok=True)
    tmp = ARQUIVO + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(dados, f, ensure_ascii=False, indent=1)
    os.replace(tmp, ARQUIVO)


def achar(dados, alvo):
    alvo = alvo.strip().lower()
    abertas = [c for c in dados['cacadas'] if not c.get('feita')]
    for c in dados['cacadas']:
        if c.get('id') == alvo:
            return c
    achadas = [c for c in abertas if alvo in str(c.get('titulo', '')).lower()]
    if len(achadas) == 1:
        return achadas[0]
    sys.exit(f'Nenhuma caçada única com "{alvo}" ({len(achadas)} encontradas). Use o id de `lista`.')


def main(args):
    if not args or args[0] in ('-h', '--help'):
        print(__doc__)
        return
    acao, resto = args[0], args[1:]
    dados = ler()
    if acao == 'nova':
        prioridade, projeto, titulo = 'media', None, []
        i = 0
        while i < len(resto):
            if resto[i] in ('--prioridade', '-p') and i + 1 < len(resto):
                prioridade = resto[i + 1].lower(); i += 2
            elif resto[i] == '--projeto' and i + 1 < len(resto):
                projeto = resto[i + 1]; i += 2
            else:
                titulo.append(resto[i]); i += 1
        prioridade = SINONIMOS.get(prioridade, prioridade)
        if prioridade not in HOURS:
            sys.exit('Prioridade: baixa, media, alta ou urgente.')
        titulo = ' '.join(titulo).strip()[:200]
        if not titulo:
            sys.exit('Falta o título da caçada.')
        c = {'id': secrets.token_hex(4), 'titulo': titulo, 'prioridade': prioridade, 'criada': hoje(), 'feita': None}
        if projeto:
            c['projeto'] = projeto[:60]
        dados['cacadas'].append(c)
        gravar(dados)
        print(f'Nova caçada {c["id"]}: {titulo} ({prioridade}, {HOURS[prioridade]} hours)')
    elif acao == 'lista':
        d = hoje()
        for c in dados['cacadas']:
            if c.get('feita') and c['feita'] != d:
                continue
            marca = '✓' if c.get('feita') else ' '
            print(f'[{marca}] {c["id"]}  {c["titulo"]}  ({c["prioridade"]}, {HOURS.get(c["prioridade"], 0)} hours, desde {c["criada"]})')
    elif acao in ('concluir', 'apagar') and resto:
        c = achar(dados, ' '.join(resto))
        if acao == 'concluir':
            c['feita'] = hoje()
            print(f'Caçada concluída: {c["titulo"]} (+{HOURS.get(c["prioridade"], 0)} hours)')
        else:
            dados['cacadas'].remove(c)
            print(f'Caçada apagada: {c["titulo"]}')
        gravar(dados)
    else:
        sys.exit(__doc__)


if __name__ == '__main__':
    main(sys.argv[1:])
