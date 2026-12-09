#!/usr/bin/env bash
# Daily backup: the database + all uploaded images (including the untouched originals).
# Creates backups/<date-time>/ with db.sql.gz and uploads.tar.gz, and deletes backups older
# than KEEP_DAYS (default 14). Usage:  scripts/backup.sh      (see README, "Backups")
set -euo pipefail
APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$APP_DIR"
KEEP_DAYS="${KEEP_DAYS:-14}"
STAMP="$(date +%Y-%m-%d_%H%M)"
DEST="$APP_DIR/backups/$STAMP"

# Read the database login from .env (DATABASE_URL=mysql://user:password@host:port/name)
DB_URL="$(grep -E '^DATABASE_URL=' .env | head -1 | cut -d= -f2- | tr -d '"'"'"'')"
UPLOADS="$(grep -E '^UPLOADS_DIR=' .env | head -1 | cut -d= -f2- | tr -d '"'"'"'')"
UPLOADS="${UPLOADS:-./uploads}"
IFS=$'\x1f' read -r DB_USER DB_PASS DB_HOST DB_PORT DB_NAME < <(node -e '
  const u = new URL(process.argv[1]);
  console.log([decodeURIComponent(u.username), decodeURIComponent(u.password), u.hostname, u.port || "3306", u.pathname.slice(1)].join("\x1f"));
' "$DB_URL")

mkdir -p "$DEST"
chmod 700 "$APP_DIR/backups" "$DEST"
# Password goes in a private temporary file, not on the command line.
CNF="$(mktemp)"; chmod 600 "$CNF"; trap 'rm -f "$CNF"' EXIT
printf '[client]\nuser=%s\npassword=%s\nhost=%s\nport=%s\n' "$DB_USER" "$DB_PASS" "$DB_HOST" "$DB_PORT" > "$CNF"

mysqldump --defaults-extra-file="$CNF" --single-transaction --no-tablespaces --default-character-set=utf8mb4 "$DB_NAME" | gzip > "$DEST/db.sql.gz"
tar -czf "$DEST/uploads.tar.gz" -C "$(dirname "$UPLOADS")" "$(basename "$UPLOADS")"
chmod 600 "$DEST"/*

find "$APP_DIR/backups" -mindepth 1 -maxdepth 1 -type d -mtime "+$KEEP_DAYS" -exec rm -rf {} +
echo "$(date '+%F %T') backup OK: $DEST ($(du -sh "$DEST" | cut -f1))"
