#!/usr/bin/env bash
set -euo pipefail

# InfraPulse AI PostgreSQL Restore Script (Verifies SHA-256 checksum prior to restore)
# Usage: ./scripts/restore-postgres.sh <dump_file_path>

if [[ $# -lt 1 ]]; then
  echo "Usage: $0 <dump_file_path>" >&2
  exit 1
fi

DUMP_FILE="$1"
DB_NAME="${DB_NAME:-infrapulse_db}"
DB_USER="${DB_USER:-postgres}"
REQUIRE_CHECKSUM="${REQUIRE_CHECKSUM:-true}"

verify_sha256() {
  local checksum_file="$1"
  if command -v shasum >/dev/null 2>&1; then
    (cd "$(dirname "${checksum_file}")" && shasum -a 256 -c "$(basename "${checksum_file}")")
  elif command -v sha256sum >/dev/null 2>&1; then
    (cd "$(dirname "${checksum_file}")" && sha256sum -c "$(basename "${checksum_file}")")
  else
    python3 -c '
import hashlib, sys, pathlib
cfile = pathlib.Path(sys.argv[1])
expected, target = cfile.read_text().strip().split(None, 1)
target_path = cfile.parent / pathlib.Path(target.strip()).name
actual = hashlib.sha256(target_path.read_bytes()).hexdigest()
if actual != expected:
    sys.exit(f"Checksum mismatch: expected {expected}, got {actual}")
' "${checksum_file}"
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

if [[ ! -s "${DUMP_FILE}" ]]; then
  echo "Error: Dump file missing or empty: ${DUMP_FILE}" >&2
  exit 1
fi

CHECKSUM_FILE="${DUMP_FILE}.sha256"
if [[ -f "${CHECKSUM_FILE}" ]]; then
  echo "Verifying backup SHA-256 checksum (${CHECKSUM_FILE})..."
  verify_sha256 "${CHECKSUM_FILE}"
elif [[ "${REQUIRE_CHECKSUM}" == "true" ]]; then
  echo "Error: Required checksum sidecar '${CHECKSUM_FILE}' not found. Set REQUIRE_CHECKSUM=false to override." >&2
  exit 1
fi

if command -v pg_restore >/dev/null 2>&1 && [[ -n "${PGHOST:-}" || -n "${DB_HOST:-}" ]]; then
  echo "Restoring ${DUMP_FILE} into ${DB_HOST:-localhost}:${DB_PORT:-5432}/${DB_NAME}..."
  PGPASSWORD="${DB_PASSWORD:-}" pg_restore \
    --clean --if-exists --no-owner \
    -h "${DB_HOST:-localhost}" \
    -p "${DB_PORT:-5432}" \
    -U "${DB_USER}" \
    -d "${DB_NAME}" "${DUMP_FILE}"
elif command -v docker >/dev/null 2>&1; then
  RESOLVED_CONTAINER="$(resolve_db_container)"
  if ! docker ps --format '{{.Names}}' | grep -qx "${RESOLVED_CONTAINER}"; then
    echo "Error: Neither pg_restore with DB_HOST nor running container '${RESOLVED_CONTAINER}' was found." >&2
    exit 1
  fi
  echo "Restoring ${DUMP_FILE} inside container ${RESOLVED_CONTAINER}..."
  docker exec -i "${RESOLVED_CONTAINER}" pg_restore --clean --if-exists --no-owner -U "${DB_USER}" -d "${DB_NAME}" < "${DUMP_FILE}"
else
  echo "Error: Neither pg_restore with DB_HOST nor Docker daemon was found." >&2
  exit 1
fi

echo "Database restore completed cleanly."
