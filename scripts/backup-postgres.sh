#!/usr/bin/env bash
set -euo pipefail

# InfraPulse AI PostgreSQL Backup Script
# Usage: ./scripts/backup-postgres.sh [output_dir]

BACKUP_DIR="${1:-./backups}"
DB_CONTAINER="${DB_CONTAINER:-infrapulse-postgres}"
DB_NAME="${DB_NAME:-infrapulse_db}"
DB_USER="${DB_USER:-postgres}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
TARGET_FILE="${BACKUP_DIR}/infrapulse_${DB_NAME}_${TIMESTAMP}.dump"

mkdir -p "${BACKUP_DIR}"

if command -v pg_dump >/dev/null 2>&1 && [[ -n "${PGHOST:-}" || -n "${DB_HOST:-}" ]]; then
  echo "Running pg_dump against ${DB_HOST:-localhost}:${DB_PORT:-5432}/${DB_NAME}..."
  PGPASSWORD="${DB_PASSWORD:-}" pg_dump \
    -h "${DB_HOST:-localhost}" \
    -p "${DB_PORT:-5432}" \
    -U "${DB_USER}" \
    -Fc "${DB_NAME}" > "${TARGET_FILE}"
elif command -v docker >/dev/null 2>&1 && docker ps --format '{{.Names}}' | grep -qx "${DB_CONTAINER}"; then
  echo "Running pg_dump inside container ${DB_CONTAINER}..."
  docker exec -t "${DB_CONTAINER}" pg_dump -U "${DB_USER}" -Fc "${DB_NAME}" > "${TARGET_FILE}"
else
  echo "Error: Neither pg_dump with DB_HOST nor running container '${DB_CONTAINER}' was found." >&2
  exit 1
fi

shasum -a 256 "${TARGET_FILE}" > "${TARGET_FILE}.sha256"
echo "Backup written cleanly to ${TARGET_FILE} (checksum: ${TARGET_FILE}.sha256)"
