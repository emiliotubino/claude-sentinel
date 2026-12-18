#!/bin/bash
# Compila a ilha e monta "Claude Sentinel.app" em macos/build/.
# Uso: macos/empacotar.sh        (depois de python3 -I arte/build.py, se a arte mudou)
set -euo pipefail
cd "$(dirname "$0")"
swift build -c release --arch arm64 --arch x86_64 2>&1 | tail -3
BIN="$(swift build -c release --arch arm64 --arch x86_64 --show-bin-path)/ClaudeSentinelIlha"
APP="build/Claude Sentinel.app"
rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
cp "$BIN" "$APP/Contents/MacOS/Claude Sentinel"
# ilha-local.html (gerado só quando há temas locais, fora do Git) tem prioridade
if [ -f Recursos/ilha-local.html ]; then cp Recursos/ilha-local.html "$APP/Contents/Resources/ilha.html"
else cp Recursos/ilha.html "$APP/Contents/Resources/ilha.html"; fi
FONTE="$(cd .. && pwd)"   # pasta do código, para o botão Atualizar da ilha
VERSAO="$(python3 -c 'import json;print(json.load(open("../.claude-plugin/plugin.json"))["version"])')"
cat > "$APP/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleName</key><string>Claude Sentinel</string>
  <key>CFBundleDisplayName</key><string>Claude Sentinel</string>
  <key>CFBundleIdentifier</key><string>io.github.emiliotubino.claude-sentinel</string>
  <key>CFBundleExecutable</key><string>Claude Sentinel</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>${VERSAO}</string>
  <key>CFBundleVersion</key><string>${VERSAO}</string>
  <key>LSMinimumSystemVersion</key><string>13.0</string>
  <key>LSUIElement</key><true/>
  <key>SentinelFonte</key><string>${FONTE}</string>
  <key>NSHighResolutionCapable</key><true/>
  <key>NSCalendarsFullAccessUsageDescription</key><string>A aba Agenda mostra suas reuniões de hoje e avisa na ilha alguns minutos antes de cada uma. Nada sai do seu Mac.</string>
  <key>NSCalendarsUsageDescription</key><string>A aba Agenda mostra suas reuniões de hoje e avisa na ilha alguns minutos antes de cada uma. Nada sai do seu Mac.</string>
</dict>
</plist>
PLIST
# Com o certificado de macos/certificado.sh a identidade do app é sempre a mesma e o macOS guarda as permissões.
# Sem ele, assinatura ad-hoc: funciona, mas cada compilação é "outro app" e as permissões são pedidas de novo.
IDENTIDADE="$(security find-identity -p codesigning 2>/dev/null | awk '/"Claude Sentinel Local"/ {print $2; exit}')"
if [ -n "$IDENTIDADE" ] && codesign --force --sign "$IDENTIDADE" "$APP"; then
  echo "Assinado com o certificado \"Claude Sentinel Local\"."
else
  if [ -n "$IDENTIDADE" ]; then echo "Aviso: não consegui assinar com o certificado; usando a assinatura ad-hoc." >&2
  else echo "Aviso: sem certificado local, o macOS vai pedir as permissões de novo a cada atualização. Para evitar: macos/certificado.sh" >&2; fi
  codesign --force --sign - "$APP"
fi
echo "Pronto: macos/$APP"
