#!/usr/bin/env bash
set -euo pipefail

# InfraPulse AI Release & Production-Readiness Local Verification Runner
# Usage: ./scripts/verify-release-readiness.sh [--skip-maven]

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SKIP_MAVEN=false
if [[ "${1:-}" == "--skip-maven" ]]; then
  SKIP_MAVEN=true
fi

echo "==> [1/6] Validating shell scripts syntax..."
for script in "${ROOT_DIR}"/scripts/*.sh; do
  bash -n "${script}"
done

echo "==> [2/6] Validating container build contexts, Nginx SSE proxy, staging profile & PostgreSQL SQL..."
for ignore_file in ".dockerignore" "backend/.dockerignore" "frontend/.dockerignore" "ai-service/.dockerignore"; do
  if [[ ! -f "${ROOT_DIR}/${ignore_file}" ]]; then
    echo "Error: Missing required ${ignore_file}!" >&2
    exit 1
  fi
done
if ! grep -q "location = /api/v1/notifications/stream" "${ROOT_DIR}/frontend/nginx.conf" || \
   ! grep -q "proxy_buffering off;" "${ROOT_DIR}/frontend/nginx.conf"; then
  echo "Error: frontend/nginx.conf is missing non-buffered SSE /api/v1/notifications/stream location!" >&2
  exit 1
fi
for profile_file in "backend/src/main/resources/application-staging.yml" "backend/src/main/resources/application-prod.yml"; do
  if ! grep -q "smartbid:" "${ROOT_DIR}/${profile_file}" || ! grep -q "contract:" "${ROOT_DIR}/${profile_file}"; then
    echo "Error: ${profile_file} is missing smartbid/contract storage configuration!" >&2
    exit 1
  fi
done
if ! grep -q "NOSUPERUSER" "${ROOT_DIR}/scripts/postgres/init-least-privilege.sql"; then
  echo "Error: scripts/postgres/init-least-privilege.sql missing least-privilege NOSUPERUSER role guard!" >&2
  exit 1
fi

echo "==> [3/6] Checking repository secret hygiene..."
if git -C "${ROOT_DIR}" ls-files | grep -E '(^\.env$|\.pem$|\.key$|secret.*\.json$)' >/dev/null; then
  echo "Error: Sensitive credential files appear tracked in Git!" >&2
  exit 1
fi

echo "==> [4/6] Checking frontend static quality, types, tests, and production bundle..."
(
  cd "${ROOT_DIR}/frontend"
  if grep -rnE '\bwindow\.(alert|confirm|prompt)\(' src/pages src/components src/layouts; then
    echo "Error: Native blocking alert/confirm/prompt dialogs detected in UI source!" >&2
    exit 1
  fi
  if grep -rnE "from ['\"].*data/(mock|fallback)" src/pages src/components src/layouts; then
    echo "Error: Production UI source imports mock/fallback data modules!" >&2
    exit 1
  fi
  npx tsc --noEmit
  npm test -- --run
  npm run build
)

echo "==> [5/6] Running AI Service & WorkerKYC Pytest suite..."
(
  cd "${ROOT_DIR}"
  if [[ -x ai-service/.venv/bin/pytest ]]; then
    ai-service/.venv/bin/pytest ai-service/tests -v --tb=short
  else
    python3 -m pytest ai-service/tests -v --tb=short
  fi
)

if [[ "${SKIP_MAVEN}" == "false" ]]; then
  echo "==> [6/6] Running Spring Boot Maven test suite..."
  mvn -f "${ROOT_DIR}/backend/pom.xml" test -B
else
  echo "==> [6/6] Skipping Maven suite (--skip-maven specified)."
fi

echo "Release readiness verification passed cleanly."
