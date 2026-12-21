package com.infrapulse.bootstrap;

import com.infrapulse.modules.ai.entity.AiDetectionResult;
import com.infrapulse.modules.ai.entity.AiImageQualityResult;
import com.infrapulse.modules.ai.entity.AiInferenceResult;
import com.infrapulse.modules.ai.model.AiProcessingStatus;
import com.infrapulse.modules.ai.model.InferenceType;
import com.infrapulse.modules.ai.repository.AiInferenceRepository;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.repository.UserRepository;
import com.infrapulse.modules.evidence.entity.WorkEvidence;
import com.infrapulse.modules.evidence.model.*;
import com.infrapulse.modules.evidence.repository.WorkEvidenceRepository;
import com.infrapulse.modules.evidence.service.DuplicateEvidenceDetectionService;
import com.infrapulse.modules.evidence.service.EvidenceMetadataService;
import com.infrapulse.modules.evidence.storage.EvidenceStorageService;
import com.infrapulse.modules.evidence.storage.FileRegistryService;
import com.infrapulse.modules.finance.entity.MilestoneWorkAssignment;
import com.infrapulse.modules.finance.entity.ProjectMilestone;
import com.infrapulse.modules.finance.entity.VendorAgreement;
import com.infrapulse.modules.finance.entity.VendorPaymentRequest;
import com.infrapulse.modules.finance.enums.AgreementStatus;
import com.infrapulse.modules.finance.enums.MilestoneStatus;
import com.infrapulse.modules.finance.enums.PaymentPolicy;
import com.infrapulse.modules.finance.enums.PaymentRequestStatus;
import com.infrapulse.modules.finance.repository.MilestoneWorkAssignmentRepository;
import com.infrapulse.modules.finance.repository.ProjectMilestoneRepository;
import com.infrapulse.modules.finance.repository.VendorAgreementRepository;
import com.infrapulse.modules.finance.repository.VendorPaymentRequestRepository;
import com.infrapulse.modules.humanreview.entity.*;
import com.infrapulse.modules.humanreview.model.*;
import com.infrapulse.modules.humanreview.repository.*;
import com.infrapulse.modules.quality.entity.QualityAssessment;
import com.infrapulse.modules.quality.entity.QualityAssessmentFinding;
import com.infrapulse.modules.quality.entity.QualityInspectionCriterion;
import com.infrapulse.modules.quality.entity.QualityInspectionTemplate;
import com.infrapulse.modules.quality.model.AssessmentStatus;
import com.infrapulse.modules.quality.model.CriterionCategory;
import com.infrapulse.modules.quality.model.FindingOutcome;
import com.infrapulse.modules.quality.model.FindingSeverity;
import com.infrapulse.modules.quality.repository.QualityAssessmentRepository;
import com.infrapulse.modules.quality.repository.QualityInspectionCriterionRepository;
import com.infrapulse.modules.quality.repository.QualityInspectionTemplateRepository;
import com.infrapulse.modules.vendor.entity.Vendor;
import com.infrapulse.modules.vendor.repository.VendorRepository;
import com.infrapulse.modules.workassignment.entity.WorkAssignment;
import com.infrapulse.modules.workassignment.enums.WorkType;
import com.infrapulse.modules.workassignment.repository.WorkAssignmentRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import javax.imageio.ImageIO;
import java.awt.*;
import java.awt.image.BufferedImage;
import java.io.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.*;

/**
 * Seeds authoritative, database-backed demonstration records for Photo Evidence Vault,
 * AI Vision Inferences, Quality Assessments, Human Review Queue, Corrective Actions,
 * and Commercial Milestones / Payment Requests when app.seed-demo-data=true.
 */
@Component
@Order(7)
@Profile("!prod & !staging & !test")
public class QualityEvidenceFinanceDemoSeedRunner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(QualityEvidenceFinanceDemoSeedRunner.class);

    private final WorkAssignmentRepository assignmentRepository;
    private final UserRepository userRepository;
    private final VendorRepository vendorRepository;
    private final WorkEvidenceRepository evidenceRepository;
    private final EvidenceStorageService storageService;
    private final EvidenceMetadataService metadataService;
    private final DuplicateEvidenceDetectionService duplicateService;
    private final FileRegistryService fileRegistryService;
    private final AiInferenceRepository inferenceRepository;
    private final QualityInspectionTemplateRepository templateRepository;
    private final QualityInspectionCriterionRepository criterionRepository;
    private final QualityAssessmentRepository assessmentRepository;
    private final HumanInspectionReviewRepository reviewRepository;
    private final HumanInspectionDecisionRepository decisionRepository;
    private final PhysicalMeasurementRepository measurementRepository;
    private final CorrectiveActionRepository correctiveActionRepository;
    private final CorrectiveActionEvidenceRepository correctiveActionEvidenceRepository;
    private final VendorAgreementRepository agreementRepository;
    private final ProjectMilestoneRepository milestoneRepository;
    private final MilestoneWorkAssignmentRepository milestoneWorkAssignmentRepository;
    private final VendorPaymentRequestRepository paymentRequestRepository;

    @Value("${app.seed-demo-data:false}")
    private boolean seedDemoData;

    public QualityEvidenceFinanceDemoSeedRunner(
        WorkAssignmentRepository assignmentRepository,
        UserRepository userRepository,
        VendorRepository vendorRepository,
        WorkEvidenceRepository evidenceRepository,
        EvidenceStorageService storageService,
        EvidenceMetadataService metadataService,
        DuplicateEvidenceDetectionService duplicateService,
        FileRegistryService fileRegistryService,
        AiInferenceRepository inferenceRepository,
        QualityInspectionTemplateRepository templateRepository,
        QualityInspectionCriterionRepository criterionRepository,
        QualityAssessmentRepository assessmentRepository,
        HumanInspectionReviewRepository reviewRepository,
        HumanInspectionDecisionRepository decisionRepository,
        PhysicalMeasurementRepository measurementRepository,
        CorrectiveActionRepository correctiveActionRepository,
        CorrectiveActionEvidenceRepository correctiveActionEvidenceRepository,
        VendorAgreementRepository agreementRepository,
        ProjectMilestoneRepository milestoneRepository,
        MilestoneWorkAssignmentRepository milestoneWorkAssignmentRepository,
        VendorPaymentRequestRepository paymentRequestRepository
    ) {
        this.assignmentRepository = assignmentRepository;
        this.userRepository = userRepository;
        this.vendorRepository = vendorRepository;
        this.evidenceRepository = evidenceRepository;
        this.storageService = storageService;
        this.metadataService = metadataService;
        this.duplicateService = duplicateService;
        this.fileRegistryService = fileRegistryService;
        this.inferenceRepository = inferenceRepository;
        this.templateRepository = templateRepository;
        this.criterionRepository = criterionRepository;
        this.assessmentRepository = assessmentRepository;
        this.reviewRepository = reviewRepository;
        this.decisionRepository = decisionRepository;
        this.measurementRepository = measurementRepository;
        this.correctiveActionRepository = correctiveActionRepository;
        this.correctiveActionEvidenceRepository = correctiveActionEvidenceRepository;
        this.agreementRepository = agreementRepository;
        this.milestoneRepository = milestoneRepository;
        this.milestoneWorkAssignmentRepository = milestoneWorkAssignmentRepository;
        this.paymentRequestRepository = paymentRequestRepository;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (!seedDemoData) {
            return;
        }

        User admin = userRepository.findByEmail("admin@infrapulse.gov.in").orElse(null);
        User fieldQa = userRepository.findByEmail("field@infrapulse.gov.in").orElse(admin);
        User financeUser = userRepository.findByEmail("finance@infrapulse.gov.in").orElse(admin);
        User vendorUser = userRepository.findByEmail("vendor@infrapulse.gov.in").orElse(admin);
        if (admin == null) {
            log.warn("Primary admin user unavailable; skipping Quality/Evidence/Finance demo seeding.");
            return;
        }

        ensureDefaultQualityTemplatesAndCriteria();

        if (evidenceRepository.count() == 0 && assessmentRepository.count() == 0) {
            seedEvidenceQualityReviewsAndCorrectiveActions(admin, fieldQa, vendorUser);
        }

        if (paymentRequestRepository.count() == 0) {
            seedCommercialMilestonesAndPaymentRequests(admin, financeUser, vendorUser);
        }
    }

    private void seedEvidenceQualityReviewsAndCorrectiveActions(User admin, User fieldQa, User vendorUser) {
        Instant now = Instant.now();

        Map<String, List<WorkEvidence>> assignmentEvidences = new LinkedHashMap<>();

        // 1. PRJ-CHE-101 / INF-WA-2026-001001 (VND-1001, TRENCHING) -> REQUIRES_HUMAN_REVIEW
        WorkAssignment waCheTrench = assignmentRepository.findByAssignmentCode("INF-WA-2026-001001").orElse(null);
        if (waCheTrench != null) {
            WorkEvidence e1 = storeDemoEvidence(
                "EVD-DEMO-001001", waCheTrench, vendorUser, EvidenceCategory.BEFORE_WORK,
                "che-101-corridor.jpg", "anna_nagar_pre_excavation.jpg",
                "Anna Nagar East pre-excavation alignment marker survey & underground utility utility clearance.",
                new BigDecimal("13.085012"), new BigDecimal("80.210144"), new BigDecimal("3.4"),
                GeofenceStatus.VERIFIED, EvidenceReviewStatus.APPROVED, fieldQa,
                now.minus(4, ChronoUnit.DAYS), "96.4",
                List.of(
                    new DetectionSpec("excavation_trench", "Excavation Boundary Marker", 0.942, "{\"ymin\":0.24,\"xmin\":0.16,\"ymax\":0.84,\"xmax\":0.82}"),
                    new DetectionSpec("safety_barricade", "Reflective Safety Barricade", 0.961, "{\"ymin\":0.18,\"xmin\":0.08,\"ymax\":0.65,\"xmax\":0.36}")
                )
            );
            WorkEvidence e2 = storeDemoEvidence(
                "EVD-DEMO-001002", waCheTrench, vendorUser, EvidenceCategory.WORK_IN_PROGRESS,
                "che-101-trench-spec.jpg", "anna_nagar_bedding_conduit_sector4b.jpg",
                "Trench excavation at 1.25m depth with orange optical HDPE conduits and caution warning ribbon.",
                new BigDecimal("13.085190"), new BigDecimal("80.210290"), new BigDecimal("2.9"),
                GeofenceStatus.VERIFIED, EvidenceReviewStatus.PENDING_REVIEW, null,
                now.minus(18, ChronoUnit.HOURS), "93.8",
                List.of(
                    new DetectionSpec("hdpe_conduit", "HDPE Optical Conduit Array", 0.953, "{\"ymin\":0.54,\"xmin\":0.21,\"ymax\":0.88,\"xmax\":0.79}"),
                    new DetectionSpec("bedding_sand_mix", "Bedding Granular Sand Mix", 0.742, "{\"ymin\":0.62,\"xmin\":0.26,\"ymax\":0.91,\"xmax\":0.75}"),
                    new DetectionSpec("safety_barricade", "Safety Perimeter Cones", 0.948, "{\"ymin\":0.20,\"xmin\":0.12,\"ymax\":0.58,\"xmax\":0.88}")
                )
            );
            if (e1 != null && e2 != null) {
                assignmentEvidences.put(waCheTrench.getAssignmentCode(), List.of(e1, e2));
            }
        }

        // 2. PRJ-CHE-101 / INF-WA-2026-001002 (VND-1001, UNDERGROUND_CABLE_INSTALLATION) -> PASS
        WorkAssignment waCheCable = assignmentRepository.findByAssignmentCode("INF-WA-2026-001002").orElse(null);
        if (waCheCable != null) {
            WorkEvidence e3 = storeDemoEvidence(
                "EVD-DEMO-001003", waCheCable, vendorUser, EvidenceCategory.WORK_IN_PROGRESS,
                "che-101-cutaway.jpg", "anna_nagar_duct_bracing.jpg",
                "Quadruple 40mm orange optical fiber HDPE ducts installed on compacted cushioning sand.",
                new BigDecimal("13.086110"), new BigDecimal("80.211020"), new BigDecimal("2.6"),
                GeofenceStatus.VERIFIED, EvidenceReviewStatus.APPROVED, fieldQa,
                now.minus(3, ChronoUnit.DAYS), "97.2",
                List.of(
                    new DetectionSpec("hdpe_conduit", "Aligned HDPE Optical Ducts", 0.974, "{\"ymin\":0.48,\"xmin\":0.18,\"ymax\":0.84,\"xmax\":0.81}")
                )
            );
            WorkEvidence e4 = storeDemoEvidence(
                "EVD-DEMO-001004", waCheCable, vendorUser, EvidenceCategory.AFTER_WORK,
                "trench-before.jpg", "anna_nagar_splice_chamber_handover.jpg",
                "Post-installation optical splice chamber pressure seal and tracer wire verification.",
                new BigDecimal("13.086145"), new BigDecimal("80.211085"), new BigDecimal("2.4"),
                GeofenceStatus.VERIFIED, EvidenceReviewStatus.APPROVED, fieldQa,
                now.minus(2, ChronoUnit.DAYS), "96.9",
                List.of(
                    new DetectionSpec("manhole_chamber", "Flush Optical Splice Vault", 0.968, "{\"ymin\":0.28,\"xmin\":0.25,\"ymax\":0.78,\"xmax\":0.74}")
                )
            );
            if (e3 != null && e4 != null) {
                assignmentEvidences.put(waCheCable.getAssignmentCode(), List.of(e3, e4));
            }
        }

        // 3. PRJ-BLR-101 / INF-WA-2026-003001 (VND-1001, TRENCHING) -> FAIL + Open CA
        WorkAssignment waBlrTrench = assignmentRepository.findByAssignmentCode("INF-WA-2026-003001").orElse(null);
        if (waBlrTrench != null) {
            WorkEvidence e5 = storeDemoEvidence(
                "EVD-DEMO-001005", waBlrTrench, vendorUser, EvidenceCategory.WORK_IN_PROGRESS,
                "blr-101-cutaway.jpg", "mg_road_station_0_150_depth.jpg",
                "Excavation at Station 0+150 showing sidewall stress spalling and 1.05m preliminary cut.",
                new BigDecimal("12.975610"), new BigDecimal("77.606620"), new BigDecimal("3.2"),
                GeofenceStatus.VERIFIED, EvidenceReviewStatus.REJECTED, fieldQa,
                now.minus(2, ChronoUnit.DAYS), "91.5",
                List.of(
                    new DetectionSpec("crack", "Sidewall Earth Fissure / Spall", 0.884, "{\"ymin\":0.32,\"xmin\":0.22,\"ymax\":0.69,\"xmax\":0.54}"),
                    new DetectionSpec("excavation_trench", "Under-Depth Trench Section", 0.921, "{\"ymin\":0.15,\"xmin\":0.14,\"ymax\":0.89,\"xmax\":0.86}")
                )
            );
            WorkEvidence e6 = storeDemoEvidence(
                "EVD-DEMO-001006", waBlrTrench, vendorUser, EvidenceCategory.CORRECTIVE_ACTION,
                "blr-101-reinstatement.jpg", "indiranagar_trench_remediation.jpg",
                "Re-excavated trench profile and warning ribbon reinstatement following QA hold directive.",
                new BigDecimal("12.975645"), new BigDecimal("77.606680"), new BigDecimal("2.7"),
                GeofenceStatus.VERIFIED, EvidenceReviewStatus.PENDING_REVIEW, null,
                now.minus(5, ChronoUnit.HOURS), "95.1",
                List.of(
                    new DetectionSpec("warning_tape", "Retroreflective Caution Tape", 0.936, "{\"ymin\":0.39,\"xmin\":0.18,\"ymax\":0.49,\"xmax\":0.84}")
                )
            );
            if (e5 != null && e6 != null) {
                assignmentEvidences.put(waBlrTrench.getAssignmentCode(), List.of(e5, e6));
            }
        }

        // 4. PRJ-HYD-404 / INF-WA-2026-004001 (VND-1002, TRENCHING) -> REQUIRES_HUMAN_REVIEW (ESCALATED)
        WorkAssignment waHydTrench = assignmentRepository.findByAssignmentCode("INF-WA-2026-004001").orElse(null);
        if (waHydTrench != null) {
            WorkEvidence e7 = storeDemoEvidence(
                "EVD-DEMO-001007", waHydTrench, admin, EvidenceCategory.WORK_IN_PROGRESS,
                "hyd-404-subsurface-grid.jpg", "hitec_city_bedding_aggregate.jpg",
                "Coarse gravel intrusion noted near subsurface duct cradle; flagged for sieve analysis check.",
                new BigDecimal("17.443460"), new BigDecimal("78.377190"), new BigDecimal("14.2"),
                GeofenceStatus.VERIFIED, EvidenceReviewStatus.PENDING_REVIEW, null,
                now.minus(26, ChronoUnit.HOURS), "68.4",
                List.of(
                    new DetectionSpec("bedding_sand_mix", "Coarse Gravel Aggregate Pocket", 0.812, "{\"ymin\":0.51,\"xmin\":0.28,\"ymax\":0.86,\"xmax\":0.71}")
                )
            );
            WorkEvidence e8 = storeDemoEvidence(
                "EVD-DEMO-001008", waHydTrench, admin, EvidenceCategory.SITE_CONDITION,
                "hyd-404-corridor.jpg", "hitec_city_barricade_perimeter.jpg",
                "Cyberabad HITEC City corridor perimeter barricading & reflective signage alignment.",
                new BigDecimal("17.443510"), new BigDecimal("78.377230"), new BigDecimal("4.1"),
                GeofenceStatus.VERIFIED, EvidenceReviewStatus.APPROVED, fieldQa,
                now.minus(24, ChronoUnit.HOURS), "94.7",
                List.of(
                    new DetectionSpec("safety_barricade", "Pedestrian Corridor Mesh", 0.955, "{\"ymin\":0.22,\"xmin\":0.10,\"ymax\":0.70,\"xmax\":0.89}")
                )
            );
            if (e7 != null && e8 != null) {
                assignmentEvidences.put(waHydTrench.getAssignmentCode(), List.of(e7, e8));
            }
        }

        // 5. PRJ-PUN-505 / INF-WA-2026-005002 (VND-1003, FINAL_INSPECTION) -> REQUIRES_HUMAN_REVIEW
        WorkAssignment waPunFinal = assignmentRepository.findByAssignmentCode("INF-WA-2026-005002").orElse(null);
        if (waPunFinal != null) {
            WorkEvidence e9 = storeDemoEvidence(
                "EVD-DEMO-001009", waPunFinal, admin, EvidenceCategory.AFTER_WORK,
                "pun-505-substation-zone.jpg", "viman_nagar_hotmix_restoration.jpg",
                "Viman Nagar Substation feeder trench surface reinstatement and thermal joint sealing.",
                new BigDecimal("18.567910"), new BigDecimal("73.914320"), new BigDecimal("3.8"),
                GeofenceStatus.VERIFIED, EvidenceReviewStatus.PENDING_REVIEW, null,
                now.minus(12, ChronoUnit.HOURS), "92.6",
                List.of(
                    new DetectionSpec("asphalt_surface", "Compact DBM Surface Course", 0.931, "{\"ymin\":0.34,\"xmin\":0.12,\"ymax\":0.89,\"xmax\":0.91}")
                )
            );
            WorkEvidence e10 = storeDemoEvidence(
                "EVD-DEMO-001010", waPunFinal, admin, EvidenceCategory.COMPLETION_EVIDENCE,
                "pun-505-corridor.jpg", "viman_nagar_handover_view.jpg",
                "Full corridor handover perspective prior to nuclear density & asphalt core thickness sign-off.",
                new BigDecimal("18.567980"), new BigDecimal("73.914410"), new BigDecimal("3.1"),
                GeofenceStatus.VERIFIED, EvidenceReviewStatus.PENDING_REVIEW, null,
                now.minus(10, ChronoUnit.HOURS), "95.8",
                List.of()
            );
            if (e9 != null && e10 != null) {
                assignmentEvidences.put(waPunFinal.getAssignmentCode(), List.of(e9, e10));
            }
        }

        // 6. PRJ-DEL-606 / INF-WA-2026-006001 (VND-1001, TRENCHING) -> PASS
        WorkAssignment waDelTrench = assignmentRepository.findByAssignmentCode("INF-WA-2026-006001").orElse(null);
        if (waDelTrench != null) {
            WorkEvidence e11 = storeDemoEvidence(
                "EVD-DEMO-001011", waDelTrench, vendorUser, EvidenceCategory.AFTER_WORK,
                "del-606-vault-cutaway.jpg", "connaught_radial1_vault_completion.jpg",
                "Modular precast vault & 480mm widened trench spacer assembly verified prior to backfill.",
                new BigDecimal("28.631490"), new BigDecimal("77.216720"), new BigDecimal("2.5"),
                GeofenceStatus.VERIFIED, EvidenceReviewStatus.APPROVED, fieldQa,
                now.minus(5, ChronoUnit.DAYS), "98.1",
                List.of(
                    new DetectionSpec("manhole_chamber", "Precast Modular Chamber", 0.979, "{\"ymin\":0.21,\"xmin\":0.20,\"ymax\":0.81,\"xmax\":0.78}")
                )
            );
            WorkEvidence e12 = storeDemoEvidence(
                "EVD-DEMO-001012", waDelTrench, vendorUser, EvidenceCategory.BEFORE_WORK,
                "del-606-corridor.jpg", "connaught_radial1_baseline.jpg",
                "Connaught Place Radial 1 heritage utility corridor baseline & shored wall verification.",
                new BigDecimal("28.631440"), new BigDecimal("77.216680"), new BigDecimal("3.0"),
                GeofenceStatus.VERIFIED, EvidenceReviewStatus.APPROVED, fieldQa,
                now.minus(6, ChronoUnit.DAYS), "97.4",
                List.of()
            );
            if (e11 != null && e12 != null) {
                assignmentEvidences.put(waDelTrench.getAssignmentCode(), List.of(e11, e12));
            }
        }

        // 7. PRJ-KOL-808 / INF-WA-2026-008002 (VND-1003, FINAL_INSPECTION) -> PASS
        WorkAssignment waKolFinal = assignmentRepository.findByAssignmentCode("INF-WA-2026-008002").orElse(null);
        if (waKolFinal != null) {
            WorkEvidence e13 = storeDemoEvidence(
                "EVD-DEMO-001013", waKolFinal, admin, EvidenceCategory.COMPLETION,
                "kol-808-corridor.jpg", "kolkata_port_feeder_handover.jpg",
                "Garden Reach feeder corridor heavy pavement lane markings and storm drain alignment completed.",
                new BigDecimal("22.548920"), new BigDecimal("88.301240"), new BigDecimal("2.3"),
                GeofenceStatus.VERIFIED, EvidenceReviewStatus.APPROVED, fieldQa,
                now.minus(4, ChronoUnit.DAYS), "98.6",
                List.of(
                    new DetectionSpec("asphalt_surface", "Finished Heavy Arterial Surface", 0.985, "{\"ymin\":0.30,\"xmin\":0.10,\"ymax\":0.88,\"xmax\":0.92}")
                )
            );
            WorkEvidence e14 = storeDemoEvidence(
                "EVD-DEMO-001014", waKolFinal, admin, EvidenceCategory.AFTER_WORK,
                "kol-808-pavement-cad.jpg", "kolkata_port_core_sample_verification.jpg",
                "Compacted dense bituminous macadam core sample point verified at 51.2mm thickness.",
                new BigDecimal("22.548960"), new BigDecimal("88.301310"), new BigDecimal("2.1"),
                GeofenceStatus.VERIFIED, EvidenceReviewStatus.APPROVED, fieldQa,
                now.minus(3, ChronoUnit.DAYS), "97.9",
                List.of()
            );
            if (e13 != null && e14 != null) {
                assignmentEvidences.put(waKolFinal.getAssignmentCode(), List.of(e13, e14));
            }
        }

        // Seed Quality Assessments, Findings, Human Reviews, Decisions, Measurements & Corrective Actions
        QualityAssessment qaCheTrench = null;
        QualityAssessmentFinding qaCheBeddingFinding = null;
        if (waCheTrench != null) {
            List<WorkEvidence> evs = assignmentEvidences.getOrDefault(waCheTrench.getAssignmentCode(), List.of());
            WorkEvidence wip = evs.size() > 1 ? evs.get(1) : null;
            qaCheTrench = createDemoAssessment(
                "QA-2026-001001", waCheTrench, AssessmentStatus.REQUIRES_HUMAN_REVIEW, 94.0, 3, 2, 0,
                "AI Quality Assessment evaluated 5 criteria (3 passed, 2 flagged requiring field verification: bedding sand granularity in Sector 4B & calibrated depth confirmation). Authoritative human sign-off required.",
                admin, now.minus(16, ChronoUnit.HOURS),
                List.of(
                    new FindingSpec("TR-EVD-COMPL", "Photographic Evidence Completeness", FindingSeverity.CRITICAL, FindingOutcome.PASS,
                        "Evidence Completeness Satisfied", "2 geo-tagged corridor photographs verified across BEFORE_WORK and WORK_IN_PROGRESS stages.", wip, null, null),
                    new FindingSpec("TR-IMG-QUAL", "Optical Clarity and Lighting", FindingSeverity.HIGH, FindingOutcome.PASS,
                        "Optical Clarity Meets Acceptance Standard", "Images exhibit sharpness score 93.8 and uniform illumination across excavation faces.", wip, null, null),
                    new FindingSpec("TR-BAR-PRES", "Trench Edge & Safety Barricading", FindingSeverity.MEDIUM, FindingOutcome.PASS,
                        "Perimeter Safety Cones & Barricades Verified", "AI detected reflective cones and warning ribbon boundary across the trench corridor (94.8% confidence).", wip, null, null),
                    new FindingSpec("TR-BEDDING", "Bedding Sand Granularity Check", FindingSeverity.HIGH, FindingOutcome.REQUIRES_HUMAN_REVIEW,
                        "Mixed Aggregate Flagged in Sector 4B Cushion Layer", "Computer vision classified pockets of coarse gravel mixed with bedding sand (74.2% confidence); verify no sharp stones contact HDPE conduits.", wip,
                        "Inspect cushion bedding layer visually prior to final duct seating.", "Ensure clean 75mm stone-dust / river-sand cushion layer."),
                    new FindingSpec("TR-PHYS-DEPTH", "Physical Trench Depth Verification", FindingSeverity.CRITICAL, FindingOutcome.REQUIRES_PHYSICAL_MEASUREMENT,
                        "Physical Measurement Confirmation Recorded", "2D optical depth estimate ~1.25m meets 1.20m minimum specification; calibrated Field QA dipstick log attached.", wip,
                        "Verified against IRC:SP:84 standard.", "Confirm laser dipstick measurement before clearing conduit installation.")
                )
            );
            qaCheBeddingFinding = qaCheTrench.getFindings().stream()
                .filter(f -> f.getOutcome() == FindingOutcome.REQUIRES_HUMAN_REVIEW)
                .findFirst().orElse(null);

            createDemoReview(
                "HIR-00001", qaCheTrench, waCheTrench, fieldQa, ReviewStatus.PENDING, ReviewPriority.HIGH,
                now.minus(15, ChronoUnit.HOURS), null, null, null, null
            );
            recordMeasurement("PM-2026-001001", qaCheTrench, null, PhysicalMeasurementType.TRENCH_DEPTH,
                1.25, MeasurementUnit.METERS, "Laser Dipstick Staff", "LEICA-LD-409", "CAL-2026-041",
                fieldQa, "IRC:SP:84-2019 Conduit Trenching", "2026.1", 1.20, 1.50,
                MeasurementVerificationStatus.VERIFIED_PASS, "Field QA confirmed 1.25m finished trench depth from curb crown.", now.minus(12, ChronoUnit.HOURS));
        }

        if (waCheCable != null) {
            List<WorkEvidence> evs = assignmentEvidences.getOrDefault(waCheCable.getAssignmentCode(), List.of());
            WorkEvidence afterEv = evs.isEmpty() ? null : evs.get(evs.size() - 1);
            QualityAssessment qaCheCable = createDemoAssessment(
                "QA-2026-001002", waCheCable, AssessmentStatus.PASS, 100.0, 4, 0, 0,
                "All 4 optical conduit installation and splice chamber sealing checks passed AI Vision inspection (100% completeness). Certified APPROVED by Field QA.",
                admin, now.minus(2, ChronoUnit.DAYS),
                List.of(
                    new FindingSpec("CB-EVD-COMPL", "Conduit Installation Completeness", FindingSeverity.CRITICAL, FindingOutcome.PASS,
                        "Multi-Stage Conduit Evidence Verified", "Clean WORK_IN_PROGRESS and AFTER_WORK geo-tagged photos submitted within Anna Nagar zone.", afterEv, null, null),
                    new FindingSpec("CB-DUCT-ALIGN", "HDPE Conduit Spacing & Bracing", FindingSeverity.HIGH, FindingOutcome.PASS,
                        "Zero Bending Deformation or Pinch Points", "Four parallel 40mm orange HDPE ducts aligned cleanly inside bracing clamps (97.4% confidence).", afterEv, null, null)
                )
            );
            HumanInspectionReview r2 = createDemoReview(
                "HIR-00002", qaCheCable, waCheCable, fieldQa, ReviewStatus.COMPLETED, ReviewPriority.LOW,
                now.minus(46, ChronoUnit.HOURS), now.minus(45, ChronoUnit.HOURS), now.minus(44, ChronoUnit.HOURS),
                ReviewDecisionType.APPROVED, "Verified conduit mandrel test and chamber waterproof grommet seal. Approved for milestone payout."
            );
            recordMeasurement("PM-2026-001002", qaCheCable, null, PhysicalMeasurementType.CABLE_DEPTH,
                1.22, MeasurementUnit.METERS, "Calibrated Fiberglass Probe", "FLK-PROBE-88", "CAL-2026-019",
                fieldQa, "MoRTH Section 400 Utility Standard", "2026.1", 1.15, 1.50,
                MeasurementVerificationStatus.VERIFIED_PASS, "Conduit crown buried at 1.22m cover depth.", now.minus(44, ChronoUnit.HOURS));
        }

        QualityAssessment qaBlrFail = null;
        QualityAssessmentFinding qaBlrCrackFinding = null;
        if (waBlrTrench != null) {
            List<WorkEvidence> evs = assignmentEvidences.getOrDefault(waBlrTrench.getAssignmentCode(), List.of());
            WorkEvidence failEv = evs.isEmpty() ? null : evs.get(0);
            qaBlrFail = createDemoAssessment(
                "QA-2026-001003", waBlrTrench, AssessmentStatus.FAIL, 88.0, 2, 1, 1,
                "Critical failure: Trench sidewall spalling detected at Station 0+150 and measured depth (1.05m) falls below 1.20m contractual standard. Rework order active.",
                admin, now.minus(36, ChronoUnit.HOURS),
                List.of(
                    new FindingSpec("TR-SURF-CRACK", "Structural Sidewall Crack Check", FindingSeverity.HIGH, FindingOutcome.FAIL,
                        "Visual Defect Identified: Sidewall Earth Fissure", "AI Vision detected longitudinal sidewall soil fracture (88.4% confidence) requiring timber shoring before deeper cut.", failEv,
                        "BoundingBox: [0.32, 0.22, 0.69, 0.54]", "Stabilize sidewall shoring and deepen trench by 15cm to reach 1.20m minimum."),
                    new FindingSpec("TR-PHYS-DEPTH", "Physical Trench Depth Check", FindingSeverity.CRITICAL, FindingOutcome.REQUIRES_PHYSICAL_MEASUREMENT,
                        "Station 0+150 Depth Deficit Flagged (1.05m vs 1.20m min)", "Calibrated Field QA dipstick measured 1.05m depth — rework remediation issued to Apex Infrastructure Services.", failEv,
                        "15cm excavation deficit along 45m span.", "Excavate to >= 1.20m and upload calibrated dipstick proof."),
                    new FindingSpec("TR-EVD-COMPL", "Evidence Completeness", FindingSeverity.CRITICAL, FindingOutcome.PASS,
                        "Multiple Stage Captures Verified", "Initial and rework submissions archived cleanly with SHA-256 verification.", failEv, null, null)
                )
            );
            qaBlrCrackFinding = qaBlrFail.getFindings().get(0);
            createDemoReview(
                "HIR-00003", qaBlrFail, waBlrTrench, fieldQa, ReviewStatus.IN_REVIEW, ReviewPriority.CRITICAL,
                now.minus(34, ChronoUnit.HOURS), now.minus(32, ChronoUnit.HOURS), null,
                ReviewDecisionType.REWORK_REQUIRED, "Issued corrective rework order for 15cm depth deficit and sidewall bracing at Station 0+150."
            );
            recordMeasurement("PM-2026-001003", qaBlrFail, null, PhysicalMeasurementType.TRENCH_DEPTH,
                1.05, MeasurementUnit.METERS, "Steel Gauge & Laser Staff", "LEICA-LD-409", "CAL-2026-041",
                fieldQa, "Bengaluru Smart Grid Duct Spec", "2026.2", 1.20, 1.50,
                MeasurementVerificationStatus.VERIFIED_FAIL, "Pre-rework check failed by 15cm at Station 0+150 chainage.", now.minus(33, ChronoUnit.HOURS));
        }

        QualityAssessment qaHydReview = null;
        if (waHydTrench != null) {
            List<WorkEvidence> evs = assignmentEvidences.getOrDefault(waHydTrench.getAssignmentCode(), List.of());
            WorkEvidence ev = evs.isEmpty() ? null : evs.get(0);
            qaHydReview = createDemoAssessment(
                "QA-2026-001004", waHydTrench, AssessmentStatus.REQUIRES_HUMAN_REVIEW, 86.0, 2, 2, 0,
                "Flagged for Senior QA Review: Low ambient optical sharpness score (68.4) and oversized aggregate pockets in trench cushion bedding.",
                admin, now.minus(22, ChronoUnit.HOURS),
                List.of(
                    new FindingSpec("TR-IMG-QUAL", "Optical Clarity and Lighting", FindingSeverity.HIGH, FindingOutcome.REQUIRES_HUMAN_REVIEW,
                        "Subsurface Trench Clarity Warning", "Evening shadow reduced subsurface contrast (clarity 68.4); inspector confirmation needed on bedding aggregate size.", ev, null, null),
                    new FindingSpec("TR-EVD-COMPL", "Evidence Completeness", FindingSeverity.CRITICAL, FindingOutcome.PASS,
                        "Dual Corridor Captures Present", "Both subsurface and corridor barricade angles captured.", ev, null, null)
                )
            );
            createDemoReview(
                "HIR-00004", qaHydReview, waHydTrench, admin, ReviewStatus.ESCALATED, ReviewPriority.HIGH,
                now.minus(20, ChronoUnit.HOURS), now.minus(18, ChronoUnit.HOURS), null,
                ReviewDecisionType.ESCALATED, "Escalated to PMO Engineering Lead to verify aggregate grain compliance prior to backfill authorization."
            );
        }

        if (waPunFinal != null) {
            List<WorkEvidence> evs = assignmentEvidences.getOrDefault(waPunFinal.getAssignmentCode(), List.of());
            WorkEvidence ev = evs.isEmpty() ? null : evs.get(0);
            QualityAssessment qaPunReview = createDemoAssessment(
                "QA-2026-001005", waPunFinal, AssessmentStatus.REQUIRES_HUMAN_REVIEW, 95.0, 3, 1, 0,
                "Resurfaced arterial carriageway passes AI visual smoothness and crack checks (zero defects detected). Pending final nuclear core asphalt thickness confirmation.",
                admin, now.minus(9, ChronoUnit.HOURS),
                List.of(
                    new FindingSpec("RD-POTHOLE-CHK", "Pothole & Cavity Detection", FindingSeverity.CRITICAL, FindingOutcome.PASS,
                        "Zero Unpaved Cavities Detected", "Completed DBM surface exhibits continuous edge alignment.", ev, null, null),
                    new FindingSpec("RD-CRACK-CHK", "Surface Crack Inspection", FindingSeverity.HIGH, FindingOutcome.PASS,
                        "No Surface Micro-Fissures Found", "Uniform thermal roller finish verified visually.", ev, null, null),
                    new FindingSpec("RD-THICK-VERIF", "Asphalt Layer Thickness Verification", FindingSeverity.CRITICAL, FindingOutcome.REQUIRES_PHYSICAL_MEASUREMENT,
                        "Awaiting Lab Asphalt Core Drill Result", "Physical core drill confirmation required before releasing Milestone Payment Tranche.", ev, null, null)
                )
            );
            createDemoReview(
                "HIR-00005", qaPunReview, waPunFinal, fieldQa, ReviewStatus.PENDING, ReviewPriority.HIGH,
                now.minus(8, ChronoUnit.HOURS), null, null, null, null
            );
        }

        QualityAssessment qaDelPass = null;
        if (waDelTrench != null) {
            List<WorkEvidence> evs = assignmentEvidences.getOrDefault(waDelTrench.getAssignmentCode(), List.of());
            WorkEvidence ev = evs.isEmpty() ? null : evs.get(0);
            qaDelPass = createDemoAssessment(
                "QA-2026-001006", waDelTrench, AssessmentStatus.PASS, 100.0, 4, 0, 0,
                "Connaught Place Radial 1 widened trench (480mm) and precast vault passed post-remediation AI & physical inspections cleanly.",
                admin, now.minus(4, ChronoUnit.DAYS),
                List.of(
                    new FindingSpec("TR-EVD-COMPL", "Rework & Vault Completeness", FindingSeverity.CRITICAL, FindingOutcome.PASS,
                        "Verified Precast Chamber Alignment", "Vault walls and spacer blocks passed structural release inspection.", ev, null, null)
                )
            );
            createDemoReview(
                "HIR-00006", qaDelPass, waDelTrench, fieldQa, ReviewStatus.COMPLETED, ReviewPriority.MEDIUM,
                now.minus(94, ChronoUnit.HOURS), now.minus(92, ChronoUnit.HOURS), now.minus(90, ChronoUnit.HOURS),
                ReviewDecisionType.APPROVED, "Closed width remediation order and cleared corridor for backfilling."
            );
        }

        if (waKolFinal != null) {
            List<WorkEvidence> evs = assignmentEvidences.getOrDefault(waKolFinal.getAssignmentCode(), List.of());
            WorkEvidence ev = evs.isEmpty() ? null : evs.get(0);
            QualityAssessment qaKolPass = createDemoAssessment(
                "QA-2026-001007", waKolFinal, AssessmentStatus.PASS, 100.0, 4, 0, 0,
                "Garden Reach Port Feeder heavy pavement surface and calibrated core density passed final handover gate cleanly.",
                admin, now.minus(3, ChronoUnit.DAYS),
                List.of(
                    new FindingSpec("RD-EVD-COMPL", "Handover Documentation Completeness", FindingSeverity.CRITICAL, FindingOutcome.PASS,
                        "Final Corridor Handover Approved", "Core thickness 51.2mm & longitudinal flatness verified within MoRTH tolerances.", ev, null, null)
                )
            );
            createDemoReview(
                "HIR-00007", qaKolPass, waKolFinal, fieldQa, ReviewStatus.COMPLETED, ReviewPriority.LOW,
                now.minus(70, ChronoUnit.HOURS), now.minus(68, ChronoUnit.HOURS), now.minus(66, ChronoUnit.HOURS),
                ReviewDecisionType.APPROVED, "All final handover checks passed. Authorized for final invoice clearance."
            );
            recordMeasurement("PM-2026-001004", qaKolPass, null, PhysicalMeasurementType.ASPHALT_THICKNESS,
                51.2, MeasurementUnit.MILLIMETERS, "Diamond Core Drill & Caliper", "MTS-CORE-502", "CAL-2026-088",
                fieldQa, "MoRTH Section 505 Dense Bituminous Macadam", "2026.1", 50.0, 60.0,
                MeasurementVerificationStatus.VERIFIED_PASS, "Core thickness 51.2mm exceeds 50mm design spec.", now.minus(67, ChronoUnit.HOURS));
        }

        // Corrective Actions across VND-1001 (vendor@infrapulse.gov.in) & VND-1002
        if (correctiveActionRepository.count() == 0) {
            if (qaBlrFail != null && waBlrTrench != null) {
                createCorrectiveAction(
                    "CA-00001", qaBlrFail, waBlrTrench, qaBlrCrackFinding, fieldQa, admin,
                    CorrectiveActionType.REPAIR_OR_REWORK, ReviewPriority.CRITICAL, FindingSeverity.CRITICAL,
                    CorrectiveActionStatus.OPEN,
                    "Trench depth measured at 1.05m along Station 0+150 (requires 1.20m min) with sidewall earth fissure detected. Excavate additional 15cm with shoring braces and upload calibrated dipstick proof.",
                    now.plus(2, ChronoUnit.DAYS), null, null, null, null, null
                );
            }
            if (qaCheTrench != null && waCheTrench != null) {
                List<WorkEvidence> cheEvs = assignmentEvidences.getOrDefault(waCheTrench.getAssignmentCode(), List.of());
                WorkEvidence proofEv = cheEvs.size() > 1 ? cheEvs.get(1) : null;
                createCorrectiveAction(
                    "CA-00002", qaCheTrench, waCheTrench, qaCheBeddingFinding, fieldQa, admin,
                    CorrectiveActionType.SITE_INSPECTION, ReviewPriority.HIGH, FindingSeverity.HIGH,
                    CorrectiveActionStatus.SUBMITTED_FOR_VERIFICATION,
                    "Bedding sand granularity in Sector 4B contains mixed coarse gravel; sieve out >6mm aggregate, spread clean 75mm cushion layer, and anchor continuous optical warning ribbon 300mm above ducts.",
                    now.plus(1, ChronoUnit.DAYS), now.minus(4, ChronoUnit.HOURS), null, null,
                    "Screened river-sand bedding installed cleanly and 100mm retroreflective caution tape anchored across full 120m sector.",
                    null, proofEv, vendorUser
                );
            }
            if (qaHydReview != null && waHydTrench != null) {
                createCorrectiveAction(
                    "CA-00003", qaHydReview, waHydTrench, null, fieldQa, admin,
                    CorrectiveActionType.PHYSICAL_MEASUREMENT, ReviewPriority.HIGH, FindingSeverity.CRITICAL,
                    CorrectiveActionStatus.IN_PROGRESS,
                    "Re-compact trench cushion bed to 95% Modified Proctor density and submit high-resolution daylight verification image.",
                    now.plus(3, ChronoUnit.DAYS), null, null, null, null, null
                );
            }
            if (qaDelPass != null && waDelTrench != null) {
                List<WorkEvidence> delEvs = assignmentEvidences.getOrDefault(waDelTrench.getAssignmentCode(), List.of());
                WorkEvidence delProof = delEvs.isEmpty() ? null : delEvs.get(0);
                createCorrectiveAction(
                    "CA-00004", qaDelPass, waDelTrench, null, fieldQa, admin,
                    CorrectiveActionType.RESUBMIT_EVIDENCE, ReviewPriority.MEDIUM, FindingSeverity.MEDIUM,
                    CorrectiveActionStatus.CLOSED,
                    "Widen constricted 32cm trench section along Connaught Place Radial 1 to >= 45cm width and fit concrete conduit spacer blocks every 3m.",
                    now.minus(3, ChronoUnit.DAYS), now.minus(5, ChronoUnit.DAYS), now.minus(4, ChronoUnit.DAYS), now.minus(4, ChronoUnit.DAYS),
                    "Trench widened to 480mm with concrete spacer blocks fitted at 2.5m centers.",
                    "Field QA inspection verified 480mm trench width and anchor integrity. Closed and cleared.",
                    delProof, vendorUser
                );
            }
        }

        log.info("Seeded Quality Assessments ({}), Human Reviews ({}), Evidence ({}), and Corrective Actions ({}).",
            assessmentRepository.count(), reviewRepository.count(), evidenceRepository.count(), correctiveActionRepository.count());
    }

    private void seedCommercialMilestonesAndPaymentRequests(User admin, User financeUser, User vendorUser) {
        LocalDate today = LocalDate.now();

        WorkAssignment che1 = assignmentRepository.findByAssignmentCode("INF-WA-2026-001001").orElse(null);
        WorkAssignment che2 = assignmentRepository.findByAssignmentCode("INF-WA-2026-001002").orElse(null);
        WorkAssignment blr1 = assignmentRepository.findByAssignmentCode("INF-WA-2026-003001").orElse(null);
        WorkAssignment kol1 = assignmentRepository.findByAssignmentCode("INF-WA-2026-008001").orElse(null);
        WorkAssignment kol2 = assignmentRepository.findByAssignmentCode("INF-WA-2026-008002").orElse(null);

        if (che2 != null && agreementRepository.findByAgreementCode("AGR-CHE-101").isEmpty()) {
            VendorAgreement agrChe = createAgreement(
                "AGR-CHE-101", che2.getProject(), che2.getVendor(), "CTR-GCC-2026-CHE101",
                new BigDecimal("48500000.00"), "INR",
                "Milestone-gated disbursement (30% Duct Excavation, 40% Conduit Laying & Splicing, 30% Handover)",
                today.minusDays(45), today.plusDays(135), admin
            );

            ProjectMilestone m1 = createMilestone(
                "MLS-CHE-001", agrChe, "Tranche 1 — Corridor Excavation & Optical Ducting",
                "Subsurface trenching and quadruple HDPE optical duct laying across Anna Nagar Zones 1-3.",
                1, "EXECUTION_STAGE", new BigDecimal("14550000.00"), new BigDecimal("30.00"),
                today.minusDays(40), today.minusDays(10), today.minusDays(11),
                MilestoneStatus.PAID, admin, financeUser, che2
            );
            createPaymentRequest(
                "PRQ-CHE-001", agrChe, m1, "INV-ABC-2026-011", today.minusDays(9),
                new BigDecimal("14550000.00"), "Settled upon Field QA approval of optical conduit layout.",
                PaymentRequestStatus.APPROVED, financeUser, vendorUser, "Verified against QA-2026-001002 and GIS log."
            );

            ProjectMilestone m2 = createMilestone(
                "MLS-CHE-002", agrChe, "Tranche 2 — Sector 4B Splicing & Protection Chambers",
                "Excavation bedding stabilization, caution tape anchoring, and modular chamber installation.",
                2, "EXECUTION_STAGE", new BigDecimal("19400000.00"), new BigDecimal("40.00"),
                today.minusDays(9), today.plusDays(25), null,
                MilestoneStatus.PAYMENT_REQUESTED, admin, null, che1
            );
            createPaymentRequest(
                "PRQ-CHE-002", agrChe, m2, "INV-ABC-2026-024", today.minusDays(1),
                new BigDecimal("19400000.00"), "Invoice submitted for Sector 4B HDPE bracing & warning ribbon works.",
                PaymentRequestStatus.SUBMITTED, financeUser, vendorUser, null
            );

            createMilestone(
                "MLS-CHE-003", agrChe, "Tranche 3 — OTDR Testing & Final Municipal Handover",
                "End-to-end OTDR optical loss certification and surface restoration escrow release.",
                3, "FINAL_HANDOVER", new BigDecimal("14550000.00"), new BigDecimal("30.00"),
                today.plusDays(26), today.plusDays(90), null,
                MilestoneStatus.ELIGIBLE_FOR_PAYMENT, admin, financeUser, che2
            );
        }

        if (blr1 != null && agreementRepository.findByAgreementCode("AGR-BLR-101").isEmpty()) {
            VendorAgreement agrBlr = createAgreement(
                "AGR-BLR-101", blr1.getProject(), blr1.getVendor(), "CTR-BBMP-2026-BLR101",
                new BigDecimal("36000000.00"), "INR",
                "Escrow Holdback until QA-2026-001003 & CA-00001 Depth Remediation Sign-off",
                today.minusDays(25), today.plusDays(120), admin
            );
            createMilestone(
                "MLS-BLR-001", agrBlr, "Tranche 1 — MG Road & Indiranagar Primary Ducting",
                "Held pending resolution of open depth corrective action CA-00001 at Station 0+150.",
                1, "EXECUTION_STAGE", new BigDecimal("18000000.00"), new BigDecimal("50.00"),
                today.minusDays(20), today.plusDays(30), null,
                MilestoneStatus.VERIFICATION_FAILED, admin, null, blr1
            );
        }

        if (kol2 != null && agreementRepository.findByAgreementCode("AGR-KOL-808").isEmpty()) {
            VendorAgreement agrKol = createAgreement(
                "AGR-KOL-808", kol2.getProject(), kol2.getVendor(), "CTR-KMDA-2026-KOL808",
                new BigDecimal("29500000.00"), "INR",
                "2-Tranche Port Arterial Resurfacing & Handover Agreement",
                today.minusDays(50), today.plusDays(40), admin
            );
            ProjectMilestone mk1 = createMilestone(
                "MLS-KOL-001", agrKol, "Tranche 1 — Garden Reach Heavy Bituminous Paving",
                "Dense bituminous macadam paving & 51.2mm core thickness certification.",
                1, "FINAL_HANDOVER", new BigDecimal("14750000.00"), new BigDecimal("50.00"),
                today.minusDays(45), today.minusDays(4), today.minusDays(3),
                MilestoneStatus.PAYMENT_REQUESTED, admin, financeUser, kol1 != null ? kol1 : kol2
            );
            createPaymentRequest(
                "PRQ-KOL-001", agrKol, mk1, "INV-SRW-2026-009", today.minusDays(2),
                new BigDecimal("14750000.00"), "Submitted following Field QA approval HIR-00007 and 51.2mm core density sign-off.",
                PaymentRequestStatus.UNDER_FINANCIAL_REVIEW, financeUser, admin, "Pending final CFO disbursement sign-off."
            );
            createMilestone(
                "MLS-KOL-002", agrKol, "Tranche 2 — Port Gate Surface Markings & Defect-Liability Holdback",
                "Final lane striping and port drain handover retention release.",
                2, "RETENTION_RELEASE", new BigDecimal("14750000.00"), new BigDecimal("50.00"),
                today.minusDays(2), today.plusDays(30), null,
                MilestoneStatus.ELIGIBLE_FOR_PAYMENT, admin, financeUser, kol2
            );
        }

        log.info("Commercial milestones ({}) and payment requests ({}) verified/seeded.",
            milestoneRepository.count(), paymentRequestRepository.count());
    }

    private WorkEvidence storeDemoEvidence(
        String evidenceCode,
        WorkAssignment wa,
        User uploader,
        EvidenceCategory category,
        String classpathImageName,
        String displayFileName,
        String description,
        BigDecimal lat,
        BigDecimal lng,
        BigDecimal gpsAccuracy,
        GeofenceStatus geoStatus,
        EvidenceReviewStatus reviewStatus,
        User reviewer,
        Instant capturedAt,
        String clarityScore,
        List<DetectionSpec> detections
    ) {
        if (evidenceRepository.findByEvidenceCode(evidenceCode).isPresent()) {
            return evidenceRepository.findByEvidenceCode(evidenceCode).get();
        }
        try {
            byte[] jpegBytes = loadOrRenderDemoJpeg(classpathImageName, displayFileName);
            BufferedImage img = ImageIO.read(new ByteArrayInputStream(jpegBytes));
            int width = img != null ? img.getWidth() : 1280;
            int height = img != null ? img.getHeight() : 720;

            EvidenceStorageService.StoredFileResult stored = storageService.store(
                new SeededImageMultipartFile(displayFileName, "image/jpeg", jpegBytes),
                wa.getId()
            );
            String previewKey = null;
            if (img != null) {
                byte[] previewBytes = metadataService.generateThumbnail(img, 420);
                if (previewBytes != null && previewBytes.length > 0) {
                    previewKey = storageService.storePreview(previewBytes, wa.getId(), stored.storageKey(), "jpg");
                }
            }

            WorkEvidence ev = new WorkEvidence();
            ev.setEvidenceCode(evidenceCode);
            ev.setProject(wa.getProject());
            ev.setWorkZone(wa.getWorkZone());
            ev.setWorkAssignment(wa);
            ev.setVendor(wa.getVendor());
            ev.setUploadedBy(uploader);
            ev.setEvidenceCategory(category);
            ev.setOriginalFileName(displayFileName);
            ev.setStorageKey(stored.storageKey());
            ev.setPreviewStorageKey(previewKey);
            ev.setStorageProvider(StorageProvider.LOCAL);
            ev.setMimeType("image/jpeg");
            ev.setFileSize(stored.fileSize());
            ev.setChecksumSha256(stored.sha256Checksum());
            ev.setImageWidth(width);
            ev.setImageHeight(height);
            ev.setCaptureTimestamp(capturedAt);
            ev.setUploadedAt(capturedAt.plus(3, ChronoUnit.MINUTES));
            ev.setServerReceiptTimestamp(capturedAt.plus(3, ChronoUnit.MINUTES));
            ev.setDescription(description);
            ev.setLatitude(lat);
            ev.setLongitude(lng);
            ev.setGpsAccuracyMeters(gpsAccuracy);
            ev.setGeofenceStatus(geoStatus);
            ev.setDistanceFromZoneCenterMeters(new BigDecimal("18.40"));
            ev.setPerceptualHash(img != null ? duplicateService.computeDHash(img) : null);
            ev.setDuplicateStatus(DuplicateStatus.UNIQUE);
            ev.setDeviceIntegrityStatus(DeviceIntegrityStatus.SENSOR_RECORDED);
            ev.setProcessingStatus(EvidenceProcessingStatus.READY);
            ev.setReviewStatus(reviewStatus);
            if (reviewer != null && reviewStatus != EvidenceReviewStatus.PENDING_REVIEW && reviewStatus != EvidenceReviewStatus.NOT_REVIEWED) {
                ev.setReviewedBy(reviewer);
                ev.setReviewedAt(capturedAt.plus(2, ChronoUnit.HOURS));
                ev.setReviewNotes(reviewStatus == EvidenceReviewStatus.APPROVED ? "Verified photo clarity & GIS lock." : "Rejected pending rework verification.");
            }
            WorkEvidence saved = evidenceRepository.save(ev);

            if (fileRegistryService != null) {
                fileRegistryService.registerFile(
                    saved.getOriginalFileName(),
                    StorageProvider.LOCAL,
                    saved.getStorageKey(),
                    "image/jpeg",
                    saved.getFileSize(),
                    saved.getChecksumSha256(),
                    "EVIDENCE",
                    saved.getId(),
                    wa.getProject().getId(),
                    uploader.getId(),
                    "INTERNAL_RESTRICTED",
                    false
                );
            }

            AiInferenceResult inf = new AiInferenceResult();
            Long infSeq = inferenceRepository.getNextInferenceSequence();
            inf.setInferenceCode(String.format("INF-AI-%06d", infSeq != null ? infSeq : 1001L));
            inf.setEvidence(saved);
            inf.setProject(wa.getProject());
            inf.setAssignment(wa);
            inf.setModelId("yolov8-infrapulse-civil-v2");
            inf.setModelVersion("2.4.1");
            inf.setInferenceType(InferenceType.FULL_ANALYSIS);
            inf.setProcessingStatus(AiProcessingStatus.COMPLETED);
            inf.setStartedAt(capturedAt.plus(4, ChronoUnit.MINUTES));
            inf.setCompletedAt(capturedAt.plus(5, ChronoUnit.MINUTES));
            inf.setProcessingDurationMs(842L);
            inf.setCreatedBy(uploader);

            double blur = Double.parseDouble(clarityScore);
            AiImageQualityResult iq = new AiImageQualityResult();
            iq.setInference(inf);
            iq.setResolutionWidth(width);
            iq.setResolutionHeight(height);
            iq.setBlurScore(blur);
            iq.setBrightnessScore(78.4);
            iq.setContrastScore(blur < 75.0 ? 22.1 : 64.8);
            iq.setQualityStatus(blur < 75.0 ? "POOR_QUALITY" : "GOOD_QUALITY");
            iq.setWarningsJson(blur < 75.0 ? "[\"LOW_AMBIENT_SUBSURFACE_CONTRAST\"]" : "[]");
            inf.setImageQuality(iq);

            for (DetectionSpec dSpec : detections) {
                AiDetectionResult det = new AiDetectionResult();
                det.setInference(inf);
                det.setClassId(dSpec.classId());
                det.setClassLabel(dSpec.classLabel());
                det.setConfidence(dSpec.confidence());
                det.setBoundingBoxJson(dSpec.boxJson());
                inf.getDetections().add(det);
            }
            inferenceRepository.save(inf);
            return saved;
        } catch (Exception ex) {
            log.warn("Could not seed demo evidence {}: {}", evidenceCode, ex.getMessage());
            return null;
        }
    }

    private byte[] loadOrRenderDemoJpeg(String classpathFile, String label) throws IOException {
        ClassPathResource res = new ClassPathResource("demo-media/public-vision/" + classpathFile);
        if (res.exists()) {
            try (InputStream is = res.getInputStream()) {
                return is.readAllBytes();
            }
        }
        BufferedImage fallback = new BufferedImage(800, 450, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = fallback.createGraphics();
        g.setColor(new Color(15, 23, 42));
        g.fillRect(0, 0, 800, 450);
        g.setColor(new Color(37, 99, 235));
        g.drawRect(24, 24, 752, 402);
        g.setColor(Color.WHITE);
        g.setFont(new Font("SansSerif", Font.BOLD, 20));
        g.drawString("InfraPulse AI Evidence: " + label, 50, 225);
        g.dispose();
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        ImageIO.write(fallback, "jpg", baos);
        return baos.toByteArray();
    }

    private QualityAssessment createDemoAssessment(
        String code,
        WorkAssignment wa,
        AssessmentStatus status,
        double completeness,
        int passed,
        int flagged,
        int failed,
        String summary,
        User creator,
        Instant createdAt,
        List<FindingSpec> specs
    ) {
        QualityInspectionTemplate template = templateRepository
            .findFirstByWorkTypeAndIsActiveTrueOrderByVersionDesc(wa.getWorkType())
            .orElseGet(() -> templateRepository.findAll().stream().findFirst().orElse(null));
        if (template == null) {
            throw new IllegalStateException("No QualityInspectionTemplate present in database");
        }
        List<QualityInspectionCriterion> criteria = criterionRepository.findByTemplateIdOrderByOrderIndexAsc(template.getId());
        QualityInspectionCriterion defaultCrit = criteria.isEmpty() ? null : criteria.get(0);

        QualityAssessment qa = new QualityAssessment();
        qa.setAssessmentCode(code);
        qa.setAssignment(wa);
        qa.setTemplate(template);
        qa.setTemplateVersion(template.getVersion());
        qa.setStatus(status);
        qa.setEvidenceCompletenessScore(completeness);
        qa.setTotalCriteriaEvaluated(passed + flagged + failed);
        qa.setPassedCriteriaCount(passed);
        qa.setFlaggedCriteriaCount(flagged);
        qa.setFailedCriteriaCount(failed);
        qa.setFindingsCount(specs.size());
        qa.setRevisionNumber(1);
        qa.setEvaluationSummary(summary);
        qa.setCreatedBy(creator);
        qa.setCreatedAt(createdAt);
        qa.setUpdatedAt(createdAt);

        for (FindingSpec fs : specs) {
            QualityAssessmentFinding f = new QualityAssessmentFinding();
            f.setAssessment(qa);
            QualityInspectionCriterion matchedCrit = criteria.stream()
                .filter(c -> c.getCriterionCode().equalsIgnoreCase(fs.criterionCode()))
                .findFirst().orElse(defaultCrit);
            f.setCriterion(matchedCrit);
            f.setCriterionCode(fs.criterionCode());
            f.setCriterionName(fs.criterionName());
            f.setSeverity(fs.severity());
            f.setOutcome(fs.outcome());
            f.setTitle(fs.title());
            f.setDescription(fs.description());
            f.setEvidence(fs.evidence());
            f.setTechnicalNotes(fs.technicalNotes());
            f.setSuggestedAction(fs.suggestedAction());
            f.setCreatedAt(createdAt);
            qa.getFindings().add(f);
        }
        return assessmentRepository.save(qa);
    }

    private HumanInspectionReview createDemoReview(
        String reviewCode,
        QualityAssessment qa,
        WorkAssignment wa,
        User reviewer,
        ReviewStatus status,
        ReviewPriority priority,
        Instant assignedAt,
        Instant startedAt,
        Instant completedAt,
        ReviewDecisionType decisionType,
        String rationale
    ) {
        HumanInspectionReview r = new HumanInspectionReview();
        r.setReviewCode(reviewCode);
        r.setAssessment(qa);
        r.setAssignment(wa);
        r.setReviewer(reviewer);
        r.setReviewStatus(status);
        r.setPriority(priority);
        r.setAssignedAt(assignedAt);
        r.setStartedAt(startedAt);
        r.setCompletedAt(completedAt);
        r.setCreatedAt(assignedAt);
        r.setUpdatedAt(completedAt != null ? completedAt : assignedAt);
        r = reviewRepository.save(r);

        if (decisionType != null && reviewer != null) {
            HumanInspectionDecision d = new HumanInspectionDecision();
            d.setReview(r);
            d.setAssessment(qa);
            d.setAssignment(wa);
            d.setDecisionType(decisionType);
            d.setReviewer(reviewer);
            d.setReviewerRole(reviewer.getRole().name());
            d.setReason(rationale);
            d.setComments(rationale);
            d.setDecidedAt(completedAt != null ? completedAt : assignedAt.plus(1, ChronoUnit.HOURS));
            decisionRepository.save(d);
        }
        return r;
    }

    private void recordMeasurement(
        String code,
        QualityAssessment qa,
        QualityAssessmentFinding finding,
        PhysicalMeasurementType type,
        double value,
        MeasurementUnit unit,
        String method,
        String instrument,
        String calibration,
        User inspector,
        String specRef,
        String specVer,
        Double minVal,
        Double maxVal,
        MeasurementVerificationStatus status,
        String remarks,
        Instant measuredAt
    ) {
        if (measurementRepository.findByAssessmentIdOrderByMeasuredAtDesc(qa.getId()).stream()
                .anyMatch(m -> m.getMeasurementCode().equals(code))) {
            return;
        }
        PhysicalMeasurement m = new PhysicalMeasurement();
        m.setMeasurementCode(code);
        m.setAssessment(qa);
        m.setFinding(finding);
        m.setMeasurementType(type);
        m.setMeasuredValue(value);
        m.setUnit(unit);
        m.setMeasurementMethod(method);
        m.setInstrumentReference(instrument);
        m.setCalibrationReference(calibration);
        m.setInspector(inspector);
        m.setSpecificationReference(specRef);
        m.setSpecificationVersion(specVer);
        m.setMinAcceptableValue(minVal);
        m.setMaxAcceptableValue(maxVal);
        m.setVerificationStatus(status);
        m.setRemarks(remarks);
        m.setMeasuredAt(measuredAt);
        m.setCreatedAt(measuredAt);
        measurementRepository.save(m);
    }

    private void createCorrectiveAction(
        String actionCode,
        QualityAssessment qa,
        WorkAssignment wa,
        QualityAssessmentFinding finding,
        User inspector,
        User creator,
        CorrectiveActionType type,
        ReviewPriority priority,
        FindingSeverity severity,
        CorrectiveActionStatus status,
        String description,
        Instant dueAt,
        Instant submittedAt,
        Instant verifiedAt,
        Instant closedAt,
        String vendorNotes,
        String reviewerRemarks
    ) {
        createCorrectiveAction(actionCode, qa, wa, finding, inspector, creator, type, priority, severity,
            status, description, dueAt, submittedAt, verifiedAt, closedAt, vendorNotes, reviewerRemarks, null, creator);
    }

    private void createCorrectiveAction(
        String actionCode,
        QualityAssessment qa,
        WorkAssignment wa,
        QualityAssessmentFinding finding,
        User inspector,
        User creator,
        CorrectiveActionType type,
        ReviewPriority priority,
        FindingSeverity severity,
        CorrectiveActionStatus status,
        String description,
        Instant dueAt,
        Instant submittedAt,
        Instant verifiedAt,
        Instant closedAt,
        String vendorNotes,
        String reviewerRemarks,
        WorkEvidence attachedProof,
        User proofSubmitter
    ) {
        CorrectiveAction ca = new CorrectiveAction();
        ca.setActionCode(actionCode);
        ca.setAssessment(qa);
        ca.setAssignment(wa);
        ca.setFinding(finding);
        ca.setVendor(wa.getVendor());
        ca.setAssignedInspector(inspector);
        ca.setActionType(type);
        ca.setPriority(priority);
        ca.setSeverity(severity);
        ca.setStatus(status);
        ca.setDescription(description);
        ca.setDueAt(dueAt);
        ca.setSubmittedAt(submittedAt);
        ca.setVerifiedAt(verifiedAt);
        ca.setClosedAt(closedAt);
        ca.setVendorNotes(vendorNotes);
        ca.setReviewerRemarks(reviewerRemarks);
        ca.setCreatedBy(creator);
        ca = correctiveActionRepository.save(ca);

        if (attachedProof != null && proofSubmitter != null) {
            CorrectiveActionEvidence cae = new CorrectiveActionEvidence();
            cae.setCorrectiveAction(ca);
            cae.setEvidence(attachedProof);
            cae.setSubmittedBy(proofSubmitter);
            cae.setSubmissionType("REWORK_VERIFICATION");
            cae.setRemarks(vendorNotes != null ? vendorNotes : "Submitted remediation verification proof.");
            cae.setSubmittedAt(submittedAt != null ? submittedAt : Instant.now());
            correctiveActionEvidenceRepository.save(cae);
        }
    }

    private VendorAgreement createAgreement(
        String code,
        com.infrapulse.modules.project.entity.Project project,
        Vendor vendor,
        String contractRef,
        BigDecimal value,
        String currency,
        String terms,
        LocalDate start,
        LocalDate end,
        User creator
    ) {
        VendorAgreement agr = new VendorAgreement();
        agr.setAgreementCode(code);
        agr.setProject(project);
        agr.setVendor(vendor);
        agr.setContractReference(contractRef);
        agr.setContractValue(value);
        agr.setCurrency(currency);
        agr.setPaymentTerms(terms);
        agr.setRetentionPercentage(new BigDecimal("5.00"));
        agr.setTaxPercentage(new BigDecimal("18.00"));
        agr.setStartDate(start);
        agr.setEndDate(end);
        agr.setStatus(AgreementStatus.ACTIVE);
        agr.setCreatedBy(creator);
        return agreementRepository.save(agr);
    }

    private ProjectMilestone createMilestone(
        String code,
        VendorAgreement agr,
        String name,
        String desc,
        int seq,
        String type,
        BigDecimal val,
        BigDecimal pct,
        LocalDate start,
        LocalDate end,
        LocalDate actualEnd,
        MilestoneStatus status,
        User creator,
        User approver,
        WorkAssignment wa
    ) {
        ProjectMilestone m = new ProjectMilestone();
        m.setMilestoneCode(code);
        m.setProject(agr.getProject());
        m.setAgreement(agr);
        m.setVendor(agr.getVendor());
        m.setName(name);
        m.setDescription(desc);
        m.setSequenceNumber(seq);
        m.setMilestoneType(type);
        m.setMilestoneValue(val);
        m.setCurrency(agr.getCurrency());
        m.setPercentageOfContract(pct);
        m.setPlannedStartDate(start);
        m.setPlannedEndDate(end);
        m.setActualCompletionDate(actualEnd);
        m.setStatus(status);
        m.setPaymentPolicy(PaymentPolicy.SINGLE_PAYMENT);
        m.setCreatedBy(creator);
        m.setApprovedBy(approver);
        ProjectMilestone saved = milestoneRepository.save(m);
        if (wa != null) {
            milestoneWorkAssignmentRepository.save(new MilestoneWorkAssignment(saved, wa));
        }
        return saved;
    }

    private void createPaymentRequest(
        String code,
        VendorAgreement agr,
        ProjectMilestone ms,
        String invoiceNo,
        LocalDate invoiceDate,
        BigDecimal amount,
        String desc,
        PaymentRequestStatus status,
        User reviewer,
        User creator,
        String reason
    ) {
        VendorPaymentRequest pr = new VendorPaymentRequest();
        pr.setPaymentRequestCode(code);
        pr.setProject(agr.getProject());
        pr.setAgreement(agr);
        pr.setMilestone(ms);
        pr.setVendor(agr.getVendor());
        pr.setInvoiceNumber(invoiceNo);
        pr.setInvoiceDate(invoiceDate);
        pr.setRequestedAmount(amount);
        pr.setCurrency(agr.getCurrency());
        pr.setDescription(desc);
        pr.setStatus(status);
        pr.setFinanceReviewer(reviewer);
        pr.setDecisionReason(reason);
        pr.setCreatedBy(creator);
        paymentRequestRepository.save(pr);
    }

    private void ensureDefaultQualityTemplatesAndCriteria() {
        if (templateRepository.count() > 0) {
            return;
        }
        saveTemplateWithCriteria(
            "QIT-TRENCHING-V1",
            WorkType.TRENCHING,
            "Trenching & Excavation Quality Checklist",
            "Mandatory quality inspection checklist for trench excavation, barricading, and physical depth verification.",
            List.of(
                new CriterionSpec("TR-EVD-COMPL", "Photographic Evidence Completeness",
                    "Requires photographic evidence across WORK_IN_PROGRESS, BEFORE_WORK, and AFTER_WORK phases.",
                    CriterionCategory.EVIDENCE_COMPLETENESS, true, FindingSeverity.CRITICAL, null,
                    "{\"min_photos\": 2, \"required_categories\": [\"WORK_IN_PROGRESS\", \"AFTER_WORK\"]}", 1),
                new CriterionSpec("TR-IMG-QUAL", "Optical Clarity and Lighting",
                    "Images must not be severely blurred or underexposed so physical site features can be examined.",
                    CriterionCategory.IMAGE_QUALITY, true, FindingSeverity.HIGH, null,
                    "{\"min_blur_score\": 50.0, \"min_contrast_score\": 15.0}", 2),
                new CriterionSpec("TR-BAR-PRES", "Trench Edge & Excavation Recognition",
                    "Automated computer vision detection of active excavation boundary and safety edge.",
                    CriterionCategory.VISUAL_DETECTION, false, FindingSeverity.MEDIUM, "excavation_trench",
                    "{\"confidence_threshold\": 0.50}", 3),
                new CriterionSpec("TR-SURF-CRACK", "Structural Sidewall Crack Check",
                    "Sidewall fracture or surface cracking check along trench margins.",
                    CriterionCategory.VISUAL_DETECTION, true, FindingSeverity.HIGH, "crack",
                    "{\"max_allowed_detections\": 0, \"confidence_threshold\": 0.60}", 4),
                new CriterionSpec("TR-PHYS-DEPTH", "Physical Trench Depth Verification",
                    "Physical measurement required against calibrated project specification.",
                    CriterionCategory.PHYSICAL_MEASUREMENT, true, FindingSeverity.CRITICAL, null,
                    "{\"measurement_type\": \"TRENCH_DEPTH\", \"requires_authorized_spec\": true}", 5)
            )
        );
        saveTemplateWithCriteria(
            "QIT-ROAD-V1",
            WorkType.ROAD_RESURFACING,
            "Road Resurfacing & Pavement Quality Checklist",
            "Mandatory quality inspection for asphalt thickness, surface cracks, potholes, and compaction.",
            List.of(
                new CriterionSpec("RD-EVD-COMPL", "Resurfacing Evidence Completeness",
                    "Evidence documenting complete resurfaced segment.",
                    CriterionCategory.EVIDENCE_COMPLETENESS, true, FindingSeverity.CRITICAL, null,
                    "{\"min_photos\": 2, \"required_categories\": [\"WORK_IN_PROGRESS\", \"AFTER_WORK\"]}", 1),
                new CriterionSpec("RD-POTHOLE-CHK", "Pothole & Cavity Detection",
                    "Verification that no unpaved potholes remain on the finished surface.",
                    CriterionCategory.VISUAL_DETECTION, true, FindingSeverity.CRITICAL, "pothole",
                    "{\"max_allowed_detections\": 0, \"confidence_threshold\": 0.60}", 2),
                new CriterionSpec("RD-CRACK-CHK", "Surface Crack Inspection",
                    "Surface crack detection on freshly laid pavement.",
                    CriterionCategory.VISUAL_DETECTION, true, FindingSeverity.HIGH, "crack",
                    "{\"max_allowed_detections\": 0, \"confidence_threshold\": 0.60}", 3),
                new CriterionSpec("RD-THICK-VERIF", "Asphalt Layer Thickness Verification",
                    "Physical core test measurement of asphalt layer thickness against project specification.",
                    CriterionCategory.PHYSICAL_MEASUREMENT, true, FindingSeverity.CRITICAL, null,
                    "{\"measurement_type\": \"ASPHALT_THICKNESS\", \"requires_authorized_spec\": true}", 4)
            )
        );
        saveTemplateWithCriteria(
            "QIT-CABLE-V1",
            WorkType.UNDERGROUND_CABLE_INSTALLATION,
            "Underground Cable Laying Quality Checklist",
            "Mandatory quality inspection for conduit integrity, cable bedding, and depth compliance.",
            List.of(
                new CriterionSpec("CB-EVD-COMPL", "Conduit Phase Photo Completeness",
                    "Requires before, bedding, and post-duct photographic evidence.",
                    CriterionCategory.EVIDENCE_COMPLETENESS, true, FindingSeverity.CRITICAL, null,
                    "{\"min_photos\": 2}", 1),
                new CriterionSpec("CB-COND-INT", "HDPE Conduit Alignment Verification",
                    "Visual detection of HDPE duct spacing and joint couplers.",
                    CriterionCategory.VISUAL_DETECTION, true, FindingSeverity.HIGH, "hdpe_conduit",
                    "{\"confidence_threshold\": 0.65}", 2)
            )
        );
        saveTemplateWithCriteria(
            "QIT-BACKFILL-V1",
            WorkType.BACKFILLING,
            "Backfilling & Compaction Quality Checklist",
            "Mandatory quality inspection for layer-by-layer backfill compaction and soil density.",
            List.of(
                new CriterionSpec("BF-EVD-COMPL", "Compaction Phase Photo Completeness",
                    "Requires lift compaction and surface restoration evidence.",
                    CriterionCategory.EVIDENCE_COMPLETENESS, true, FindingSeverity.CRITICAL, null,
                    "{\"min_photos\": 2}", 1)
            )
        );
        saveTemplateWithCriteria(
            "QIT-FINAL-V1",
            WorkType.FINAL_INSPECTION,
            "Comprehensive Infrastructure Final Inspection",
            "Final comprehensive engineering inspection across all deliverables and site restoration.",
            List.of(
                new CriterionSpec("FN-EVD-COMPL", "Final Restoration Deliverable Sign-off",
                    "Complete pre-handover visual inspection checklist.",
                    CriterionCategory.EVIDENCE_COMPLETENESS, true, FindingSeverity.CRITICAL, null,
                    "{\"min_photos\": 2}", 1)
            )
        );
        log.info("Seeded default QualityInspectionTemplates (5) for non-Flyway H2 environment.");
    }

    private void saveTemplateWithCriteria(
        String templateCode,
        WorkType workType,
        String name,
        String description,
        List<CriterionSpec> criteriaSpecs
    ) {
        QualityInspectionTemplate template = templateRepository.findByTemplateCode(templateCode).orElseGet(() -> {
            QualityInspectionTemplate t = new QualityInspectionTemplate();
            t.setTemplateCode(templateCode);
            t.setWorkType(workType);
            t.setName(name);
            t.setVersion("1.0.0");
            t.setDescription(description);
            t.setActive(true);
            return templateRepository.save(t);
        });
        for (CriterionSpec spec : criteriaSpecs) {
            if (criterionRepository.findByTemplateIdAndCriterionCode(template.getId(), spec.code()).isEmpty()) {
                QualityInspectionCriterion c = new QualityInspectionCriterion();
                c.setTemplate(template);
                c.setCriterionCode(spec.code());
                c.setName(spec.name());
                c.setDescription(spec.description());
                c.setCategory(spec.category());
                c.setMandatory(spec.mandatory());
                c.setSeverity(spec.severity());
                c.setTargetDetectionClass(spec.targetDetectionClass());
                c.setEvaluationRuleJson(spec.evaluationRuleJson());
                c.setOrderIndex(spec.orderIndex());
                criterionRepository.save(c);
            }
        }
    }

    private record CriterionSpec(
        String code,
        String name,
        String description,
        CriterionCategory category,
        boolean mandatory,
        FindingSeverity severity,
        String targetDetectionClass,
        String evaluationRuleJson,
        int orderIndex
    ) {}

    private record DetectionSpec(String classId, String classLabel, Double confidence, String boxJson) {}

    private record FindingSpec(
        String criterionCode,
        String criterionName,
        FindingSeverity severity,
        FindingOutcome outcome,
        String title,
        String description,
        WorkEvidence evidence,
        String technicalNotes,
        String suggestedAction
    ) {}

    private static class SeededImageMultipartFile implements MultipartFile {
        private final String filename;
        private final String contentType;
        private final byte[] bytes;

        SeededImageMultipartFile(String filename, String contentType, byte[] bytes) {
            this.filename = filename;
            this.contentType = contentType;
            this.bytes = bytes;
        }

        @Override public String getName() { return "file"; }
        @Override public String getOriginalFilename() { return filename; }
        @Override public String getContentType() { return contentType; }
        @Override public boolean isEmpty() { return bytes == null || bytes.length == 0; }
        @Override public long getSize() { return bytes.length; }
        @Override public byte[] getBytes() { return bytes; }
        @Override public InputStream getInputStream() { return new ByteArrayInputStream(bytes); }
        @Override public void transferTo(File dest) throws IOException {
            try (FileOutputStream fos = new FileOutputStream(dest)) {
                fos.write(bytes);
            }
        }
    }
}
