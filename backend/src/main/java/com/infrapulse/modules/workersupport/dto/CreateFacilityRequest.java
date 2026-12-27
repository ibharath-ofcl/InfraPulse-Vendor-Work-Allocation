package com.infrapulse.modules.workersupport.dto;

import com.infrapulse.modules.workersupport.enums.FacilityAvailabilityStatus;
import com.infrapulse.modules.workersupport.enums.FacilityCategory;
import com.infrapulse.modules.workersupport.enums.FacilityOwnershipType;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

public record CreateFacilityRequest(
    @NotBlank(message = "Facility name is required")
    String name,

    @NotNull(message = "Category is required")
    FacilityCategory category,

    String subCategory,
    FacilityOwnershipType ownershipType,
    String description,
    String addressLine,
    String locality,
    String district,
    String state,
    String pincode,

    @NotNull(message = "Latitude is required")
    @DecimalMin("-90.0") @DecimalMax("90.0")
    BigDecimal latitude,

    @NotNull(message = "Longitude is required")
    @DecimalMin("-180.0") @DecimalMax("180.0")
    BigDecimal longitude,

    String priceRangeLabel,
    BigDecimal priceMinInr,
    BigDecimal priceMaxInr,
    Boolean vegetarianOption,
    Boolean nonVegetarianOption,
    String operatingHours,
    String contactPhone,
    String emergencyPhone,
    FacilityAvailabilityStatus availabilityStatus,
    Boolean availabilityConfirmedByProvider,
    String sourceUrl
) {}
