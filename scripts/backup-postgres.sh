#!/usr/bin/env bash
set -euo pipefail

# InfraPulse AI PostgreSQL Backup Script
# Usage: ./scripts/backup-postgres.sh [output_dir]
# Supports local/remote pg_dump (DB_HOST) or Docker container auto-detection.

BACKUP_DIR="${1:-./backups/postgres}"
DB_NAME="${DB_NAME:-infrapulse_db}"
DB_USER="${DB_USER:-postgres}"
RETENTION_DAYS="${RETENTION_DAYS:-30}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
TARGET_FILE="${BACKUP_DIR}/infrapulse_${DB_NAME}_${TIMESTAMP}.dump"

sha256_file() {
  local file="$1"
  if command -v shasum >/dev/null 2>&1; then
    shasum -a 256 "${file}"
  elif command -v sha256sum >/dev/null 2>&1; then
    sha256sum "${file}"
  else
    python3 -c 'import hashlib,sys; h=hashlib.sha256(open(sys.argv[1],"rb").read()).hexdigest(); print(f"{h}  {sys.argv[1]}")' "$file"
  fi
}

resolve_db_container() {
  if [[ -n "${DB_CONTAINER:-}" ]]; then
    echo "${DB_CONTAINER}"
    return 0
  fi
  for candidate in infrapulse-prod-postgres infrapulse-postgres; do
    if docker ps --format '{{.Names}}' | grep -qx "${candidate}"; then
      echo "${candidate}"
      return 0
    fi
  done
  echo "infrapulse-postgres"
}

mkdir -p "${BACKUP_DIR}"

if command -v pg_dump >/dev/null 2>&1 && [[ -n "${PGHOST:-}" || -n "${DB_HOST:-}" ]]; then
  echo "Running pg_dump against ${DB_HOST:-localhost}:${DB_PORT:-5432}/${DB_NAME}..."
  PGPASSWORD="${DB_PASSWORD:-}" pg_dump \
    -h "${DB_HOST:-localhost}" \
    -p "${DB_PORT:-5432}" \
    -U "${DB_USER}" \
    -Fc "${DB_NAME}" > "${TARGET_FILE}"
elif command -v docker >/dev/null 2>&1; then
  RESOLVED_CONTAINER="$(resolve_db_container)"
  if ! docker ps --format '{{.Names}}' | grep -qx "${RESOLVED_CONTAINER}"; then
    echo "Error: Neither pg_dump with DB_HOST nor running container '${RESOLVED_CONTAINER}' was found." >&2
    exit 1
  fi
  echo "Running pg_dump inside container ${RESOLVED_CONTAINER}..."
  docker exec -i "${RESOLVED_CONTAINER}" pg_dump -U "${DB_USER}" -Fc "${DB_NAME}" > "${TARGET_FILE}"
else
  echo "Error: Neither pg_dump with DB_HOST nor Docker daemon was found." >&2
  exit 1
fi

if [[ ! -s "${TARGET_FILE}" ]]; then
  rm -f "${TARGET_FILE}"
  echo "Error: Backup dump is empty; aborted." >&2
  exit 1
fi

sha256_file "${TARGET_FILE}" > "${TARGET_FILE}.sha256"
SIZE_BYTES="$(wc -c < "${TARGET_FILE}" | tr -d '[:space:]')"
HASH_VALUE="$(awk '{print $1}' "${TARGET_FILE}.sha256")"
cat > "${TARGET_FILE}.meta.json" <<EOF
{
  "timestamp_utc": "${TIMESTAMP}",
  "database": "${DB_NAME}",
  "file": "$(basename "${TARGET_FILE}")",
  "size_bytes": ${SIZE_BYTES},
  "sha256": "${HASH_VALUE}"
}
EOF

if [[ "${RETENTION_DAYS}" =~ ^[0-9]+$ ]] && [[ "${RETENTION_DAYS}" -gt 0 ]]; then
  find "${BACKUP_DIR}" -maxdepth 1 -type f \( -name "*.dump" -o -name "*.dump.sha256" -o -name "*.dump.meta.json" \) -mtime "+${RETENTION_DAYS}" -delete || true
fi

echo "Backup written cleanly to ${TARGET_FILE} (${SIZE_BYTES} bytes, checksum: ${TARGET_FILE}.sha256)"
