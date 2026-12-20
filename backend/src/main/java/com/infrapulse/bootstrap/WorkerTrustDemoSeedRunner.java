package com.infrapulse.bootstrap;

import com.infrapulse.common.audit.AuditOutcome;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.repository.UserRepository;
import com.infrapulse.modules.evidence.model.GeofenceStatus;
import com.infrapulse.modules.project.entity.Project;
import com.infrapulse.modules.project.repository.ProjectRepository;
import com.infrapulse.modules.vendor.entity.Vendor;
import com.infrapulse.modules.vendor.repository.VendorRepository;
import com.infrapulse.modules.workertrust.dto.RevokeAuthorizationRequest;
import com.infrapulse.modules.workertrust.entity.*;
import com.infrapulse.modules.workertrust.enums.*;
import com.infrapulse.modules.workertrust.repository.*;
import com.infrapulse.modules.workertrust.service.WorkerAuthorizationService;
import com.infrapulse.modules.workertrust.service.WorkerVerificationAuditService;
import com.infrapulse.modules.workzone.entity.WorkZone;
import com.infrapulse.modules.workzone.repository.WorkZoneRepository;
import com.infrapulse.security.HashUtil;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

@Component
@Order(3)
@Profile("!prod & !staging & !test")
public class WorkerTrustDemoSeedRunner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(WorkerTrustDemoSeedRunner.class);

    private final WorkerRepository workerRepository;
    private final WorkerVendorAssociationRepository associationRepository;
    private final WorkerConsentRepository consentRepository;
    private final WorkerDocumentRepository documentRepository;
    private final WorkerIdentityVerificationRepository verificationRepository;
    private final WorkerCertificationRepository certificationRepository;
    private final WorkerApprovalRepository approvalRepository;
    private final WorkerProjectAssignmentRepository assignmentRepository;
    private final WorkerQrCredentialRepository qrCredentialRepository;
    private final WorkerSiteAccessRepository siteAccessRepository;
    private final WorkerIncidentRepository incidentRepository;
    private final WorkerAccessSuspensionRepository suspensionRepository;
    private final WorkerNotificationRepository notificationRepository;
    private final WorkerTrustPolicyRepository policyRepository;
    private final WorkerShiftRepository shiftRepository;
    private final VendorRepository vendorRepository;
    private final ProjectRepository projectRepository;
    private final WorkZoneRepository workZoneRepository;
    private final UserRepository userRepository;

    private WorkerVerificationConsentRepository verificationConsentRepository;
    private WorkerVerificationChallengeRepository verificationChallengeRepository;
    private WorkerKycSessionRepository kycSessionRepository;
    private WorkerKycAttemptRepository kycAttemptRepository;
    private WorkerKycResultRepository kycResultRepository;
    private WorkerAuthorizationService authorizationService;
    private WorkerVerificationAuditService verificationAuditService;

    @Value("${app.seed-demo-data:false}")
    private boolean seedDemoData;

    @Autowired(required = false)
    public void setVideoKycSeedBeans(
        WorkerVerificationConsentRepository verificationConsentRepository,
        WorkerVerificationChallengeRepository verificationChallengeRepository,
        WorkerKycSessionRepository kycSessionRepository,
        WorkerKycAttemptRepository kycAttemptRepository,
        WorkerKycResultRepository kycResultRepository,
        WorkerAuthorizationService authorizationService,
        WorkerVerificationAuditService verificationAuditService
    ) {
        this.verificationConsentRepository = verificationConsentRepository;
        this.verificationChallengeRepository = verificationChallengeRepository;
        this.kycSessionRepository = kycSessionRepository;
        this.kycAttemptRepository = kycAttemptRepository;
        this.kycResultRepository = kycResultRepository;
        this.authorizationService = authorizationService;
        this.verificationAuditService = verificationAuditService;
    }

    public WorkerTrustDemoSeedRunner(
        WorkerRepository workerRepository,
        WorkerVendorAssociationRepository associationRepository,
        WorkerConsentRepository consentRepository,
        WorkerDocumentRepository documentRepository,
        WorkerIdentityVerificationRepository verificationRepository,
        WorkerCertificationRepository certificationRepository,
        WorkerApprovalRepository approvalRepository,
        WorkerProjectAssignmentRepository assignmentRepository,
        WorkerQrCredentialRepository qrCredentialRepository,
        WorkerSiteAccessRepository siteAccessRepository,
        WorkerIncidentRepository incidentRepository,
        WorkerAccessSuspensionRepository suspensionRepository,
        WorkerNotificationRepository notificationRepository,
        WorkerTrustPolicyRepository policyRepository,
        WorkerShiftRepository shiftRepository,
        VendorRepository vendorRepository,
        ProjectRepository projectRepository,
        WorkZoneRepository workZoneRepository,
        UserRepository userRepository
    ) {
        this.workerRepository = workerRepository;
        this.associationRepository = associationRepository;
        this.consentRepository = consentRepository;
        this.documentRepository = documentRepository;
        this.verificationRepository = verificationRepository;
        this.certificationRepository = certificationRepository;
        this.approvalRepository = approvalRepository;
        this.assignmentRepository = assignmentRepository;
        this.qrCredentialRepository = qrCredentialRepository;
        this.siteAccessRepository = siteAccessRepository;
        this.incidentRepository = incidentRepository;
        this.suspensionRepository = suspensionRepository;
        this.notificationRepository = notificationRepository;
        this.policyRepository = policyRepository;
        this.shiftRepository = shiftRepository;
        this.vendorRepository = vendorRepository;
        this.projectRepository = projectRepository;
        this.workZoneRepository = workZoneRepository;
        this.userRepository = userRepository;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (!seedDemoData) {
            log.info("Demo data seeding is disabled by configuration");
            return;
        }

        if (policyRepository.findByPolicyKey("DEFAULT").isEmpty()) {
            WorkerTrustPolicy defaultPolicy = new WorkerTrustPolicy();
            defaultPolicy.setPolicyKey("DEFAULT");
            defaultPolicy.setRequireInformedConsent(true);
            defaultPolicy.setRequireIdentityVerification(true);
            defaultPolicy.setAllowAadhaarOffline(true);
            defaultPolicy.setAllowPanTaxOnly(true);
            defaultPolicy.setRequireValidSafetyTraining(true);
            defaultPolicy.setEnforceStrictQrOnly(false);
            defaultPolicy.setQrValidityDays(180);
            defaultPolicy.setQrRotationDays(90);
            defaultPolicy.setMaxDocumentSizeMb(10);
            policyRepository.save(defaultPolicy);
        }

        if (workerRepository.count() > 0) {
            seedWorkZonePolygonsAndShifts();
            seedVideoKycDemoShowcase();
            log.info("WorkerTrust demonstration records already seeded. Verified polygon/shift/KYC backfill.");
            return;
        }

        log.info("Seeding realistic WorkerTrust identity, verification, and safety lifecycle records...");

        List<Vendor> vendors = vendorRepository.findAll();
        List<Project> projects = projectRepository.findAll();
        List<WorkZone> zones = workZoneRepository.findAll();

        if (vendors.isEmpty() || projects.isEmpty()) {
            log.warn("Required vendor or project entities not found. Skipping WorkerTrust seed.");
            return;
        }

        Vendor apexVendor = vendors.get(0);
        Vendor secondaryVendor = vendors.size() > 1 ? vendors.get(1) : apexVendor;
        Project metroProject = projects.get(0);
        WorkZone activeZone = zones.isEmpty() ? null : zones.get(0);
        User adminUser = userRepository.findByEmail("admin@infrapulse.gov.in")
            .orElseGet(() -> userRepository.findAll().stream().findFirst().orElse(null));
        User pmUser = userRepository.findByEmail("pm@infrapulse.gov.in").orElse(adminUser);
        User fieldUser = userRepository.findByEmail("field@infrapulse.gov.in").orElse(adminUser);

        // --- Worker 1: Ramesh Kumar (Active on site, Excavator Operator) ---
        Worker w1 = new Worker();
        w1.setWorkerCode("INF-WRK-2026-000001");
        w1.setFullName("Ramesh Kumar");
        w1.setMobileNumber("+91 98451 22334");
        w1.setEmail("ramesh.kumar@contractor-workforce.in");
        w1.setDateOfBirth(LocalDate.of(1988, 5, 14));
        w1.setJobRole("EXCAVATOR_OPERATOR");
        w1.setAddressSummary("Ward 14, Indiranagar Stage 2, Bengaluru 560038");
        w1.setExperienceYears(10);
        w1.setQualifications("ITI Heavy Machinery Operator Certification, Class-HMV License");
        w1.setSafetyTrainingDetails("NSC Excavation Safety & Underground Utility Trenching (Valid through next year)");
        w1.setSkillsExperience("10+ years operating heavy crawler excavators, micro-trenchers, and horizontal directional drilling rigs in dense urban utility corridors.");
        w1.setEmergencyContactName("Lakshmi Kumar");
        w1.setEmergencyContactPhone("+91 98451 99887");
        w1.setCurrentStatus(WorkerStatus.ACTIVE_ON_SITE);
        w1.setCreatedBy(adminUser);
        workerRepository.save(w1);

        associationRepository.save(new WorkerVendorAssociation(w1, apexVendor, LocalDate.now().minusMonths(6)));
        consentRepository.save(new WorkerConsent(w1, "IDENTITY_AND_SAFETY_VERIFICATION", "Explicit consent for infrastructure worksite safety compliance", adminUser));

        WorkerIdentityVerification v1 = new WorkerIdentityVerification(w1, VerificationMethod.OFFLINE_UIDAI_XML_CONSENT, "XXXX-XXXX-4819");
        v1.setVerificationStatus(VerificationStatus.VERIFIED);
        v1.setVerifiedBy(adminUser);
        v1.setVerifiedAt(Instant.now().minus(30, ChronoUnit.DAYS));
        v1.setReviewNotes("Offline Aadhaar XML verification confirmed. Match confidence: 100%.");
        verificationRepository.save(v1);

        WorkerCertification c1 = new WorkerCertification(w1, CertificationType.EXCAVATION_SAFETY, "National Safety Council of India", LocalDate.now().minusMonths(3), LocalDate.now().plusMonths(9));
        c1.setVerificationStatus(CertificationStatus.VERIFIED);
        c1.setCertificateNumber("NSC-EXC-2025-8842");
        c1.setVerifiedBy(adminUser);
        c1.setVerifiedAt(Instant.now().minus(28, ChronoUnit.DAYS));
        certificationRepository.save(c1);

        WorkerCertification c1b = new WorkerCertification(w1, CertificationType.GENERAL_CONSTRUCTION_SAFETY, "Infrastructure Skill Council", LocalDate.now().minusMonths(5), LocalDate.now().plusMonths(7));
        c1b.setVerificationStatus(CertificationStatus.VERIFIED);
        c1b.setCertificateNumber("ISC-GEN-2025-1102");
        c1b.setVerifiedBy(adminUser);
        c1b.setVerifiedAt(Instant.now().minus(28, ChronoUnit.DAYS));
        certificationRepository.save(c1b);

        approvalRepository.save(new WorkerApproval(w1, adminUser, ApprovalDecision.APPROVED, "Verified all identity documents, NSC excavation safety certification, and active vendor contract. Approved for worksite access."));

        if (activeZone != null) {
            WorkerProjectAssignment a1 = new WorkerProjectAssignment(
                w1, metroProject, activeZone, apexVendor, LocalDate.now().minusDays(10), LocalDate.now().plusDays(20), "EXCAVATOR_OPERATOR", adminUser
            );
            assignmentRepository.save(a1);
        }

        String opaqueToken1 = "WRK-SEC-" + UUID.randomUUID().toString().replace("-", "") + "-" + HashUtil.generateSecureRandomToken(16);
        WorkerQrCredential cred1 = new WorkerQrCredential(
            w1,
            HashUtil.sha256(opaqueToken1),
            "INFRAPULSE:WRK:" + opaqueToken1 + ":" + w1.getWorkerCode(),
            Instant.now().plus(180, ChronoUnit.DAYS),
            adminUser
        );
        qrCredentialRepository.save(cred1);

        WorkerSiteAccess sa1 = new WorkerSiteAccess(
            w1, metroProject, activeZone, Instant.now().minus(3, ChronoUnit.HOURS), SiteAccessStatus.ALLOW_ENTRY, adminUser, null
        );
        sa1.setDeviceReference("GATE-TERMINAL-01");
        siteAccessRepository.save(sa1);

        // --- Worker 2: Sunil Verma (Approved, Assigned, Certified Electrician) ---
        Worker w2 = new Worker();
        w2.setWorkerCode("INF-WRK-2026-000002");
        w2.setFullName("Sunil Verma");
        w2.setMobileNumber("+91 97110 55443");
        w2.setEmail("sunil.verma@contractor-workforce.in");
        w2.setDateOfBirth(LocalDate.of(1992, 8, 20));
        w2.setJobRole("ELECTRICIAN");
        w2.setSkillsExperience("Certified high-voltage cable jointer and underground electrical utility conduit specialist.");
        w2.setEmergencyContactName("Geeta Verma");
        w2.setEmergencyContactPhone("+91 97110 99881");
        w2.setCurrentStatus(WorkerStatus.ASSIGNED);
        w2.setCreatedBy(adminUser);
        workerRepository.save(w2);

        associationRepository.save(new WorkerVendorAssociation(w2, apexVendor, LocalDate.now().minusMonths(4)));
        consentRepository.save(new WorkerConsent(w2, "IDENTITY_AND_SAFETY_VERIFICATION", "DPDP consent for electrical utility worksite", adminUser));

        WorkerIdentityVerification v2 = new WorkerIdentityVerification(w2, VerificationMethod.MANUAL_REVIEW, "XXXX-XXXX-6612");
        v2.setVerificationStatus(VerificationStatus.VERIFIED);
        v2.setVerifiedBy(adminUser);
        v2.setVerifiedAt(Instant.now().minus(20, ChronoUnit.DAYS));
        v2.setReviewNotes("Government Driving License manual verification completed and verified against physical card copy.");
        verificationRepository.save(v2);

        WorkerCertification c2 = new WorkerCertification(w2, CertificationType.ELECTRICAL_SAFETY, "Central Power Research Institute (CPRI)", LocalDate.now().minusMonths(2), LocalDate.now().plusMonths(10));
        c2.setVerificationStatus(CertificationStatus.VERIFIED);
        c2.setCertificateNumber("CPRI-ELEC-2025-4421");
        c2.setVerifiedBy(adminUser);
        c2.setVerifiedAt(Instant.now().minus(19, ChronoUnit.DAYS));
        certificationRepository.save(c2);

        approvalRepository.save(new WorkerApproval(w2, adminUser, ApprovalDecision.APPROVED, "Verified CPRI electrical safety accreditation. Cleared for electrical worksites."));

        if (activeZone != null) {
            WorkerProjectAssignment a2 = new WorkerProjectAssignment(
                w2, metroProject, activeZone, apexVendor, LocalDate.now().minusDays(5), LocalDate.now().plusDays(25), "ELECTRICIAN", adminUser
            );
            assignmentRepository.save(a2);
        }

        String opaqueToken2 = "WRK-SEC-" + UUID.randomUUID().toString().replace("-", "") + "-" + HashUtil.generateSecureRandomToken(16);
        WorkerQrCredential cred2 = new WorkerQrCredential(
            w2,
            HashUtil.sha256(opaqueToken2),
            "INFRAPULSE:WRK:" + opaqueToken2 + ":" + w2.getWorkerCode(),
            Instant.now().plus(180, ChronoUnit.DAYS),
            adminUser
        );
        qrCredentialRepository.save(cred2);

        // Previous historical site access
        WorkerSiteAccess sa2 = new WorkerSiteAccess(
            w2, metroProject, activeZone, Instant.now().minus(28, ChronoUnit.HOURS), SiteAccessStatus.ALLOW_ENTRY, adminUser, null
        );
        sa2.setExitTime(Instant.now().minus(20, ChronoUnit.HOURS));
        sa2.setDeviceReference("GATE-TERMINAL-01");
        siteAccessRepository.save(sa2);

        // --- Worker 3: Anil Deshmukh (Pending Review in PM Queue) ---
        Worker w3 = new Worker();
        w3.setWorkerCode("INF-WRK-2026-000003");
        w3.setFullName("Anil Deshmukh");
        w3.setMobileNumber("+91 96550 33221");
        w3.setEmail("anil.deshmukh@apexinfra.com");
        w3.setDateOfBirth(LocalDate.of(1995, 11, 3));
        w3.setJobRole("GENERAL_WORKER");
        w3.setSkillsExperience("Civil construction, trench bed preparation, and backfill compaction experience.");
        w3.setEmergencyContactName("Kishore Deshmukh");
        w3.setEmergencyContactPhone("+91 96550 11990");
        w3.setCurrentStatus(WorkerStatus.PENDING_REVIEW);
        w3.setCreatedBy(adminUser);
        workerRepository.save(w3);

        associationRepository.save(new WorkerVendorAssociation(w3, apexVendor, LocalDate.now()));
        consentRepository.save(new WorkerConsent(w3, "IDENTITY_AND_SAFETY_VERIFICATION", "Consent recorded by submitting vendor", adminUser));

        WorkerIdentityVerification v3 = new WorkerIdentityVerification(w3, VerificationMethod.OFFLINE_UIDAI_XML_CONSENT, "XXXX-XXXX-9942");
        v3.setVerificationStatus(VerificationStatus.PENDING);
        v3.setReviewNotes("Submission queued for Project Manager verification");
        verificationRepository.save(v3);

        WorkerCertification c3 = new WorkerCertification(w3, CertificationType.GENERAL_CONSTRUCTION_SAFETY, "State Skill Development Mission", LocalDate.now().minusMonths(1), LocalDate.now().plusMonths(11));
        c3.setVerificationStatus(CertificationStatus.PENDING);
        c3.setCertificateNumber("SSDM-GEN-2026-0091");
        certificationRepository.save(c3);

        documentRepository.save(new WorkerDocument(
            w3, DocumentType.PHOTO_ID, "vault://workers/INF-WRK-2026-000003/photo_id.pdf", "national_id_card.pdf", "application/pdf", 145020L, adminUser
        ));
        documentRepository.save(new WorkerDocument(
            w3, DocumentType.SKILL_CERTIFICATE, "vault://workers/INF-WRK-2026-000003/skill_cert.pdf", "construction_skills_certificate.pdf", "application/pdf", 310500L, adminUser
        ));

        // --- Worker 4: Deepak Naik (Requires Correction) ---
        Worker w4 = new Worker();
        w4.setWorkerCode("INF-WRK-2026-000004");
        w4.setFullName("Deepak Naik");
        w4.setMobileNumber("+91 95440 88776");
        w4.setDateOfBirth(LocalDate.of(1990, 3, 12));
        w4.setJobRole("MASON");
        w4.setSkillsExperience("Precast chamber construction and asphalt paving support.");
        w4.setCurrentStatus(WorkerStatus.REQUIRES_CORRECTION);
        w4.setCreatedBy(adminUser);
        workerRepository.save(w4);

        associationRepository.save(new WorkerVendorAssociation(w4, apexVendor, LocalDate.now().minusWeeks(2)));
        WorkerIdentityVerification v4 = new WorkerIdentityVerification(w4, VerificationMethod.MANUAL_REVIEW, "XXXX-XXXX-7721");
        v4.setVerificationStatus(VerificationStatus.REQUIRES_CORRECTION);
        v4.setReviewNotes("Uploaded photo identity card is blurry and does not show clear issuing authority stamp. Re-upload high-resolution color scan.");
        verificationRepository.save(v4);

        approvalRepository.save(new WorkerApproval(w4, adminUser, ApprovalDecision.CORRECTION_REQUESTED, "Government photo ID unreadable. Please upload clearer scan."));

        // --- Worker 5: Vikram Singh (Suspended due to Safety Violation) ---
        Worker w5 = new Worker();
        w5.setWorkerCode("INF-WRK-2026-000005");
        w5.setFullName("Vikram Singh");
        w5.setMobileNumber("+91 94330 11442");
        w5.setDateOfBirth(LocalDate.of(1987, 9, 25));
        w5.setJobRole("WELDER");
        w5.setSkillsExperience("Structural welding and utility pipe joining.");
        w5.setCurrentStatus(WorkerStatus.SUSPENDED);
        w5.setCreatedBy(adminUser);
        workerRepository.save(w5);

        associationRepository.save(new WorkerVendorAssociation(w5, apexVendor, LocalDate.now().minusMonths(3)));

        WorkerAccessSuspension susp = new WorkerAccessSuspension(
            w5,
            "Mandatory PPE non-compliance: Worker was observed conducting oxy-acetylene pipe cutting without flame-retardant face shield and protective leather apron inside Zone 1.",
            adminUser,
            LocalDate.now().plusDays(7)
        );
        suspensionRepository.save(susp);

        WorkerIncident inc = new WorkerIncident(
            "INC-2026-0001",
            metroProject,
            activeZone,
            w5,
            IncidentType.SAFETY_VIOLATION,
            IncidentSeverity.HIGH,
            "Worker operated thermal welding equipment inside active trench without mandated safety visor. Temporary site access suspended pending safety re-briefing.",
            adminUser
        );
        inc.setImmediateActionTaken("Work halted immediately. Worker escorted off site and safety suspension issued.");
        inc.setIncidentStatus(IncidentStatus.UNDER_INVESTIGATION);
        incidentRepository.save(inc);

        WorkerIncident inc2 = new WorkerIncident(
            "INC-2026-0002",
            zones.size() > 1 ? zones.get(1).getProject() : metroProject,
            zones.size() > 1 ? zones.get(1) : activeZone,
            w2,
            IncidentType.NEAR_MISS,
            IncidentSeverity.MEDIUM,
            "Surface utility conduit locator flagged shallow high-tension feeder near pit boundary prior to mechanical excavation.",
            fieldUser
        );
        inc2.setImmediateActionTaken("Switched to insulated hand digging tools and placed fluorescent warning markers.");
        inc2.setIncidentStatus(IncidentStatus.RESOLVED);
        inc2.setResolution("Electrical isolation verified and utility corridor map annotated for safe hand trenching.");
        inc2.setResolvedAt(Instant.now().minus(12, ChronoUnit.HOURS));
        incidentRepository.save(inc2);

        // --- Workers 6-10: Expanded multi-vendor & Video KYC demo workforce ---
        WorkZone zone1 = zones.size() > 1 ? zones.get(1) : activeZone;
        WorkZone zone2 = zones.size() > 2 ? zones.get(2) : activeZone;
        WorkZone zone3 = zones.size() > 3 ? zones.get(3) : activeZone;

        // Worker 6: Arjun Nair (Assigned, Fiber Splicer — queued for Video KYC Manual Review demo)
        Worker w6 = saveDemoWorker(
            "INF-WRK-2026-000006", "Arjun Nair", "+91 98220 44110", "arjun.nair@contractor-workforce.in",
            LocalDate.of(1991, 4, 18), "FIBER_SPLICER", "Ward 8, Guindy Industrial corridor, Chennai 600032", 8,
            "ITI Optical Fiber Technology, Certified Ribbon Splicing Technician",
            "Confined Space Manhole Entry & Live Optical Duct Safety (NSC Verified)",
            "8 years optical backbone splicing, OTDR testing, and pressurized sub-duct jointing across metro fiber rings.",
            "Divya Nair", "+91 98220 99001", WorkerStatus.ASSIGNED, adminUser, apexVendor,
            VerificationMethod.OFFLINE_UIDAI_XML_CONSENT, "XXXX-XXXX-5190",
            CertificationType.CONFINED_SPACE, "National Safety Council", "NSC-CSP-2026-2291",
            zone1, "Verified Aadhaar offline consent, optical splicing dossier, and confined-space training."
        );

        // Worker 7: Meera Krishnan (Active on site, Safety Marshal — Fairness recovery demo + on-site headcount)
        Worker w7 = saveDemoWorker(
            "INF-WRK-2026-000007", "Meera Krishnan", "+91 97900 31884", "meera.k@contractor-workforce.in",
            LocalDate.of(1993, 7, 29), "SAFETY_MARSHAL", "Teynampet Zone 4, Chennai 600018", 6,
            "Diploma in Industrial Safety (RLI), NEBOSH Construction Certificate",
            "First Aid, Trench Shoring Inspection & Traffic Barricade Supervision",
            "Dedicated urban corridor safety marshal conducting toolbox talks, gas-detector checks, and perimeter control.",
            "Raghav Krishnan", "+91 97900 77312", WorkerStatus.ACTIVE_ON_SITE, adminUser, apexVendor,
            VerificationMethod.MANUAL_REVIEW, "XXXX-XXXX-8402",
            CertificationType.FIRST_AID, "Red Cross Industrial Safety Wing", "RC-FA-2025-7740",
            zone2, "NEBOSH & First Aid safety credentials verified for multi-corridor field marshaling."
        );
        if (zone2 != null) {
            WorkerSiteAccess sa7 = new WorkerSiteAccess(
                w7, zone2.getProject(), zone2, Instant.now().minus(90, ChronoUnit.MINUTES), SiteAccessStatus.ALLOW_ENTRY, fieldUser, null
            );
            sa7.setDeviceReference("GATE-TERMINAL-02");
            sa7.setLocationSource("DEVICE_REPORTED");
            if (zone2.getCenterLatitude() != null && zone2.getCenterLongitude() != null) {
                sa7.setGpsLatitude(zone2.getCenterLatitude().doubleValue());
                sa7.setGpsLongitude(zone2.getCenterLongitude().doubleValue());
            }
            siteAccessRepository.save(sa7);
        }

        // Worker 8: Karthik Reddy (Assigned, Conduit Rigger under Metro Utility Contractors — Revoked auth demo)
        Worker w8 = saveDemoWorker(
            "INF-WRK-2026-000008", "Karthik Reddy", "+91 98860 11298", "karthik.r@metroutility.example",
            LocalDate.of(1989, 12, 5), "CONDUIT_RIGGER", "Peenya Phase 2, Bengaluru 560058", 9,
            "Licensed High-Mast & Utility Duct Rigger, ITI Mechanical",
            "Working at Height & Roadwork Traffic Safety Clearance",
            "9 years rigging concrete chambers, HDPE ducts, and crane sling signaling inside utility corridors.",
            "Srinivas Reddy", "+91 98860 44519", WorkerStatus.ASSIGNED, adminUser, secondaryVendor,
            VerificationMethod.MANUAL_REVIEW, "XXXX-XXXX-3107",
            CertificationType.WORKING_AT_HEIGHT, "Construction Skill Training Institute", "CSTI-WAH-2025-6093",
            zone3, "Approved secondary vendor rigging specialist for underground chamber lowering."
        );

        // Worker 9: Prakash Gowda (Active on site, Survey Engineer under Metro Utility Contractors)
        Worker w9 = saveDemoWorker(
            "INF-WRK-2026-000009", "Prakash Gowda", "+91 99001 66745", "prakash.g@metroutility.example",
            LocalDate.of(1990, 2, 14), "SURVEY_ENGINEER", "Rajajinagar 4th Block, Bengaluru 560010", 11,
            "B.E. Civil Survey & GIS Mapping Certification",
            "Heavy Equipment Proximity & Roadwork Surveying Safety",
            "GPR underground utility scanning, DGPS corridor staking, and pre-excavation as-built verification.",
            "Anita Gowda", "+91 99001 22310", WorkerStatus.ACTIVE_ON_SITE, adminUser, secondaryVendor,
            VerificationMethod.OFFLINE_UIDAI_XML_CONSENT, "XXXX-XXXX-7265",
            CertificationType.ROADWORK_SAFETY, "National Highway Safety Academy", "NHSA-RW-2025-9910",
            zone1, "Authorized GPR corridor surveyor with valid NHSA roadwork accreditation."
        );
        if (zone1 != null) {
            WorkerSiteAccess sa9 = new WorkerSiteAccess(
                w9, zone1.getProject(), zone1, Instant.now().minus(45, ChronoUnit.MINUTES), SiteAccessStatus.ALLOW_ENTRY, fieldUser, null
            );
            sa9.setDeviceReference("GATE-MOBILE-FE01");
            sa9.setLocationSource("DEVICE_REPORTED");
            if (zone1.getCenterLatitude() != null && zone1.getCenterLongitude() != null) {
                sa9.setGpsLatitude(zone1.getCenterLatitude().doubleValue());
                sa9.setGpsLongitude(zone1.getCenterLongitude().doubleValue());
            }
            siteAccessRepository.save(sa9);
        }

        // Worker 10: Suresh Babu (Pending Review under Metro Utility Contractors — PM Approval Queue demo)
        Worker w10 = new Worker();
        w10.setWorkerCode("INF-WRK-2026-000010");
        w10.setFullName("Suresh Babu");
        w10.setMobileNumber("+91 96320 77814");
        w10.setEmail("suresh.babu@metroutility.example");
        w10.setDateOfBirth(LocalDate.of(1994, 6, 22));
        w10.setJobRole("RESURFACING_SUPERVISOR");
        w10.setAddressSummary("Whitefield Main Road, Bengaluru 560066");
        w10.setExperienceYears(5);
        w10.setQualifications("Diploma in Civil Works & Asphalt Compaction QA");
        w10.setSafetyTrainingDetails("Roadwork Safety & PPE Training completed (pending certificate verification)");
        w10.setSkillsExperience("Bituminous resurfacing supervision, roller compaction density checks, and thermoplastic lane marking.");
        w10.setEmergencyContactName("Kavitha Babu");
        w10.setEmergencyContactPhone("+91 96320 11200");
        w10.setCurrentStatus(WorkerStatus.PENDING_REVIEW);
        w10.setCreatedBy(adminUser);
        workerRepository.save(w10);

        associationRepository.save(new WorkerVendorAssociation(w10, secondaryVendor, LocalDate.now()));
        consentRepository.save(new WorkerConsent(w10, "IDENTITY_AND_SAFETY_VERIFICATION", "Submitted onboarding consent with resurfacing dossier", adminUser));
        WorkerIdentityVerification v10 = new WorkerIdentityVerification(w10, VerificationMethod.MANUAL_REVIEW, "XXXX-XXXX-5539");
        v10.setVerificationStatus(VerificationStatus.PENDING);
        v10.setReviewNotes("Pending PM verification of driving license and resurfacing certificate");
        verificationRepository.save(v10);
        WorkerCertification c10 = new WorkerCertification(w10, CertificationType.PPE_TRAINING, "Karnataka Safety Academy", LocalDate.now().minusWeeks(3), LocalDate.now().plusMonths(11));
        c10.setVerificationStatus(CertificationStatus.PENDING);
        c10.setCertificateNumber("KSA-PPE-2026-0412");
        certificationRepository.save(c10);
        documentRepository.save(new WorkerDocument(
            w10, DocumentType.SAFETY_TRAINING_RECORD, "vault://workers/INF-WRK-2026-000010/safety_training.pdf", "roadwork_safety_record.pdf", "application/pdf", 198400L, adminUser
        ));

        userRepository.findByEmail("pm@infrapulse.gov.in").ifPresent(pm -> {
            notificationRepository.save(new WorkerNotification(
                pm,
                "WORKER_REGISTERED",
                "Worker INF-WRK-2026-000003 (Anil Deshmukh) is awaiting Project Manager verification & approval.",
                "WORKER",
                w3.getId()
            ));
            notificationRepository.save(new WorkerNotification(
                pm,
                "WORKER_KYC_MANUAL_REVIEW",
                "Video KYC session awaiting supervisor manual review for INF-WRK-2026-000006 (Arjun Nair).",
                "WORKER",
                w6.getId()
            ));
            notificationRepository.save(new WorkerNotification(
                pm,
                "SAFETY_INCIDENT_REPORTED",
                "Incident INC-2026-0001 (SAFETY_VIOLATION / HIGH) logged for Vikram Singh — pending investigation closure.",
                "INCIDENT",
                inc.getId()
            ));
        });

        userRepository.findByEmail("vendor@infrapulse.gov.in").ifPresent(vendorUser ->
            notificationRepository.save(new WorkerNotification(
                vendorUser,
                "ADDITIONAL_INFO_REQUESTED",
                "Project Manager requested high-resolution photo ID re-upload for INF-WRK-2026-000004 (Deepak Naik).",
                "WORKER",
                w4.getId()
            ))
        );

        userRepository.findByEmail("field@infrapulse.gov.in").ifPresent(feUser ->
            notificationRepository.save(new WorkerNotification(
                feUser,
                "WORKER_KYC_MANUAL_REVIEW",
                "Manual gate check queued for INF-WRK-2026-000006 (Arjun Nair — low GPS accuracy fallback).",
                "WORKER",
                w6.getId()
            ))
        );

        seedWorkZonePolygonsAndShifts();
        seedVideoKycDemoShowcase();
        log.info("Successfully seeded 10 realistic WorkerTrust & Video KYC demonstration records!");
    }

    private Worker saveDemoWorker(
        String code, String name, String mobile, String email, LocalDate dob,
        String role, String address, int expYears, String qualifications, String safetyDetails, String skills,
        String emergencyName, String emergencyPhone, WorkerStatus status, User adminUser, Vendor vendor,
        VerificationMethod verifMethod, String maskedIdRef, CertificationType certType, String certAuthority, String certNum,
        WorkZone zone, String approvalNotes
    ) {
        Worker w = new Worker();
        w.setWorkerCode(code);
        w.setFullName(name);
        w.setMobileNumber(mobile);
        w.setEmail(email);
        w.setDateOfBirth(dob);
        w.setJobRole(role);
        w.setAddressSummary(address);
        w.setExperienceYears(expYears);
        w.setQualifications(qualifications);
        w.setSafetyTrainingDetails(safetyDetails);
        w.setSkillsExperience(skills);
        w.setEmergencyContactName(emergencyName);
        w.setEmergencyContactPhone(emergencyPhone);
        w.setCurrentStatus(status);
        w.setCreatedBy(adminUser);
        workerRepository.save(w);

        associationRepository.save(new WorkerVendorAssociation(w, vendor, LocalDate.now().minusMonths(4)));
        consentRepository.save(new WorkerConsent(w, "IDENTITY_AND_SAFETY_VERIFICATION", "DPDP onboarding & site safety verification consent", adminUser));

        WorkerIdentityVerification v = new WorkerIdentityVerification(w, verifMethod, maskedIdRef);
        v.setVerificationStatus(VerificationStatus.VERIFIED);
        v.setVerifiedBy(adminUser);
        v.setVerifiedAt(Instant.now().minus(14, ChronoUnit.DAYS));
        v.setReviewNotes("Verified worker identity document via " + verifMethod.name());
        verificationRepository.save(v);

        WorkerCertification cert = new WorkerCertification(w, certType, certAuthority, LocalDate.now().minusMonths(2), LocalDate.now().plusMonths(10));
        cert.setVerificationStatus(CertificationStatus.VERIFIED);
        cert.setCertificateNumber(certNum);
        cert.setVerifiedBy(adminUser);
        cert.setVerifiedAt(Instant.now().minus(13, ChronoUnit.DAYS));
        certificationRepository.save(cert);

        approvalRepository.save(new WorkerApproval(w, adminUser, ApprovalDecision.APPROVED, approvalNotes));

        if (zone != null) {
            assignmentRepository.save(new WorkerProjectAssignment(
                w, zone.getProject(), zone, vendor, LocalDate.now().minusDays(7), LocalDate.now().plusDays(25), role, adminUser
            ));
        }

        String opaque = "WRK-SEC-" + UUID.randomUUID().toString().replace("-", "") + "-" + HashUtil.generateSecureRandomToken(16);
        qrCredentialRepository.save(new WorkerQrCredential(
            w,
            HashUtil.sha256(opaque),
            "INFRAPULSE:WRK:" + opaque + ":" + w.getWorkerCode(),
            Instant.now().plus(180, ChronoUnit.DAYS),
            adminUser
        ));
        documentRepository.save(new WorkerDocument(
            w, DocumentType.SAFETY_TRAINING_RECORD, "vault://workers/" + code + "/safety_cert.pdf",
            code.toLowerCase() + "_safety_cert.pdf", "application/pdf", 184200L, adminUser
        ));
        return w;
    }

    private void seedWorkZonePolygonsAndShifts() {
        List<WorkZone> zones = workZoneRepository.findAll();
        for (WorkZone zone : zones) {
            if ((zone.getBoundaryPolygonJson() == null || zone.getBoundaryPolygonJson().isBlank())
                && zone.getCenterLatitude() != null && zone.getCenterLongitude() != null) {
                double lat = zone.getCenterLatitude().doubleValue();
                double lng = zone.getCenterLongitude().doubleValue();
                double dLat = 0.0020;
                double dLng = 0.0022;
                String geoJson = String.format(
                    java.util.Locale.US,
                    "{\"type\":\"Polygon\",\"coordinates\":[[[%.6f,%.6f],[%.6f,%.6f],[%.6f,%.6f],[%.6f,%.6f],[%.6f,%.6f]]]}",
                    lng - dLng, lat - dLat,
                    lng + dLng, lat - dLat,
                    lng + dLng, lat + dLat,
                    lng - dLng, lat + dLat,
                    lng - dLng, lat - dLat
                );
                zone.setBoundaryPolygonJson(geoJson);
                workZoneRepository.save(zone);
            }
        }

        List<WorkerShift> existingShifts = shiftRepository.findAll();
        User adminUser = userRepository.findAll().stream().findFirst().orElse(null);
        Vendor defaultVendor = vendorRepository.findAll().stream().findFirst().orElse(null);
        Instant now = Instant.now();
        int counter = existingShifts.size() + 1;

        for (WorkZone zone : zones) {
            boolean zoneHasActiveShift = existingShifts.stream()
                .anyMatch(s -> s.getWorkZone() != null && zone.getId().equals(s.getWorkZone().getId()) && s.isEligibleAt(now));
            if (zoneHasActiveShift) {
                continue;
            }
            WorkerShift shift = new WorkerShift();
            shift.setShiftCode(String.format("INF-SHF-%d-%06d", LocalDate.now().getYear(), counter++));
            shift.setProject(zone.getProject());
            shift.setWorkZone(zone);
            shift.setVendor(defaultVendor);
            shift.setShiftName("Day Operations Shift — " + zone.getZoneCode());
            shift.setShiftDate(LocalDate.now());
            shift.setStartTime(now.minus(2, ChronoUnit.HOURS));
            shift.setEndTime(now.plus(10, ChronoUnit.HOURS));
            shift.setShiftStatus("ACTIVE");
            shift.setCreatedBy(adminUser);
            shiftRepository.save(shift);
        }
    }

    private void seedVideoKycDemoShowcase() {
        if (kycSessionRepository == null || kycSessionRepository.count() > 0
            || verificationConsentRepository == null || verificationChallengeRepository == null
            || kycAttemptRepository == null || kycResultRepository == null) {
            return;
        }

        User adminUser = userRepository.findByEmail("admin@infrapulse.gov.in")
            .orElseGet(() -> userRepository.findAll().stream().findFirst().orElse(null));
        User pmUser = userRepository.findByEmail("pm@infrapulse.gov.in").orElse(adminUser);
        User vendorUser = userRepository.findByEmail("vendor@infrapulse.gov.in").orElse(adminUser);

        List<Worker> workers = workerRepository.findAll();
        List<WorkerShift> shifts = shiftRepository.findAll();
        if (workers.isEmpty() || shifts.isEmpty()) {
            return;
        }

        // Seed active DPDP biometric consent for all approved/assigned/active workers
        for (Worker w : workers) {
            if (w.getCurrentStatus() == WorkerStatus.APPROVED
                || w.getCurrentStatus() == WorkerStatus.ASSIGNED
                || w.getCurrentStatus() == WorkerStatus.ACTIVE_ON_SITE) {
                if (verificationConsentRepository.findFirstByWorkerIdAndConsentStatusOrderByConsentedAtDesc(w.getId(), "GRANTED").isEmpty()) {
                    WorkerVerificationConsent consent = new WorkerVerificationConsent();
                    consent.setWorker(w);
                    consent.setPolicyVersion("WT-KYC-2026-V1");
                    consent.setConsentStatus("GRANTED");
                    consent.setPurposeNotice("Pre-shift identity verification, liveness confirmation, and EPSG:4326 work-zone presence check prior to site entry.");
                    consent.setProcessingService("InfraPulse Worker KYC Service (Local CPU Pipeline)");
                    consent.setRetentionDisclosure("Raw ID & webcam captures processed ephemerally in RAM (0s retention); only masked reference and audit hash stored.");
                    consent.setAlternativeMethodNotice("Manual gate inspection by Field Engineer / Project Manager available without penalty.");
                    consent.setConsentedAt(Instant.now().minus(1, ChronoUnit.HOURS));
                    consent.setRecordedBy(vendorUser);
                    verificationConsentRepository.save(consent);
                }
            }
        }

        workerRepository.findByWorkerCode("INF-WRK-2026-000001").ifPresent(w1 -> {
            WorkerShiftAuthorization auth1 = seedKycCase(
                w1, vendorUser, pmUser, "KYC-SESS-2026-0001", "INF-CHL-2026-9001", LivenessChallengeType.TURN_LEFT,
                KycAuthorizationStatus.VERIFIED, KycDocumentCategory.PAN, "XX***481P",
                KycStageStatus.PASSED, 0.94, KycStageStatus.PASSED, "STRONG_MATCH", 0.91,
                KycStageStatus.PASSED, 0.87, GeofenceStatus.VERIFIED, 4.2, 12.0,
                KycReviewDecisionStatus.APPROVED, null, true, false
            );
            linkShiftAuthToOpenAttendance(w1, auth1);
        });

        workerRepository.findByWorkerCode("INF-WRK-2026-000002").ifPresent(w2 ->
            seedKycCase(
                w2, vendorUser, pmUser, "KYC-SESS-2026-0002", "INF-CHL-2026-9002", LivenessChallengeType.BLINK,
                KycAuthorizationStatus.VERIFIED, KycDocumentCategory.AADHAAR_OFFLINE, "XXXX-XXXX-6612",
                KycStageStatus.PASSED, 0.92, KycStageStatus.PASSED, "STRONG_MATCH", 0.88,
                KycStageStatus.PASSED, 0.84, GeofenceStatus.VERIFIED, 6.8, 10.0,
                KycReviewDecisionStatus.APPROVED, null, true, false
            )
        );

        workerRepository.findByWorkerCode("INF-WRK-2026-000006").ifPresent(w6 ->
            seedKycCase(
                w6, vendorUser, pmUser, "KYC-SESS-2026-0003", "INF-CHL-2026-9003", LivenessChallengeType.TURN_RIGHT,
                KycAuthorizationStatus.MANUAL_REVIEW_REQUIRED, KycDocumentCategory.DRIVING_LICENSE, "XX***2298",
                KycStageStatus.PASSED, 0.86, KycStageStatus.REQUIRES_MANUAL_REVIEW, "WEAK_MATCH", 0.54,
                KycStageStatus.PASSED, 0.79, GeofenceStatus.ACCURACY_TOO_LOW, 78.4, 78.0,
                KycReviewDecisionStatus.PENDING_REVIEW,
                "Low-angle shadow on ID photo (WEAK_MATCH 54%) and weak GPS accuracy (78m). Queued for manual gate approval.",
                false, false
            )
        );

        workerRepository.findByWorkerCode("INF-WRK-2026-000007").ifPresent(w7 -> {
            seedKycCase(
                w7, vendorUser, pmUser, "KYC-SESS-2026-0004", "INF-CHL-2026-9004", LivenessChallengeType.BLINK,
                KycAuthorizationStatus.INCONCLUSIVE, KycDocumentCategory.PASSPORT, "XX***9140",
                KycStageStatus.PASSED, 0.88, KycStageStatus.INCONCLUSIVE, "UNABLE_TO_DETERMINE", null,
                KycStageStatus.INCONCLUSIVE, 0.42, GeofenceStatus.VERIFIED, 5.1, 12.0,
                KycReviewDecisionStatus.NOT_REQUIRED,
                "Direct visor glare prevented optical blink measurement on first attempt; worker permitted non-punitive retry.",
                false, false
            );
            WorkerShiftAuthorization auth7 = seedKycCase(
                w7, vendorUser, pmUser, "KYC-SESS-2026-0005", "INF-CHL-2026-9005", LivenessChallengeType.LOOK_CENTER,
                KycAuthorizationStatus.VERIFIED, KycDocumentCategory.PASSPORT, "XX***9140",
                KycStageStatus.PASSED, 0.93, KycStageStatus.PASSED, "STRONG_MATCH", 0.90,
                KycStageStatus.PASSED, 0.86, GeofenceStatus.VERIFIED, 5.1, 11.0,
                KycReviewDecisionStatus.APPROVED, null, true, false
            );
            linkShiftAuthToOpenAttendance(w7, auth7);
        });

        workerRepository.findByWorkerCode("INF-WRK-2026-000008").ifPresent(w8 ->
            seedKycCase(
                w8, vendorUser, pmUser, "KYC-SESS-2026-0006", "INF-CHL-2026-9006", LivenessChallengeType.TURN_LEFT,
                KycAuthorizationStatus.VERIFIED, KycDocumentCategory.VOTER_ID, "XX***8104",
                KycStageStatus.PASSED, 0.91, KycStageStatus.PASSED, "STRONG_MATCH", 0.87,
                KycStageStatus.PASSED, 0.85, GeofenceStatus.VERIFIED, 7.5, 14.0,
                KycReviewDecisionStatus.APPROVED, null, true, true
            )
        );

        workerRepository.findByWorkerCode("INF-WRK-2026-000009").ifPresent(w9 -> {
            WorkerShiftAuthorization auth9 = seedKycCase(
                w9, vendorUser, pmUser, "KYC-SESS-2026-0007", "INF-CHL-2026-9007", LivenessChallengeType.BLINK,
                KycAuthorizationStatus.VERIFIED, KycDocumentCategory.AADHAAR_OFFLINE, "XXXX-XXXX-7265",
                KycStageStatus.PASSED, 0.95, KycStageStatus.PASSED, "STRONG_MATCH", 0.92,
                KycStageStatus.PASSED, 0.89, GeofenceStatus.VERIFIED, 3.8, 9.0,
                KycReviewDecisionStatus.APPROVED, null, true, false
            );
            linkShiftAuthToOpenAttendance(w9, auth9);
        });

        log.info("Successfully seeded Video KYC consents, sessions, RS256 shift authorizations, and SHA-256 ledger receipts.");
    }

    private WorkerShiftAuthorization seedKycCase(
        Worker worker, User actor, User supervisor,
        String sessionRef, String challengeCode, LivenessChallengeType challengeType,
        KycAuthorizationStatus initialStatus,
        KycDocumentCategory docType, String maskedRef,
        KycStageStatus ocrStatus, Double ocrConf,
        KycStageStatus faceStatus, String faceTier, Double faceScore,
        KycStageStatus livenessStatus, Double livenessScore,
        GeofenceStatus geofenceStatus, Double distanceMeters, Double gpsAccuracy,
        KycReviewDecisionStatus reviewStatus, String failureSummary,
        boolean issueAuth, boolean revokeAfterIssue
    ) {
        WorkerProjectAssignment assignment = assignmentRepository
            .findActiveAssignmentForWorker(worker.getId(), LocalDate.now())
            .orElse(null);
        List<WorkZone> zones = workZoneRepository.findAll();
        WorkZone zone = assignment != null ? assignment.getWorkZone() : (zones.isEmpty() ? null : zones.get(0));
        if (zone == null) {
            return null;
        }
        Project project = assignment != null ? assignment.getProject() : zone.getProject();

        List<WorkerShift> matchingShifts = shiftRepository.findByProjectIdAndWorkZoneIdOrderByShiftDateDescStartTimeDesc(project.getId(), zone.getId());
        if (matchingShifts.isEmpty()) {
            return null;
        }
        WorkerShift shift = matchingShifts.get(0);
        WorkerVerificationConsent consent = verificationConsentRepository
            .findFirstByWorkerIdAndConsentStatusOrderByConsentedAtDesc(worker.getId(), "GRANTED")
            .orElse(null);

        WorkerVerificationChallenge challenge = new WorkerVerificationChallenge();
        challenge.setChallengeCode(challengeCode);
        challenge.setWorker(worker);
        challenge.setProject(project);
        challenge.setWorkZone(zone);
        challenge.setShift(shift);
        challenge.setChallengeType(challengeType);
        challenge.setNonce(HashUtil.generateSecureRandomToken(12));
        challenge.setIssuedAt(Instant.now().minus(12, ChronoUnit.MINUTES));
        challenge.setExpiresAt(Instant.now().minus(10, ChronoUnit.MINUTES));
        challenge.setConsumedAt(Instant.now().minus(11, ChronoUnit.MINUTES));
        challenge.setIssuedBy(actor);
        challenge = verificationChallengeRepository.save(challenge);

        WorkerKycSession session = new WorkerKycSession();
        session.setSessionReference(sessionRef);
        session.setWorker(worker);
        session.setProject(project);
        session.setWorkZone(zone);
        session.setShift(shift);
        session.setConsent(consent);
        session.setChallenge(challenge);
        session.setInitiatedBy(actor);
        session.setStatus(initialStatus);
        if (zone.getCenterLatitude() != null && zone.getCenterLongitude() != null) {
            session.setGpsLat(zone.getCenterLatitude().doubleValue());
            session.setGpsLng(zone.getCenterLongitude().doubleValue());
        }
        session.setGpsAccuracy(gpsAccuracy);
        session.setGeofenceStatus(geofenceStatus);
        session.setDistanceMeters(distanceMeters);
        session.setGeofenceMessage(geofenceStatus == GeofenceStatus.VERIFIED
            ? String.format(java.util.Locale.US, "Verified inside EPSG:4326 polygon (%.1fm from centroid)", distanceMeters)
            : "Reported GPS accuracy exceeded polygon tolerance");
        session.setManualReviewRequested(initialStatus == KycAuthorizationStatus.MANUAL_REVIEW_REQUIRED);
        session.setFailureSummary(failureSummary);
        session.setCompletedAt(Instant.now().minus(10, ChronoUnit.MINUTES));
        session = kycSessionRepository.save(session);

        WorkerKycAttempt attempt = new WorkerKycAttempt();
        attempt.setSession(session);
        attempt.setAttemptNumber(1);
        attempt.setStatus(initialStatus);
        attempt.setProcessingDurationMs(148L);
        attempt.setServiceHttpStatus(200);
        attempt.setNotes("CPU-first Video KYC verification attempt recorded");
        attempt = kycAttemptRepository.save(attempt);

        WorkerKycResult result = new WorkerKycResult();
        result.setSession(session);
        result.setAttempt(attempt);
        result.setDocumentType(docType);
        result.setMaskedDocumentReference(maskedRef);
        result.setOcrStatus(ocrStatus);
        result.setOcrConfidence(ocrConf);
        result.setFaceMatchStatus(faceStatus);
        result.setFaceMatchTier(faceTier);
        result.setFaceMatchScore(faceScore);
        result.setLivenessStatus(livenessStatus);
        result.setLivenessScore(livenessScore);
        result.setLivenessMethod("CHALLENGE_FRAME_SEQUENCE");
        result.setGeofenceStatus(geofenceStatus);
        result.setEnhancementBackend("OPENCV_CLAHE");
        result.setModelVersion("worker-kyc-v1.0.0");
        result.setPolicyVersion("WT-KYC-2026-V1");
        result.setReviewStatus(reviewStatus);
        result = kycResultRepository.save(result);

        if (issueAuth && authorizationService != null) {
            WorkerAuthorizationService.IssuedAuthorizationBundle bundle =
                authorizationService.issueForVerifiedSession(session, result, actor);
            WorkerShiftAuthorization auth = bundle.authorization();
            if (revokeAfterIssue && supervisor != null) {
                authorizationService.revokeAuthorization(
                    auth.getPublicReference(),
                    new RevokeAuthorizationRequest("Early shift handover completed at site gate"),
                    supervisor
                );
                return null;
            }
            return auth;
        }

        if (verificationAuditService != null) {
            verificationAuditService.appendVerificationEvent(
                "WORKER_PRE_SHIFT_KYC_ATTEMPT_RECORDED",
                AuditOutcome.FAILURE,
                session,
                result,
                null,
                actor,
                failureSummary != null ? failureSummary : "Recorded non-authorized pre-shift verification attempt"
            );
        }
        return null;
    }

    private void linkShiftAuthToOpenAttendance(Worker worker, WorkerShiftAuthorization auth) {
        if (auth == null) return;
        List<WorkerSiteAccess> logs = siteAccessRepository.findByWorkerIdOrderByEntryTimeDesc(worker.getId());
        for (WorkerSiteAccess sa : logs) {
            if (sa.getExitTime() == null && sa.getShiftAuthorizationRef() == null) {
                sa.setShiftAuthorizationRef(auth.getPublicReference());
                sa.setShift(auth.getShift());
                siteAccessRepository.save(sa);
            }
        }
    }
}

