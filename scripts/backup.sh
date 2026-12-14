#!/usr/bin/env bash
# Backup harian PostgreSQL (NFR-06). Contoh cron (user aplikasi):
#   0 2 * * * /opt/tms/scripts/backup.sh >> /var/log/tms-backup.log 2>&1
# Variabel: BACKUP_DIR (default /backup/tms), KEEP_DAYS (default 30), MIGRATION_DATABASE_URL dari .env
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
if [ -f "$ROOT/.env" ]; then set -a; . "$ROOT/.env"; set +a; fi
DB_URL="${MIGRATION_DATABASE_URL:-${DATABASE_URL:?DATABASE_URL belum diatur}}"
BACKUP_DIR="${BACKUP_DIR:-/backup/tms}"
KEEP_DAYS="${KEEP_DAYS:-30}"
mkdir -p "$BACKUP_DIR"
FILE="$BACKUP_DIR/tms_$(date +%F_%H%M).dump"
pg_dump --format=custom --no-owner --file="$FILE" "$DB_URL"
pg_restore --list "$FILE" > /dev/null   # verifikasi arsip dapat dibaca
find "$BACKUP_DIR" -name 'tms_*.dump' -mtime +"$KEEP_DAYS" -delete
echo "$(date -Is) backup OK: $FILE ($(du -h "$FILE" | cut -f1))"
