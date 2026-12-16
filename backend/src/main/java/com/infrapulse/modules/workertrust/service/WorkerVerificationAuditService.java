package com.infrapulse.modules.workertrust.service;

import com.fasterxml.jackson.databind.MapperFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.databind.json.JsonMapper;
import com.infrapulse.common.audit.AuditCategory;
import com.infrapulse.common.audit.AuditEvent;
import com.infrapulse.common.audit.AuditIntegrityService;
import com.infrapulse.common.audit.AuditOutcome;
import com.infrapulse.common.audit.AuditService;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.vendor.entity.Vendor;
import com.infrapulse.modules.workertrust.dto.VerificationReceiptDto;
import com.infrapulse.modules.workertrust.entity.*;
import com.infrapulse.modules.workertrust.enums.KycAuthorizationStatus;
import com.infrapulse.modules.workertrust.repository.WorkerKycResultRepository;
import com.infrapulse.modules.workertrust.repository.WorkerVendorAssociationRepository;
import com.infrapulse.modules.workertrust.repository.WorkerVerificationAuditEventRepository;
import com.infrapulse.security.HashUtil;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.Year;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.TreeMap;
import java.util.UUID;

@Service
public class WorkerVerificationAuditService {

    public static final String LEDGER_SCOPE = "GLOBAL";

    private final AuditService auditService;
    private final AuditIntegrityService auditIntegrityService;
    private final WorkerVerificationAuditEventRepository verificationAuditRepository;
    private final WorkerKycResultRepository resultRepository;
    private final WorkerVendorAssociationRepository associationRepository;
    private final ObjectMapper canonicalMapper;

    public WorkerVerificationAuditService(
        AuditService auditService,
        AuditIntegrityService auditIntegrityService,
        WorkerVerificationAuditEventRepository verificationAuditRepository,
        WorkerKycResultRepository resultRepository,
        WorkerVendorAssociationRepository associationRepository
    ) {
        this.auditService = auditService;
        this.auditIntegrityService = auditIntegrityService;
        this.verificationAuditRepository = verificationAuditRepository;
        this.resultRepository = resultRepository;
        this.associationRepository = associationRepository;
        this.canonicalMapper = JsonMapper.builder()
            .configure(MapperFeature.SORT_PROPERTIES_ALPHABETICALLY, true)
            .configure(SerializationFeature.ORDER_MAP_ENTRIES_BY_KEYS, true)
            .build();
    }

    /**
     * Produces deterministic UTF-8 JSON with sorted keys, normalized fixed-scale numbers,
     * UTC ISO-8601 millisecond timestamps, and explicit nulls (zero raw biometrics or full IDs).
     */
    public String buildCanonicalPayloadJson(
        String eventType,
        WorkerKycSession session,
        WorkerKycResult result,
        WorkerShiftAuthorization authorization,
        Instant eventTimestamp
    ) {
        TreeMap<String, Object> payload = new TreeMap<>();
        payload.put("authorization_id", authorization != null ? authorization.getPublicReference() : null);
        payload.put("document_reference_masked", result != null ? result.getMaskedDocumentReference() : null);
        payload.put("document_type", (result != null && result.getDocumentType() != null) ? result.getDocumentType().name() : null);
        payload.put("event_type", eventType != null ? eventType : "WORKER_PRE_SHIFT_VERIFICATION");
        payload.put("face_match_score", scaledDecimal(result != null ? result.getFaceMatchScore() : null, 4));
        payload.put("geofence_status", session.getGeofenceStatus() != null ? session.getGeofenceStatus().name() : null);
        payload.put("gps_accuracy", scaledDecimal(session.getGpsAccuracy(), 2));
        payload.put("gps_lat", scaledDecimal(session.getGpsLat(), 6));
        payload.put("gps_lng", scaledDecimal(session.getGpsLng(), 6));
        payload.put("liveness_status", (result != null && result.getLivenessStatus() != null) ? result.getLivenessStatus().name() : null);
        payload.put("project_id", session.getProject() != null ? session.getProject().getId() : null);
        payload.put("shift_id", session.getShift() != null ? session.getShift().getId() : null);
        payload.put("timestamp", DateTimeFormatter.ISO_INSTANT.format((eventTimestamp != null ? eventTimestamp : Instant.now()).truncatedTo(ChronoUnit.MILLIS)));
        payload.put("verification_policy_version", result != null ? result.getPolicyVersion() : "WT-KYC-2026-V1");
        payload.put("worker_id", session.getWorker() != null ? session.getWorker().getId() : null);
        payload.put("zone_id", session.getWorkZone() != null ? session.getWorkZone().getId() : null);

        try {
            return canonicalMapper.writeValueAsString(payload);
        } catch (Exception ex) {
            throw new IllegalStateException("Unable to serialize canonical verification audit payload", ex);
        }
    }

    @Transactional
    public WorkerVerificationAuditEvent appendVerificationEvent(
        String eventType,
        AuditOutcome outcome,
        WorkerKycSession session,
        WorkerKycResult result,
        WorkerShiftAuthorization authorization,
        User actor,
        String summary
    ) {
        Instant eventTime = Instant.now().truncatedTo(ChronoUnit.MILLIS);
        String canonicalJson = buildCanonicalVerificationPayload(eventType, session, result, authorization, eventTime);

        String vendorId = associationRepository.findFirstByWorkerIdAndAssociationStatus(session.getWorker().getId(), "ACTIVE")
            .map(WorkerVendorAssociation::getVendor)
            .map(Vendor::getId)
            .orElse(null);

        String actorId = actor != null ? actor.getId() : null;
        String actorName = actor != null ? actor.getFullName() : "System";
        String actorRole = (actor != null && actor.getRole() != null) ? actor.getRole().name() : "SYSTEM";

        String entityType = authorization != null ? "WORKER_SHIFT_AUTHORIZATION" : "WORKER_KYC_SESSION";
        String entityId = authorization != null ? authorization.getId() : session.getId();
        String entityRef = authorization != null ? authorization.getPublicReference() : session.getSessionReference();

        AuditEvent chainedEvent = auditService.recordEvent(
            eventType,
            AuditCategory.SYSTEM,
            entityType,
            entityId,
            entityRef,
            session.getProject().getId(),
            vendorId,
            eventType,
            outcome != null ? outcome : AuditOutcome.SUCCESS,
            summary,
            actorId,
            actorName,
            actorRole,
            canonicalJson,
            LEDGER_SCOPE
        );

        WorkerVerificationAuditEvent record = new WorkerVerificationAuditEvent();
        record.setEventReference(String.format("INF-KYCAUD-%d-%s",
            Year.now().getValue(), UUID.randomUUID().toString().substring(0, 8).toUpperCase()));
        record.setSession(session);
        record.setAuthorization(authorization);
        record.setAuditEvent(chainedEvent);
        record.setPreviousHash(chainedEvent.getPreviousHash() != null ? chainedEvent.getPreviousHash() : AuditIntegrityService.GENESIS_HASH);
        record.setEventHash(chainedEvent.getEventHash());
        record.setCanonicalPayloadJson(canonicalJson);

        return verificationAuditRepository.save(record);
    }

    public String buildCanonicalVerificationPayload(
        String eventType,
        WorkerKycSession session,
        WorkerKycResult result,
        WorkerShiftAuthorization authorization,
        Instant eventTimestamp
    ) {
        return buildCanonicalPayloadJson(eventType, session, result, authorization, eventTimestamp);
    }

    @Transactional(readOnly = true)
    public boolean verifyRecordIntegrity(WorkerVerificationAuditEvent record) {
        if (record == null || record.getId() == null) {
            return false;
        }
        WorkerVerificationAuditEvent managed = verificationAuditRepository.findById(record.getId()).orElse(record);
        if (managed.getEventHash() == null || managed.getCanonicalPayloadJson() == null) {
            return false;
        }
        if (managed.getAuditEvent() != null) {
            return auditIntegrityService.verifySingleEvent(managed.getAuditEvent())
                && managed.getEventHash().equalsIgnoreCase(managed.getAuditEvent().getEventHash())
                && managed.getCanonicalPayloadJson().equals(managed.getAuditEvent().getEventPayload());
        }
        return false;
    }

    @Transactional(readOnly = true)
    public VerificationReceiptDto buildReceipt(WorkerShiftAuthorization auth, WorkerVerificationAuditEvent auditRecord) {
        WorkerKycSession session = auth.getSession();
        WorkerKycResult result = resultRepository.findFirstBySessionIdOrderByCreatedAtDesc(session.getId()).orElse(null);
        KycAuthorizationStatus effectiveStatus = computeEffectiveStatus(auth);

        boolean integrityValid = verifyRecordIntegrity(auditRecord);
        String tokenFingerprint = auth.getTokenHash() != null && auth.getTokenHash().length() >= 12
            ? "sha256:" + auth.getTokenHash().substring(0, 12) + "..."
            : null;

        // Explicitly omit raw JWT and private key material from receipt DTOs
        return new VerificationReceiptDto(
            auth.getPublicReference(),
            effectiveStatus,
            auth.getWorker().getId(),
            auth.getWorker().getWorkerCode(),
            auth.getWorker().getFullName(),
            auth.getProject().getId(),
            auth.getProject().getProjectCode(),
            auth.getWorkZone().getId(),
            auth.getWorkZone().getZoneCode(),
            auth.getShift().getId(),
            auth.getShift().getShiftCode(),
            auth.getIssuedAt(),
            auth.getExpiresAt(),
            auditRecord != null ? auditRecord.getEventReference() : null,
            auditRecord != null ? auditRecord.getPreviousHash() : null,
            auditRecord != null ? auditRecord.getEventHash() : auth.getAuditEventHash(),
            auditRecord != null ? HashUtil.sha256(auditRecord.getCanonicalPayloadJson()) : null,
            result != null ? result.getModelVersion() : "worker-kyc-cpu-v1",
            result != null ? result.getPolicyVersion() : "WT-KYC-2026-V1",
            auth.getSigningKeyVersion(),
            "RS256",
            tokenFingerprint,
            integrityValid,
            "SHA-256 append-only audit hash verifies record integrity since logging; it is not blockchain."
        );
    }

    private KycAuthorizationStatus computeEffectiveStatus(WorkerShiftAuthorization auth) {
        if (auth.getStatus() == KycAuthorizationStatus.AUTHORIZED && auth.isEffectivelyExpired(Instant.now())) {
            return KycAuthorizationStatus.EXPIRED;
        }
        return auth.getStatus();
    }

    private BigDecimal scaledDecimal(Double val, int scale) {
        if (val == null || !Double.isFinite(val)) {
            return null;
        }
        return BigDecimal.valueOf(val).setScale(scale, RoundingMode.HALF_UP);
    }
}
