#!/usr/bin/env bash
# Restore backup ke database target. Uji restore mingguan ke database uji (TC-BKP-01):
#   scripts/restore.sh /backup/tms/tms_2026-12-01_0200.dump postgres://tms@127.0.0.1:5432/tms_db_test
# Restore ke produksi hanya saat insiden, setelah aplikasi dihentikan (pm2 stop tms).
# Foto ada di arsip terpisah. Pulihkan ke PHOTO_DIR (default backend/var/photos):
#   tar -xzf /backup/tms/tms_2026-12-01_0200.photos.tar.gz -C /opt/tms/backend/var/photos
set -euo pipefail
FILE="${1:?Pemakaian: restore.sh <file.dump> <database_url_tujuan>}"
TARGET="${2:?Database tujuan wajib diisi secara eksplisit}"
read -r -p "Restore $FILE ke $TARGET? Data di database tujuan akan ditimpa. Ketik YA: " ok
[ "$ok" = "YA" ] || { echo "Dibatalkan"; exit 1; }
pg_restore --clean --if-exists --no-owner --dbname="$TARGET" "$FILE"
psql "$TARGET" -Atc "select 'tools='||count(*) from tools; select 'transactions='||count(*) from transactions; select 'audit_logs='||count(*) from audit_logs; select 'photos='||count(*) from photos;"
echo "Restore selesai. Bandingkan jumlah baris dengan database sumber."
