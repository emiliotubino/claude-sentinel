#!/usr/bin/env python3
"""Hook do Claude Sentinel: conta à ilha do Mac em que estado está esta sessão do Claude Code.

Recebe o evento do hook em JSON pela entrada padrão e grava o estado em
~/.claude-sentinel/sessoes/<sessão>.json, que o app da ilha lê a cada 2 segundos.

- Grava só: id e nome da pasta da sessão, estado, o motivo da espera (nome da ferramenta) e de onde a
  sessão roda (app Claude, terminal), para a ilha poder abrir a sessão. Não fala com a rede.
- Pedidos à ilha, em ~/.claude-sentinel/perguntas/<sessão>.json (só se a ilha estiver aberta):
  - pergunta (AskUserQuestion): espera até 20 s a resposta da ilha em respostas/; se vier, responde pelo hook
    (updatedInput.answers, que aceita também texto livre); se não, a pergunta aparece no Claude normalmente;
  - permissão (PermissionRequest): igual, com Permitir/Negar (decision.behavior);
  - plano (ExitPlanMode): só mostra o plano na ilha, não espera (aprovar plano por hook não é documentado).
  A ilha pode "soltar" o pedido antes do tempo (a pessoa saiu sem responder).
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
ESPERA = float(os.environ.get('CLAUDE_SENTINEL_ESPERA', '20'))  # segundos esperando a resposta da ilha
ILHA_VIVA = os.path.join(BASE, 'ilha-viva')  # o app toca este arquivo a cada 2 s enquanto está aberto
SEM_ILHA = {'AskUserQuestion', 'ExitPlanMode'}  # pedidos que não são permissões comuns


def ilha_aberta():
    try:
        return time.time() - os.path.getmtime(ILHA_VIVA) < 10
    except OSError:
        return False


def resumo_da_ferramenta(tool, entrada):
    """O que mostrar na ilha para a pessoa decidir uma permissão (curto)."""
    if not isinstance(entrada, dict):
        return {}
    r = {}
    for chave in ('command', 'description', 'file_path', 'path', 'url', 'pattern', 'prompt'):
        v = entrada.get(chave)
        if isinstance(v, str) and v:
            r[chave] = v[:1500]
    if tool in ('Edit', 'MultiEdit') and isinstance(entrada.get('new_string'), str):
        r['novo'] = entrada['new_string'][:600]
    if tool == 'Write' and isinstance(entrada.get('content'), str):
        r['novo'] = entrada['content'][:600]
    if not r:
        r['entrada'] = json.dumps(entrada, ensure_ascii=False)[:600]
    return r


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


def esperar(sid_limpo, pedido, montar):
    """Grava o pedido para a ilha e espera a resposta. montar(resposta) -> saída do hook ou None."""
    caminho = os.path.join(PASTA_PERGUNTAS, sid_limpo + '.json')
    resposta = os.path.join(PASTA_RESPOSTAS, sid_limpo + '.json')
    ficha = secrets.token_hex(8)
    apagar(resposta)
    gravar(caminho, dict(pedido, ficha=ficha, sessao=sid_limpo, ate=time.time() + ESPERA))
    try:
        fim = time.time() + ESPERA
        while time.time() < fim:
            try:
                r = json.load(open(resposta))
            except (OSError, ValueError):
                time.sleep(.3)
                continue
            if r.get('ficha') != ficha:
                apagar(resposta)
                continue
            return None if r.get('soltar') else montar(r)
        return None
    finally:
        apagar(caminho, resposta)


def pedir_resposta(ev, sid_limpo, pasta):
    entrada = ev.get('tool_input') or {}
    perguntas = entrada.get('questions')
    if not isinstance(perguntas, list) or not perguntas:
        return None

    def montar(r):
        if not isinstance(r.get('answers'), dict):
            return None
        textos = {str(q.get('question')) for q in perguntas if isinstance(q, dict)}
        answers = {str(k): str(v)[:2000] for k, v in r['answers'].items() if str(k) in textos and str(v).strip()}
        if not answers:
            return None
        novo = dict(entrada)
        novo['answers'] = answers
        return {'hookSpecificOutput': {'hookEventName': 'PreToolUse', 'permissionDecision': 'allow',
                                       'updatedInput': novo}}
    return esperar(sid_limpo, {'tipo': 'pergunta', 'name': pasta, 'questions': perguntas}, montar)


def pedir_permissao(ev, sid_limpo, pasta):
    tool = str(ev.get('tool_name') or '')

    def montar(r):
        if r.get('decisao') == 'allow':
            return {'hookSpecificOutput': {'hookEventName': 'PermissionRequest', 'decision': {'behavior': 'allow'}}}
        if r.get('decisao') == 'deny':
            motivo = str(r.get('motivo') or '').strip()[:500] or 'Negado pela pessoa na ilha do Claude Sentinel.'
            return {'hookSpecificOutput': {'hookEventName': 'PermissionRequest',
                                           'decision': {'behavior': 'deny', 'message': motivo}}}
        return None
    return esperar(sid_limpo, {'tipo': 'permissao', 'name': pasta, 'ferramenta': tool,
                               'detalhes': resumo_da_ferramenta(tool, ev.get('tool_input'))}, montar)


def mostrar_plano(ev, sid_limpo, pasta):
    entrada = ev.get('tool_input') or {}
    plano = ev.get('plan') or entrada.get('plan') or ''
    if not plano and ev.get('planFilePath'):
        try:
            plano = open(str(ev['planFilePath']), encoding='utf-8').read()
        except OSError:
            plano = ''
    if isinstance(plano, str) and plano.strip():
        gravar(os.path.join(PASTA_PERGUNTAS, sid_limpo + '.json'),
               {'tipo': 'plano', 'ficha': secrets.token_hex(8), 'sessao': sid_limpo, 'name': pasta,
                'plano': plano[:40000], 'ate': time.time() + 3600})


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

    pedido = os.path.join(PASTA_PERGUNTAS, sid_limpo + '.json')
    if status == 'fim':
        apagar(arquivo, pedido)
        return
    if status != 'waiting':  # o plano mostrado na ilha some quando a sessão volta a andar
        apagar(pedido)
    pasta = os.path.basename(os.path.normpath(str(ev.get('cwd') or ''))) or 'Claude'
    nome_ev, tool = ev.get('hook_event_name'), ev.get('tool_name')
    pergunta = nome_ev == 'PreToolUse' and tool == 'AskUserQuestion'
    permissao = nome_ev == 'PermissionRequest' and tool not in SEM_ILHA
    plano = nome_ev == 'PreToolUse' and tool == 'ExitPlanMode'

    # PostToolUse dispara a cada ferramenta: só regrava quando o estado muda (ou a cada 30 min, para a ilha
    # saber que a sessão continua viva)
    try:
        anterior = json.load(open(arquivo))
        if (anterior.get('status'), anterior.get('waitingFor')) == (status, motivo) \
                and time.time() - os.path.getmtime(arquivo) < 1800 and not (pergunta or permissao or plano):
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
    if plano:
        mostrar_plano(ev, sid_limpo, pasta)
    elif (pergunta or permissao) and ESPERA > 0 and ilha_aberta():
        saida = (pedir_resposta if pergunta else pedir_permissao)(ev, sid_limpo, pasta)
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
