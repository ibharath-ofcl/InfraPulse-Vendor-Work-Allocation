package com.infrapulse.modules.workersupport;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.model.UserRole;
import com.infrapulse.modules.auth.model.UserStatus;
import com.infrapulse.modules.auth.repository.UserRepository;
import com.infrapulse.modules.project.entity.Project;
import com.infrapulse.modules.project.repository.ProjectRepository;
import com.infrapulse.modules.vendor.entity.Vendor;
import com.infrapulse.modules.vendor.enums.VendorStatus;
import com.infrapulse.modules.vendor.repository.VendorRepository;
import com.infrapulse.modules.workersupport.entity.EssentialFacility;
import com.infrapulse.modules.workersupport.entity.WorkerWelfareNotification;
import com.infrapulse.modules.workersupport.enums.*;
import com.infrapulse.modules.workersupport.repository.*;
import com.infrapulse.modules.workersupport.security.WorkerSupportTokenProvider;
import com.infrapulse.modules.workersupport.service.OsmSpatialClient;
import com.infrapulse.modules.workertrust.entity.Worker;
import com.infrapulse.modules.workertrust.repository.WorkerRepository;
import com.infrapulse.modules.workzone.entity.WorkZone;
import com.infrapulse.modules.workzone.repository.WorkZoneRepository;
import com.infrapulse.security.JwtTokenProvider;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.client.ExpectedCount.manyTimes;
import static org.springframework.test.web.client.ExpectedCount.once;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.MOCK)
@AutoConfigureMockMvc
@ActiveProfiles("test-seeded")
class WorkerSupportPhase3IntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private OsmSpatialClient osmSpatialClient;
    @Autowired private WorkerSupportTokenProvider workerJwtProvider;
    @Autowired private JwtTokenProvider operatorJwtProvider;
    @Autowired private UserRepository userRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private ProjectRepository projectRepository;
    @Autowired private WorkZoneRepository workZoneRepository;
    @Autowired private VendorRepository vendorRepository;
    @Autowired private WorkerRepository workerRepository;

    @Autowired private EssentialFacilityRepository facilityRepository;
    @Autowired private WorkerSavedFacilityRepository savedFacilityRepository;
    @Autowired private FacilityIssueReportRepository issueReportRepository;
    @Autowired private WorkerWelfareNotificationRepository notificationRepository;
    @Autowired private WorksiteWelfareChecklistRepository checklistRepository;

    private MockRestServiceServer mockExternalServer;

    @BeforeEach
    void setupServer() {
        osmSpatialClient.clearCooldownCacheForTests();
        mockExternalServer = MockRestServiceServer.createServer(osmSpatialClient.getRestTemplate());
    }

    @Test
    void osmOverpassSyncDeduplicatesEnforcesRealRadiusAndLabelsUnverified() throws Exception {
        Worker worker1 = workerRepository.findByWorkerCode("INF-WRK-2026-000001").orElseThrow();
        String workerToken = workerJwtProvider.generateWorkerSupportToken(worker1);

        // Anchor coords matching WZ-600040-001 (13.085000, 80.210100)
        String overpassJson = """
            {
              "elements": [
                {
                  "type": "node",
                  "id": 990011,
                  "lat": 13.086000,
                  "lon": 80.211200,
                  "tags": {
                    "amenity": "restaurant",
                    "name": "Phase3 Test Mess Canteen",
                    "opening_hours": "07:00-21:00",
                    "diet:vegetarian": "yes",
                    "addr:suburb": "Anna Nagar"
                  }
                },
                {
                  "type": "node",
                  "id": 990022,
                  "lat": 13.085500,
                  "lon": 80.210500,
                  "tags": {
                    "amenity": "drinking_water"
                  }
                },
                {
                  "type": "way",
                  "id": 990033,
                  "center": { "lat": 13.155000, "lon": 80.210100 },
                  "tags": {
                    "amenity": "hospital",
                    "name": "Far Outside 7km Hospital",
                    "operator:type": "government"
                  }
                }
              ]
            }
            """;

        mockExternalServer.expect(manyTimes(), requestTo("https://overpass-api.de/api/interpreter"))
            .andExpect(method(HttpMethod.POST))
            .andRespond(withSuccess(overpassJson, MediaType.APPLICATION_JSON));

        // 1. Call with 3 km radius -> 7.78 km hospital excluded, nearby mess + drinking water included and flagged UNVERIFIED
        MvcResult res = mockMvc.perform(get("/api/v1/worker-support/facilities")
                .param("lat", "13.085000")
                .param("lng", "80.210100")
                .param("radiusKm", "3")
                .param("syncOsm", "true")
                .header("Authorization", "Bearer " + workerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.dataSourceStatus").value("LIVE_OSM_SYNCED"))
            .andExpect(jsonPath("$.data.facilities[*].name", Matchers.hasItem("Phase3 Test Mess Canteen")))
            .andExpect(jsonPath("$.data.facilities[*].name", Matchers.not(Matchers.hasItem("Far Outside 7km Hospital"))))
            .andReturn();

        JsonNode messNode = null;
        for (JsonNode item : objectMapper.readTree(res.getResponse().getContentAsString()).path("data").path("facilities")) {
            if ("Phase3 Test Mess Canteen".equals(item.path("name").asText())) {
                messNode = item;
            }
        }
        assertThat(messNode).isNotNull();
        assertThat(messNode.path("dataProvider").asText()).isEqualTo("OSM_OVERPASS");
        assertThat(messNode.path("verificationStatus").asText()).isEqualTo("UNVERIFIED");
        assertThat(messNode.path("availabilityConfirmedByProvider").asBoolean()).isFalse();
        assertThat(messNode.path("sourceUrl").asText()).isEqualTo("https://www.openstreetmap.org/node/990011");

        // 2. Re-syncing after clearing cooldown must deduplicate by (OSM_OVERPASS, osm:node/990011)
        osmSpatialClient.clearCooldownCacheForTests();
        long countBefore = facilityRepository.count();
        mockMvc.perform(get("/api/v1/worker-support/facilities")
                .param("lat", "13.085000")
                .param("lng", "80.210100")
                .param("radiusKm", "10")
                .param("syncOsm", "true")
                .header("Authorization", "Bearer " + workerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.facilities[*].name", Matchers.hasItem("Far Outside 7km Hospital")));
        assertThat(facilityRepository.count()).isEqualTo(countBefore);

        // Cleanup synced test nodes
        facilityRepository.findByDataProviderAndProviderPlaceId(FacilityDataProvider.OSM_OVERPASS, "osm:node/990011")
            .ifPresent(facilityRepository::delete);
        facilityRepository.findByDataProviderAndProviderPlaceId(FacilityDataProvider.OSM_OVERPASS, "osm:node/990022")
            .ifPresent(facilityRepository::delete);
        facilityRepository.findByDataProviderAndProviderPlaceId(FacilityDataProvider.OSM_OVERPASS, "osm:way/990033")
            .ifPresent(facilityRepository::delete);
    }

    @Test
    void externalOverpassAndNominatimFailuresDegradeCleanlyToDbFallback() throws Exception {
        Worker worker1 = workerRepository.findByWorkerCode("INF-WRK-2026-000001").orElseThrow();
        User admin = userRepository.findByEmail("admin@infrapulse.gov.in").orElseThrow();
        String workerToken = workerJwtProvider.generateWorkerSupportToken(worker1);
        String adminToken = operatorJwtProvider.generateAccessToken(admin);

        // Register a curated facility directly via admin API
        MvcResult createRes = mockMvc.perform(post("/api/v1/worker-support/facilities")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.ofEntries(
                    Map.entry("name", "Curated Fallback Dining"),
                    Map.entry("category", "FOOD"),
                    Map.entry("ownershipType", "GOVERNMENT"),
                    Map.entry("addressLine", "2nd Ave"),
                    Map.entry("locality", "Anna Nagar"),
                    Map.entry("district", "Chennai"),
                    Map.entry("state", "Tamil Nadu"),
                    Map.entry("pincode", "600040"),
                    Map.entry("latitude", 13.085200),
                    Map.entry("longitude", 80.210400),
                    Map.entry("priceRangeLabel", "INR 10 - INR 30"),
                    Map.entry("vegetarianOption", true)
                ))))
            .andExpect(status().isCreated())
            .andReturn();
        String curatedId = objectMapper.readTree(createRes.getResponse().getContentAsString()).path("data").path("id").asText();

        try {
            mockExternalServer.expect(once(), requestTo("https://overpass-api.de/api/interpreter"))
                .andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS));

            mockMvc.perform(get("/api/v1/worker-support/facilities")
                    .param("lat", "13.085000")
                    .param("lng", "80.210100")
                    .param("radiusKm", "2")
                    .param("syncOsm", "true")
                    .header("Authorization", "Bearer " + workerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.dataSourceStatus").value("OSM_UNAVAILABLE_FALLBACK"))
                .andExpect(jsonPath("$.data.facilities[*].name", Matchers.hasItem("Curated Fallback Dining")));

            // Nominatim failure still returns InfraPulse work zone matches safely and does not double-encode %20
            mockExternalServer.reset();
            mockExternalServer.expect(once(), requestTo(Matchers.allOf(
                    Matchers.startsWith("https://nominatim.openstreetmap.org/search"),
                    Matchers.containsString("q=Anna%20Nagar"),
                    Matchers.not(Matchers.containsString("%2520"))
                )))
                .andRespond(withStatus(HttpStatus.SERVICE_UNAVAILABLE));

            mockMvc.perform(get("/api/v1/worker-support/locations/search")
                    .param("q", "Anna Nagar")
                    .header("Authorization", "Bearer " + workerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[*].source", Matchers.hasItem("INFRAPULSE_WORK_ZONE")));

            // Guard against car-speed OSRM results on walking mode (>3.5 m/s)
            mockExternalServer.reset();
            mockExternalServer.expect(once(), requestTo(Matchers.startsWith("https://router.project-osrm.org/route/v1/foot/")))
                .andRespond(withSuccess("""
                    {
                      "code": "Ok",
                      "routes": [
                        {
                          "distance": 4770.0,
                          "duration": 306.0,
                          "geometry": { "type": "LineString", "coordinates": [[80.2101, 13.0850], [80.2104, 13.0852]] }
                        }
                      ]
                    }
                    """, MediaType.APPLICATION_JSON));

            mockMvc.perform(get("/api/v1/worker-support/facilities/" + curatedId + "/directions")
                    .param("originLat", "13.085000")
                    .param("originLng", "80.210100")
                    .param("travelMode", "WALKING")
                    .header("Authorization", "Bearer " + workerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.durationSeconds").value(nullValue()));
        } finally {
            facilityRepository.deleteById(curatedId);
        }
    }

    @Test
    void osrmDirectionsWorkAndFallbackToHaversineWithoutFabricatingDuration() throws Exception {
        Worker worker1 = workerRepository.findByWorkerCode("INF-WRK-2026-000001").orElseThrow();
        String workerToken = workerJwtProvider.generateWorkerSupportToken(worker1);

        EssentialFacility fac = new EssentialFacility();
        fac.setFacilityCode("FAC-RT-" + UUID.randomUUID().toString().substring(0, 6));
        fac.setName("Routing Test Hospital");
        fac.setCategory(FacilityCategory.HEALTHCARE);
        fac.setOwnershipType(FacilityOwnershipType.GOVERNMENT);
        fac.setAddressLine("Main Trunk Road, Kilpauk");
        fac.setDistrict("Chennai");
        fac.setState("Tamil Nadu");
        fac.setPincode("600010");
        fac.setLatitude(new BigDecimal("13.078500"));
        fac.setLongitude(new BigDecimal("80.243200"));
        fac.setVerificationStatus(FacilityVerificationStatus.VERIFIED);
        fac.setLastVerifiedAt(Instant.now());
        fac = facilityRepository.save(fac);

        try {
            String osrmOk = """
                {
                  "code": "Ok",
                  "routes": [
                    {
                      "distance": 3820.5,
                      "duration": 2710.0,
                      "geometry": {
                        "type": "LineString",
                        "coordinates": [[80.210100, 13.085000], [80.228000, 13.081000], [80.243200, 13.078500]]
                      }
                    },
                    {
                      "distance": 4120.0,
                      "duration": 2950.0,
                      "geometry": {
                        "type": "LineString",
                        "coordinates": [[80.210100, 13.085000], [80.243200, 13.078500]]
                      }
                    }
                  ]
                }
                """;

            mockExternalServer.expect(once(), requestTo(Matchers.startsWith("https://router.project-osrm.org/route/v1/foot/")))
                .andRespond(withSuccess(osrmOk, MediaType.APPLICATION_JSON));

            mockMvc.perform(get("/api/v1/worker-support/facilities/" + fac.getId() + "/directions")
                    .param("originLat", "13.085000")
                    .param("originLng", "80.210100")
                    .param("travelMode", "WALKING")
                    .header("Authorization", "Bearer " + workerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.routeStatus").value("OSRM_ROUTE_AVAILABLE"))
                .andExpect(jsonPath("$.data.distanceMeters").value(3820.5))
                .andExpect(jsonPath("$.data.durationSeconds").value(2710.0))
                .andExpect(jsonPath("$.data.polylinePoints.length()").value(3))
                .andExpect(jsonPath("$.data.alternativeRoutes.length()").value(1))
                .andExpect(jsonPath("$.data.osmDirectionsUrl", Matchers.startsWith("https://www.openstreetmap.org/directions")))
                .andExpect(jsonPath("$.data.geoUri", Matchers.startsWith("geo:13.078500,80.243200")));

            // Now simulate OSRM offline -> must fall back honestly with durationSeconds=null
            mockExternalServer.reset();
            mockExternalServer.expect(once(), requestTo(Matchers.startsWith("https://router.project-osrm.org/route/v1/driving/")))
                .andRespond(withStatus(HttpStatus.SERVICE_UNAVAILABLE));

            mockMvc.perform(get("/api/v1/worker-support/facilities/" + fac.getId() + "/directions")
                    .param("originLat", "13.085000")
                    .param("originLng", "80.210100")
                    .param("travelMode", "DRIVING")
                    .header("Authorization", "Bearer " + workerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.routeStatus").value("HAVERSINE_STRAIGHT_LINE_FALLBACK"))
                .andExpect(jsonPath("$.data.distanceMeters").value(Matchers.greaterThan(3000.0)))
                .andExpect(jsonPath("$.data.durationSeconds").value(nullValue()))
                .andExpect(jsonPath("$.data.fallbackNotice", Matchers.containsString("Main Trunk Road")));
        } finally {
            facilityRepository.deleteById(fac.getId());
        }
    }

    @Test
    void savedPlacesIssueEscalationAndWorkerResolutionNotificationsWorkflow() throws Exception {
        Worker worker1 = workerRepository.findByWorkerCode("INF-WRK-2026-000001").orElseThrow();
        User pm = userRepository.findByEmail("pm@infrapulse.gov.in").orElseThrow();
        String workerToken = workerJwtProvider.generateWorkerSupportToken(worker1);
        String pmToken = operatorJwtProvider.generateAccessToken(pm);

        EssentialFacility waterPoint = new EssentialFacility();
        waterPoint.setFacilityCode("FAC-WTR-" + UUID.randomUUID().toString().substring(0, 6));
        waterPoint.setName("Zone A Water ATM");
        waterPoint.setCategory(FacilityCategory.DRINKING_WATER);
        waterPoint.setOwnershipType(FacilityOwnershipType.GOVERNMENT);
        waterPoint.setLatitude(new BigDecimal("13.085100"));
        waterPoint.setLongitude(new BigDecimal("80.210200"));
        waterPoint.setVerificationStatus(FacilityVerificationStatus.VERIFIED);
        waterPoint.setLastVerifiedAt(Instant.now());
        waterPoint = facilityRepository.save(waterPoint);

        try {
            // Worker saves water point
            mockMvc.perform(post("/api/v1/worker-support/saved-facilities/" + waterPoint.getId())
                    .header("Authorization", "Bearer " + workerToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(objectMapper.writeValueAsString(Map.of("customLabel", "Site Gate Water"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.savedByWorker").value(true))
                .andExpect(jsonPath("$.data.savedLabel").value("Site Gate Water"));

            // Worker reports UNSAFE_WATER -> automatically escalates facility to FLAGGED_UNSAFE
            MvcResult issueRes = mockMvc.perform(post("/api/v1/worker-support/facilities/" + waterPoint.getId() + "/issues")
                    .header("Authorization", "Bearer " + workerToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(objectMapper.writeValueAsString(Map.of(
                        "issueType", "UNSAFE_WATER",
                        "severity", "CRITICAL",
                        "description", "Water filter cartridge leaking"
                    ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("OPEN"))
                .andReturn();

            String issueId = objectMapper.readTree(issueRes.getResponse().getContentAsString()).path("data").path("id").asText();
            assertThat(facilityRepository.findById(waterPoint.getId()).orElseThrow().getVerificationStatus())
                .isEqualTo(FacilityVerificationStatus.FLAGGED_UNSAFE);

            // Worker cannot resolve own issue (403 Forbidden)
            mockMvc.perform(patch("/api/v1/worker-support/issues/" + issueId + "/resolve")
                    .header("Authorization", "Bearer " + workerToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(objectMapper.writeValueAsString(Map.of("status", "RESOLVED"))))
                .andExpect(status().isForbidden());

            // Project Manager resolves issue and restores VERIFIED status -> triggers WorkerWelfareNotification
            mockMvc.perform(patch("/api/v1/worker-support/issues/" + issueId + "/resolve")
                    .header("Authorization", "Bearer " + pmToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(objectMapper.writeValueAsString(Map.of(
                        "status", "RESOLVED",
                        "resolutionNotes", "RO filter cartridge replaced and TDS tested",
                        "updatedFacilityStatus", "VERIFIED"
                    ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("RESOLVED"));

            assertThat(facilityRepository.findById(waterPoint.getId()).orElseThrow().getVerificationStatus())
                .isEqualTo(FacilityVerificationStatus.VERIFIED);

            List<WorkerWelfareNotification> notifs = notificationRepository
                .findByWorkerIdOrderByCreatedAtDesc(worker1.getId(), org.springframework.data.domain.PageRequest.of(0, 10))
                .getContent();
            assertThat(notifs.stream().anyMatch(n -> "FACILITY_ISSUE".equals(n.getReferenceType())
                && issueId.equals(n.getReferenceId()))).isTrue();

            mockMvc.perform(delete("/api/v1/worker-support/saved-facilities/" + waterPoint.getId())
                    .header("Authorization", "Bearer " + workerToken))
                .andExpect(status().isOk());

            issueReportRepository.deleteById(issueId);
            notifs.stream()
                .filter(n -> issueId.equals(n.getReferenceId()))
                .forEach(n -> notificationRepository.deleteById(n.getId()));
        } finally {
            savedFacilityRepository.findByWorkerIdOrderBySavedAtDesc(worker1.getId())
                .forEach(s -> savedFacilityRepository.deleteById(s.getId()));
            facilityRepository.deleteById(waterPoint.getId());
        }
    }

    @Test
    void worksiteWelfareChecklistsComputeComplianceAndEnforceRoleTenantIsolation() throws Exception {
        User fieldUser = userRepository.findByEmail("field@infrapulse.gov.in").orElseThrow();
        User financeUser = userRepository.findByEmail("finance@infrapulse.gov.in").orElseThrow();
        String fieldToken = operatorJwtProvider.generateAccessToken(fieldUser);
        String financeToken = operatorJwtProvider.generateAccessToken(financeUser);

        Project project = projectRepository.findAll().get(0);
        WorkZone zone = workZoneRepository.findByProjectId(project.getId()).get(0);

        // Finance Officer cannot submit worksite welfare checklists
        mockMvc.perform(post("/api/v1/worker-support/checklists")
                .header("Authorization", "Bearer " + financeToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "projectId", project.getId(),
                    "workZoneId", zone.getId(),
                    "drinkingWaterStatus", "AVAILABLE_VERIFIED",
                    "sanitationStatus", "AVAILABLE_VERIFIED",
                    "shadedRestAreaAvailable", true,
                    "firstAidKitAvailable", true,
                    "nearbyGovtHospitalPosted", true,
                    "cscWelfareNoticePosted", true
                ))))
            .andExpect(status().isForbidden());

        // Field QA Engineer submits UNAVAILABLE drinking water -> CRITICAL_DEFICIENCY
        MvcResult critRes = mockMvc.perform(post("/api/v1/worker-support/checklists")
                .header("Authorization", "Bearer " + fieldToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "projectId", project.getId(),
                    "workZoneId", zone.getId(),
                    "drinkingWaterStatus", "UNAVAILABLE",
                    "sanitationStatus", "AVAILABLE_VERIFIED",
                    "shadedRestAreaAvailable", false,
                    "firstAidKitAvailable", true,
                    "nearbyGovtHospitalPosted", true,
                    "cscWelfareNoticePosted", false,
                    "observations", "Water tanker late"
                ))))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.data.overallComplianceStatus").value("CRITICAL_DEFICIENCY"))
            .andReturn();
        String critId = objectMapper.readTree(critRes.getResponse().getContentAsString()).path("data").path("id").asText();

        // Finance Officer can read compliance list cleanly
        mockMvc.perform(get("/api/v1/worker-support/checklists")
                .param("projectId", project.getId())
                .header("Authorization", "Bearer " + financeToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data[*].id", Matchers.hasItem(critId)));

        // Unrelated vendor cannot view project's worksite welfare checklists
        User otherVendorUser = new User();
        otherVendorUser.setId(UUID.randomUUID().toString());
        otherVendorUser.setFullName("Other Vendor Checklist Test");
        otherVendorUser.setEmail("othervnd-chk-" + UUID.randomUUID().toString().substring(0, 6) + "@test.in");
        otherVendorUser.setPasswordHash(passwordEncoder.encode("Password123!"));
        otherVendorUser.setRole(UserRole.VENDOR);
        otherVendorUser.setStatus(UserStatus.ACTIVE);
        otherVendorUser = userRepository.save(otherVendorUser);

        Vendor otherVendor = new Vendor();
        otherVendor.setId(UUID.randomUUID().toString());
        otherVendor.setVendorCode("VND-CHK-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase());
        otherVendor.setCompanyName("Isolated Infra Corp");
        otherVendor.setContactPerson("Rep");
        otherVendor.setEmail(otherVendorUser.getEmail());
        otherVendor.setPhoneNumber("+919000011111");
        otherVendor.setPincode("600001");
        otherVendor.setStatus(VendorStatus.ACTIVE);
        otherVendor.setUser(otherVendorUser);
        otherVendor = vendorRepository.save(otherVendor);

        try {
            String otherVendorToken = operatorJwtProvider.generateAccessToken(otherVendorUser);
            mockMvc.perform(get("/api/v1/worker-support/checklists")
                    .param("projectId", project.getId())
                    .header("Authorization", "Bearer " + otherVendorToken))
                .andExpect(status().isForbidden());
        } finally {
            checklistRepository.deleteById(critId);
            vendorRepository.deleteById(otherVendor.getId());
            userRepository.deleteById(otherVendorUser.getId());
        }
    }
}
