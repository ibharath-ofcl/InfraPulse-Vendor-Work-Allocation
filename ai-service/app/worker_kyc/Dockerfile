# ==============================================================================
# InfraPulse WorkerTrust — CPU-First Video KYC FastAPI Microservice Dockerfile
# ==============================================================================

FROM python:3.11-slim

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    libgl1 \
    libglib2.0-0 \
    curl \
    && rm -rf /var/lib/apt/lists/*

RUN groupadd -r infrapulse && useradd -r -g infrapulse -d /app -s /sbin/nologin infrapulse

COPY app/worker_kyc/requirements.txt ./worker-kyc-requirements.txt
RUN pip install --no-cache-dir --extra-index-url https://download.pytorch.org/whl/cpu -r worker-kyc-requirements.txt

COPY . .
RUN mkdir -p /app/models/worker_kyc /tmp/worker_kyc && \
    chown -R infrapulse:infrapulse /app /tmp/worker_kyc

USER infrapulse

EXPOSE 8001

ENV ENVIRONMENT=production
ENV PYTHONUNBUFFERED=1
ENV WORKER_KYC_PORT=8001
ENV WORKER_KYC_WORKERS=2
ENV WORKER_KYC_CPU_ONLY=true
ENV WORKER_KYC_MODEL_DIR=/app/models/worker_kyc

HEALTHCHECK --interval=20s --timeout=5s --start-period=15s --retries=3 \
  CMD curl -f http://localhost:${WORKER_KYC_PORT}/ready || exit 1

CMD ["sh", "-c", "exec uvicorn app.worker_kyc.main:app --host 0.0.0.0 --port ${WORKER_KYC_PORT:-8001} --workers ${WORKER_KYC_WORKERS:-${AI_SERVICE_WORKERS:-2}} --no-access-log"]
