#!/bin/bash
# Atualiza o Claude Sentinel: baixa o código novo do GitHub, recompila a ilha, troca o app e atualiza o plugin.
# Chamado pelo botão Atualizar da página Sobre da ilha (pode rodar à mão também).
# Uso: atualizar.sh <pasta do código usada na compilação> <app em uso (.app)>
# Imprime "etapa: <texto>" a cada passo e "pronto" no fim.
set -euo pipefail
FONTE="$1"; APP_EM_USO="$2"
REPO="https://github.com/emiliotubino/claude-sentinel.git"
export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin:${PATH:-}"

echo "etapa: Baixando o código novo"
if [ ! -d "$FONTE/.git" ]; then
  # compilado de uma pasta sem Git (o cache do plugin): usa um clone próprio
  FONTE="$HOME/.claude-sentinel/fonte"
  [ -d "$FONTE/.git" ] || git clone -q --depth 1 "$REPO" "$FONTE"
fi
git -C "$FONTE" pull -q --ff-only

# temas locais (fora do Git) entram só se a página for gerada de novo aqui
if [ -d "$FONTE/arte/temas-locais" ]; then python3 -I "$FONTE/arte/build.py" >/dev/null; fi

echo "etapa: Compilando a ilha (cerca de 1 min)"
"$FONTE/macos/empacotar.sh" >/dev/null
NOVO="$FONTE/macos/build/Claude Sentinel.app"

case "$APP_EM_USO" in *.app) ;; *) echo "erro: caminho do app inesperado"; exit 1 ;; esac
if [ "$(cd "$NOVO" && pwd -P)" != "$(cd "$APP_EM_USO" 2>/dev/null && pwd -P)" ]; then
  echo "etapa: Instalando"
  rm -rf "$APP_EM_USO.novo"
  ditto "$NOVO" "$APP_EM_USO.novo"
  rm -rf "$APP_EM_USO"
  mv "$APP_EM_USO.novo" "$APP_EM_USO"
fi

if [ -n "${CLAUDE_BIN:-}" ]; then
  echo "etapa: Atualizando o plugin"
  "$CLAUDE_BIN" plugin marketplace update claude-sentinel >/dev/null 2>&1 || true
  "$CLAUDE_BIN" plugin update claude-sentinel@claude-sentinel >/dev/null 2>&1 || true
fi
echo "pronto"
