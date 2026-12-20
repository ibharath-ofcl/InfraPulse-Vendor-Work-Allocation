import asyncio
import logging
import os
import threading
import time
from typing import List, Optional, Tuple
from fastapi import UploadFile

from app.core.runtime import read_upload_bounded
from app.worker_kyc.config import WorkerKycSettings
from app.worker_kyc.schemas.requests import WorkerKycVerifyMetadata
from app.worker_kyc.schemas.responses import (
    PipelineStageSummary,
    StageStatus,
    WorkerKycHealthResponse,
    WorkerKycVerifyResponse,
)
from app.worker_kyc.services.face import FaceVerificationService
from app.worker_kyc.services.image_enhancement import ImageEnhancementService
from app.worker_kyc.services.liveness import LivenessDetectionService
from app.worker_kyc.services.ocr import OcrExtractionService
from app.worker_kyc.utils.image_validation import (
    decode_and_validate_image,
    ephemeral_kyc_workdir,
)
from app.worker_kyc.utils.privacy import build_safe_audit_metadata

logger = logging.getLogger("infrapulse.worker_kyc.pipeline")


class WorkerKycVerificationOrchestrator:
    """
    Coordinates the modular Video KYC verification pipeline inside bounded async timeouts
    and ephemeral temporary directories with zero biometric retention.
    """

    def __init__(self, settings: WorkerKycSettings):
        self.settings = settings
        self.enhancement_service = ImageEnhancementService(settings)
        self.ocr_service = OcrExtractionService(settings)
        self.face_service = FaceVerificationService(settings)
        self.liveness_service = LivenessDetectionService(settings)
        self._initialized = False

    def startup(self) -> None:
        if self._initialized:
            return
        self.enhancement_service.load_optional_esrgan()
        self.ocr_service.initialize()
        self.face_service.initialize()
        self.liveness_service.initialize()
        self._initialized = True
        logger.info("Worker KYC orchestrator startup initialized (cpu_only=%s).", self.settings.cpu_only)

    def health_summary(self) -> WorkerKycHealthResponse:
        degraded: List[str] = []
        if not self.ocr_service.is_ready:
            degraded.append(f"OCR:{self.ocr_service.backend_name}")
        if not self.face_service.is_ready:
            degraded.append(f"FACE_MATCH:{self.face_service.model_name}")
        liveness_model_loaded = self.liveness_service.has_landmark_model
        if not liveness_model_loaded:
            degraded.append(f"LIVENESS:{self.liveness_service.backend_name}")

        if self.ocr_service.is_ready and self.face_service.is_ready and liveness_model_loaded:
            inference_mode = "BIOMETRIC_AND_OCR_READY"
        elif self.ocr_service.is_ready or self.face_service.is_ready or liveness_model_loaded:
            inference_mode = "PARTIAL_BIOMETRIC_MANUAL_REVIEW"
        else:
            inference_mode = "FALLBACK_MANUAL_REVIEW_ONLY"

        return WorkerKycHealthResponse(
            status="UP" if self.settings.enabled else "DISABLED",
            service="InfraPulse WorkerTrust Video KYC Service",
            version=self.settings.model_version,
            enabled=self.settings.enabled,
            cpu_only=self.settings.cpu_only,
            esrgan_enabled=self.settings.enable_esrgan,
            ocr_backend=self.ocr_service.backend_name,
            ocr_ready=self.ocr_service.is_ready,
            face_backend=self.face_service.model_name,
            face_ready=self.face_service.is_ready,
            liveness_backend=self.liveness_service.backend_name,
            liveness_ready=self.liveness_service.is_ready,
            temp_retention_seconds=self.settings.temp_retention_seconds,
            liveness_model_loaded=liveness_model_loaded,
            inference_mode=inference_mode,
            model_dir=self.settings.model_dir,
            model_dir_exists=os.path.isdir(self.settings.model_dir),
            allow_runtime_downloads=self.settings.allow_runtime_model_downloads,
            processing_timeout_seconds=self.settings.processing_timeout_seconds,
            max_image_size_mb=self.settings.max_image_size_mb,
            workers_configured=self.settings.workers,
            degraded_components=degraded,
        )

    async def process_verification(
        self,
        metadata: WorkerKycVerifyMetadata,
        id_card_file: UploadFile,
        selfie_frame_files: List[UploadFile],
    ) -> WorkerKycVerifyResponse:
        if not self._initialized:
            self.startup()

        started_ms = time.monotonic()

        if len(selfie_frame_files) == 0:
            raise ValueError("At least one live selfie frame must be uploaded.")
        if len(selfie_frame_files) > self.settings.max_selfie_frames:
            raise ValueError(
                f"Too many live frames ({len(selfie_frame_files)}); maximum permitted is {self.settings.max_selfie_frames}."
            )

        id_bytes = await read_upload_bounded(
            id_card_file,
            self.settings.max_image_bytes,
            empty_detail="Empty image payload supplied.",
            oversized_label="ID image payload",
        )
        selfie_payloads: List[Tuple[bytes, Optional[str]]] = []
        for idx, frame_file in enumerate(selfie_frame_files, start=1):
            frame_bytes = await read_upload_bounded(
                frame_file,
                self.settings.max_image_bytes,
                empty_detail=f"Empty selfie frame payload supplied (frame {idx}).",
                oversized_label=f"Selfie frame {idx}",
            )
            selfie_payloads.append((frame_bytes, frame_file.content_type))

        cancel_event = threading.Event()

        def _execute_pipeline(temp_dir: str) -> WorkerKycVerifyResponse:
            # Stage 1-3: File signature, dimension & photometric quality validation
            id_validated = decode_and_validate_image(
                id_bytes,
                id_card_file.content_type,
                max_bytes=self.settings.max_image_bytes,
                min_width=240,
                min_height=180,
            )

            # Write transient scratch reference solely inside ephemeral chmod 0700 workdir
            scratch_marker = os.path.join(temp_dir, f"{metadata.session_id}.lock")
            with open(scratch_marker, "w", encoding="utf-8") as fh:
                fh.write("TRANSIENT_PROCESSING")

            if cancel_event.is_set():
                raise TimeoutError("Cancelled before selfie decoding")

            selfie_frames_validated = [
                decode_and_validate_image(
                    raw,
                    ctype,
                    max_bytes=self.settings.max_image_bytes,
                    min_width=160,
                    min_height=160,
                )
                for raw, ctype in selfie_payloads
            ]
            selfie_bgrs = [f.image_bgr for f in selfie_frames_validated]

            # Select sharpest live frame as anchor for facial matching
            best_live_frame = max(selfie_frames_validated, key=lambda f: f.blur_score)

            # Stage 4-5: ID card region localization & optional ESRGAN / CPU fallback enhancement
            enhancement_out = self.enhancement_service.process_id_image(id_validated.image_bgr)
            if cancel_event.is_set():
                raise TimeoutError("Cancelled after enhancement")

            # Stage 6-8: OCR extraction + format check + strict reference masking
            ocr_result = self.ocr_service.extract_id_fields(
                enhancement_out.image_for_ocr, metadata.document_type
            )
            if cancel_event.is_set():
                raise TimeoutError("Cancelled after OCR")

            # Stage 9-11: Multi-frame challenge liveness analysis
            liveness_result = self.liveness_service.evaluate_frames(
                selfie_bgrs,
                challenge_id=metadata.challenge_id,
                challenge_type=metadata.challenge_type,
            )
            if cancel_event.is_set():
                raise TimeoutError("Cancelled after liveness")

            # Stage 12-13: Face detection (multi-face rejection) & similarity comparison
            face_result = self.face_service.verify_face_match(
                enhancement_out.id_region_bgr,
                best_live_frame.image_bgr,
            )

            reasons: List[str] = []
            if not id_validated.quality_ok:
                reasons.extend(id_validated.warnings)

            stages = [
                PipelineStageSummary(
                    stage="IMAGE_VALIDATION",
                    status=StageStatus.PASSED if id_validated.quality_ok else StageStatus.INCONCLUSIVE,
                    detail=f"ID {id_validated.width}x{id_validated.height}, {len(selfie_bgrs)} selfie frame(s) validated.",
                ),
                PipelineStageSummary(
                    stage="IMAGE_ENHANCEMENT",
                    status=enhancement_out.result.status,
                    detail=f"{enhancement_out.result.backend_used} (sharpness {enhancement_out.result.sharpness_before} -> {enhancement_out.result.sharpness_after}).",
                ),
                PipelineStageSummary(
                    stage="OCR_EXTRACTION",
                    status=ocr_result.status,
                    detail=ocr_result.notes[0] if ocr_result.notes else ocr_result.status.value,
                ),
                PipelineStageSummary(
                    stage="LIVENESS_DETECTION",
                    status=liveness_result.status,
                    detail=liveness_result.notes[0] if liveness_result.notes else liveness_result.status.value,
                ),
                PipelineStageSummary(
                    stage="FACE_MATCHING",
                    status=face_result.status,
                    detail=face_result.notes[0] if face_result.notes else face_result.match_tier.value,
                ),
            ]

            # Fail-closed deterministic status aggregation: a failed stage NEVER becomes PASSED
            critical_statuses = [liveness_result.status, face_result.status]
            if StageStatus.FAILED in critical_statuses or ocr_result.status == StageStatus.FAILED:
                overall_status = StageStatus.FAILED
            elif (
                StageStatus.REQUIRES_MANUAL_REVIEW in [face_result.status, ocr_result.status]
                or not id_validated.quality_ok
            ):
                overall_status = StageStatus.REQUIRES_MANUAL_REVIEW
            elif StageStatus.INCONCLUSIVE in [liveness_result.status, face_result.status, ocr_result.status]:
                overall_status = StageStatus.INCONCLUSIVE
            elif StageStatus.NOT_SUPPORTED in [face_result.status, liveness_result.status]:
                overall_status = StageStatus.REQUIRES_MANUAL_REVIEW
            elif ocr_result.status == StageStatus.NOT_SUPPORTED:
                overall_status = StageStatus.REQUIRES_MANUAL_REVIEW
            else:
                overall_status = StageStatus.PASSED

            for st in (ocr_result, liveness_result, face_result):
                if st.status != StageStatus.PASSED:
                    reasons.extend(st.notes)

            duration_ms = int((time.monotonic() - started_ms) * 1000)
            safe_log = build_safe_audit_metadata(
                session_id=metadata.session_id,
                worker_code=metadata.worker_code,
                document_type=metadata.document_type.value,
                masked_reference=ocr_result.masked_document_reference,
                challenge_type=metadata.challenge_type.value,
            )
            logger.info(
                "Worker KYC processed session=%s worker=%s overall=%s duration_ms=%d meta=%s",
                metadata.session_id,
                metadata.worker_code,
                overall_status.value,
                duration_ms,
                safe_log,
            )

            return WorkerKycVerifyResponse(
                session_id=metadata.session_id,
                worker_id=metadata.worker_id,
                worker_code=metadata.worker_code,
                overall_status=overall_status,
                model_version=self.settings.model_version,
                policy_version=self.settings.policy_version,
                cpu_only_mode=self.settings.cpu_only,
                processing_duration_ms=duration_ms,
                temporary_files_retained=False,
                manual_review_recommended=overall_status
                in {StageStatus.REQUIRES_MANUAL_REVIEW, StageStatus.INCONCLUSIVE, StageStatus.NOT_SUPPORTED},
                failure_or_review_reasons=reasons,
                stages=stages,
                enhancement=enhancement_out.result,
                ocr=ocr_result,
                face_match=face_result,
                liveness=liveness_result,
            )

        with ephemeral_kyc_workdir() as temp_dir:
            try:
                return await asyncio.wait_for(
                    asyncio.to_thread(_execute_pipeline, temp_dir),
                    timeout=self.settings.processing_timeout_seconds,
                )
            except BaseException:
                cancel_event.set()
                raise
