#!/usr/bin/env python3
"""Hook do Claude Sentinel: conta à ilha do Mac em que estado está esta sessão do Claude Code.

Recebe o evento do hook em JSON pela entrada padrão e grava o estado em
~/.claude-sentinel/sessoes/<sessão>.json, que o app da ilha lê a cada 2 segundos.

- Grava só: id e nome da pasta da sessão, estado, o motivo da espera (nome da ferramenta) e de onde a
  sessão roda (app Claude, terminal), para a ilha poder abrir a sessão. Não fala com a rede.
- Perguntas (AskUserQuestion): grava a pergunta em ~/.claude-sentinel/perguntas/ e espera até 60 s
  uma resposta da ilha em ~/.claude-sentinel/respostas/. Se vier, responde pelo hook (updatedInput.answers);
  se não, a pergunta aparece no Claude normalmente.
- Nunca atrapalha o Claude: qualquer erro é ignorado em silêncio.
- CLAUDE_SENTINEL_OFF=1 desliga.
"""
import json
import os
import secrets
import sys
import time

BASE = os.path.join(os.path.expanduser('~'), '.claude-sentinel')
PASTA_SESSOES = os.path.join(BASE, 'sessoes')
PASTA_PERGUNTAS = os.path.join(BASE, 'perguntas')
PASTA_RESPOSTAS = os.path.join(BASE, 'respostas')
ESPERA = float(os.environ.get('CLAUDE_SENTINEL_ESPERA', '60'))  # segundos esperando a resposta da ilha


def gravar(caminho, valor):
    os.makedirs(os.path.dirname(caminho), exist_ok=True)
    temporario = caminho + '.tmp'
    with open(temporario, 'w') as f:
        json.dump(valor, f, ensure_ascii=False)
    os.replace(temporario, caminho)


def apagar(*caminhos):
    for c in caminhos:
        try:
            os.remove(c)
        except OSError:
            pass


def esperar_resposta(ev, sid_limpo, pasta):
    """Mostra a pergunta na ilha e espera a resposta; devolve a saída do hook ou None."""
    entrada = ev.get('tool_input') or {}
    perguntas = entrada.get('questions')
    if not isinstance(perguntas, list) or not perguntas or ESPERA <= 0:
        return None
    pergunta = os.path.join(PASTA_PERGUNTAS, sid_limpo + '.json')
    resposta = os.path.join(PASTA_RESPOSTAS, sid_limpo + '.json')
    ficha = secrets.token_hex(8)
    apagar(resposta)
    gravar(pergunta, {'ficha': ficha, 'sessao': sid_limpo, 'name': pasta, 'questions': perguntas,
                      'ate': time.time() + ESPERA})
    try:
        fim = time.time() + ESPERA
        while time.time() < fim:
            try:
                r = json.load(open(resposta))
            except (OSError, ValueError):
                time.sleep(.3)
                continue
            if r.get('ficha') != ficha or not isinstance(r.get('answers'), dict):
                apagar(resposta)
                continue
            textos = {str(q.get('question')) for q in perguntas if isinstance(q, dict)}
            answers = {str(k): str(v) for k, v in r['answers'].items() if str(k) in textos}
            if not answers:
                return None
            novo = dict(entrada)
            novo['answers'] = answers
            return {'hookSpecificOutput': {'hookEventName': 'PreToolUse', 'permissionDecision': 'allow',
                                           'updatedInput': novo}}
        return None
    finally:
        apagar(pergunta, resposta)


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
        apagar(arquivo, os.path.join(PASTA_PERGUNTAS, sid_limpo + '.json'))
        return
    pasta = os.path.basename(os.path.normpath(str(ev.get('cwd') or ''))) or 'Claude'
    pergunta = ev.get('hook_event_name') == 'PreToolUse' and ev.get('tool_name') == 'AskUserQuestion'

    # PostToolUse dispara a cada ferramenta: só regrava quando o estado muda (ou a cada 30 min, para a ilha
    # saber que a sessão continua viva)
    try:
        anterior = json.load(open(arquivo))
        if (anterior.get('status'), anterior.get('waitingFor')) == (status, motivo) \
                and time.time() - os.path.getmtime(arquivo) < 1800 and not pergunta:
            return
    except (OSError, ValueError):
        pass

    valor = {
        'id': 'claude:' + sid_limpo,
        'name': pasta,
        'status': status,
        'waitingFor': motivo,
        'at': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),
        # de onde a sessão roda, para o botão "ir até a sessão"
        'entrada': os.environ.get('CLAUDE_CODE_ENTRYPOINT') or None,
        'sessaoApp': os.environ.get('CLAUDE_CODE_HOST_SESSION_ID') or None,
        'terminal': os.environ.get('TERM_PROGRAM') or None,
    }
    gravar(arquivo, valor)
    if pergunta:
        saida = esperar_resposta(ev, sid_limpo, pasta)
        if saida:
            valor['status'], valor['waitingFor'] = 'busy', None
            gravar(arquivo, valor)
            print(json.dumps(saida, ensure_ascii=False))


if __name__ == '__main__':
    try:
        main()
    except Exception:
        pass
    sys.exit(0)
