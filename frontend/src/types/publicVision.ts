export type PublicPublicationStatus =
  | 'DRAFT'
  | 'PENDING_REVIEW'
  | 'APPROVED'
  | 'PUBLISHED'
  | 'UNPUBLISHED'
  | 'ARCHIVED';

export type PublicProjectStatus =
  | 'NOT_STARTED'
  | 'PLANNED'
  | 'IN_PROGRESS'
  | 'AWAITING_INSPECTION'
  | 'APPROVED'
  | 'COMPLETED'
  | 'ON_HOLD'
  | 'DELAYED';

export type PublicMediaType =
  | 'ACTUAL_SITE_PHOTO'
  | 'AI_GENERATED_VISUALIZATION'
  | 'APPROVED_ENGINEERING_RENDER'
  | 'APPROVED_3D_MODEL'
  | 'ILLUSTRATIVE_DIAGRAM';

export type PublicMediaApprovalStatus =
  | 'DRAFT'
  | 'PENDING_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'PUBLISHED';

export type PublicTimelineEventType =
  | 'ANNOUNCEMENT'
  | 'PLANNING'
  | 'ALLOCATION'
  | 'COMMENCEMENT'
  | 'MILESTONE'
  | 'INSPECTION'
  | 'COMPLETION'
  | 'PUBLIC_UPDATE';

export interface PublicStats {
  totalPublishedProjects: number;
  ongoingProjects: number;
  completedProjects: number;
  publishedWorkZones: number;
  verifiedMilestones: number;
  lastVerifiedAt: string | null;
}

export interface PublicProjectCard {
  publicId: string;
  title: string;
  summary: string | null;
  category: string;
  publicAuthority: string | null;
  cityLocality: string | null;
  state: string | null;
  primaryPincode: string | null;
  status: PublicProjectStatus;
  startDate: string | null;
  targetCompletionDate: string | null;
  lastVerifiedUpdate: string | null;
  publishedProgressPercent: number | null;
  progressBasisLabel: string;
  heroImageUrl: string | null;
  heroImageMediaType: PublicMediaType | null;
  heroImageSourceLabel: string | null;
  heroImageDisclosure: string | null;
  featured: boolean;
  demonstration: boolean;
  hasApproved3dModel: boolean;
  publishedWorkZonesCount: number;
  publishedMilestonesCount: number;
}

export interface PublicProgress {
  publicId: string;
  overallStatus: PublicProjectStatus;
  overallProgressPercent: number | null;
  progressAvailable: boolean;
  measurementBasis: string;
  totalPublishedMilestones: number;
  completedMilestones: number;
  inProgressMilestones: number;
  upcomingMilestones: number;
  delayedMilestones: number;
  totalWorkZones: number;
  completedWorkZones: number;
  lastInspectionUpdateAt: string | null;
  lastPublishedUpdateAt: string | null;
}

export interface PublicProjectDetail {
  publicId: string;
  title: string;
  summary: string | null;
  category: string;
  publicAuthority: string | null;
  cityLocality: string | null;
  district: string | null;
  state: string | null;
  region: string | null;
  primaryPincode: string | null;
  status: PublicProjectStatus;
  startDate: string | null;
  targetCompletionDate: string | null;
  actualCompletionDate: string | null;
  publishedAt: string | null;
  lastVerifiedUpdate: string | null;
  budgetDisclosed: boolean;
  approvedPublicBudget: number | null;
  progressDisclosureNote: string | null;
  featured: boolean;
  demonstration: boolean;
  hasApproved3dModel: boolean;
  progress: PublicProgress;
  publishedWorkZonesCount: number;
  publishedMediaCount: number;
}

export interface PublicMilestone {
  milestoneReference: string;
  sequenceNumber: number;
  title: string;
  description: string | null;
  milestoneType: string;
  publicStatus: PublicProjectStatus;
  plannedStartDate: string | null;
  plannedEndDate: string | null;
  actualCompletionDate: string | null;
  delayed: boolean;
  publishedAt: string | null;
}

export interface PublicTimelineEvent {
  eventId: string;
  eventType: PublicTimelineEventType;
  eventDate: string;
  title: string;
  description: string | null;
  sourceLabel: string;
}

export interface PublicMediaItem {
  mediaCode: string;
  projectPublicId: string;
  projectTitle: string;
  mediaType: PublicMediaType;
  title: string;
  caption: string | null;
  sourceLabel: string;
  disclosureText: string;
  demonstration: boolean;
  capturedAt: string | null;
  publishedAt: string | null;
  mimeType: string;
  contentUrl: string;
}

export interface PublicModelSummary {
  modelCode: string;
  title: string;
  caption: string | null;
  modelClassification: string;
  sourceLabel: string;
  disclosureText: string;
  format: string;
  publishedAt: string | null;
  contentUrl: string;
}

export interface PublicMapZone {
  zoneCode: string;
  zoneName: string;
  projectPublicId: string;
  projectTitle: string;
  pincode: string;
  locality: string | null;
  district: string | null;
  state: string | null;
  publicStatus: PublicProjectStatus;
  latitude: number;
  longitude: number;
  geofenceRadiusMeters: number | null;
  boundaryPolygonJson: string | null;
}

export interface PublicOverviewResponse {
  stats: PublicStats;
  featuredProjects: PublicProjectCard[];
  ongoingProjects: PublicProjectCard[];
  completedProjects: PublicProjectCard[];
  mapPreviewZones: PublicMapZone[];
  previewMedia: PublicMediaItem[];
  availableCategories: string[];
  availableCities: string[];
  hasApproved3dModels: boolean;
}

export interface PublicDirectoryPage {
  content: PublicProjectCard[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

export interface MilestoneCurationItem {
  milestoneId: string;
  milestoneCode: string;
  sequenceNumber: number;
  internalTitle: string;
  internalStatus: string;
  plannedEndDate: string | null;
  disclosedPublicly: boolean;
  publicTitle: string | null;
  publicDescription: string | null;
  publicStatusOverride: PublicProjectStatus | null;
  displayOrder: number;
  publishedAt: string | null;
}

export interface TimelineCurationItem {
  id: string;
  eventType: PublicTimelineEventType;
  eventDate: string;
  title: string;
  description: string | null;
  sourceLabel: string;
  published: boolean;
}

export interface MediaCurationItem {
  id: string;
  publicMediaCode: string;
  mediaType: PublicMediaType;
  approvalStatus: PublicMediaApprovalStatus;
  title: string;
  caption: string | null;
  sourceLabel: string;
  disclosureText: string;
  demonstration: boolean;
  capturedAt: string | null;
  publishedAt: string | null;
  publicContentUrl: string | null;
}

export interface EvidenceCandidateItem {
  evidenceId: string;
  evidenceCode: string;
  category: string;
  description: string | null;
  captureTimestamp: string | null;
  reviewStatus: string;
}

export interface PublicPublicationConfig {
  profileId: string | null;
  projectId: string;
  projectCode: string;
  publicCode: string | null;
  publicationStatus: PublicPublicationStatus;
  publicTitle: string;
  publicSummary: string | null;
  publicAuthority: string | null;
  cityLocality: string | null;
  publicCategory: string;
  publicStatusOverride: PublicProjectStatus | null;
  resolvedPublicStatus: PublicProjectStatus | null;
  featured: boolean;
  featuredRank: number | null;
  demonstration: boolean;
  showBudget: boolean;
  progressDisclosureNote: string | null;
  heroMediaCode: string | null;
  submittedAt: string | null;
  approvedAt: string | null;
  publishedAt: string | null;
  lastVerifiedAt: string | null;
  rejectionReason: string | null;
  milestones: MilestoneCurationItem[];
  timelineEvents: TimelineCurationItem[];
  mediaAssets: MediaCurationItem[];
  evidenceCandidates: EvidenceCandidateItem[];
}

export type CitizenReportCategory =
  | 'ROAD_DAMAGE'
  | 'WATER_LEAK'
  | 'SAFETY_HAZARD'
  | 'DRAINAGE_BLOCK'
  | 'SIGNAL_OUTAGE'
  | 'NOISE_DUST'
  | 'GENERAL_FEEDBACK';

export type CitizenReportStatus =
  | 'SUBMITTED'
  | 'ACKNOWLEDGED'
  | 'IN_REVIEW'
  | 'ACTION_ASSIGNED'
  | 'RESOLVED'
  | 'CLOSED'
  | 'REJECTED';

export type CitizenReportPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface SubmitCitizenReportPayload {
  publicProjectId?: string;
  workZoneId?: string;
  category: CitizenReportCategory;
  title: string;
  description: string;
  locality?: string;
  pinCode?: string;
  latitude?: number;
  longitude?: number;
  reporterName?: string;
  reporterContact?: string;
  priority?: CitizenReportPriority;
}

export interface PublicCitizenReport {
  id: string;
  reportCode: string;
  publicProjectId: string | null;
  projectTitle: string | null;
  category: CitizenReportCategory;
  title: string;
  description: string;
  locality: string | null;
  pinCode: string | null;
  latitude: number | null;
  longitude: number | null;
  reporterDisplay: string;
  status: CitizenReportStatus;
  priority: CitizenReportPriority;
  resolutionNotes: string | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CitizenReportPage {
  content: PublicCitizenReport[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}
