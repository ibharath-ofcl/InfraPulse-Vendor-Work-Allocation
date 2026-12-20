#!/usr/bin/env bash
set -euo pipefail

# InfraPulse AI — Stage 8 Automated Backup & Restore Integrity Verification Drill
# Exercises real archive creation (scripts/backup-uploads.sh), SHA-256 verification,
# cold-directory restore parity, and mandatory tamper-rejection guards on scripts/restore-postgres.sh.

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DRILL_ROOT="$(mktemp -d "${TMPDIR:-/tmp}/infrapulse_dr_drill_XXXXXX")"

cleanup() {
  rm -rf "${DRILL_ROOT}"
}
trap cleanup EXIT

SRC_UPLOADS="${DRILL_ROOT}/src_uploads"
ARCHIVE_DIR="${DRILL_ROOT}/backup_archives"
RESTORE_DIR="${DRILL_ROOT}/restored_uploads"
mkdir -p "${SRC_UPLOADS}/evidence" "${SRC_UPLOADS}/workertrust" "${SRC_UPLOADS}/smartbid" "${SRC_UPLOADS}/contracts" "${RESTORE_DIR}"

# Seed synthetic representative persistence payloads (text + deterministic binary blobs)
printf 'InfraPulse Contract Clause 4.2 Compliance Spec\n' > "${SRC_UPLOADS}/contracts/contract-001.txt"
python3 -c '
import os, pathlib, sys
root = pathlib.Path(sys.argv[1])
(root / "evidence" / "trench_01.jpg").write_bytes(bytes(range(256)) * 16)
(root / "workertrust" / "vault_kyc_01.enc").write_bytes(b"IPENC01" + bytes(reversed(range(256))) * 8)
(root / "smartbid" / "boq_extract_01.csv").write_text("item,qty,unit\n1,500,m\n", encoding="utf-8")
' "${SRC_UPLOADS}"

echo "==> [1/4] Executing scripts/backup-uploads.sh against test upload store..."
UPLOADS_ROOT="${SRC_UPLOADS}" bash "${ROOT_DIR}/scripts/backup-uploads.sh" "${ARCHIVE_DIR}"

ARCHIVE_FILE="$(find "${ARCHIVE_DIR}" -maxdepth 1 -name 'infrapulse_uploads_*.tar.gz' | head -n 1)"
CHECKSUM_FILE="${ARCHIVE_FILE}.sha256"
if [[ -z "${ARCHIVE_FILE}" || ! -s "${ARCHIVE_FILE}" || ! -s "${CHECKSUM_FILE}" ]]; then
  echo "FAIL: Expected backup archive and .sha256 sidecar were not generated." >&2
  exit 1
fi

echo "==> [2/4] Verifying archive SHA-256 checksum and byte-for-byte restore parity..."
if command -v shasum >/dev/null 2>&1; then
  shasum -a 256 -c "${CHECKSUM_FILE}"
elif command -v sha256sum >/dev/null 2>&1; then
  sha256sum -c "${CHECKSUM_FILE}"
fi

tar -xzf "${ARCHIVE_FILE}" -C "${RESTORE_DIR}"
python3 -c '
import hashlib, pathlib, sys
src = pathlib.Path(sys.argv[1])
dst = pathlib.Path(sys.argv[2])
src_files = sorted(p.relative_to(src) for p in src.rglob("*") if p.is_file())
dst_files = sorted(p.relative_to(dst) for p in dst.rglob("*") if p.is_file())
assert src_files == dst_files and len(src_files) == 4, f"File tree mismatch: {src_files} vs {dst_files}"
for rel in src_files:
    h1 = hashlib.sha256((src / rel).read_bytes()).hexdigest()
    h2 = hashlib.sha256((dst / rel).read_bytes()).hexdigest()
    assert h1 == h2, f"Byte parity failed for {rel}: {h1} != {h2}"
print(f"[PASS] Verified SHA-256 restore parity across {len(src_files)} backed-up files.")
' "${SRC_UPLOADS}" "${RESTORE_DIR}"

echo "==> [3/4] Testing restore-postgres.sh fail-closed guard on missing .sha256 sidecar..."
TEST_DUMP="${DRILL_ROOT}/synthetic.dump"
printf 'PGDMP_SYNTHETIC_HEADER_PAYLOAD' > "${TEST_DUMP}"
set +e
bash "${ROOT_DIR}/scripts/restore-postgres.sh" "${TEST_DUMP}" >/dev/null 2>&1
MISSING_RC=$?
set -e
if [[ "${MISSING_RC}" -eq 0 ]]; then
  echo "FAIL: restore-postgres.sh must reject dumps missing .sha256 sidecar!" >&2
  exit 1
fi
echo "[PASS] restore-postgres.sh blocked dump without checksum sidecar (rc=${MISSING_RC})."

echo "==> [4/4] Testing restore-postgres.sh fail-closed guard on tampered SHA-256 checksum..."
printf '0000000000000000000000000000000000000000000000000000000000000000  synthetic.dump\n' > "${TEST_DUMP}.sha256"
set +e
bash "${ROOT_DIR}/scripts/restore-postgres.sh" "${TEST_DUMP}" >/dev/null 2>&1
TAMPER_RC=$?
set -e
if [[ "${TAMPER_RC}" -eq 0 ]]; then
  echo "FAIL: restore-postgres.sh must abort when SHA-256 checksum mismatches!" >&2
  exit 1
fi
echo "[PASS] restore-postgres.sh rejected tampered backup checksum cleanly (rc=${TAMPER_RC})."
echo "Stage 8 Backup & Restore Integrity Drill PASSED."
