package com.infrapulse.modules.intelligence;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.infrapulse.modules.intelligence.contract.service.ContractExtractionClient;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestTemplate;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class ContractExtractionClientTest {

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void extractsRealPdfRequirementsAndPropagatesManualReviewWithoutFabrication() {
        ContractExtractionClient client = new ContractExtractionClient(
            objectMapper, "http://localhost:8000", 2000, 5000
        );
        RestTemplate rt = (RestTemplate) ReflectionTestUtils.getField(client, "restTemplate");
        assertNotNull(rt);
        MockRestServiceServer server = MockRestServiceServer.bindTo(rt).build();

        String successJson = """
            {
              "status": "SUCCESS",
              "document_name": "road_specs.pdf",
              "detected_contract_type": "ROAD_WORKS",
              "total_requirements_extracted": 1,
              "extracted_text_preview": "Section 1.2: Minimum asphalt thickness must be 50 mm.",
              "extraction_method": "PDF_TEXT_STREAM_PARSER",
              "manual_review_required": false,
              "warnings": [],
              "requirements": [
                {
                  "work_package": "Road Resurfacing & Pavement",
                  "title": "Minimum Asphalt Wearing Course Thickness",
                  "description": "Minimum 50 mm",
                  "category": "DIMENSIONAL",
                  "acceptance_criteria": "Core test",
                  "measurement_unit": "mm",
                  "required_value": "50",
                  "permitted_tolerance": "+/- 2 mm",
                  "mandatory": true,
                  "requires_human_inspection": true,
                  "requires_physical_measurement": true,
                  "verification_method": "PHYSICAL_MEASUREMENT"
                }
              ]
            }
            """;

        server.expect(requestTo("http://localhost:8000/api/v1/intelligence/extract-contract-requirements"))
            .andExpect(method(HttpMethod.POST))
            .andRespond(withSuccess(successJson, MediaType.APPLICATION_JSON));

        ContractExtractionClient.ExtractionClientResult extracted = client.extractRequirements(
            "%PDF-1.4 text".getBytes(), "road_specs.pdf", null
        );
        assertEquals("SUCCESS", extracted.status);
        assertFalse(extracted.manualReviewRequired);
        assertEquals("PDF_TEXT_STREAM_PARSER", extracted.extractionMethod);
        assertEquals(1, extracted.requirements.size());
        assertEquals("50", extracted.requirements.get(0).requiredValue);

        // When AI service returns 503, client must NOT fabricate hardcoded requirements
        server.reset();
        server.expect(requestTo("http://localhost:8000/api/v1/intelligence/extract-contract-requirements"))
            .andRespond(withStatus(HttpStatus.SERVICE_UNAVAILABLE).body("Timeout"));

        ContractExtractionClient.ExtractionClientResult unavailable = client.extractRequirements(
            "%PDF-1.4 text".getBytes(), "scanned.pdf", null
        );
        server.verify();
        assertEquals("MANUAL_REVIEW_REQUIRED", unavailable.status);
        assertTrue(unavailable.manualReviewRequired);
        assertEquals("AI_SERVICE_UNAVAILABLE", unavailable.extractionMethod);
        assertTrue(unavailable.requirements.isEmpty());
        assertFalse(unavailable.warnings.isEmpty());
    }
}
