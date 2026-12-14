#!/usr/bin/env bash
# Sertifikat HTTPS lokal agar kamera browser aktif di perangkat scan (B5, R02).
# Pemakaian: deploy/make-cert.sh tools.local 192.168.1.10
set -euo pipefail
HOST="${1:?hostname, mis. tools.local}"
IP="${2:?IP server di LAN}"
OUT=/etc/ssl/tms
sudo mkdir -p "$OUT"
sudo openssl req -x509 -newkey rsa:2048 -nodes -days 825 \
  -keyout "$OUT/tms.key" -out "$OUT/tms.crt" -subj "/CN=$HOST" \
  -addext "subjectAltName=DNS:$HOST,IP:$IP"
sudo chmod 600 "$OUT/tms.key"
echo "Selesai. Pasang $OUT/tms.crt sebagai trusted root di setiap HP/tablet/PC scan."
