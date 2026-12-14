#!/usr/bin/env python3
"""Hook do Claude Sentinel: conta à ilha do Mac em que estado está esta sessão do Claude Code.

Recebe o evento do hook em JSON pela entrada padrão e grava o estado em
~/.claude-sentinel/sessoes/<sessão>.json, que o app da ilha lê a cada 2 segundos.

- Grava só: id e nome da pasta da sessão, estado e o motivo da espera (nome da ferramenta).
  Nunca grava o texto das mensagens, comandos ou arquivos. Não fala com a rede.
- Nunca atrapalha o Claude: qualquer erro é ignorado em silêncio.
- CLAUDE_SENTINEL_OFF=1 desliga.
"""
import json
import os
import sys
import time

PASTA_SESSOES = os.path.join(os.path.expanduser('~'), '.claude-sentinel', 'sessoes')


def estado_do_evento(ev):
    """Devolve (status, waitingFor) ou None para não mudar nada; ('fim', None) apaga a sessão."""
    nome = ev.get('hook_event_name')
    tool = str(ev.get('tool_name') or '')
    if nome == 'SessionStart':
        return 'idle', None
    if nome == 'UserPromptSubmit':
        return 'busy', None
    if nome in ('PreToolUse', 'PermissionRequest'):
        if tool == 'AskUserQuestion':
            return 'waiting', 'AskUserQuestion'
        if tool == 'ExitPlanMode':
            return 'waiting', 'ExitPlanMode (plan)'
        if nome == 'PermissionRequest':
            return 'waiting', f'Permissão: {tool}' if tool else 'Permissão'
        return None
    if nome == 'Notification':
        tipo = ev.get('notification_type')
        if tipo == 'permission_prompt':
            return 'waiting', 'Permissão'
        if tipo == 'elicitation_dialog':
            return 'waiting', 'question'
        return None
    if nome in ('PostToolUse', 'PostToolUseFailure'):
        return 'busy', None
    if nome in ('Stop', 'StopFailure'):
        return 'idle', None
    if nome == 'SessionEnd':
        return 'fim', None
    return None


def main():
    if os.environ.get('CLAUDE_SENTINEL_OFF') == '1':
        return
    ev = json.load(sys.stdin)
    sid = str(ev.get('session_id') or '')
    if not sid or ev.get('agent_id'):  # subagentes não mudam o estado da sessão
        return
    novo = estado_do_evento(ev)
    if not novo:
        return
    status, motivo = novo
    sid_limpo = ''.join(c for c in sid if c.isalnum() or c in '-_')[:48]
    arquivo = os.path.join(PASTA_SESSOES, sid_limpo + '.json')

    if status == 'fim':
        try:
            os.remove(arquivo)
        except OSError:
            pass
        return

    # PostToolUse dispara a cada ferramenta: só regrava quando o estado muda (ou a cada 30 min, para a ilha
    # saber que a sessão continua viva)
    try:
        anterior = json.load(open(arquivo))
        if (anterior.get('status'), anterior.get('waitingFor')) == (status, motivo) \
                and time.time() - os.path.getmtime(arquivo) < 1800:
            return
    except (OSError, ValueError):
        pass

    pasta = os.path.basename(os.path.normpath(str(ev.get('cwd') or ''))) or 'Claude'
    valor = {
        'id': 'claude:' + sid_limpo,
        'name': pasta,
        'status': status,
        'waitingFor': motivo,
        'at': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),
    }
    os.makedirs(PASTA_SESSOES, exist_ok=True)
    temporario = arquivo + '.tmp'
    with open(temporario, 'w') as f:
        json.dump(valor, f)
    os.replace(temporario, arquivo)


if __name__ == '__main__':
    try:
        main()
    except Exception:
        pass
    sys.exit(0)
