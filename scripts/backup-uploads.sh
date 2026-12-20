#!/usr/bin/env bash
set -euo pipefail

# InfraPulse AI Upload Storage Backup Script
# Archives persistent media/document uploads (evidence, workertrust, smartbid, contracts)
# from host UPLOADS_ROOT or running Docker backend container + computes SHA-256 checksums.

BACKUP_DIR="${1:-./backups/uploads}"
UPLOADS_ROOT="${UPLOADS_ROOT:-}"
RETENTION_DAYS="${RETENTION_DAYS:-30}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
TARGET_ARCHIVE="${BACKUP_DIR}/infrapulse_uploads_${TIMESTAMP}.tar.gz"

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

mkdir -p "${BACKUP_DIR}"

if [[ -n "${UPLOADS_ROOT}" ]]; then
  if [[ ! -d "${UPLOADS_ROOT}" ]]; then
    echo "Error: UPLOADS_ROOT directory does not exist: ${UPLOADS_ROOT}" >&2
    exit 1
  fi
  tar -czf "${TARGET_ARCHIVE}" -C "${UPLOADS_ROOT}" .
else
  CONTAINER="${BACKEND_CONTAINER:-}"
  if [[ -z "${CONTAINER}" ]] && command -v docker >/dev/null 2>&1; then
    for candidate in infrapulse-prod-backend infrapulse-backend; do
      if docker ps --format '{{.Names}}' | grep -qx "${candidate}"; then
        CONTAINER="${candidate}"
        break
      fi
    done
  fi
  if [[ -z "${CONTAINER}" ]]; then
    echo "Error: Set UPLOADS_ROOT or run a backend container (infrapulse-backend / infrapulse-prod-backend)." >&2
    exit 1
  fi
  echo "Archiving /app/uploads from container ${CONTAINER}..."
  docker exec "${CONTAINER}" tar -czf - -C /app uploads > "${TARGET_ARCHIVE}"
fi

if [[ ! -s "${TARGET_ARCHIVE}" ]]; then
  rm -f "${TARGET_ARCHIVE}"
  echo "Error: Upload backup archive is empty." >&2
  exit 1
fi

sha256_file "${TARGET_ARCHIVE}" > "${TARGET_ARCHIVE}.sha256"

if [[ "${RETENTION_DAYS}" =~ ^[0-9]+$ ]] && [[ "${RETENTION_DAYS}" -gt 0 ]]; then
  find "${BACKUP_DIR}" -maxdepth 1 -type f \( -name "*.tar.gz" -o -name "*.tar.gz.sha256" \) -mtime "+${RETENTION_DAYS}" -delete || true
fi

echo "Uploads backup created cleanly: ${TARGET_ARCHIVE}"
