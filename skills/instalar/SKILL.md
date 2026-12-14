---
name: instalar
description: Compila o app da ilha do Claude Sentinel (o cavaleiro numa pílula no topo da tela do Mac) e o coloca na pasta Aplicativos.
disable-model-invocation: true
allowed-tools: Bash(xcode-select -p), Bash(swift --version), Bash(open:*)
---

# Instalar a ilha do Claude Sentinel no Mac

Responda no idioma da pessoa. Isto só funciona no macOS.

1. Confira se há ferramentas de compilação Swift: `swift --version`. Se faltar, diga para rodar
   `xcode-select --install` (ou instalar o Xcode) e pare aqui.
2. Compile o app: `"${CLAUDE_PLUGIN_ROOT}/macos/empacotar.sh"`. Leva cerca de um minuto na primeira vez.
   O resultado é `${CLAUDE_PLUGIN_ROOT}/macos/build/Claude Sentinel.app`.
3. Pergunte se a pessoa quer copiá-lo para a pasta Aplicativos. Só com um sim, copie para `/Applications/`
   (substituindo uma versão anterior, depois de fechar a que estiver aberta) e abra com `open`.
   Sem sim, abra direto da pasta `build`.
4. Explique em poucas linhas: a pílula preta no topo da tela mostra o estado das sessões; passar o mouse expande
   a cena animada; o clique direito tem sons, "Abrir ao iniciar o Mac" e sair.
5. Diga que os estados vêm dos hooks deste plugin, que já estão ativos: a ilha passa a mostrar as sessões
   abertas a partir de agora (as que já estavam abertas aparecem na próxima mensagem enviada nelas).
6. Sugira `/claude-sentinel:testar` para ver cada estado.
