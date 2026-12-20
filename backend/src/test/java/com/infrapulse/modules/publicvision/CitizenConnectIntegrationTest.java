package com.infrapulse.modules.publicvision;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.model.UserRole;
import com.infrapulse.modules.auth.model.UserStatus;
import com.infrapulse.modules.auth.repository.UserRepository;
import com.infrapulse.security.JwtTokenProvider;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class CitizenConnectIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtTokenProvider jwtTokenProvider;

    @Test
    void citizenSubmitAnonymizedTrackAndAdminResolveEndToEnd() throws Exception {
        String payload = objectMapper.writeValueAsString(Map.of(
            "category", "SAFETY_HAZARD",
            "title", "Open trench barricade displaced near Bus Stop",
            "description", "Reflective barricades moved by heavy traffic leaving 1.2m trench edge exposed.",
            "locality", "Indiranagar 100ft Road",
            "pinCode", "560038",
            "reporterName", "Ananya Rao",
            "reporterContact", "ananya.rao@example.com",
            "priority", "HIGH"
        ));

        MvcResult createRes = mockMvc.perform(post("/api/public/v1/citizen-reports")
                .contentType(MediaType.APPLICATION_JSON)
                .content(payload))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.success").value(true))
            .andExpect(jsonPath("$.data.reportCode").isNotEmpty())
            .andExpect(jsonPath("$.data.status").value("SUBMITTED"))
            .andExpect(jsonPath("$.data.reporterDisplay").value("Ananya R."))
            .andReturn();

        JsonNode createdData = objectMapper.readTree(createRes.getResponse().getContentAsString()).path("data");
        String reportId = createdData.path("id").asText();
        String reportCode = createdData.path("reportCode").asText();

        // Public track endpoint never exposes raw reporterContact
        String publicGetBody = mockMvc.perform(get("/api/public/v1/citizen-reports/" + reportCode))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.reportCode").value(reportCode))
            .andReturn()
            .getResponse()
            .getContentAsString();
        assertThat(publicGetBody).doesNotContain("ananya.rao@example.com");

        // Unauthenticated internal triage endpoint must reject
        mockMvc.perform(get("/api/v1/citizen-reports"))
            .andExpect(status().isUnauthorized());

        // Create admin and update report status cleanly
        User admin = userRepository.findByEmail("citizen-admin@infrapulse.gov.in")
            .orElseGet(() -> userRepository.save(new User(
                UUID.randomUUID().toString(),
                "Citizen Oversight Admin",
                "citizen-admin@infrapulse.gov.in",
                passwordEncoder.encode("StrongPass!123"),
                "+91 90000 00001",
                UserRole.PLATFORM_ADMIN,
                UserStatus.ACTIVE
            )));
        String adminJwt = jwtTokenProvider.generateAccessToken(admin);

        mockMvc.perform(patch("/api/v1/citizen-reports/" + reportId + "/status")
                .header("Authorization", "Bearer " + adminJwt)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "status", "RESOLVED",
                    "resolutionNotes", "Field team reinstalled steel perimeter barricades and hazard beacons."
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.status").value("RESOLVED"))
            .andExpect(jsonPath("$.data.resolvedAt").isNotEmpty());

        // Public track reflects persistent RESOLVED update
        mockMvc.perform(get("/api/public/v1/citizen-reports/" + reportCode))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.status").value("RESOLVED"))
            .andExpect(jsonPath("$.data.resolutionNotes").value("Field team reinstalled steel perimeter barricades and hazard beacons."));
    }
}
