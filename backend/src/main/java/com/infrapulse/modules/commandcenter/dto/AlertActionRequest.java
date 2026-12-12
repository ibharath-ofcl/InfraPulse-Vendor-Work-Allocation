package com.infrapulse.modules.commandcenter.dto;

import jakarta.validation.constraints.Size;

public record AlertActionRequest(
    @Size(max = 2000, message = "Comment cannot exceed 2000 characters")
    String comment
) {}
