#!/usr/bin/env sh
set -eu

CERT_DIR="${CERT_DIR:-deploy/certs}"
COMMON_NAME="${COMMON_NAME:-omada-designer.local}"

mkdir -p "$CERT_DIR"

openssl req -x509 -nodes -newkey rsa:4096 -sha256 -days 825 \
  -keyout "$CERT_DIR/privkey.pem" \
  -out "$CERT_DIR/fullchain.pem" \
  -subj "/CN=$COMMON_NAME" \
  -addext "subjectAltName=DNS:$COMMON_NAME,DNS:localhost,IP:127.0.0.1"

chmod 600 "$CERT_DIR/privkey.pem"
chmod 644 "$CERT_DIR/fullchain.pem"

echo "Certificat auto-signe genere dans $CERT_DIR"
