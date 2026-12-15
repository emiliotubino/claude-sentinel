#!/usr/bin/env python3
"""Status line do Claude Sentinel: mostra o uso do plano e grava os números para a ilha do Mac.

O Claude Code roda este script a cada atualização da status line, com um JSON na entrada padrão
(https://code.claude.com/docs/en/statusline). Daqui saem:
- uma linha curta: ⚔ 5h 32% · semana 18% · contexto 41%
- ~/.claude-sentinel/uso.json: limites de 5 horas e da semana (% usado e quando reiniciam), o custo estimado
  e o contexto de cada sessão. Só fica neste computador.
"""
import json
import os
import sys
import time

USO = os.path.join(os.path.expanduser('~'), '.claude-sentinel', 'uso.json')


def numero(x):
    try:
        return float(x)
    except (TypeError, ValueError):
        return None


def main():
    try:
        d = json.load(sys.stdin)
    except ValueError:
        d = {}
    limites = d.get('rate_limits') or {}
    cinco = numero((limites.get('five_hour') or {}).get('used_percentage'))
    semana = numero((limites.get('seven_day') or {}).get('used_percentage'))
    contexto = numero((d.get('context_window') or {}).get('used_percentage'))

    partes = []
    if cinco is not None:
        partes.append(f'5h {cinco:.0f}%')
    if semana is not None:
        partes.append(f'semana {semana:.0f}%')
    if contexto is not None:
        partes.append(f'contexto {contexto:.0f}%')
    print('⚔ ' + ' · '.join(partes) if partes else '⚔ Claude Sentinel')

    try:
        uso = json.load(open(USO))
    except (OSError, ValueError):
        uso = {}
    agora = time.time()
    if limites:
        uso['limites'] = {
            k: {'usado': numero((limites.get(k) or {}).get('used_percentage')),
                'reinicia': numero((limites.get(k) or {}).get('resets_at'))}
            for k in ('five_hour', 'seven_day') if limites.get(k)
        }
        uso['limitesEm'] = agora
    sid = str(d.get('session_id') or '')
    if sid:
        sessoes = {k: v for k, v in (uso.get('sessoes') or {}).items() if agora - v.get('em', 0) < 86400}
        sessoes[sid[:48]] = {
            'custo': numero((d.get('cost') or {}).get('total_cost_usd')),
            'contexto': contexto,
            'modelo': (d.get('model') or {}).get('display_name'),
            'nome': os.path.basename(os.path.normpath(str(d.get('cwd') or ''))) or None,
            'em': agora,
        }
        uso['sessoes'] = sessoes
    os.makedirs(os.path.dirname(USO), exist_ok=True)
    temporario = USO + '.tmp'
    with open(temporario, 'w') as f:
        json.dump(uso, f, ensure_ascii=False)
    os.replace(temporario, USO)


if __name__ == '__main__':
    try:
        main()
    except Exception:
        print('⚔ Claude Sentinel')
    sys.exit(0)
