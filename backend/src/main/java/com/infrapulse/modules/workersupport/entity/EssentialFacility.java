package com.infrapulse.modules.workersupport.entity;

import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.workersupport.enums.FacilityAvailabilityStatus;
import com.infrapulse.modules.workersupport.enums.FacilityCategory;
import com.infrapulse.modules.workersupport.enums.FacilityDataProvider;
import com.infrapulse.modules.workersupport.enums.FacilityOwnershipType;
import com.infrapulse.modules.workersupport.enums.FacilityVerificationStatus;
import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(
    name = "essential_facilities",
    uniqueConstraints = {
        @UniqueConstraint(name = "uk_facility_provider_place", columnNames = {"data_provider", "provider_place_id"})
    }
)
public class EssentialFacility {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @Column(name = "facility_code", length = 64, nullable = false, unique = true)
    private String facilityCode;

    @Column(name = "name", length = 255, nullable = false)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(name = "category", length = 48, nullable = false)
    private FacilityCategory category;

    @Column(name = "sub_category", length = 80)
    private String subCategory;

    @Enumerated(EnumType.STRING)
    @Column(name = "ownership_type", length = 32, nullable = false)
    private FacilityOwnershipType ownershipType = FacilityOwnershipType.UNKNOWN;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Column(name = "address_line", length = 500)
    private String addressLine;

    @Column(name = "locality", length = 150)
    private String locality;

    @Column(name = "district", length = 120)
    private String district;

    @Column(name = "state", length = 120)
    private String state;

    @Column(name = "pincode", length = 20)
    private String pincode;

    @Column(name = "latitude", precision = 10, scale = 6, nullable = false)
    private BigDecimal latitude;

    @Column(name = "longitude", precision = 10, scale = 6, nullable = false)
    private BigDecimal longitude;

    @Column(name = "price_range_label", length = 120)
    private String priceRangeLabel;

    @Column(name = "price_min_inr", precision = 10, scale = 2)
    private BigDecimal priceMinInr;

    @Column(name = "price_max_inr", precision = 10, scale = 2)
    private BigDecimal priceMaxInr;

    @Column(name = "vegetarian_option")
    private Boolean vegetarianOption;

    @Column(name = "non_vegetarian_option")
    private Boolean nonVegetarianOption;

    @Column(name = "operating_hours", length = 255)
    private String operatingHours;

    @Column(name = "contact_phone", length = 80)
    private String contactPhone;

    @Column(name = "emergency_phone", length = 80)
    private String emergencyPhone;

    @Column(name = "provider_rating", precision = 3, scale = 2)
    private BigDecimal providerRating;

    @Column(name = "provider_review_count")
    private Integer providerReviewCount;

    @Enumerated(EnumType.STRING)
    @Column(name = "availability_status", length = 32, nullable = false)
    private FacilityAvailabilityStatus availabilityStatus = FacilityAvailabilityStatus.UNKNOWN;

    @Column(name = "availability_confirmed_by_provider", nullable = false)
    private boolean availabilityConfirmedByProvider = false;

    @Enumerated(EnumType.STRING)
    @Column(name = "data_provider", length = 48, nullable = false)
    private FacilityDataProvider dataProvider = FacilityDataProvider.ADMIN_CURATED;

    @Column(name = "provider_place_id", length = 160)
    private String providerPlaceId;

    @Column(name = "source_url", length = 500)
    private String sourceUrl;

    @Enumerated(EnumType.STRING)
    @Column(name = "verification_status", length = 32, nullable = false)
    private FacilityVerificationStatus verificationStatus = FacilityVerificationStatus.UNVERIFIED;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "verified_by_user_id")
    private User verifiedBy;

    @Column(name = "last_verified_at")
    private Instant lastVerifiedAt;

    @Version
    @Column(name = "version", nullable = false)
    private Long version = 0L;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public EssentialFacility() {
        this.id = UUID.randomUUID().toString();
        Instant now = Instant.now();
        this.createdAt = now;
        this.updatedAt = now;
    }

    @PrePersist
    protected void onCreate() {
        if (this.id == null) this.id = UUID.randomUUID().toString();
        Instant now = Instant.now();
        if (this.createdAt == null) this.createdAt = now;
        if (this.updatedAt == null) this.updatedAt = now;
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getFacilityCode() { return facilityCode; }
    public void setFacilityCode(String facilityCode) { this.facilityCode = facilityCode; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public FacilityCategory getCategory() { return category; }
    public void setCategory(FacilityCategory category) { this.category = category; }

    public String getSubCategory() { return subCategory; }
    public void setSubCategory(String subCategory) { this.subCategory = subCategory; }

    public FacilityOwnershipType getOwnershipType() { return ownershipType; }
    public void setOwnershipType(FacilityOwnershipType ownershipType) { this.ownershipType = ownershipType; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public String getAddressLine() { return addressLine; }
    public void setAddressLine(String addressLine) { this.addressLine = addressLine; }

    public String getLocality() { return locality; }
    public void setLocality(String locality) { this.locality = locality; }

    public String getDistrict() { return district; }
    public void setDistrict(String district) { this.district = district; }

    public String getState() { return state; }
    public void setState(String state) { this.state = state; }

    public String getPincode() { return pincode; }
    public void setPincode(String pincode) { this.pincode = pincode; }

    public BigDecimal getLatitude() { return latitude; }
    public void setLatitude(BigDecimal latitude) { this.latitude = latitude; }

    public BigDecimal getLongitude() { return longitude; }
    public void setLongitude(BigDecimal longitude) { this.longitude = longitude; }

    public String getPriceRangeLabel() { return priceRangeLabel; }
    public void setPriceRangeLabel(String priceRangeLabel) { this.priceRangeLabel = priceRangeLabel; }

    public BigDecimal getPriceMinInr() { return priceMinInr; }
    public void setPriceMinInr(BigDecimal priceMinInr) { this.priceMinInr = priceMinInr; }

    public BigDecimal getPriceMaxInr() { return priceMaxInr; }
    public void setPriceMaxInr(BigDecimal priceMaxInr) { this.priceMaxInr = priceMaxInr; }

    public Boolean getVegetarianOption() { return vegetarianOption; }
    public void setVegetarianOption(Boolean vegetarianOption) { this.vegetarianOption = vegetarianOption; }

    public Boolean getNonVegetarianOption() { return nonVegetarianOption; }
    public void setNonVegetarianOption(Boolean nonVegetarianOption) { this.nonVegetarianOption = nonVegetarianOption; }

    public String getOperatingHours() { return operatingHours; }
    public void setOperatingHours(String operatingHours) { this.operatingHours = operatingHours; }

    public String getContactPhone() { return contactPhone; }
    public void setContactPhone(String contactPhone) { this.contactPhone = contactPhone; }

    public String getEmergencyPhone() { return emergencyPhone; }
    public void setEmergencyPhone(String emergencyPhone) { this.emergencyPhone = emergencyPhone; }

    public BigDecimal getProviderRating() { return providerRating; }
    public void setProviderRating(BigDecimal providerRating) { this.providerRating = providerRating; }

    public Integer getProviderReviewCount() { return providerReviewCount; }
    public void setProviderReviewCount(Integer providerReviewCount) { this.providerReviewCount = providerReviewCount; }

    public FacilityAvailabilityStatus getAvailabilityStatus() { return availabilityStatus; }
    public void setAvailabilityStatus(FacilityAvailabilityStatus availabilityStatus) { this.availabilityStatus = availabilityStatus; }

    public boolean isAvailabilityConfirmedByProvider() { return availabilityConfirmedByProvider; }
    public void setAvailabilityConfirmedByProvider(boolean availabilityConfirmedByProvider) { this.availabilityConfirmedByProvider = availabilityConfirmedByProvider; }

    public FacilityDataProvider getDataProvider() { return dataProvider; }
    public void setDataProvider(FacilityDataProvider dataProvider) { this.dataProvider = dataProvider; }

    public String getProviderPlaceId() { return providerPlaceId; }
    public void setProviderPlaceId(String providerPlaceId) { this.providerPlaceId = providerPlaceId; }

    public String getSourceUrl() { return sourceUrl; }
    public void setSourceUrl(String sourceUrl) { this.sourceUrl = sourceUrl; }

    public FacilityVerificationStatus getVerificationStatus() { return verificationStatus; }
    public void setVerificationStatus(FacilityVerificationStatus verificationStatus) { this.verificationStatus = verificationStatus; }

    public User getVerifiedBy() { return verifiedBy; }
    public void setVerifiedBy(User verifiedBy) { this.verifiedBy = verifiedBy; }

    public Instant getLastVerifiedAt() { return lastVerifiedAt; }
    public void setLastVerifiedAt(Instant lastVerifiedAt) { this.lastVerifiedAt = lastVerifiedAt; }

    public Long getVersion() { return version; }
    public void setVersion(Long version) { this.version = version; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
