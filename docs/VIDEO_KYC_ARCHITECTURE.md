# InfraPulse WorkerTrust — Video KYC Microservice Architecture

**Branch:** `feature/workertrust-video-kyc`  
**Module Path:** `ai-service/app/worker_kyc/`

---

## 1. Service Integration Design

The Video KYC pipeline runs as a modular CPU-first Python FastAPI package inside `ai-service/app/worker_kyc/` without exposing biometric endpoints directly to public browsers:

```
React Webcam UI (navigator.mediaDevices.getUserMedia)
        │
        ▼ (Authenticated JWT Session + Consent)
Spring Boot Backend (Authoritative Gate & Eligibility Validator)
        │
        ▼ (X-Worker-KYC-Secret + multipart frames & ID image)
FastAPI Worker KYC Service (port 8001 standalone / mounted in ai-service:8000)
  ├── utils/image_validation.py  -> Magic-byte, MIME, dimension, blur & EXIF checks
  ├── services/image_enhancement.py -> ID border localization & optional local ESRGAN / CPU fallback
  ├── services/ocr.py            -> EasyOCR text extraction & immediate PII masking
  ├── services/liveness.py       -> Multi-frame diversity, EAR blink & solvePnP head pose
  ├── services/face.py           -> Single-face detector & FaceNet/SFace cosine matcher
  └── services/verification.py   -> Ephemeral chmod 0700 cleanup, timeout & fail-closed roll-up
```

## 2. Internal Endpoints

- `GET /health` & `GET /internal/worker-kyc/health` — Returns readiness flags (`ocr_ready`, `face_ready`, `liveness_ready`), CPU mode, ESRGAN toggle, and `temp_retention_seconds`.
- `GET /ready` & `GET /internal/worker-kyc/ready` — Returns `200` when enabled or `503` when `WORKER_KYC_ENABLED=false`.
- `POST /internal/worker-kyc/verify` — Internal multipart verification endpoint protected by constant-time `X-Worker-KYC-Secret` header validation. Enforces bounded async timeout (`WORKER_KYC_PROCESSING_TIMEOUT_SECONDS`) returning `504` cleanly and guaranteed `ephemeral_kyc_workdir` removal on normal completion, error, and timeout paths.

## 3. Fail-Closed Stage Aggregation

Every stage emits one of `PASSED`, `FAILED`, `INCONCLUSIVE`, `NOT_SUPPORTED`, or `REQUIRES_MANUAL_REVIEW`:
- Any `FAILED` stage (e.g., `NO_MATCH`, `0` faces, `>1` live faces, frozen duplicate replay frames, wrong challenge motion) marks `overall_status = FAILED`.
- Unavailable models (`NOT_SUPPORTED` / `MODEL_UNAVAILABLE`), weak similarity (`WEAK_MATCH` in `[0.48, 0.62)`), or unclear OCR references mark `REQUIRES_MANUAL_REVIEW` / `INCONCLUSIVE`.
- Single static selfies (`frames < WORKER_KYC_MIN_SELFIE_FRAMES`) are never accepted as sufficient liveness proof.
- No raw Aadhaar numbers, raw PAN strings, facial embeddings, or image byte arrays are logged or returned.
