export type FacilityCategory =
  | 'FOOD'
  | 'ACCOMMODATION'
  | 'HEALTHCARE'
  | 'DRINKING_WATER'
  | 'SANITATION_REST'
  | 'GOVT_ASSISTANCE'
  | 'EDUCATION';

export type FacilityOwnershipType =
  | 'GOVERNMENT'
  | 'PRIVATE'
  | 'NGO'
  | 'COMMUNITY'
  | 'UNKNOWN';

export type FacilityAvailabilityStatus =
  | 'UNKNOWN'
  | 'CONFIRMED_AVAILABLE'
  | 'LIMITED'
  | 'UNAVAILABLE';

export type FacilityDataProvider =
  | 'OSM_OVERPASS'
  | 'ADMIN_CURATED'
  | 'STATE_DIRECTORY'
  | 'VENDOR_VERIFIED';

export type FacilityVerificationStatus =
  | 'VERIFIED'
  | 'UNVERIFIED'
  | 'NEEDS_VERIFICATION'
  | 'FLAGGED_UNSAFE'
  | 'OUT_OF_SERVICE';

export type FacilityIssueType =
  | 'UNSAFE_WATER'
  | 'NON_FUNCTIONAL'
  | 'CLOSED_PERMANENTLY'
  | 'WRONG_LOCATION'
  | 'OVERPRICED'
  | 'HYGIENE_CONCERN'
  | 'EMERGENCY_HAZARD'
  | 'OTHER';

export type FacilityIssueSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type FacilityIssueStatus = 'OPEN' | 'IN_REVIEW' | 'RESOLVED' | 'DISMISSED';

export type HousingSituation =
  | 'RENTED'
  | 'SITE_CAMP'
  | 'OWN_HOUSE'
  | 'HOMELESS_NEEDING_HOUSING'
  | 'UNDISCLOSED';

export type WelfareProvisionStatus = 'AVAILABLE_VERIFIED' | 'DEFICIENT' | 'UNAVAILABLE';

export type WelfareComplianceStatus = 'COMPLIANT' | 'ACTION_REQUIRED' | 'CRITICAL_DEFICIENCY';

export type WelfareNotificationCategory =
  | 'WELFARE_FACILITY'
  | 'GOVT_SCHEME'
  | 'SCHEME_DEADLINE'
  | 'ISSUE_RESOLUTION'
  | 'SITE_WELFARE';

export interface WorkerIdentitySummary {
  workerId: string;
  workerCode: string;
  fullName: string;
  jobRole: string | null;
  status: string | null;
  vendorId: string | null;
  vendorName: string | null;
  preferredLanguage: string;
}

export interface WorkerSupportAuthResponse {
  accessToken: string;
  tokenType: string;
  expiresInSeconds: number;
  worker: WorkerIdentitySummary;
}

export interface AssignedSite {
  assignmentId: string;
  projectId: string | null;
  projectCode: string | null;
  projectName: string | null;
  projectType: string | null;
  workZoneId: string | null;
  zoneCode: string | null;
  zoneName: string | null;
  pincode: string | null;
  locality: string | null;
  district: string | null;
  state: string | null;
  centerLatitude: number | null;
  centerLongitude: number | null;
  geofenceRadiusMeters: number | null;
  hasPolygonBoundary: boolean;
  boundaryPolygonJson: string | null;
  startDate: string | null;
  endDate: string | null;
  assignmentStatus: string | null;
  requiredRole: string | null;
  selected: boolean;
}

export interface WorkerSupportProfile {
  preferredLanguage: string;
  preferredProjectId: string | null;
  preferredWorkZoneId: string | null;
  homeState: string | null;
  currentState: string | null;
  maritalStatus: string | null;
  dependentsCount: number | null;
  hasSchoolGoingChildren: boolean | null;
  housingSituation: HousingSituation;
  rationCardStatus: string | null;
  eshramRegistered: boolean | null;
  tnuwwbRegistered: boolean | null;
  bocwRegistered: boolean | null;
  bankAccountActive: boolean | null;
  aadhaarSeeded: boolean | null;
  disabilitySupportNeeded: boolean | null;
  annualIncomeBand: string | null;
  profileConsentGranted: boolean;
  consentVersion: string | null;
  consentedAt: string | null;
  updatedAt: string | null;
}

export interface WorkerWelfareNotificationItem {
  id: string;
  notificationCode: string;
  category: WelfareNotificationCategory;
  title: string;
  message: string;
  referenceType: string | null;
  referenceId: string | null;
  deepLink: string | null;
  read: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface WorkerSupportHomeResponse {
  worker: WorkerIdentitySummary;
  selectedSite: AssignedSite | null;
  activeSites: AssignedSite[];
  locationSourceOptions: string[];
  hasAssignedSiteCoordinates: boolean;
  profile: WorkerSupportProfile;
  nearbyVerifiedFacilitiesCount: number;
  savedFacilitiesCount: number;
  activeSchemesCount: number;
  recommendationsCount: number;
  openIssueReportsCount: number;
  unreadNotificationsCount: number;
  recentNotifications: WorkerWelfareNotificationItem[];
  safetyNotice: string;
}

export interface FacilityItem {
  id: string;
  facilityCode: string;
  name: string;
  category: FacilityCategory;
  subCategory: string | null;
  ownershipType: FacilityOwnershipType;
  description: string | null;
  addressLine: string | null;
  locality: string | null;
  district: string | null;
  state: string | null;
  pincode: string | null;
  latitude: number;
  longitude: number;
  distanceMeters: number | null;
  distanceKm: number | null;
  savedByWorker: boolean;
  savedLabel: string | null;
  priceRangeLabel: string | null;
  priceMinInr: number | null;
  priceMaxInr: number | null;
  vegetarianOption: boolean | null;
  nonVegetarianOption: boolean | null;
  operatingHours: string | null;
  contactPhone: string | null;
  emergencyPhone: string | null;
  providerRating: number | null;
  providerReviewCount: number | null;
  availabilityStatus: FacilityAvailabilityStatus;
  availabilityConfirmedByProvider: boolean;
  dataProvider: FacilityDataProvider;
  providerPlaceId: string | null;
  sourceUrl: string | null;
  verificationStatus: FacilityVerificationStatus;
  lastVerifiedAt: string | null;
  openIssueCount: number;
}

export interface NearbyFacilitiesResponse {
  originLatitude: number | null;
  originLongitude: number | null;
  originLabel: string;
  originSource: string;
  radiusKm: number;
  totalCount: number;
  dataSourceStatus: 'LIVE_OSM_SYNCED' | 'DB_CACHE_ONLY' | 'OSM_UNAVAILABLE_FALLBACK';
  osmSyncMessage: string;
  facilities: FacilityItem[];
}

export interface LocationSearchCandidate {
  displayName: string;
  locality: string | null;
  district: string | null;
  state: string | null;
  pincode: string | null;
  latitude: number;
  longitude: number;
  source: string;
}

export interface RoutePoint {
  lat: number;
  lng: number;
}

export interface AlternativeRoute {
  routeIndex: number;
  distanceMeters: number;
  distanceKm: number;
  durationSeconds: number | null;
  polylinePoints: RoutePoint[];
}

export interface FacilityDirectionsResponse {
  facilityId: string;
  facilityCode: string;
  facilityName: string;
  facilityAddress: string | null;
  originLatitude: number;
  originLongitude: number;
  destinationLatitude: number;
  destinationLongitude: number;
  travelMode: 'WALKING' | 'DRIVING';
  routeStatus: 'OSRM_ROUTE_AVAILABLE' | 'HAVERSINE_STRAIGHT_LINE_FALLBACK';
  distanceMeters: number;
  distanceKm: number;
  durationSeconds: number | null;
  polylinePoints: RoutePoint[];
  routeGeoJsonCoordinates: number[][];
  alternativeRoutes: AlternativeRoute[];
  osmDirectionsUrl: string;
  geoUri: string;
  fallbackNotice: string | null;
}

export interface FacilityIssueReportItem {
  id: string;
  issueCode: string;
  facilityId: string;
  facilityCode: string;
  facilityName: string;
  facilityCategory: FacilityCategory;
  reportedByWorkerId: string | null;
  reportedByWorkerCode: string | null;
  reportedByWorkerName: string | null;
  projectId: string | null;
  workZoneId: string | null;
  issueType: FacilityIssueType;
  severity: FacilityIssueSeverity;
  description: string;
  status: FacilityIssueStatus;
  resolutionNotes: string | null;
  resolvedByName: string | null;
  createdAt: string;
  resolvedAt: string | null;
}

export interface DiscoverFacilitiesQuery {
  workerId?: string;
  lat?: number;
  lng?: number;
  radiusKm?: number;
  category?: FacilityCategory;
  search?: string;
  ownershipType?: FacilityOwnershipType;
  maxPriceInr?: number;
  minRating?: number;
  vegetarianOnly?: boolean;
  verifiedOnly?: boolean;
  syncOsm?: boolean;
}

export interface ReportFacilityIssuePayload {
  issueType: FacilityIssueType;
  severity: FacilityIssueSeverity;
  description: string;
  projectId?: string;
  workZoneId?: string;
}

export interface WorksiteWelfareChecklistItem {
  id: string;
  checklistCode: string;
  projectId: string;
  projectCode: string;
  projectName: string;
  workZoneId: string;
  workZoneCode: string;
  workZoneName: string;
  vendorId: string | null;
  vendorName: string | null;
  assessedByName: string | null;
  drinkingWaterStatus: WelfareProvisionStatus;
  sanitationStatus: WelfareProvisionStatus;
  shadedRestAreaAvailable: boolean;
  firstAidKitAvailable: boolean;
  nearbyGovtHospitalPosted: boolean;
  cscWelfareNoticePosted: boolean;
  overallComplianceStatus: WelfareComplianceStatus;
  observations: string | null;
  assessedAt: string;
}

export type GovernmentLevel = 'CENTRAL' | 'STATE';

export type SchemeCategory =
  | 'CONSTRUCTION_WELFARE'
  | 'UNORGANISED_WELFARE'
  | 'HOUSING'
  | 'EDUCATION_SCHOLARSHIP'
  | 'HEALTHCARE_INSURANCE'
  | 'PENSION_SOCIAL_SECURITY'
  | 'SKILL_EMPLOYMENT'
  | 'MATERNITY_FAMILY'
  | 'ACCIDENT_DISABILITY'
  | 'FOOD_RATION';

export type SchemeApplicationMode =
  | 'ONLINE_PORTAL'
  | 'CSC_ESEVAI'
  | 'LABOUR_OFFICE'
  | 'HYBRID';

export type SchemeStatus =
  | 'ACTIVE'
  | 'PAUSED'
  | 'CLOSED'
  | 'UPCOMING'
  | 'NEEDS_VERIFICATION';

export type SchemeInteractionType =
  | 'VIEWED'
  | 'BOOKMARKED'
  | 'REDIRECTED_OFFICIAL_PORTAL'
  | 'WORKER_REPORTED_APPLIED';

export type TranslationStatus = 'VERIFIED' | 'MACHINE_DRAFT';

export interface GovernmentSchemeItem {
  id: string;
  schemeCode: string;
  schemeName: string;
  governmentLevel: GovernmentLevel;
  stateCode: string | null;
  stateName: string | null;
  departmentName: string;
  category: SchemeCategory;
  requestedLanguage: string;
  resolvedLanguage: string;
  localizedFallbackUsed: boolean;
  translationStatus: TranslationStatus;
  shortSummary: string;
  benefitsSummary: string;
  financialAssistanceSummary: string | null;
  eligibilitySummary: string;
  requiredDocuments: string[];
  applicationSteps: string[];
  officialWebsiteUrl: string;
  officialApplicationUrl: string | null;
  helplineNumber: string | null;
  applicationMode: SchemeApplicationMode;
  schemeStatus: SchemeStatus;
  validFrom: string | null;
  validUntil: string | null;
  sourceReference: string;
  lastVerifiedAt: string | null;
  verifiedByName: string | null;
  currentVersion: number;
  verificationWarning: boolean;
  verificationWarningMessage: string | null;
  bookmarkedByWorker: boolean;
  workerReportedApplied: boolean;
  lastRedirectedAt: string | null;
  totalRedirectCount: number;
  updatedAt: string;
}

export interface GovernmentSchemeVersionItem {
  id: string;
  schemeId: string;
  versionNumber: number;
  changeSummary: string | null;
  verifiedAt: string;
  verifiedByName: string | null;
  snapshotJson: string;
}

export interface SchemeInteractionItem {
  id: string;
  schemeId: string;
  schemeCode: string;
  schemeName: string;
  interactionType: SchemeInteractionType;
  officialUrlVisited: string | null;
  notes: string | null;
  createdAt: string;
}

export interface SchemeStateSummary {
  stateCode: string;
  stateName: string;
  schemeCount: number;
}

export interface SchemeCatalogueResponse {
  schemes: GovernmentSchemeItem[];
  totalCount: number;
  activeCount: number;
  selectedLanguage: string;
  availableStates: SchemeStateSummary[];
  availableCategories: string[];
  disclaimerNotice: string;
}

export interface DiscoverSchemesQuery {
  workerId?: string;
  governmentLevel?: GovernmentLevel;
  stateCode?: string;
  category?: SchemeCategory;
  status?: SchemeStatus;
  search?: string;
  bookmarkedOnly?: boolean;
  languageCode?: string;
}

export interface CreateGovernmentSchemePayload {
  schemeName: string;
  governmentLevel: GovernmentLevel;
  stateCode?: string;
  stateName?: string;
  departmentName: string;
  category: SchemeCategory;
  shortSummary: string;
  benefitsSummary: string;
  financialAssistanceSummary?: string;
  eligibilitySummary: string;
  requiredDocuments: string[];
  applicationSteps: string[];
  officialWebsiteUrl: string;
  officialApplicationUrl?: string;
  helplineNumber?: string;
  applicationMode: SchemeApplicationMode;
  schemeStatus: SchemeStatus;
  validFrom?: string;
  validUntil?: string;
  sourceReference: string;
  changeSummary?: string;
}

export type EligibilityTier =
  | 'LIKELY_ELIGIBLE'
  | 'POTENTIALLY_ELIGIBLE'
  | 'MISSING_REQUIREMENTS'
  | 'NOT_ELIGIBLE'
  | 'CHECK_OFFICIAL_PORTAL';

export interface WorkerSupportProfileResponse {
  profile: WorkerSupportProfile;
  workerCode: string;
  workerName: string;
  computedAgeYears: number | null;
  assignedSiteState: string | null;
  consentPolicyVersion: string;
  consentNotice: string;
}

export interface UpdateWorkerSupportProfilePayload {
  preferredLanguage?: string;
  homeState?: string;
  currentState?: string;
  maritalStatus?: string;
  dependentsCount?: number | null;
  hasSchoolGoingChildren?: boolean | null;
  housingSituation?: HousingSituation;
  rationCardStatus?: string;
  eshramRegistered?: boolean | null;
  tnuwwbRegistered?: boolean | null;
  bocwRegistered?: boolean | null;
  bankAccountActive?: boolean | null;
  aadhaarSeeded?: boolean | null;
  disabilitySupportNeeded?: boolean | null;
  annualIncomeBand?: string;
  profileConsentGranted: boolean;
  consentVersion?: string;
}

export interface SchemeRecommendationItem {
  id: string;
  schemeId: string;
  schemeCode: string;
  schemeName: string;
  governmentLevel: GovernmentLevel;
  stateCode: string | null;
  stateName: string | null;
  departmentName: string;
  category: SchemeCategory;
  schemeStatus: SchemeStatus;
  applicationMode: SchemeApplicationMode;
  shortSummary: string;
  financialAssistanceSummary: string | null;
  officialWebsiteUrl: string;
  officialApplicationUrl: string | null;
  helplineNumber: string | null;
  evaluatedSchemeVersion: number;
  schemeUpdatedSinceEvaluation: boolean;
  eligibilityTier: EligibilityTier;
  matchedRules: string[];
  missingRequirements: string[];
  ruleExplanation: string;
  bookmarkedByWorker: boolean;
  workerReportedApplied: boolean;
  totalRedirectCount: number;
  evaluatedAt: string;
}

export interface WorkerRecommendationsResponse {
  profileConsentGranted: boolean;
  workerCode: string;
  workerName: string;
  workerAgeYears: number | null;
  homeState: string | null;
  currentState: string | null;
  lastEvaluatedAt: string | null;
  totalEvaluatedCount: number;
  tierCounts: Record<string, number>;
  recommendations: SchemeRecommendationItem[];
  transparencyNotice: string;
}

export type AssistantGroundingMode = 'AI_SERVICE_GROUNDED' | 'SPRING_DETERMINISTIC_FALLBACK';

export interface AssistantSuggestedAction {
  label: string;
  actionType: 'INTERNAL_ROUTE' | 'OFFICIAL_HTTPS_URL' | 'PHONE_CALL' | string;
  target: string;
}

export interface WelfareAssistantQueryPayload {
  queryText: string;
  languageCode?: string;
  lat?: number;
  lng?: number;
  radiusKm?: number;
}

export interface WelfareAssistantQueryResponse {
  logId: string;
  detectedIntent: string;
  groundingMode: AssistantGroundingMode;
  languageCode: string;
  queryText: string;
  answerText: string;
  citedFacilities: FacilityItem[];
  citedSchemes: GovernmentSchemeItem[];
  suggestedActions: AssistantSuggestedAction[];
  followUpPrompts: string[];
  groundingDisclaimer: string;
  createdAt: string;
}

export interface WelfareAssistantLogItem {
  id: string;
  detectedIntent: string;
  groundingMode: AssistantGroundingMode;
  languageCode: string;
  queryText: string;
  answerText: string;
  referencedFacilityIds: string[];
  referencedSchemeIds: string[];
  createdAt: string;
}

export interface CreateWorksiteChecklistPayload {
  projectId: string;
  workZoneId: string;
  vendorId?: string;
  drinkingWaterStatus: WelfareProvisionStatus;
  sanitationStatus: WelfareProvisionStatus;
  shadedRestAreaAvailable: boolean;
  firstAidKitAvailable: boolean;
  nearbyGovtHospitalPosted: boolean;
  cscWelfareNoticePosted: boolean;
  observations?: string;
}

export interface ResolveFacilityIssuePayload {
  status: FacilityIssueStatus;
  resolutionNotes?: string;
  updatedFacilityStatus?: FacilityVerificationStatus;
}

export interface CreateFacilityPayload {
  name: string;
  category: FacilityCategory;
  subCategory?: string;
  ownershipType: FacilityOwnershipType;
  description?: string;
  addressLine?: string;
  locality?: string;
  district?: string;
  state?: string;
  pincode?: string;
  latitude: number;
  longitude: number;
  priceRangeLabel?: string;
  vegetarianOption?: boolean;
  nonVegetarianOption?: boolean;
  operatingHours?: string;
  contactPhone?: string;
  emergencyPhone?: string;
  availabilityStatus?: FacilityAvailabilityStatus;
  availabilityConfirmedByProvider?: boolean;
  sourceUrl?: string;
}

export interface VerifyFacilityPayload {
  verificationStatus: FacilityVerificationStatus;
  availabilityStatus?: FacilityAvailabilityStatus;
  availabilityConfirmedByProvider?: boolean;
  operatingHours?: string;
  priceRangeLabel?: string;
}

export type UpdateGovernmentSchemePayload = Omit<CreateGovernmentSchemePayload, 'schemeStatus'> & {
  changeSummary: string;
};




