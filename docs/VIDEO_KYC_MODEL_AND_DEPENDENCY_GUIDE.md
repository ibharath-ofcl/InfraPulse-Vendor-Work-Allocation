# Video KYC Source Analysis, Models & Dependency Guide

## 1. Upstream Repository Audit (`khatter05/videokyc`)

Inspection of `https://github.com/khatter05/videokyc.git` revealed the following concrete implementation details and constraints that shaped our modular adaptation:

| Upstream File / Artifact | Observed Behavior | InfraPulse Adaptation & Security Fix |
| --- | --- | --- |
| Repository License | **No `LICENSE` file or grant** present in repo (`all rights reserved` by default). | Zero verbatim upstream code redistribution; modular InfraPulse implementation built cleanly atop permissive open-source packages (`Apache-2.0` / `MIT`). |
| `requirements.txt` & `models.py` | Mixes `tensorflow==2.18.0`, `torch==2.6.0`, `keras-facenet`, `mtcnn`, `mediapipe==0.10.20`, `easyocr==1.7.2`, and `streamlit`; fetches ESRGAN live from `tfhub.dev` at import time (`numpy<2` conflicts with Python 3.13 / modern Pillow). | CPU-first standalone stack (`app/worker_kyc/requirements.txt`) using PyTorch CPU wheel index, `onnxruntime`, `opencv-python-headless`, `easyocr`, and optional local weight loading under `WORKER_KYC_MODEL_DIR`. Runtime hub downloads disabled by default. |
| `utlis/face.py` | `extract_face()` loops and returns the **first face (`faces[0]`)** without rejecting multi-face captures; passes every crop unconditionally through ESRGAN before FaceNet (`distance < 0.6`). | Enforces strict `len == 1` face validation on both ID (`>1` -> `REQUIRES_MANUAL_REVIEW`) and live frame (`0` or `>1` -> `FAILED`), uses calibrated `[0.48, 0.62)` strong/weak tiers, and runs OpenCV CLAHE + unsharp fallback only when sharpness `< 110.0`. |
| `utlis/ocr.py` | Returns full unmasked 12-digit Aadhaar and 10-character PAN strings directly from `routers/process.py`. | Masks extracted references (`XXXX-XXXX-9012`, `XX***234F`) and worker names inside `utils/privacy.py` before leaving `services/ocr.py`, plus sets `government_db_verified=False`. |
| `utlis/liveness_utlis.py` + `stn.py` | Opens host webcam (`cv2.VideoCapture(0)`) inside Streamlit (`stn.py`); checks `EAR < 0.2` and `solvePnP` head pose locally, never transmitting liveness frames to FastAPI. | Replaced Streamlit webcam capture with browser frame sequences sent to `/internal/worker-kyc/verify`, checking inter-frame L1 diversity (anti-replay) and challenge-bound blink/pose observation (`BLINK`, `TURN_LEFT`, `TURN_RIGHT`, `LOOK_CENTER`). |

## 2. Explicit Model Versions, CPU Performance & Limitations

- **Face Detection & Embeddings (`OpenCV YuNet 2023mar` + `SFace 2021dec` / `FaceNet InceptionResNetV1 ONNX`):** Runs natively on CPU (`CPUExecutionProvider` / OpenCV DNN) with ~80–250ms per comparison. Requires local weights inside `WORKER_KYC_MODEL_DIR`; when absent, reports `REQUIRES_MANUAL_REVIEW` (`UNABLE_TO_DETERMINE`).
- **OCR (`EasyOCR 1.7.2`, `gpu=False`):** CPU inference takes ~0.8–2.5s per cropped ID frame. Extracts printed text only and does **not** authenticate documents against UIDAI, NSDL, or Parivahan APIs.
- **Liveness (`MediaPipe FaceMesh` + `cv2.solvePnP` / CPU frame-diversity fallback):** Browser webcam frame sequences confirm basic temporal diversity and pose/blink changes, but cannot guarantee full resistance against sophisticated deepfake video injection, virtual webcams, or high-resolution physical display replays.
- **Image Enhancement (Optional Local ESRGAN / `CPU_CLAHE_UNSHARP_FALLBACK`):** Bypassed automatically when Laplacian sharpness `>= 110.0`; uses fast OpenCV CLAHE + unsharp restoration on CPU unless local ESRGAN weights exist cleanly on disk.
