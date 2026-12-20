package com.infrapulse.modules.workertrust.dto;

public record PythonKycHealthDto(
    boolean available,
    String status,
    String service,
    String version,
    boolean enabled,
    boolean cpuOnly,
    boolean esrganEnabled,
    String ocrBackend,
    boolean ocrReady,
    String faceBackend,
    boolean faceReady,
    String livenessBackend,
    boolean livenessReady,
    String message
) {}
