---
name: testar
description: Faz o cavaleiro da ilha do Claude Sentinel passar por cada estado (trabalhando, pergunta, plano, terminou) para conferir que funciona.
disable-model-invocation: true
allowed-tools: Bash(python3 -c *), Bash(pgrep -fl Claude Sentinel)
---

# Testar a ilha do Claude Sentinel, estado por estado

Conduza um teste com a pessoa olhando a ilha no topo da tela. Responda no idioma dela e avise antes de cada passo
o que ela deve ver na pílula (o símbolo e a cor) e, passando o mouse, na cena.

0. Confira se o app está aberto: `pgrep -fl "Claude Sentinel"`. Se não estiver, sugira `/claude-sentinel:instalar`.
1. **Trabalhando (⚔ vermelho; o cavaleiro luta contra orcs).** Rode um comando que só espera 20 segundos:
   `python3 -c "import time; time.sleep(20); print('ok')"`.
2. **Pergunta (? azul, som de harpa).** Use a ferramenta de perguntar ao usuário com uma pergunta de teste,
   com as opções "Tudo certo" e "Algo errado", perguntando se a luta apareceu e se a pílula ficou azul.
3. **Plano (📜 roxo, tambor).** Entre no modo de plano, escreva um plano curto dizendo que é só um teste e que nada
   será alterado, e peça aprovação. Depois de aprovado, não altere nada.
4. **Terminou (✓ verde, sino; vitória com a espada erguida).** Diga que, quando esta resposta acabar, a pílula fica
   verde e o cavaleiro comemora. Termine a resposta.

O aviso de **permissão** (! amarelo, corneta) aparece quando o Claude pede autorização para uma ação.
Só dá para ver se o modo de permissão da sessão pedir confirmação; explique isso em vez de tentar forçar.

Se nada mudar, os estados ficam em `~/.claude-sentinel/sessoes/` (um arquivo por sessão): confira se o arquivo
desta sessão existe e muda a cada passo.
