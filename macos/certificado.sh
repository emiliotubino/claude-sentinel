#!/bin/bash
# Cria, uma vez só, um certificado autoassinado nas suas Chaves (login) para assinar a ilha.
# Com ele a identidade do app não muda a cada compilação, e o macOS guarda as permissões (Calendário, Acessibilidade…).
# Vale só neste Mac e não é marcado como confiável para nada. A chave privada nasce numa pasta temporária, vai para
# as Chaves (sem poder ser exportada) e a cópia temporária é apagada.
# Para desfazer: apague "Claude Sentinel Local" no app Acesso às Chaves.
set -euo pipefail
NOME="Claude Sentinel Local"
if security find-identity -p codesigning | grep -qF "\"$NOME\""; then echo "O certificado \"$NOME\" já existe."; exit 0; fi
CHAVES="$(security default-keychain -d user | sed -E 's/^[[:space:]]*"(.*)"$/\1/')"
umask 077
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
cat > "$TMP/cert.cnf" <<CNF
[req]
distinguished_name = dn
x509_extensions = ext
prompt = no
[dn]
CN = $NOME
[ext]
basicConstraints = critical,CA:false
keyUsage = critical,digitalSignature
extendedKeyUsage = critical,codeSigning
CNF
/usr/bin/openssl req -x509 -newkey rsa:2048 -sha256 -nodes -days 3650 -config "$TMP/cert.cnf" \
  -keyout "$TMP/chave.pem" -out "$TMP/cert.pem" 2>/dev/null
/usr/bin/openssl rsa -in "$TMP/chave.pem" -out "$TMP/rsa.pem" 2>/dev/null
security import "$TMP/rsa.pem" -k "$CHAVES" -t priv -f openssl -x -T /usr/bin/codesign >/dev/null
security import "$TMP/cert.pem" -k "$CHAVES" -t cert >/dev/null
security find-identity -p codesigning | grep -qF "\"$NOME\"" || { echo "Não consegui criar o certificado." >&2; exit 1; }
echo "Certificado \"$NOME\" criado. Na primeira assinatura o macOS pede a senha do Mac: escolha \"Sempre Permitir\"."
