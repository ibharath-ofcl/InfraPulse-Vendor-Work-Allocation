package com.infrapulse.modules.smartbid.service;

import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.model.UserRole;
import com.infrapulse.modules.auth.model.UserStatus;
import com.infrapulse.modules.auth.repository.UserRepository;
import com.infrapulse.modules.project.entity.Project;
import com.infrapulse.modules.project.repository.ProjectRepository;
import com.infrapulse.modules.smartbid.dto.SmartBidBidDtos.*;
import com.infrapulse.modules.smartbid.dto.SmartBidExecutionDtos.*;
import com.infrapulse.modules.smartbid.dto.SmartBidTenderDtos.*;
import com.infrapulse.modules.smartbid.entity.*;
import com.infrapulse.modules.smartbid.enums.*;
import com.infrapulse.modules.smartbid.repository.*;
import com.infrapulse.modules.vendor.entity.Vendor;
import com.infrapulse.modules.vendor.enums.ServiceCategory;
import com.infrapulse.modules.vendor.enums.VendorStatus;
import com.infrapulse.modules.vendor.repository.VendorRepository;
import com.infrapulse.modules.workertrust.entity.Worker;
import com.infrapulse.modules.workertrust.entity.WorkerVendorAssociation;
import com.infrapulse.modules.workertrust.enums.WorkerStatus;
import com.infrapulse.modules.workertrust.repository.WorkerRepository;
import com.infrapulse.modules.workertrust.repository.WorkerVendorAssociationRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Component
@Order(6)
@Profile("!prod & !staging & !test")
public class SmartBidDemoSeedRunner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(SmartBidDemoSeedRunner.class);

    private final TenderRepository tenderRepository;
    private final TenderBoqItemRepository tenderBoqItemRepository;
    private final VendorRepository vendorRepository;
    private final UserRepository userRepository;
    private final ProjectRepository projectRepository;
    private final VendorEquipmentAssetRepository equipmentAssetRepository;
    private final ContractorBidRepository bidRepository;
    private final TenderAwardRepository awardRepository;
    private final BidExecutionBaselineRepository baselineRepository;
    private final ExecutionCommitmentDeviationRepository deviationRepository;
    private final WorkerRepository workerRepository;
    private final WorkerVendorAssociationRepository workerVendorAssociationRepository;
    private final PasswordEncoder passwordEncoder;
    private final SmartBidTenderService tenderService;
    private final SmartBidBidService bidService;
    private final SmartBidEvaluationAwardService evaluationAwardService;
    private final SmartBidExecutionTrackerService executionTrackerService;
    private final SmartBidIntelligenceService intelligenceService;
    private final SmartBidMarketplaceService marketplaceService;

    @Value("${app.seed-demo-data:false}")
    private boolean seedDemoData;

    public SmartBidDemoSeedRunner(
        TenderRepository tenderRepository,
        TenderBoqItemRepository tenderBoqItemRepository,
        VendorRepository vendorRepository,
        UserRepository userRepository,
        ProjectRepository projectRepository,
        VendorEquipmentAssetRepository equipmentAssetRepository,
        ContractorBidRepository bidRepository,
        TenderAwardRepository awardRepository,
        BidExecutionBaselineRepository baselineRepository,
        ExecutionCommitmentDeviationRepository deviationRepository,
        WorkerRepository workerRepository,
        WorkerVendorAssociationRepository workerVendorAssociationRepository,
        PasswordEncoder passwordEncoder,
        SmartBidTenderService tenderService,
        SmartBidBidService bidService,
        SmartBidEvaluationAwardService evaluationAwardService,
        SmartBidExecutionTrackerService executionTrackerService,
        SmartBidIntelligenceService intelligenceService,
        SmartBidMarketplaceService marketplaceService
    ) {
        this.tenderRepository = tenderRepository;
        this.tenderBoqItemRepository = tenderBoqItemRepository;
        this.vendorRepository = vendorRepository;
        this.userRepository = userRepository;
        this.projectRepository = projectRepository;
        this.equipmentAssetRepository = equipmentAssetRepository;
        this.bidRepository = bidRepository;
        this.awardRepository = awardRepository;
        this.baselineRepository = baselineRepository;
        this.deviationRepository = deviationRepository;
        this.workerRepository = workerRepository;
        this.workerVendorAssociationRepository = workerVendorAssociationRepository;
        this.passwordEncoder = passwordEncoder;
        this.tenderService = tenderService;
        this.bidService = bidService;
        this.evaluationAwardService = evaluationAwardService;
        this.executionTrackerService = executionTrackerService;
        this.intelligenceService = intelligenceService;
        this.marketplaceService = marketplaceService;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (!seedDemoData) {
            return;
        }
        if (!tenderRepository.findByDemoTrue().isEmpty()) {
            return;
        }
        seedDemoScenarioInternal();
    }

    @Transactional
    public void resetDemoScenario() {
        List<Tender> demoTenders = tenderRepository.findByDemoTrue();
        for (Tender t : demoTenders) {
            baselineRepository.findByTenderId(t.getId()).ifPresent(b -> {
                deviationRepository.deleteByBaselineId(b.getId());
                baselineRepository.delete(b);
            });
            awardRepository.findByTenderId(t.getId()).ifPresent(awardRepository::delete);
        }
        List<ContractorBid> demoBids = bidRepository.findByDemoTrue();
        bidRepository.deleteAll(demoBids);
        tenderRepository.deleteAll(demoTenders);
        List<VendorEquipmentAsset> demoAssets = equipmentAssetRepository.findByDemoTrue();
        equipmentAssetRepository.deleteAll(demoAssets);
        seedDemoScenarioInternal();
    }

    private void seedDemoScenarioInternal() {
        User admin = userRepository.findByEmail("admin@infrapulse.gov.in").orElse(null);
        User pm = userRepository.findByEmail("pm@infrapulse.gov.in").orElse(admin);
        User finance = userRepository.findByEmail("finance@infrapulse.gov.in").orElse(admin);
        if (admin == null) {
            log.warn("Admin user not found; skipping SmartBid demo seeding.");
            return;
        }

        // Ensure primary demo Vendor (VND-1001) also has verified excavators ready for live bid tests
        vendorRepository.findByVendorCode("VND-1001").ifPresent(v1 -> {
            if (equipmentAssetRepository.findByVendorId(v1.getId()).isEmpty()) {
                createAsset(v1, "EQ-V1001-EX01", "CAT 320D Hydraulic Excavator [DEMO]", "EXCAVATOR", EquipmentOwnershipType.OWNED, true, EquipmentAvailabilityStatus.AVAILABLE, null, true);
                createAsset(v1, "EQ-V1001-EX02", "Komatsu PC210 Excavator [DEMO]", "EXCAVATOR", EquipmentOwnershipType.OWNED, true, EquipmentAvailabilityStatus.AVAILABLE, null, true);
                createAsset(v1, "EQ-V1001-RL01", "Hamm HD120 Vibratory Roller [DEMO]", "ROAD_ROLLER", EquipmentOwnershipType.LEASED, true, EquipmentAvailabilityStatus.AVAILABLE, null, true);
            }
        });

        // Create 3 explicitly labelled [DEMO] SmartBid contractors + demo users
        Vendor apex = ensureDemoContractor("VND-DEMO-APEX", "Apex Infrastructure Solutions [DEMO]", "Arjun Rao", "apex.demo@infrapulse.gov.in", "560001", admin);
        Vendor buildCore = ensureDemoContractor("VND-DEMO-BLD", "BuildCore Engineering [DEMO]", "Vikram Desai", "buildcore.demo@infrapulse.gov.in", "560011", admin);
        Vendor urbanWorks = ensureDemoContractor("VND-DEMO-URB", "UrbanWorks Contractors [DEMO]", "Meera Nair", "urbanworks.demo@infrapulse.gov.in", "560034", admin);

        // Seed verified WorkerTrust pools for demo contractors cleanly
        ensureDemoWorkers(apex, 22, "APEX", admin);
        ensureDemoWorkers(buildCore, 12, "BLDC", admin);
        ensureDemoWorkers(urbanWorks, 20, "URBW", admin);

        // Equipment assets for demo contractors (BuildCore intentionally has an excavator committed to active project PRJ-BLR-202)
        Project blrProject = projectRepository.findByProjectCode("PRJ-BLR-202").orElse(null);
        VendorEquipmentAsset apexEx1 = createAsset(apex, "EQ-DEMO-APX-EX01", "Volvo EC210D Excavator [DEMO]", "EXCAVATOR", EquipmentOwnershipType.OWNED, true, EquipmentAvailabilityStatus.AVAILABLE, null, true);
        VendorEquipmentAsset apexEx2 = createAsset(apex, "EQ-DEMO-APX-EX02", "JCB JS205 Excavator [DEMO]", "EXCAVATOR", EquipmentOwnershipType.OWNED, true, EquipmentAvailabilityStatus.AVAILABLE, null, true);
        VendorEquipmentAsset apexEx3 = createAsset(apex, "EQ-DEMO-APX-EX03", "Hitachi ZX220 Excavator [DEMO]", "EXCAVATOR", EquipmentOwnershipType.LEASED, true, EquipmentAvailabilityStatus.AVAILABLE, null, true);

        VendorEquipmentAsset bldEx1 = createAsset(buildCore, "EQ-DEMO-BLD-EX01", "JCB 215LC Excavator [DEMO]", "EXCAVATOR", EquipmentOwnershipType.OWNED, true, EquipmentAvailabilityStatus.COMMITTED, blrProject, true);
        VendorEquipmentAsset bldEx2 = createAsset(buildCore, "EQ-DEMO-BLD-EX02", "Hyundai R210 Excavator [DEMO]", "EXCAVATOR", EquipmentOwnershipType.LEASED, false, EquipmentAvailabilityStatus.AVAILABLE, null, true);

        VendorEquipmentAsset urbEx1 = createAsset(urbanWorks, "EQ-DEMO-URB-EX01", "L&T Komatsu PC200 [DEMO]", "EXCAVATOR", EquipmentOwnershipType.OWNED, true, EquipmentAvailabilityStatus.AVAILABLE, null, true);
        VendorEquipmentAsset urbEx2 = createAsset(urbanWorks, "EQ-DEMO-URB-EX02", "CAT 323D3 Excavator [DEMO]", "EXCAVATOR", EquipmentOwnershipType.OWNED, true, EquipmentAvailabilityStatus.AVAILABLE, null, true);
        VendorEquipmentAsset urbEx3 = createAsset(urbanWorks, "EQ-DEMO-URB-EX03", "Tata Hitachi Zaxis [DEMO]", "EXCAVATOR", EquipmentOwnershipType.OWNED, true, EquipmentAvailabilityStatus.AVAILABLE, null, true);

        // Tender 1: "Smart Road Infrastructure Development - Zone A [DEMO]" (Interactive Live Bidding + Intelligence + Two-Envelope Demo)
        Instant deadline1 = Instant.now().plus(21, ChronoUnit.DAYS);
        CreateTenderRequest t1Req = new CreateTenderRequest(
            "Smart Road Infrastructure Development — Zone A [DEMO]",
            "Bengaluru Outer Ring Zone A Resurfacing [DEMO]",
            "Explicit demonstration tender evaluating two-envelope bidding, QCBS weighted scoring, WorkerTrust workforce checks, and machinery conflict verification.",
            null,
            "Directorate of Urban Road Infrastructure [DEMO]",
            InfrastructureCategory.ROAD_RESURFACING,
            "MG Road — Trinity Smart Corridor, Zone A",
            "Karnataka",
            "Bengaluru Urban",
            "560001",
            "Zone A Utility & Surface Carriageway",
            new BigDecimal("12.9745000"),
            new BigDecimal("77.6095000"),
            "{\"type\":\"Corridor\",\"zone\":\"Zone-A\",\"lengthKm\":2.4}",
            new BigDecimal("5000000.00"),
            true,
            "INR",
            90,
            Instant.now().minus(1, ChronoUnit.DAYS),
            deadline1,
            Instant.now().plus(22, ChronoUnit.DAYS),
            Instant.now().plus(24, ChronoUnit.DAYS),
            LocalDate.now().plusDays(28),
            LocalDate.now().plusDays(30),
            "2.4 km bituminous resurfacing, sub-base strengthening, curb alignment, and storm drain box restoration.",
            "MoRTH Section 500 BC/DBM specifications with 98% compaction density.",
            "24x7 barricade management, utility trench protection, and zero-disruption peak-hour traffic plan.",
            "ISO 9001:2015 QMS & Automated AI Vision compaction/surface evidence checks.",
            "VG-40 Bitumen Grade & crushed granite graded aggregate.",
            "Geo-fenced Zone A work allocation compatible with InfraPulse DAG prerequisites.",
            "Mandatory WorkerTrust Video KYC & reflective PPE compliance on shift entry.",
            "Low-emission paver + dust suppression water misting.",
            "10% physical core sampling + InfraPulse Field Engineer sign-off.",
            "As-built digital twin handover + defect-free 14-day signoff.",
            "Class-1 Civil Contractor License, Hot-Mix Plant ISO Certificate",
            EvaluationPolicyType.QCBS,
            new BigDecimal("65.00"),
            true,
            List.of(
                new BoqItemRequest(null, "1", "Earth excavation", "EARTHWORK", "Cubic metre", new BigDecimal("500.000"), "MoRTH 301", new BigDecimal("350.00"), true, true, 1),
                new BoqItemRequest(null, "2", "Aggregate supply", "MATERIALS", "Tonnes", new BigDecimal("250.000"), "MoRTH 401", new BigDecimal("1400.00"), true, true, 2),
                new BoqItemRequest(null, "3", "Bituminous surfacing", "PAVEMENT", "Square metre", new BigDecimal("2000.000"), "MoRTH 507", new BigDecimal("1450.00"), true, true, 3),
                new BoqItemRequest(null, "4", "Labour deployment", "MANPOWER", "Person-days", new BigDecimal("600.000"), "Safety & Crew Roster", new BigDecimal("950.00"), true, true, 4),
                new BoqItemRequest(null, "5", "Equipment deployment", "MACHINERY", "Machine-days", new BigDecimal("60.000"), "Heavy Equipment Log", new BigDecimal("7000.00"), true, true, 5)
            ),
            List.of(
                new EligibilityCriterionRequest("Active Contractor Registration", "Must hold active InfraPulse contractor onboarding status.", "REGISTRATION", true, "ACTIVE_VENDOR", "ACTIVE"),
                new EligibilityCriterionRequest("Approved Field Workforce", "Minimum verified WorkerTrust personnel before mobilization.", "WORKFORCE", true, "MIN_APPROVED_WORKERS", "15"),
                new EligibilityCriterionRequest("Minimum Relevant Experience", "Minimum road surfacing experience years.", "EXPERIENCE", true, "MIN_EXPERIENCE_YEARS", "5")
            ),
            List.of(
                new ResourceRequirementRequest("WORKFORCE", "Workers", new BigDecimal("20"), "workers", LocalDate.now().plusDays(30), LocalDate.now().plusDays(120), true, "WorkerTrust approved crew"),
                new ResourceRequirementRequest("ENGINEER", "Site Engineers", new BigDecimal("2"), "engineers", LocalDate.now().plusDays(30), LocalDate.now().plusDays(120), true, "Resident civil engineers"),
                new ResourceRequirementRequest("EQUIPMENT", "Excavator", new BigDecimal("3"), "units", LocalDate.now().plusDays(30), LocalDate.now().plusDays(120), true, "Verified owned or leased excavators")
            ),
            List.of(
                new EvaluationCriterionRequest("Financial Competitiveness", "FINANCIAL_COMPETITIVENESS", new BigDecimal("35.00"), "QCBS_LOWEST_RATIO", new BigDecimal("0.00"), false, "BOQ Quote Envelope 2"),
                new EvaluationCriterionRequest("Resource Adequacy & Availability", "RESOURCE_ADEQUACY", new BigDecimal("25.00"), "RESOURCE_REALITY_CHECK", new BigDecimal("60.00"), true, "WorkerTrust & Machinery Audit"),
                new EvaluationCriterionRequest("Technical Compliance & Methodology", "TECHNICAL_COMPLIANCE", new BigDecimal("20.00"), "PLAN_COMPLETENESS", new BigDecimal("60.00"), true, "Envelope 1 Method Statement"),
                new EvaluationCriterionRequest("Delivery Schedule Realism", "DELIVERY_SCHEDULE", new BigDecimal("10.00"), "DURATION_BAND", new BigDecimal("50.00"), false, "CPM Schedule"),
                new EvaluationCriterionRequest("Experience & Quality Record", "RELEVANT_EXPERIENCE", new BigDecimal("10.00"), "HISTORICAL_VERIFY", new BigDecimal("50.00"), false, "InfraPulse History")
            )
        );
        TenderDetailDto t1 = tenderService.createTender(t1Req, admin);
        tenderService.publishTender(t1.id(), admin);

        // Submit 2 realistic competing demo bids on Zone A Tender (BuildCore cheap-but-shortage/conflict vs UrbanWorks compliant)
        List<BoqItemDto> t1Boqs = t1.boqItems();
        submitDemoBid(
            t1.id(), buildCore.getId(), admin,
            "Vikram Desai", "9845011223",
            "Rapid continuous milling followed by phased DBM paving.",
            "Two shifts compressed schedule.",
            "Basic QA signoff checklist.",
            "Standard cone & vest safety plan.",
            4, 2, 55,
            LocalDate.now().plusDays(30), LocalDate.now().plusDays(85),
            List.of(
                new ResourceCommitmentRequest("WORKFORCE", "Workers", null, null, null, new BigDecimal("12"), "workers", LocalDate.now().plusDays(30), LocalDate.now().plusDays(85), "12 workers currently available"),
                new ResourceCommitmentRequest("ENGINEER", "Site Engineers", null, null, null, new BigDecimal("2"), "engineers", LocalDate.now().plusDays(30), LocalDate.now().plusDays(85), "2 civil engineers"),
                new ResourceCommitmentRequest("EQUIPMENT", "Excavator", bldEx1.getEquipmentCode(), bldEx1.getId(), null, new BigDecimal("1"), "units", LocalDate.now().plusDays(30), LocalDate.now().plusDays(85), "Currently deployed in BLR"),
                new ResourceCommitmentRequest("EQUIPMENT", "Excavator", bldEx2.getEquipmentCode(), bldEx2.getId(), null, new BigDecimal("1"), "units", LocalDate.now().plusDays(30), LocalDate.now().plusDays(85), "Lease doc pending")
            ),
            List.of(
                new BidBoqItemRequest(t1Boqs.get(0).id(), new BigDecimal("180.00"), new BigDecimal("500"), "Reduced rate"),
                new BidBoqItemRequest(t1Boqs.get(1).id(), new BigDecimal("900.00"), new BigDecimal("250"), null),
                new BidBoqItemRequest(t1Boqs.get(2).id(), new BigDecimal("650.00"), new BigDecimal("2000"), null),
                new BidBoqItemRequest(t1Boqs.get(3).id(), new BigDecimal("400.00"), new BigDecimal("600"), null),
                new BidBoqItemRequest(t1Boqs.get(4).id(), new BigDecimal("3500.00"), new BigDecimal("60"), null)
            ),
            BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO
        );

        submitDemoBid(
            t1.id(), urbanWorks.getId(), admin,
            "Meera Nair", "9880022334",
            "Full MoRTH 507 two-stage tack coat, binder milling, and night-window hot-mix resurfacing with digital laser thickness verification.",
            "Five structured zones sequenced with InfraPulse DAG utility clearance.",
            "NABL third-party lab testing + full photo evidence tagging.",
            "Full barricading, 100% WorkerTrust Video KYC & reflective PPE.",
            8, 6, 90,
            LocalDate.now().plusDays(30), LocalDate.now().plusDays(120),
            List.of(
                new ResourceCommitmentRequest("WORKFORCE", "Workers", null, null, null, new BigDecimal("20"), "workers", LocalDate.now().plusDays(30), LocalDate.now().plusDays(120), "20 WorkerTrust approved workers"),
                new ResourceCommitmentRequest("ENGINEER", "Site Engineers", null, null, null, new BigDecimal("2"), "engineers", LocalDate.now().plusDays(30), LocalDate.now().plusDays(120), "2 resident engineers"),
                new ResourceCommitmentRequest("EQUIPMENT", "Excavator", urbEx1.getEquipmentCode(), urbEx1.getId(), null, new BigDecimal("1"), "units", LocalDate.now().plusDays(30), LocalDate.now().plusDays(120), "Owned verified"),
                new ResourceCommitmentRequest("EQUIPMENT", "Excavator", urbEx2.getEquipmentCode(), urbEx2.getId(), null, new BigDecimal("1"), "units", LocalDate.now().plusDays(30), LocalDate.now().plusDays(120), "Owned verified"),
                new ResourceCommitmentRequest("EQUIPMENT", "Excavator", urbEx3.getEquipmentCode(), urbEx3.getId(), null, new BigDecimal("1"), "units", LocalDate.now().plusDays(30), LocalDate.now().plusDays(120), "Owned verified")
            ),
            List.of(
                new BidBoqItemRequest(t1Boqs.get(0).id(), new BigDecimal("340.00"), new BigDecimal("500"), null),
                new BidBoqItemRequest(t1Boqs.get(1).id(), new BigDecimal("1350.00"), new BigDecimal("250"), null),
                new BidBoqItemRequest(t1Boqs.get(2).id(), new BigDecimal("1380.00"), new BigDecimal("2000"), null),
                new BidBoqItemRequest(t1Boqs.get(3).id(), new BigDecimal("920.00"), new BigDecimal("600"), null),
                new BidBoqItemRequest(t1Boqs.get(4).id(), new BigDecimal("6500.00"), new BigDecimal("60"), null)
            ),
            new BigDecimal("552000.00"), new BigDecimal("3097500.00"), new BigDecimal("390000.00"), new BigDecimal("170000.00")
        );

        // Public clarification Q&A sample
        TenderClarificationDto c = marketplaceService.askClarification(
            t1.id(),
            new ClarificationCreateRequest("3", "TECHNICAL_SPECIFICATION", "Confirm VG-40 bitumen batch test tolerance for Zone A night shifts."),
            urbanWorks.getUser() != null ? urbanWorks.getUser() : admin
        );
        TenderClarificationDto clarDto = marketplaceService.respondToClarification(
            c.id(),
            new ClarificationRespondRequest("Bitumen VG-40 batch penetration variance must remain within +-4 dmm under MoRTH Table 500-17.", "PUBLIC", false, null),
            pm
        );
        log.debug("Seeded public clarification {}", clarDto.id());

        intelligenceService.evaluateAndBuildIntelligence(t1.id(), pm);

        // Tender 2: Awarded & Linked to Execution Promise Tracker [DEMO]
        CreateTenderRequest t2Req = new CreateTenderRequest(
            "Stormwater Drainage Upgrade — South Sector [DEMO]",
            "South Sector Stormwater Vault [DEMO]",
            "Awarded demo tender tracking Bid-to-Execution commitments vs actual site deployment.",
            null,
            "Urban Drainage Board [DEMO]",
            InfrastructureCategory.DRAINAGE_CONSTRUCTION,
            "Jayanagar South Utility Spine",
            "Karnataka",
            "Bengaluru Urban",
            "560041",
            "South Spine Vault",
            new BigDecimal("12.9250000"),
            new BigDecimal("77.5938000"),
            null,
            new BigDecimal("5000000.00"),
            true,
            "INR",
            90,
            Instant.now().minus(15, ChronoUnit.DAYS),
            Instant.now().plus(5, ChronoUnit.DAYS),
            null, null, LocalDate.now().minusDays(10), LocalDate.now().minusDays(12),
            "Precast box culvert replacement and rainwater harvesting sumps.",
            "IS 456 M30 RCC precast standards.", null, null, null, null, null, null, null, null, null,
            EvaluationPolicyType.QCBS,
            new BigDecimal("60.00"),
            true,
            List.of(
                new BoqItemRequest(null, "1", "Precast Box Culvert Installation", "DRAINAGE", "Metre", new BigDecimal("400.000"), "IS 456", new BigDecimal("9500.00"), true, true, 1)
            ),
            List.of(),
            List.of(
                new ResourceRequirementRequest("WORKFORCE", "Workers", new BigDecimal("20"), "workers", LocalDate.now().minusDays(10), LocalDate.now().plusDays(80), true, "Core crew"),
                new ResourceRequirementRequest("EQUIPMENT", "Excavator", new BigDecimal("3"), "units", LocalDate.now().minusDays(10), LocalDate.now().plusDays(80), true, "3 excavators")
            ),
            List.of(
                new EvaluationCriterionRequest("Financial Competitiveness", "FINANCIAL_COMPETITIVENESS", new BigDecimal("40.00"), "QCBS_LOWEST_RATIO", BigDecimal.ZERO, false, "BOQ"),
                new EvaluationCriterionRequest("Resource Adequacy", "RESOURCE_ADEQUACY", new BigDecimal("60.00"), "RESOURCE_REALITY_CHECK", new BigDecimal("60.00"), true, "WorkerTrust")
            )
        );
        TenderDetailDto t2 = tenderService.createTender(t2Req, admin);
        tenderService.publishTender(t2.id(), admin);
        ContractorBidDto apexBid = submitDemoBid(
            t2.id(), apex.getId(), admin,
            "Arjun Rao", "9900011223",
            "Modular precast trench shoring with dewatering pumps and laser gradient alignment.",
            "Phased 90-day 5-milestone execution.",
            "Automated slump & cube crushing records.",
            "Full trench box shoring & WorkerTrust KYC gate.",
            10, 8, 90,
            LocalDate.now().minusDays(10), LocalDate.now().plusDays(80),
            List.of(
                new ResourceCommitmentRequest("WORKFORCE", "Workers", null, null, null, new BigDecimal("20"), "workers", LocalDate.now().minusDays(10), LocalDate.now().plusDays(80), "22 WorkerTrust workers available"),
                new ResourceCommitmentRequest("ENGINEER", "Site Engineers", null, null, null, new BigDecimal("2"), "engineers", LocalDate.now().minusDays(10), LocalDate.now().plusDays(80), "2 resident engineers"),
                new ResourceCommitmentRequest("EQUIPMENT", "Excavator", apexEx1.getEquipmentCode(), apexEx1.getId(), null, new BigDecimal("1"), "units", LocalDate.now().minusDays(10), LocalDate.now().plusDays(80), "Owned verified"),
                new ResourceCommitmentRequest("EQUIPMENT", "Excavator", apexEx2.getEquipmentCode(), apexEx2.getId(), null, new BigDecimal("1"), "units", LocalDate.now().minusDays(10), LocalDate.now().plusDays(80), "Owned verified"),
                new ResourceCommitmentRequest("EQUIPMENT", "Excavator", apexEx3.getEquipmentCode(), apexEx3.getId(), null, new BigDecimal("1"), "units", LocalDate.now().minusDays(10), LocalDate.now().plusDays(80), "Leased verified")
            ),
            List.of(
                new BidBoqItemRequest(t2.boqItems().get(0).id(), new BigDecimal("10000.00"), new BigDecimal("400"), "Precast culvert turnkey rate")
            ),
            new BigDecimal("1200000.00"), new BigDecimal("2000000.00"), new BigDecimal("500000.00"), new BigDecimal("300000.00")
        );

        evaluationAwardService.recordTechnicalEvaluation(apexBid.id(), new TechnicalEvaluationRequest(
            EvaluationDecision.QUALIFIED, "All technical, safety, and resource thresholds satisfied.", false, null, List.of()
        ), pm);
        evaluationAwardService.openFinancialEnvelope(t2.id(), new FinancialOpeningRequest("Demo tender opening completed cleanly."), finance);
        evaluationAwardService.recordFinancialEvaluation(apexBid.id(), new FinancialEvaluationRequest(
            EvaluationDecision.SHORTLISTED, "Financial proposal matches estimate and BOQ arithmetic.", null, null
        ), finance);
        TenderAwardDto award2 = evaluationAwardService.recommendAward(t2.id(), new AwardRecommendationRequest(
            apexBid.id(), "Compliant technical proposal, verified 20+ workers and 3 excavators."
        ), pm);
        TenderAwardDto finalAward = evaluationAwardService.finalizeAwardDecision(t2.id(), new FinalAwardDecisionRequest(
            apexBid.id(), AwardDecisionStatus.APPROVED, "Approved by Procurement Authority for South Sector Stormwater demo tracking.", null
        ), admin);

        executionTrackerService.recordDeviation(
            finalAward.linkedProjectId(),
            new RecordExecutionDeviationRequest(
                DeviationType.WORKER_SHORTAGE,
                "20 approved workers",
                "14 workers deployed on site",
                DeviationSeverity.HIGH,
                "WorkerTrust Gate Telemetry vs Baseline " + finalAward.awardNumber(),
                "Actual verified WorkerTrust headcount on South Sector site (14) trails contracted baseline commitment (20) by 30%."
            ),
            pm
        );

        log.info("SmartBid Demo Scenario seeded: Zone A ({}) + Awarded Baseline ({})", t1.tenderNumber(), finalAward.awardNumber());
    }

    private ContractorBidDto submitDemoBid(
        String tenderId,
        String contractorId,
        User adminActor,
        String repName,
        String repPhone,
        String methodology,
        String executionPlan,
        String qualityPlan,
        String safetyPlan,
        int expYears,
        int simProjects,
        int durationDays,
        LocalDate startDate,
        LocalDate endDate,
        List<ResourceCommitmentRequest> resources,
        List<BidBoqItemRequest> boqItems,
        BigDecimal labourCost,
        BigDecimal materialCost,
        BigDecimal equipCost,
        BigDecimal transportCost
    ) {
        ContractorBidDto draft = bidService.saveOrCreateDraft(tenderId, new BidDraftRequest(
            contractorId,
            new TechnicalProposalRequest(
                repName, repPhone, methodology,
                "Zone excavation -> sub-base -> surfacing -> QA handover",
                executionPlan, qualityPlan, safetyPlan, "Dust suppression & debris recycling plan",
                expYears, simProjects, simProjects + " completed municipal road works [DEMO]",
                "ISO 9001 & Safety Compliance",
                durationDays, startDate, endDate,
                "[{\"name\":\"Mobilization\",\"day\":10},{\"name\":\"Sub-base\",\"day\":40},{\"name\":\"Surfacing\",\"day\":75},{\"name\":\"QA Signoff\",\"day\":" + durationDays + "}]",
                "[{\"phase\":\"Mobilization\",\"days\":15},{\"phase\":\"Execution\",\"days\":" + Math.max(10, durationDays - 15) + "}]"
            ),
            resources,
            new FinancialProposalRequest(
                labourCost, materialCost, equipCost, transportCost,
                BigDecimal.ZERO, BigDecimal.ZERO, new BigDecimal("18.00"),
                "INR", "Submitted per SmartBid demonstration terms [DEMO]", boqItems
            ),
            true
        ), adminActor);
        return bidService.submitBid(draft.id(), new SubmitBidRequest(true, 1), adminActor);
    }

    private Vendor ensureDemoContractor(String vendorCode, String companyName, String contact, String email, String pincode, User admin) {
        return vendorRepository.findByVendorCode(vendorCode).orElseGet(() -> {
            User demoUser = userRepository.findByEmail(email).orElseGet(() -> {
                User u = new User();
                u.setFullName(companyName);
                u.setEmail(email);
                u.setPasswordHash(passwordEncoder.encode("Password123!"));
                u.setRole(UserRole.VENDOR);
                u.setStatus(UserStatus.ACTIVE);
                u.setEmailVerified(true);
                return userRepository.save(u);
            });
            Vendor v = new Vendor(
                UUID.randomUUID().toString(),
                vendorCode,
                companyName,
                contact,
                email,
                "+91 98450 00100",
                null,
                "SmartBid Demo Industrial Campus, Bengaluru",
                "Bengaluru",
                "Bengaluru Urban",
                "Karnataka",
                pincode,
                "29DEMO1234A1Z5",
                "CIN-DEMO-" + vendorCode,
                VendorStatus.ACTIVE,
                Set.of(ServiceCategory.ROAD_RESURFACING, ServiceCategory.TRENCHING, ServiceCategory.UNDERGROUND_CABLE_INSTALLATION),
                demoUser,
                admin
            );
            return vendorRepository.save(v);
        });
    }

    private void ensureDemoWorkers(Vendor vendor, int count, String tag, User admin) {
        long existing = workerVendorAssociationRepository.findByVendorId(vendor.getId()).size();
        for (int i = (int) existing + 1; i <= count; i++) {
            long seq = workerRepository.getNextWorkerSequence();
            Worker w = new Worker();
            w.setWorkerCode(String.format("INF-WRK-2026-%06d", seq));
            w.setFullName(tag + " Site Operative #" + i + " [DEMO]");
            w.setMobileNumber("9900" + String.format("%06d", seq % 1000000));
            w.setJobRole(i <= 2 ? "SITE_SUPERVISOR" : "ROAD_CREW");
            w.setCurrentStatus(WorkerStatus.APPROVED);
            w.setCreatedBy(admin);
            Worker savedWorker = workerRepository.save(w);

            WorkerVendorAssociation assoc = new WorkerVendorAssociation(savedWorker, vendor, LocalDate.now());
            assoc.setAssociationStatus("ACTIVE");
            workerVendorAssociationRepository.save(assoc);
        }
    }

    private VendorEquipmentAsset createAsset(
        Vendor vendor, String code, String name, String category,
        EquipmentOwnershipType ownershipType, boolean verified,
        EquipmentAvailabilityStatus availabilityStatus, Project currentProject, boolean isDemo
    ) {
        return equipmentAssetRepository.findByEquipmentCode(code).orElseGet(() -> {
            VendorEquipmentAsset eq = new VendorEquipmentAsset();
            eq.setVendor(vendor);
            eq.setEquipmentCode(code);
            eq.setEquipmentName(name);
            eq.setEquipmentCategory(category);
            eq.setRegistrationOrSerial("REG-" + code);
            eq.setOwnershipType(ownershipType);
            eq.setOwnershipVerified(verified);
            eq.setVerificationDocumentRef(verified ? "VERIFIED-RC-" + code : "UNVERIFIED");
            eq.setAvailabilityStatus(availabilityStatus);
            eq.setCurrentProject(currentProject);
            if (currentProject != null) {
                eq.setCommittedFrom(LocalDate.now().minusDays(15));
                eq.setCommittedUntil(LocalDate.now().plusDays(95));
            }
            eq.setDemo(isDemo);
            return equipmentAssetRepository.save(eq);
        });
    }
}
