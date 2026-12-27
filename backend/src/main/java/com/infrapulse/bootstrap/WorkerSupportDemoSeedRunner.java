package com.infrapulse.bootstrap;

import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.repository.UserRepository;
import com.infrapulse.modules.project.entity.Project;
import com.infrapulse.modules.project.repository.ProjectRepository;
import com.infrapulse.modules.vendor.entity.Vendor;
import com.infrapulse.modules.vendor.repository.VendorRepository;
import com.infrapulse.modules.workersupport.entity.EssentialFacility;
import com.infrapulse.modules.workersupport.entity.WorksiteWelfareChecklist;
import com.infrapulse.modules.workersupport.enums.*;
import com.infrapulse.modules.workersupport.repository.EssentialFacilityRepository;
import com.infrapulse.modules.workersupport.repository.WorksiteWelfareChecklistRepository;
import com.infrapulse.modules.workzone.entity.WorkZone;
import com.infrapulse.modules.workzone.repository.WorkZoneRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

@Component
@Order(8)
@Profile("!prod & !staging & !test")
public class WorkerSupportDemoSeedRunner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(WorkerSupportDemoSeedRunner.class);

    private final EssentialFacilityRepository facilityRepository;
    private final WorksiteWelfareChecklistRepository checklistRepository;
    private final ProjectRepository projectRepository;
    private final WorkZoneRepository workZoneRepository;
    private final VendorRepository vendorRepository;
    private final UserRepository userRepository;
    private final WorkerSupportSchemeCatalogueInitializer schemeCatalogueInitializer;

    @Value("${app.seed-demo-data:false}")
    private boolean seedDemoData;

    public WorkerSupportDemoSeedRunner(
        EssentialFacilityRepository facilityRepository,
        WorksiteWelfareChecklistRepository checklistRepository,
        ProjectRepository projectRepository,
        WorkZoneRepository workZoneRepository,
        VendorRepository vendorRepository,
        UserRepository userRepository,
        WorkerSupportSchemeCatalogueInitializer schemeCatalogueInitializer
    ) {
        this.facilityRepository = facilityRepository;
        this.checklistRepository = checklistRepository;
        this.projectRepository = projectRepository;
        this.workZoneRepository = workZoneRepository;
        this.vendorRepository = vendorRepository;
        this.userRepository = userRepository;
        this.schemeCatalogueInitializer = schemeCatalogueInitializer;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (!seedDemoData) {
            return;
        }

        User admin = userRepository.findByEmail("admin@infrapulse.gov.in")
            .orElseGet(() -> userRepository.findAll().stream().findFirst().orElse(null));
        if (admin == null) {
            return;
        }

        schemeCatalogueInitializer.seedIfEmpty(admin);

        if (facilityRepository.count() > 0) {
            return;
        }

        List<EssentialFacility> demoFacilities = List.of(
            buildFacility(
                null, "Anna Nagar Amma Unavagam Canteen", FacilityCategory.FOOD, "canteen",
                FacilityOwnershipType.GOVERNMENT,
                "Subsidized municipal worker meal canteen near Anna Nagar 2nd Avenue.",
                "2nd Avenue Main Road, Anna Nagar", "Anna Nagar", "Chennai", "Tamil Nadu", "600040",
                "13.085600", "80.212400", "INR 5 - INR 25", "5.00", "25.00", true, false,
                "07:00 - 21:00", null, null, "4.30", 142,
                FacilityAvailabilityStatus.CONFIRMED_AVAILABLE, true, admin
            ),
            buildFacility(
                null, "Koyambedu Worker Mess & Tiffin Centre", FacilityCategory.FOOD, "worker_mess",
                FacilityOwnershipType.PRIVATE,
                "Affordable breakfast, lunch thali, and parcel tiffin meals for field crews.",
                "100 Feet Road, Anna Nagar West", "Anna Nagar West", "Chennai", "Tamil Nadu", "600040",
                "13.082200", "80.203900", "INR 40 - INR 95", "40.00", "95.00", true, true,
                "06:30 - 22:30", "+91 44 2615 4401", null, "4.10", 88,
                FacilityAvailabilityStatus.UNKNOWN, false, admin
            ),
            buildFacility(
                null, "Greater Chennai Municipal Shelter & Dormitory", FacilityCategory.ACCOMMODATION, "dormitory",
                FacilityOwnershipType.GOVERNMENT,
                "Municipal worker dormitory with clean lockers and bathing facilities.",
                "Villivakkam High Road Junction", "Villivakkam", "Chennai", "Tamil Nadu", "600049",
                "13.102100", "80.208900", "Free / Nominal Registration", "0.00", "50.00", null, null,
                "24 Hours", "+91 44 2538 4520", null, null, null,
                FacilityAvailabilityStatus.CONFIRMED_AVAILABLE, true, admin
            ),
            buildFacility(
                null, "Kilpauk Government Medical College Hospital", FacilityCategory.HEALTHCARE, "government_hospital",
                FacilityOwnershipType.GOVERNMENT,
                "24x7 Emergency trauma, outpatient care, and essential medicines free of cost.",
                "Poonamallee High Road, Kilpauk", "Kilpauk", "Chennai", "Tamil Nadu", "600010",
                "13.078500", "80.243200", "Government Free Care", "0.00", "0.00", null, null,
                "24 Hours", "+91 44 2836 4951", "108", "4.40", 310,
                FacilityAvailabilityStatus.CONFIRMED_AVAILABLE, true, admin
            ),
            buildFacility(
                null, "Anna Nagar Sector A Safe Drinking Water Kiosk", FacilityCategory.DRINKING_WATER, "water_atm",
                FacilityOwnershipType.GOVERNMENT,
                "RO treated municipal drinking water refill ATM inspected for site crews.",
                "Near Roundtana Park, 2nd Avenue", "Anna Nagar", "Chennai", "Tamil Nadu", "600040",
                "13.084700", "80.213100", "Free", "0.00", "0.00", null, null,
                "06:00 - 22:00", null, null, null, null,
                FacilityAvailabilityStatus.CONFIRMED_AVAILABLE, true, admin
            ),
            buildFacility(
                null, "Anna Nagar East Public Sanitation & Worker Rest Block", FacilityCategory.SANITATION_REST, "public_toilets",
                FacilityOwnershipType.GOVERNMENT,
                "Public toilets, handwashing stations, and shaded rest seating.",
                "Chinthamani Metro Approach, Anna Nagar East", "Anna Nagar East", "Chennai", "Tamil Nadu", "600102",
                "13.086900", "80.221500", "Free", "0.00", "0.00", null, null,
                "05:30 - 22:30", null, null, null, null,
                FacilityAvailabilityStatus.CONFIRMED_AVAILABLE, true, admin
            ),
            buildFacility(
                null, "Tamil Nadu e-Sevai & Labour Welfare Facilitation Centre", FacilityCategory.GOVT_ASSISTANCE, "esevai_csc",
                FacilityOwnershipType.GOVERNMENT,
                "Supports TNUWWB registration, e-Shram updates, scholarship & ration services.",
                "Ambattur-Anna Nagar Link Rd, Ward 101", "Anna Nagar", "Chennai", "Tamil Nadu", "600040",
                "13.089800", "80.206500", "Official Govt Service Fee", "0.00", "60.00", null, null,
                "Mon-Sat 09:30 - 17:30", "+91 44 2616 1122", null, "4.20", 54,
                FacilityAvailabilityStatus.CONFIRMED_AVAILABLE, true, admin
            ),
            buildFacility(
                null, "Government Boys & Girls Higher Secondary School", FacilityCategory.EDUCATION, "government_school",
                FacilityOwnershipType.GOVERNMENT,
                "Tamil Nadu state syllabus Classes 1-12; accepts seasonal migrant student transfers.",
                "Shenoy Nagar West Main Road", "Shenoy Nagar", "Chennai", "Tamil Nadu", "600030",
                "13.077400", "80.226800", "Free Government Schooling", "0.00", "0.00", null, null,
                "Mon-Fri 08:45 - 16:15", null, null, null, null,
                FacilityAvailabilityStatus.CONFIRMED_AVAILABLE, true, admin
            )
        );
        facilityRepository.saveAll(demoFacilities);

        List<Project> projects = projectRepository.findAll();
        List<WorkZone> zones = workZoneRepository.findAll();
        List<Vendor> vendors = vendorRepository.findAll();
        if (!projects.isEmpty() && !zones.isEmpty()) {
            WorksiteWelfareChecklist c = new WorksiteWelfareChecklist();
            c.setChecklistCode(String.format("WCHK-%d-%05d", java.time.Year.now().getValue(), checklistRepository.getNextChecklistSequence()));
            c.setProject(projects.get(0));
            c.setWorkZone(zones.get(0));
            c.setVendor(!vendors.isEmpty() ? vendors.get(0) : null);
            c.setAssessedBy(admin);
            c.setDrinkingWaterStatus(WelfareProvisionStatus.AVAILABLE_VERIFIED);
            c.setSanitationStatus(WelfareProvisionStatus.AVAILABLE_VERIFIED);
            c.setShadedRestAreaAvailable(true);
            c.setFirstAidKitAvailable(true);
            c.setNearbyGovtHospitalPosted(true);
            c.setCscWelfareNoticePosted(true);
            c.setOverallComplianceStatus(WelfareComplianceStatus.COMPLIANT);
            c.setObservations("Verified potable RO water dispenser, sanitation block, first-aid box, and posted 108/e-Sevai emergency signage.");
            checklistRepository.save(c);
        }

        log.info("Seeded {} curated Worker Support essential facilities and baseline worksite welfare checklist.", demoFacilities.size());
    }

    private EssentialFacility buildFacility(
        String code, String name, FacilityCategory category, String subCategory,
        FacilityOwnershipType ownership, String desc,
        String addr, String locality, String district, String state, String pincode,
        String lat, String lng, String priceRange, String minP, String maxP,
        Boolean veg, Boolean nonVeg, String hours, String phone, String emergency,
        String rating, Integer reviews, FacilityAvailabilityStatus avail, boolean confirmed, User admin
    ) {
        EssentialFacility f = new EssentialFacility();
        String resolvedCode = code != null
            ? code
            : String.format("FAC-%d-%05d", java.time.Year.now().getValue(), facilityRepository.getNextFacilitySequence());
        f.setFacilityCode(resolvedCode);
        f.setName(name);
        f.setCategory(category);
        f.setSubCategory(subCategory);
        f.setOwnershipType(ownership);
        f.setDescription(desc);
        f.setAddressLine(addr);
        f.setLocality(locality);
        f.setDistrict(district);
        f.setState(state);
        f.setPincode(pincode);
        f.setLatitude(new BigDecimal(lat));
        f.setLongitude(new BigDecimal(lng));
        f.setPriceRangeLabel(priceRange);
        f.setPriceMinInr(minP != null ? new BigDecimal(minP) : null);
        f.setPriceMaxInr(maxP != null ? new BigDecimal(maxP) : null);
        f.setVegetarianOption(veg);
        f.setNonVegetarianOption(nonVeg);
        f.setOperatingHours(hours);
        f.setContactPhone(phone);
        f.setEmergencyPhone(emergency);
        f.setProviderRating(rating != null ? new BigDecimal(rating) : null);
        f.setProviderReviewCount(reviews);
        f.setAvailabilityStatus(avail);
        f.setAvailabilityConfirmedByProvider(confirmed);
        f.setDataProvider(FacilityDataProvider.ADMIN_CURATED);
        f.setVerificationStatus(FacilityVerificationStatus.VERIFIED);
        f.setVerifiedBy(admin);
        f.setLastVerifiedAt(Instant.now());
        return f;
    }
}
