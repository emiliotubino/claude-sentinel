---
name: nota
description: Anota, lê, lista e busca notas do MindNote, as anotações separadas por arquivo da ilha do Claude Sentinel. Use quando a pessoa pedir para anotar algo numa nota, guardar uma ideia, ver ou procurar o que anotou.
argument-hint: "[nota e texto, ou lista, ou ler <nota>, ou buscar <termo>]"
allowed-tools: Bash(python3 ${CLAUDE_PLUGIN_ROOT}/scripts/nota.py:*)
---

# MindNote: notas separadas por arquivo

Responda no idioma da pessoa. Cada nota é um arquivo `.md` em `~/.claude-sentinel/notas/` (o nome do arquivo é o
título) e aparece na aba **MindNote** da ilha.

Pedido: $ARGUMENTS

- **Anotar:** `python3 "${CLAUDE_PLUGIN_ROOT}/scripts/nota.py" anotar "<nota>" "<texto>"`. Acrescenta no fim e cria a
  nota se não existir. Escolha a nota pelas palavras da pessoa ("na nota Ideias"); sem nota dita, veja a `lista` e
  use a que combina com o assunto, ou crie uma com um nome curto. Não misture assuntos numa mesma nota.
  Escreva em Markdown simples; para tarefas use `- [ ] texto`.
- **Ver:** `... lista`, e `... ler "<nota>"` (aceita parte do nome).
- **Procurar:** `... buscar "<termo>"` (no nome e no texto, sem ligar para acentos).
- Nunca apague nem reescreva uma nota: para isso a pessoa usa a ilha.

Depois, diga em uma linha em qual nota ficou.
