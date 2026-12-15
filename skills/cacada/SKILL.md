---
name: cacada
description: Cria, lista e conclui caçadas (HUNTINGS), a lista de tarefas do dia da ilha do Claude Sentinel, com recompensa em hours pela prioridade. Use quando a pessoa pedir para anotar uma tarefa, criar uma caçada, ver as caçadas ou marcar uma como feita.
argument-hint: "[título e prioridade, ou lista, ou concluir <título>]"
allowed-tools: Bash(python3 ${CLAUDE_PLUGIN_ROOT}/scripts/cacada.py:*)
---

# HUNTINGS: caçadas do dia

Responda no idioma da pessoa. As caçadas ficam em `~/.claude-sentinel/cacadas.json` e aparecem na aba
**Huntings** da ilha. Recompensa em hours pela prioridade: baixa 1, média 2, alta 4, urgente 8.
Caçada não concluída passa para o dia seguinte.

Pedido: $ARGUMENTS

- **Criar:** `python3 "${CLAUDE_PLUGIN_ROOT}/scripts/cacada.py" nova "<título curto>" --prioridade <baixa|media|alta|urgente> [--projeto <pasta atual>]`.
  Deduza a prioridade das palavras da pessoa ("urgente", "importante", "quando der"); sem pista, use `media`.
  Várias tarefas de uma vez: uma chamada por caçada.
- **Ver:** `python3 "${CLAUDE_PLUGIN_ROOT}/scripts/cacada.py" lista`.
- **Concluir:** `python3 "${CLAUDE_PLUGIN_ROOT}/scripts/cacada.py" concluir "<id ou parte do título>"`.
- **Apagar:** só se a pessoa pedir: `... apagar "<id ou parte do título>"`.

Depois, diga em uma linha o que mudou e quantas hours vale.
