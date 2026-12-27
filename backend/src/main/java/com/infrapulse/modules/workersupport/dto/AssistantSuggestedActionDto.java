package com.infrapulse.modules.workersupport.dto;

public record AssistantSuggestedActionDto(
    String label,
    String actionType,
    String target
) {}
