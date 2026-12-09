#!/usr/bin/env bash
# Puts back a backup made by scripts/backup.sh. REPLACES the current database and images.
# Usage:  scripts/restore.sh backups/2026-12-09_0300        (see README, "Restoring a backup")
set -euo pipefail
APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$APP_DIR"
SRC="${1:-}"
if [ -z "$SRC" ] || [ ! -f "$SRC/db.sql.gz" ] || [ ! -f "$SRC/uploads.tar.gz" ]; then
  echo "Usage: scripts/restore.sh backups/<date-time>"; echo "Available backups:"; ls -1 backups 2>/dev/null || true; exit 1
fi
SRC="$(cd "$SRC" && pwd)"
echo "This REPLACES the website's current content and images with the backup from: $(basename "$SRC")"
read -r -p "Type YES to continue: " ok
[ "$ok" = "YES" ] || { echo "Cancelled."; exit 1; }

DB_URL="$(grep -E '^DATABASE_URL=' .env | head -1 | cut -d= -f2- | tr -d '"'"'"'')"
UPLOADS="$(grep -E '^UPLOADS_DIR=' .env | head -1 | cut -d= -f2- | tr -d '"'"'"'')"
UPLOADS="${UPLOADS:-./uploads}"
IFS=$'\x1f' read -r DB_USER DB_PASS DB_HOST DB_PORT DB_NAME < <(node -e '
  const u = new URL(process.argv[1]);
  console.log([decodeURIComponent(u.username), decodeURIComponent(u.password), u.hostname, u.port || "3306", u.pathname.slice(1)].join("\x1f"));
' "$DB_URL")
CNF="$(mktemp)"; chmod 600 "$CNF"; trap 'rm -f "$CNF"' EXIT
printf '[client]\nuser=%s\npassword=%s\nhost=%s\nport=%s\n' "$DB_USER" "$DB_PASS" "$DB_HOST" "$DB_PORT" > "$CNF"

# Keep the current images aside, just in case.
if [ -d "$UPLOADS" ]; then mv "$UPLOADS" "${UPLOADS%/}.before-restore-$(date +%Y%m%d%H%M%S)"; fi
tar -xzf "$SRC/uploads.tar.gz" -C "$(dirname "$UPLOADS")"
gunzip -c "$SRC/db.sql.gz" | mysql --defaults-extra-file="$CNF" "$DB_NAME"
echo "Restored. Now rebuild and restart the website so it shows the restored content:"
echo "  npm run build && pm2 restart ipfq"
