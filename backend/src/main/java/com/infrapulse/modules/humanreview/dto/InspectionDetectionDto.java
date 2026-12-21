package com.infrapulse.modules.humanreview.dto;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.util.ArrayList;
import java.util.List;

public class InspectionDetectionDto {
    private static final ObjectMapper MAPPER = new ObjectMapper();

    private String id;
    private String classId;
    private String classLabel;
    private Double confidence;
    private String boundingBoxJson;

    public InspectionDetectionDto() {}

    public InspectionDetectionDto(String id, String classId, String classLabel, Double confidence, String boundingBoxJson) {
        this.id = id;
        this.classId = classId;
        this.classLabel = classLabel;
        this.confidence = confidence;
        this.boundingBoxJson = boundingBoxJson;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getClassId() { return classId; }
    public void setClassId(String classId) { this.classId = classId; }

    public String getClassLabel() { return classLabel; }
    public void setClassLabel(String classLabel) { this.classLabel = classLabel; }

    public Double getConfidence() { return confidence; }
    public void setConfidence(Double confidence) { this.confidence = confidence; }

    public String getBoundingBoxJson() { return boundingBoxJson; }
    public void setBoundingBoxJson(String boundingBoxJson) { this.boundingBoxJson = boundingBoxJson; }

    /**
     * Normalized [ymin, xmin, ymax, xmax] coordinates (0..1) parsed from boundingBoxJson
     * for frontend overlay rendering.
     */
    public List<Double> getBox2d() {
        if (boundingBoxJson == null || boundingBoxJson.isBlank()) {
            return null;
        }
        try {
            JsonNode node = MAPPER.readTree(boundingBoxJson);
            if (node.isArray() && node.size() >= 4) {
                List<Double> coords = new ArrayList<>(4);
                for (int i = 0; i < 4; i++) {
                    coords.add(node.get(i).asDouble());
                }
                return coords;
            }
            if (node.isObject() && node.has("ymin") && node.has("xmin") && node.has("ymax") && node.has("xmax")) {
                return List.of(
                    node.get("ymin").asDouble(),
                    node.get("xmin").asDouble(),
                    node.get("ymax").asDouble(),
                    node.get("xmax").asDouble()
                );
            }
        } catch (Exception ignored) {
            return null;
        }
        return null;
    }
}
