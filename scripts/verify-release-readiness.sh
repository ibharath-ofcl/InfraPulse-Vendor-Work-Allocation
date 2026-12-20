#!/usr/bin/env bash
set -euo pipefail

# InfraPulse AI Release & Production-Readiness Local Verification Runner
# Usage: ./scripts/verify-release-readiness.sh [--skip-maven]

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SKIP_MAVEN=false
if [[ "${1:-}" == "--skip-maven" ]]; then
  SKIP_MAVEN=true
fi

echo "==> [1/5] Validating shell scripts syntax..."
for script in "${ROOT_DIR}"/scripts/*.sh; do
  bash -n "${script}"
done

echo "==> [2/5] Checking repository secret hygiene..."
if git -C "${ROOT_DIR}" ls-files | grep -E '(^\.env$|\.pem$|\.key$|secret.*\.json$)' >/dev/null; then
  echo "Error: Sensitive credential files appear tracked in Git!" >&2
  exit 1
fi

echo "==> [3/5] Checking frontend static quality, types, tests, and production bundle..."
(
  cd "${ROOT_DIR}/frontend"
  if grep -rnE '\bwindow\.(alert|confirm|prompt)\(' src/pages src/components src/layouts; then
    echo "Error: Native blocking alert/confirm/prompt dialogs detected in UI source!" >&2
    exit 1
  fi
  npx tsc --noEmit
  npm test -- --run
  npm run build
)

echo "==> [4/5] Running AI Service & WorkerKYC Pytest suite..."
(
  cd "${ROOT_DIR}"
  if [[ -x ai-service/.venv/bin/pytest ]]; then
    ai-service/.venv/bin/pytest ai-service/tests -v --tb=short
  else
    python3 -m pytest ai-service/tests -v --tb=short
  fi
)

if [[ "${SKIP_MAVEN}" == "false" ]]; then
  echo "==> [5/5] Running Spring Boot Maven test suite..."
  mvn -f "${ROOT_DIR}/backend/pom.xml" test -B
else
  echo "==> [5/5] Skipping Maven suite (--skip-maven specified)."
fi

echo "Release readiness verification passed cleanly."
