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
PHOTOS="$BACKUP_DIR/tms_$STAMP.photos.tar.gz"
PHOTO_DIR="${PHOTO_DIR:-backend/var/photos}"
case "$PHOTO_DIR" in /*) ;; *) PHOTO_DIR="$ROOT/$PHOTO_DIR" ;; esac
mkdir -p "$PHOTO_DIR"
pg_dump --format=custom --no-owner --file="$FILE" "$DB_URL"
pg_restore --list "$FILE" > /dev/null   # verifikasi arsip dapat dibaca
# Foto diarsipkan setelah database, jadi setiap foto yang tercatat di dump pasti ada di arsip
tar -czf - -C "$PHOTO_DIR" . > "$PHOTOS"
tar -tzf - < "$PHOTOS" > /dev/null
find "$BACKUP_DIR" \( -name 'tms_*.dump' -o -name 'tms_*.photos.tar.gz' \) -mtime +"$KEEP_DAYS" -delete
echo "$(date -Is) backup OK: $FILE ($(du -h "$FILE" | cut -f1)), $PHOTOS ($(du -h "$PHOTOS" | cut -f1))"
