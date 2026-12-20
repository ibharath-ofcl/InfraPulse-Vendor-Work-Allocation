#!/usr/bin/env bash
set -euo pipefail

# InfraPulse AI PostgreSQL Restore Script (Verifies SHA-256 checksum prior to restore)
# Usage: ./scripts/restore-postgres.sh <dump_file_path>

if [[ $# -lt 1 ]]; then
  echo "Usage: $0 <dump_file_path>" >&2
  exit 1
fi

DUMP_FILE="$1"
DB_CONTAINER="${DB_CONTAINER:-infrapulse-postgres}"
DB_NAME="${DB_NAME:-infrapulse_db}"
DB_USER="${DB_USER:-postgres}"

if [[ ! -f "${DUMP_FILE}" ]]; then
  echo "Error: Dump file not found: ${DUMP_FILE}" >&2
  exit 1
fi

if [[ -f "${DUMP_FILE}.sha256" ]]; then
  echo "Verifying backup checksum..."
  shasum -a 256 -c "${DUMP_FILE}.sha256"
fi

if command -v pg_restore >/dev/null 2>&1 && [[ -n "${PGHOST:-}" || -n "${DB_HOST:-}" ]]; then
  echo "Restoring ${DUMP_FILE} into ${DB_HOST:-localhost}:${DB_PORT:-5432}/${DB_NAME}..."
  PGPASSWORD="${DB_PASSWORD:-}" pg_restore \
    --clean --if-exists --no-owner \
    -h "${DB_HOST:-localhost}" \
    -p "${DB_PORT:-5432}" \
    -U "${DB_USER}" \
    -d "${DB_NAME}" "${DUMP_FILE}"
elif command -v docker >/dev/null 2>&1 && docker ps --format '{{.Names}}' | grep -qx "${DB_CONTAINER}"; then
  echo "Restoring ${DUMP_FILE} inside container ${DB_CONTAINER}..."
  cat "${DUMP_FILE}" | docker exec -i "${DB_CONTAINER}" pg_restore --clean --if-exists --no-owner -U "${DB_USER}" -d "${DB_NAME}"
else
  echo "Error: Neither pg_restore with DB_HOST nor running container '${DB_CONTAINER}' was found." >&2
  exit 1
fi

echo "Database restore completed cleanly."
