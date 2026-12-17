#!/usr/bin/env bash
# Backup harian PostgreSQL dan folder foto (NFR-06). Contoh cron (user aplikasi):
#   0 2 * * * /opt/tms/scripts/backup.sh >> /var/log/tms-backup.log 2>&1
# Variabel: BACKUP_DIR (default /backup/tms), KEEP_DAYS (default 30), MIGRATION_DATABASE_URL dan PHOTO_DIR dari .env
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
if [ -f "$ROOT/.env" ]; then set -a; . "$ROOT/.env"; set +a; fi
DB_URL="${MIGRATION_DATABASE_URL:-${DATABASE_URL:?DATABASE_URL belum diatur}}"
BACKUP_DIR="${BACKUP_DIR:-/backup/tms}"
KEEP_DAYS="${KEEP_DAYS:-30}"
mkdir -p "$BACKUP_DIR"
STAMP="$(date +%F_%H%M)"
FILE="$BACKUP_DIR/tms_$STAMP.dump"
PHOTO_DIR="${PHOTO_DIR:-backend/var/photos}"
case "$PHOTO_DIR" in /*) ;; *) PHOTO_DIR="$ROOT/$PHOTO_DIR" ;; esac
mkdir -p "$PHOTO_DIR"
pg_dump --format=custom --no-owner --file="$FILE" "$DB_URL"
pg_restore --list "$FILE" > /dev/null   # verifikasi arsip dapat dibaca
# Foto tidak pernah berubah, jadi cukup disalin sekali ke $BACKUP_DIR/photos (setelah database, agar foto yang tercatat pasti ada).
# Foto yang sudah dihapus dari server dipindah ke photos-dihapus dan dibuang setelah KEEP_DAYS.
MIRROR="$BACKUP_DIR/photos"
TRASH="$BACKUP_DIR/photos-dihapus"
mkdir -p "$MIRROR" "$TRASH"
NEW=0
for f in "$PHOTO_DIR"/*.*; do
  [ -f "$f" ] || continue
  t="$MIRROR/$(basename "$f")"
  [ -e "$t" ] && continue
  cp -p "$f" "$t.part" && mv "$t.part" "$t"
  NEW=$((NEW + 1))
done
for t in "$MIRROR"/*.*; do
  [ -f "$t" ] || continue
  n="$(basename "$t")"
  if [ ! -e "$PHOTO_DIR/$n" ]; then mv "$t" "$TRASH/$n"; touch "$TRASH/$n"; fi
done
find "$TRASH" -type f -mtime +"$KEEP_DAYS" -delete
find "$BACKUP_DIR" -maxdepth 1 \( -name 'tms_*.dump' -o -name 'tms_*.photos.tar.gz' \) -mtime +"$KEEP_DAYS" -delete
echo "$(date -Is) backup OK: $FILE ($(du -h "$FILE" | cut -f1)), $NEW foto baru disalin ke $MIRROR"
