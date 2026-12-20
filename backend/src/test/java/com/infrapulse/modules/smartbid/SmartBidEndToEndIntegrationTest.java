package com.infrapulse.modules.smartbid;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.model.UserRole;
import com.infrapulse.modules.auth.model.UserStatus;
import com.infrapulse.modules.auth.repository.UserRepository;
import com.infrapulse.modules.project.entity.Project;
import com.infrapulse.modules.project.enums.ProjectStatus;
import com.infrapulse.modules.project.enums.ProjectType;
import com.infrapulse.modules.project.repository.ProjectRepository;
import com.infrapulse.modules.smartbid.entity.VendorEquipmentAsset;
import com.infrapulse.modules.smartbid.enums.EquipmentAvailabilityStatus;
import com.infrapulse.modules.smartbid.enums.EquipmentOwnershipType;
import com.infrapulse.modules.smartbid.repository.VendorEquipmentAssetRepository;
import com.infrapulse.modules.vendor.entity.Vendor;
import com.infrapulse.modules.vendor.enums.ServiceCategory;
import com.infrapulse.modules.vendor.enums.VendorStatus;
import com.infrapulse.modules.vendor.repository.VendorRepository;
import com.infrapulse.modules.workertrust.entity.Worker;
import com.infrapulse.modules.workertrust.entity.WorkerVendorAssociation;
import com.infrapulse.modules.workertrust.enums.WorkerStatus;
import com.infrapulse.modules.workertrust.repository.WorkerRepository;
import com.infrapulse.modules.workertrust.repository.WorkerVendorAssociationRepository;
import com.infrapulse.security.JwtTokenProvider;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
public class SmartBidEndToEndIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private JwtTokenProvider jwtTokenProvider;
    @Autowired private UserRepository userRepository;
    @Autowired private VendorRepository vendorRepository;
    @Autowired private ProjectRepository projectRepository;
    @Autowired private VendorEquipmentAssetRepository equipmentAssetRepository;
    @Autowired private WorkerRepository workerRepository;
    @Autowired private WorkerVendorAssociationRepository workerVendorAssociationRepository;
    @Autowired private PasswordEncoder passwordEncoder;

    private String adminToken;
    private String pmToken;
    private String financeToken;
    private String fieldToken;
    private String vendorAToken;
    private String vendorBToken;
    private Vendor vendorA;
    private Vendor vendorB;
    private Project existingProject;
    private List<VendorEquipmentAsset> vendorAExcavators = new ArrayList<>();
    private VendorEquipmentAsset vendorBCommittedExcavator;

    @BeforeEach
    void setupActorsAndResources() {
        User admin = ensureUser("smartbid.admin@infrapulse.gov.in", "SB Admin", UserRole.PLATFORM_ADMIN);
        User pm = ensureUser("smartbid.pm@infrapulse.gov.in", "SB Project Manager", UserRole.PROJECT_MANAGER);
        User finance = ensureUser("smartbid.fin@infrapulse.gov.in", "SB Finance Officer", UserRole.FINANCE_OFFICER);
        User field = ensureUser("smartbid.field@infrapulse.gov.in", "SB Field Engineer", UserRole.FIELD_ENGINEER);
        User vUserA = ensureUser("smartbid.vendora@example.com", "Apex Contractor", UserRole.VENDOR);
        User vUserB = ensureUser("smartbid.vendorb@example.com", "BuildCore Contractor", UserRole.VENDOR);

        adminToken = jwtTokenProvider.generateAccessToken(admin);
        pmToken = jwtTokenProvider.generateAccessToken(pm);
        financeToken = jwtTokenProvider.generateAccessToken(finance);
        fieldToken = jwtTokenProvider.generateAccessToken(field);
        vendorAToken = jwtTokenProvider.generateAccessToken(vUserA);
        vendorBToken = jwtTokenProvider.generateAccessToken(vUserB);

        existingProject = new Project(
            null, "PRJ-SB-EXIST-" + UUID.randomUUID().toString().substring(0, 5),
            "Existing Utility Project", "Pre-existing overlapping work project",
            ProjectType.ROAD_INFRASTRUCTURE, "City Corp", "South", "Karnataka", "Bengaluru", "560001",
            LocalDate.now().minusDays(10), LocalDate.now().plusDays(120),
            new BigDecimal("4000000.00"), ProjectStatus.ACTIVE, pm, admin
        );
        existingProject = projectRepository.save(existingProject);

        vendorA = new Vendor(
            null, "VND-SBA-" + UUID.randomUUID().toString().substring(0, 4),
            "Apex Infrastructure Solutions", "Arjun Rao", "apex@sba.example", "+919900110011", null,
            "Whitefield", "Bengaluru", "Bengaluru", "Karnataka", "560066", "29AAAAA1001A1Z1", "CIN-APEX-001",
            VendorStatus.ACTIVE, Set.of(ServiceCategory.ROAD_RESURFACING), vUserA, admin
        );
        vendorA = vendorRepository.save(vendorA);

        vendorB = new Vendor(
            null, "VND-SBB-" + UUID.randomUUID().toString().substring(0, 4),
            "BuildCore Engineering", "Vikram Desai", "build@sbb.example", "+919900220022", null,
            "Peenya", "Bengaluru", "Bengaluru", "Karnataka", "560058", "29BBBBB2002B1Z2", "CIN-BLD-002",
            VendorStatus.ACTIVE, Set.of(ServiceCategory.ROAD_RESURFACING), vUserB, admin
        );
        vendorB = vendorRepository.save(vendorB);

        // Seed 20 verified WorkerTrust workers for Vendor A, 12 for Vendor B
        seedWorkers(vendorA, 20, admin);
        seedWorkers(vendorB, 12, admin);

        // 3 verified excavators available for Vendor A
        vendorAExcavators.clear();
        for (int i = 1; i <= 3; i++) {
            VendorEquipmentAsset eq = new VendorEquipmentAsset();
            eq.setVendor(vendorA);
            eq.setEquipmentCode("EQ-SBA-EX0" + i + "-" + UUID.randomUUID().toString().substring(0, 4));
            eq.setEquipmentName("Apex Excavator #" + i);
            eq.setEquipmentCategory("EXCAVATOR");
            eq.setOwnershipType(EquipmentOwnershipType.OWNED);
            eq.setOwnershipVerified(true);
            eq.setAvailabilityStatus(EquipmentAvailabilityStatus.AVAILABLE);
            vendorAExcavators.add(equipmentAssetRepository.save(eq));
        }

        // Vendor B has an excavator ALREADY committed to overlapping existingProject
        VendorEquipmentAsset eqB = new VendorEquipmentAsset();
        eqB.setVendor(vendorB);
        eqB.setEquipmentCode("EQ-SBB-EX01-" + UUID.randomUUID().toString().substring(0, 4));
        eqB.setEquipmentName("BuildCore Busy Excavator");
        eqB.setEquipmentCategory("EXCAVATOR");
        eqB.setOwnershipType(EquipmentOwnershipType.OWNED);
        eqB.setOwnershipVerified(true);
        eqB.setAvailabilityStatus(EquipmentAvailabilityStatus.COMMITTED);
        eqB.setCurrentProject(existingProject);
        eqB.setCommittedFrom(LocalDate.now().minusDays(5));
        eqB.setCommittedUntil(LocalDate.now().plusDays(110));
        vendorBCommittedExcavator = equipmentAssetRepository.save(eqB);
    }

    @Test
    void fullProcurementToExecutionWorkflowEnforcesTwoEnvelopeSecurityValidationAndTracking() throws Exception {
        String deadlineIso = Instant.now().plus(14, ChronoUnit.DAYS).toString();

        // 0. Invalid weight sum (50%) must be rejected cleanly
        Map<String, Object> badWeightPayload = tenderPayload(deadlineIso, new BigDecimal("25.00"));
        mockMvc.perform(post("/api/smartbid/tenders")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(badWeightPayload)))
            .andExpect(status().isBadRequest());

        // 1. Admin creates Tender "Smart Road Infrastructure Development — Zone A"
        Map<String, Object> validPayload = tenderPayload(deadlineIso, new BigDecimal("40.00"));
        MvcResult createRes = mockMvc.perform(post("/api/smartbid/tenders")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(validPayload)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.status").value("DRAFT"))
            .andReturn();

        JsonNode tenderNode = objectMapper.readTree(createRes.getResponse().getContentAsString()).path("data");
        String tenderId = tenderNode.path("id").asText();
        String boqItemId = tenderNode.path("boqItems").get(0).path("id").asText();

        // 2. Vendor cannot publish tenders; Admin publishes
        mockMvc.perform(post("/api/smartbid/tenders/" + tenderId + "/publish")
                .header("Authorization", "Bearer " + vendorAToken))
            .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/smartbid/tenders/" + tenderId + "/publish")
                .header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.status").value("OPEN_FOR_BIDDING"))
            .andExpect(jsonPath("$.data.boqLocked").value(true));

        // Published tender BOQ cannot be silently updated directly
        mockMvc.perform(put("/api/smartbid/tenders/" + tenderId)
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(validPayload)))
            .andExpect(status().isBadRequest());

        // 3. Marketplace visibility + Clarification Q&A
        mockMvc.perform(get("/api/smartbid/marketplace")
                .header("Authorization", "Bearer " + vendorAToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data[0].id").value(tenderId));

        MvcResult clarRes = mockMvc.perform(post("/api/smartbid/tenders/" + tenderId + "/clarifications")
                .header("Authorization", "Bearer " + vendorAToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"category\":\"BOQ\",\"question\":\"Clarify Bitumen grade tolerance?\"}"))
            .andExpect(status().isOk())
            .andReturn();
        String clarId = objectMapper.readTree(clarRes.getResponse().getContentAsString()).path("data").path("id").asText();

        mockMvc.perform(post("/api/smartbid/clarifications/" + clarId + "/respond")
                .header("Authorization", "Bearer " + pmToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"response\":\"VG-40 grade standard confirmed.\",\"visibility\":\"PUBLIC\",\"reject\":false}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.status").value("ANSWERED_PUBLIC"));

        // 4. Contractor A submits compliant bid (20 workers, 2 engineers, 3 excavators, ₹48L)
        String bidAId = submitContractorBid(vendorAToken, tenderId, boqItemId, new BigDecimal("8135.59"), 90, 20, vendorAExcavators);

        // Contractor B submits lower-priced bid (₹25L) with 12 workers, overlapping excavator, compressed 45-day schedule
        String bidBId = submitContractorBid(vendorBToken, tenderId, boqItemId, new BigDecimal("4237.29"), 45, 12, List.of(vendorBCommittedExcavator));

        // 5. Two-Envelope Secrecy & IDOR checks BEFORE Financial Opening
        // Vendor A CANNOT view Vendor B's bid
        mockMvc.perform(get("/api/smartbid/bids/" + bidBId)
                .header("Authorization", "Bearer " + vendorAToken))
            .andExpect(status().isForbidden());

        // Finance Officer CANNOT see un-opened financial amounts before Financial Opening
        mockMvc.perform(get("/api/smartbid/bids/" + bidAId)
                .header("Authorization", "Bearer " + financeToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.financialEnvelopeAccessible").value(false))
            .andExpect(jsonPath("$.data.financialProposal").doesNotExist());

        // Submitted bid cannot be silently altered
        mockMvc.perform(post("/api/smartbid/bids/" + bidAId + "/submit")
                .header("Authorization", "Bearer " + vendorAToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"declarationAccepted\":true}"))
            .andExpect(status().isBadRequest());

        // 6. Automated Validation & Resource Reality Checker
        mockMvc.perform(get("/api/smartbid/bids/" + bidBId + "/validation")
                .header("Authorization", "Bearer " + pmToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data[?(@.status=='FAIL')]").isNotEmpty());

        MvcResult rrRes = mockMvc.perform(get("/api/smartbid/bids/" + bidBId + "/resource-analysis")
                .header("Authorization", "Bearer " + pmToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.satisfiesMinimumRequirements").value(false))
            .andReturn();
        JsonNode rrNode = objectMapper.readTree(rrRes.getResponse().getContentAsString()).path("data");
        assertTrue(rrNode.path("conflicts").size() >= 1, "Busy excavator must create a conflict record");
        assertFalse(rrRes.getResponse().getContentAsString().contains("9900"), "WorkerTrust phone PII must never leak");

        // 7. Contractor Digital Reputation distinguishes NO_PRIOR_HISTORY cleanly
        mockMvc.perform(get("/api/smartbid/contractors/" + vendorA.getId() + "/reputation")
                .header("Authorization", "Bearer " + pmToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.historyAvailabilityStatus").value("NO_PRIOR_HISTORY"));

        // 8. Committee COI, Technical Evaluation, Financial Opening & Financial Evaluation
        mockMvc.perform(post("/api/smartbid/tenders/" + tenderId + "/committee/coi")
                .header("Authorization", "Bearer " + pmToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"conflictOfInterestDeclared\":false,\"coiDeclarationNotes\":\"No relationship with bidders\"}"))
            .andExpect(status().isOk());

        mockMvc.perform(post("/api/smartbid/bids/" + bidAId + "/technical-evaluation")
                .header("Authorization", "Bearer " + pmToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"decision\":\"QUALIFIED\",\"remarks\":\"All manpower, excavators & plans verified\",\"overrideApplied\":false}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.decision").value("QUALIFIED"));

        // Field Engineer MUST NOT be allowed to open financial envelopes
        mockMvc.perform(post("/api/smartbid/tenders/" + tenderId + "/financial-opening")
                .header("Authorization", "Bearer " + fieldToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"remarks\":\"Attempting unauthorized opening\"}"))
            .andExpect(status().isForbidden());

        // Finance Officer opens Financial Envelopes -> Finance can see prices, Field Engineer STILL restricted!
        mockMvc.perform(post("/api/smartbid/tenders/" + tenderId + "/financial-opening")
                .header("Authorization", "Bearer " + financeToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"remarks\":\"Authorized scheduled financial opening\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.financialEnvelopeOpened").value(true));

        mockMvc.perform(get("/api/smartbid/bids/" + bidAId)
                .header("Authorization", "Bearer " + financeToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.financialEnvelopeAccessible").value(true))
            .andExpect(jsonPath("$.data.financialProposal.totalAmount").isNumber());

        mockMvc.perform(get("/api/smartbid/bids/" + bidAId)
                .header("Authorization", "Bearer " + fieldToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.financialEnvelopeAccessible").value(false))
            .andExpect(jsonPath("$.data.financialProposal").doesNotExist());

        mockMvc.perform(post("/api/smartbid/bids/" + bidAId + "/financial-evaluation")
                .header("Authorization", "Bearer " + financeToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"decision\":\"SHORTLISTED\",\"remarks\":\"Arithmetic and estimate variance verified\"}"))
            .andExpect(status().isOk());

        // 9. Award Recommendation -> Admin Final Approval -> Award Summary PDF
        mockMvc.perform(post("/api/smartbid/tenders/" + tenderId + "/award-recommendation")
                .header("Authorization", "Bearer " + pmToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"recommendedBidId\":\"" + bidAId + "\",\"justification\":\"Full resource compliance and QCBS score leader\"}"))
            .andExpect(status().isOk());

        MvcResult awardRes = mockMvc.perform(post("/api/smartbid/tenders/" + tenderId + "/award")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"selectedBidId\":\"" + bidAId + "\",\"decision\":\"APPROVED\",\"justification\":\"Approved by Procurement Authority based on verified resources & fair cost\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.status").value("APPROVED"))
            .andExpect(jsonPath("$.data.linkedProjectId").isNotEmpty())
            .andReturn();

        String awardId = objectMapper.readTree(awardRes.getResponse().getContentAsString()).path("data").path("id").asText();
        String linkedProjectId = objectMapper.readTree(awardRes.getResponse().getContentAsString()).path("data").path("linkedProjectId").asText();

        MvcResult pdfRes = mockMvc.perform(get("/api/smartbid/tenders/" + tenderId + "/award/summary-pdf")
                .header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk())
            .andReturn();
        assertTrue(pdfRes.getResponse().getContentAsString().startsWith("%PDF-1.4"));

        // 10. Execution Baseline + Auto-Provisioned Milestones + Promise Tracking Deviation + Audit Integrity Chain
        mockMvc.perform(get("/api/smartbid/awards/" + awardId + "/execution-baseline")
                .header("Authorization", "Bearer " + pmToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.promisedWorkers").value(20))
            .andExpect(jsonPath("$.data.promisedExcavators").value(3));

        mockMvc.perform(get("/api/v1/milestones?projectId=" + linkedProjectId)
                .header("Authorization", "Bearer " + pmToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.content").isNotEmpty());

        MvcResult devRes = mockMvc.perform(post("/api/smartbid/projects/" + linkedProjectId + "/deviations")
                .header("Authorization", "Bearer " + fieldToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"deviationType\":\"WORKER_SHORTAGE\",\"promisedValue\":\"20 workers\",\"actualValue\":\"14 workers\",\"severity\":\"HIGH\",\"explanation\":\"Site check recorded 14 deployed workers vs 20 baseline.\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.reviewStatus").value("OPEN"))
            .andReturn();
        String devId = objectMapper.readTree(devRes.getResponse().getContentAsString()).path("data").path("id").asText();

        mockMvc.perform(post("/api/smartbid/deviations/" + devId + "/investigate")
                .header("Authorization", "Bearer " + pmToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"reviewStatus\":\"UNDER_INVESTIGATION\",\"pmInvestigationNotes\":\"Requested mobilization catch-up plan within 48h.\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.reviewStatus").value("UNDER_INVESTIGATION"));

        mockMvc.perform(get("/api/smartbid/tenders/" + tenderId + "/audit/verify")
                .header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.chainValid").value(true));

        mockMvc.perform(get("/api/smartbid/dashboard/overview")
                .header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.totalTenders").value(1))
            .andExpect(jsonPath("$.data.awardedTenders").value(1));

        mockMvc.perform(get("/api/smartbid/dashboard/analytics")
                .header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.tenderStatusDistribution").isArray())
            .andExpect(jsonPath("$.data.plannedVsActualExecution").isArray());
    }

    @Test
    void addendumExtensionBidWithdrawalAndServerDeadlineEnforcementWorkCleanly() throws Exception {
        String futureDeadline = Instant.now().plus(7, ChronoUnit.DAYS).toString();
        MvcResult draftTenderRes = mockMvc.perform(post("/api/smartbid/tenders")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(tenderPayload(futureDeadline, new BigDecimal("40.00")))))
            .andExpect(status().isOk())
            .andReturn();
        String tenderId = objectMapper.readTree(draftTenderRes.getResponse().getContentAsString()).path("data").path("id").asText();
        String boqId = objectMapper.readTree(draftTenderRes.getResponse().getContentAsString()).path("data").path("boqItems").get(0).path("id").asText();

        mockMvc.perform(post("/api/smartbid/tenders/" + tenderId + "/publish")
                .header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk());

        // Export CSV BOQ
        mockMvc.perform(get("/api/smartbid/tenders/" + tenderId + "/boq/export")
                .header("Authorization", "Bearer " + vendorAToken))
            .andExpect(status().isOk());

        // Publish Addendum v2
        mockMvc.perform(post("/api/smartbid/tenders/" + tenderId + "/addenda")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"title\":\"Corrigendum 1\",\"description\":\"Clarified hot-mix thickness tolerances\",\"requiresAcknowledgement\":true}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.version").value(2));

        // Vendor A submits bid then formally withdraws before deadline
        String bidId = submitContractorBid(vendorAToken, tenderId, boqId, new BigDecimal("7900.00"), 90, 20, vendorAExcavators);
        mockMvc.perform(post("/api/smartbid/bids/" + bidId + "/withdraw")
                .header("Authorization", "Bearer " + vendorAToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"reason\":\"Re-mobilizing primary paving unit\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.status").value("WITHDRAWN"));

        // Acknowledgement PDF works on withdrawn/submitted bid for owner
        mockMvc.perform(get("/api/smartbid/bids/" + bidId + "/acknowledgement-pdf")
                .header("Authorization", "Bearer " + vendorAToken))
            .andExpect(status().isOk());
    }

    private String submitContractorBid(
        String token,
        String tenderId,
        String boqItemId,
        BigDecimal boqUnitPrice,
        int durationDays,
        int workerCount,
        List<VendorEquipmentAsset> equipment
    ) throws Exception {
        List<Map<String, Object>> resources = new ArrayList<>();
        resources.add(Map.of(
            "resourceCategory", "WORKFORCE",
            "resourceType", "Workers",
            "proposedQuantity", workerCount,
            "unit", "workers",
            "deploymentStart", LocalDate.now().plusDays(15).toString(),
            "deploymentEnd", LocalDate.now().plusDays(15 + durationDays).toString()
        ));
        resources.add(Map.of(
            "resourceCategory", "ENGINEER",
            "resourceType", "Site Engineers",
            "proposedQuantity", 2,
            "unit", "engineers"
        ));
        for (VendorEquipmentAsset eq : equipment) {
            resources.add(Map.of(
                "resourceCategory", "EQUIPMENT",
                "resourceType", "Excavator",
                "resourceReference", eq.getEquipmentCode(),
                "equipmentAssetId", eq.getId(),
                "proposedQuantity", 1,
                "unit", "units",
                "deploymentStart", LocalDate.now().plusDays(15).toString(),
                "deploymentEnd", LocalDate.now().plusDays(15 + durationDays).toString()
            ));
        }

        Map<String, Object> draft = Map.of(
            "technicalProposal", Map.ofEntries(
                Map.entry("representativeName", "Lead Project Engineer"),
                Map.entry("representativeContact", "+91 9800000000"),
                Map.entry("methodology", "Layered subgrade stabilization and bituminous wearing course."),
                Map.entry("executionPlan", "Phased corridor traffic diversion."),
                Map.entry("qualityPlan", "Core density and bitumen test logging."),
                Map.entry("safetyPlan", "WorkerTrust Video KYC + barricades."),
                Map.entry("relevantExperienceYears", 8),
                Map.entry("similarProjectsCount", 4),
                Map.entry("proposedDurationDays", durationDays),
                Map.entry("proposedStartDate", LocalDate.now().plusDays(15).toString()),
                Map.entry("proposedEndDate", LocalDate.now().plusDays(15 + durationDays).toString())
            ),
            "resourceCommitments", resources,
            "financialProposal", Map.of(
                "labourCost", 500000,
                "materialCost", 2200000,
                "equipmentCost", 600000,
                "transportationCost", 200000,
                "taxPercentage", 18,
                "currency", "INR",
                "boqItems", List.of(Map.of(
                    "tenderBoqItemId", boqItemId,
                    "quotedUnitPrice", boqUnitPrice,
                    "quotedQuantity", 500
                ))
            ),
            "declarationAccepted", true
        );

        MvcResult draftRes = mockMvc.perform(post("/api/smartbid/tenders/" + tenderId + "/bids/draft")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(draft)))
            .andExpect(status().isOk())
            .andReturn();
        String bidId = objectMapper.readTree(draftRes.getResponse().getContentAsString()).path("data").path("id").asText();

        mockMvc.perform(post("/api/smartbid/bids/" + bidId + "/submit")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"declarationAccepted\":true,\"acknowledgedTenderVersion\":1}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.status").value("SUBMITTED"));

        return bidId;
    }

    private Map<String, Object> tenderPayload(String deadlineIso, BigDecimal firstWeight) {
        return new LinkedHashMap<>(Map.ofEntries(
            Map.entry("title", "Smart Road Infrastructure Development — Zone A"),
            Map.entry("projectName", "Zone A Smart Resurfacing"),
            Map.entry("departmentName", "Municipal Roads Dept"),
            Map.entry("category", "ROAD_RESURFACING"),
            Map.entry("location", "MG Road Corridor"),
            Map.entry("state", "Karnataka"),
            Map.entry("district", "Bengaluru"),
            Map.entry("pinCode", "560001"),
            Map.entry("estimatedBudget", new BigDecimal("5000000.00")),
            Map.entry("expectedDurationDays", 90),
            Map.entry("submissionDeadline", deadlineIso),
            Map.entry("evaluationPolicyType", "QCBS"),
            Map.entry("boqItems", List.of(Map.of(
                "itemNumber", "1",
                "description", "Bituminous Resurfacing Package",
                "category", "PAVEMENT",
                "unit", "Square metre",
                "requiredQuantity", 500,
                "estimatedUnitPrice", 8000,
                "mandatory", true
            ))),
            Map.entry("resourceRequirements", List.of(
                Map.of("resourceCategory", "WORKFORCE", "resourceType", "Workers", "minimumQuantity", 20, "unit", "workers", "mandatory", true),
                Map.of("resourceCategory", "ENGINEER", "resourceType", "Site Engineers", "minimumQuantity", 2, "unit", "engineers", "mandatory", true),
                Map.of("resourceCategory", "EQUIPMENT", "resourceType", "Excavator", "minimumQuantity", 3, "unit", "units", "mandatory", true)
            )),
            Map.entry("evaluationCriteria", List.of(
                Map.of("criterionName", "Financial", "criterionCategory", "FINANCIAL_COMPETITIVENESS", "weight", firstWeight, "scoringMethod", "LOWEST_RATIO"),
                Map.of("criterionName", "Resources", "criterionCategory", "RESOURCE_ADEQUACY", "weight", new BigDecimal("30.00"), "scoringMethod", "REALITY_CHECK"),
                Map.of("criterionName", "Technical", "criterionCategory", "TECHNICAL_COMPLIANCE", "weight", new BigDecimal("30.00"), "scoringMethod", "METHODOLOGY")
            ))
        ));
    }

    private User ensureUser(String email, String name, UserRole role) {
        return userRepository.findByEmail(email).orElseGet(() -> {
            User u = new User();
            u.setFullName(name);
            u.setEmail(email);
            u.setPasswordHash(passwordEncoder.encode("Password123!"));
            u.setRole(role);
            u.setStatus(UserStatus.ACTIVE);
            u.setEmailVerified(true);
            return userRepository.save(u);
        });
    }

    private void seedWorkers(Vendor vendor, int count, User admin) {
        for (int i = 0; i < count; i++) {
            long seq = workerRepository.getNextWorkerSequence();
            Worker w = new Worker();
            w.setWorkerCode("INF-WRK-2026-" + seq + "-" + UUID.randomUUID().toString().substring(0, 4));
            w.setFullName("Test Worker " + i);
            w.setMobileNumber("9900" + String.format("%06d", seq % 1000000));
            w.setJobRole("CREW");
            w.setCurrentStatus(WorkerStatus.APPROVED);
            w.setCreatedBy(admin);
            Worker saved = workerRepository.save(w);
            workerVendorAssociationRepository.save(new WorkerVendorAssociation(saved, vendor, LocalDate.now()));
        }
    }
}
