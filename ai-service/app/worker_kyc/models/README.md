# WorkerTrust Video KYC Model Registry & Licensing Guide

Preloaded offline models must be mounted or baked under `WORKER_KYC_MODEL_DIR` (default: `/app/models/worker_kyc`).
Runtime network model downloads are **disabled by default** (`WORKER_KYC_ALLOW_RUNTIME_DOWNLOADS=false`) to prevent external hub outages and untrusted remote code loading.

## Supported Models & Licenses

| Component | Recommended Runtime / Weights | Upstream Source & License | Notes |
| --- | --- | --- | --- |
| Face Detection | `face_detection_yunet_2023mar.onnx` (OpenCV Zoo `FaceDetectorYN`) | [opencv_zoo](https://github.com/opencv/opencv_zoo/tree/main/models/face_detection_yunet) — MIT | CPU-optimized ~227 KB ONNX model; enforces single-face constraint. |
| Face Embeddings | `face_recognition_sface_2021dec.onnx` (`FaceRecognizerSF`) **or** `facenet_inceptionresnetv1.onnx` | [SFace](https://github.com/opencv/opencv_zoo/tree/main/models/face_recognition_sface) — Apache-2.0 / [FaceNet-PyTorch InceptionResnetV1](https://github.com/timesler/facenet-pytorch) — MIT | Calibrated cosine similarity thresholds (`0.62` strong / `0.48` weak review band). |
| Liveness Landmarks | MediaPipe `FaceMesh` (468 landmarks) + OpenCV `solvePnP` | Google MediaPipe — Apache-2.0 | Validates randomized blink/head-pose challenges across >=3 sequential frames. |
| Document OCR | `EasyOCR` English reader (`gpu=False` CPU) | [JaidedAI/EasyOCR](https://github.com/JaidedAI/EasyOCR) — Apache-2.0 | Preload cached `.pth` craft/recognizer files under `$WORKER_KYC_MODEL_DIR/easyocr`. |
| ID Super-Resolution (Optional) | OpenCV CPU CLAHE + Unsharp Mask (default) or local ESRGAN SavedModel | Original CPU OpenCV pipeline / [esrgan-tf2](https://tfhub.dev/captain-pool/esrgan-tf2/1) (Apache-2.0) | ESRGAN disabled by default on CPU; automatically bypassed when Laplacian sharpness >= `110.0`. |

## Original `khatter05/videokyc` Upstream Constraints

- The original upstream repository `khatter05/videokyc` has **no `LICENSE` file**, so no proprietary upstream source files are redistributed verbatim.
- Runtime live fetching (`tensorflow_hub.load("https://tfhub.dev/captain-pool/esrgan-tf2/1")`), local host `cv2.VideoCapture(0)` Streamlit execution, and unmasked Aadhaar/PAN outputs were removed in favor of this modular API.
- **Model Availability Rule:** When local biometric/OCR weights are missing in `WORKER_KYC_MODEL_DIR`, endpoints fail closed with `REQUIRES_MANUAL_REVIEW` / `NOT_SUPPORTED` and never emit fabricated scores.
