import { RecentActivityItem } from './dashboard';

export interface CommandCenterKpis {
  totalProjects: number;
  activeProjects: number;
  completedProjects: number;
  delayedProjects: number;
  totalWorkZones: number;
  activeVendors: number;
  approvedWorkers: number;
  workersOnSite: number;
  pendingInspections: number;
  failedInspections: number;
  blockedAssignments: number;
  pendingMilestoneApprovals: number;
  openSafetyIncidents: number;
  outstandingCorrectiveActions: number;
}

export interface CommandProjectPerformance {
  projectId: string;
  projectCode: string;
  projectName: string;
  location: string;
  projectManagerName: string;
  assignedVendors: string[];
  startDate: string;
  targetEndDate: string;
  actualEndDate: string | null;
  plannedProgressPercent: number;
  actualProgressPercent: number | null;
  progressDataStatus: string;
  projectHealth: string;
  delayed: boolean;
  delayDays: number;
  delayStatus: string;
  qualityStatus: string;
  status: string;
  totalAssignments: number;
  completedAssignments: number;
  blockedAssignments: number;
}

export interface CommandMapZone {
  id: string;
  code: string;
  name: string;
  projectId: string;
  projectCode: string;
  projectName: string;
  pincode: string;
  locality: string;
  district: string;
  state: string;
  latitude: number | null;
  longitude: number | null;
  geofenceRadiusMeters: number | null;
  boundaryPolygonJson: string | null;
  zoneStatus: string;
  visualStatus: string;
  assignedVendors: string[];
  assignedVendorName: string | null;
  currentWorkType: string | null;
  activeWorkCount: number;
  totalAssignments: number;
  blockedWorkCount: number;
  completedWorkCount: number;
  delayedWorkCount: number;
  pendingInspectionsCount: number;
  openIncidentsCount: number;
  workersOnSiteCount: number;
  dependencyStatus: string;
  blockingReason: string | null;
}

export interface CommandVendorMetric {
  vendorId: string;
  vendorCode: string;
  companyName: string;
  vendorStatus: string;
  assignedWork: number;
  completedWork: number;
  onTimeCompleted: number;
  passedInspections: number;
  failedInspections: number;
  repeatedDefects: number;
  openCorrectiveActions: number;
  closedCorrectiveActions: number;
  pendingWork: number;
  blockedWork: number;
  activeWorkZones: number;
}

export interface AlertAcknowledgementItem {
  id: string;
  actorId: string | null;
  actorName: string;
  actorRole: string;
  actionType: string;
  comment: string | null;
  createdAt: string;
}

export interface OperationalAlertItem {
  id: string;
  alertCode: string;
  category: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFO';
  sourceModule: string;
  title: string;
  message: string;
  projectId: string | null;
  projectCode: string | null;
  projectName: string | null;
  workZoneId: string | null;
  workZoneCode: string | null;
  workZoneName: string | null;
  vendorId: string | null;
  vendorName: string | null;
  assignmentId: string | null;
  referenceType: string | null;
  referenceId: string | null;
  responsiblePersonName: string;
  responsiblePersonRole: string | null;
  status: 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED';
  resolutionNotes: string | null;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
  resolvedByName: string | null;
  resolutionHistory: AlertAcknowledgementItem[];
}

export interface CommandRoleSection {
  role: string;
  focusTitle: string;
  focusDescription: string;
  pendingManagerApprovals: number;
  securityAuditAlertsCount: number;
  suspendedWorkersCount: number;
  vendorAvailableWorkers: number;
  vendorAssignedWorkers: number;
  fieldEvidenceSubmittedCount: number;
  milestonesAwaitingFinancialReview: number;
  approvedPaymentAuthorizations: number;
  authorizedExpenditureTotal: number;
  disbursedExpenditureTotal: number;
  pendingPaymentRequestsCount: number;
}

export interface DashboardPreference {
  id: string;
  userId: string;
  defaultProjectId: string | null;
  autoRefreshEnabled: boolean;
  refreshIntervalSeconds: number;
  compactKpis: boolean;
  preferredMapLayer: string;
  savedFiltersJson: string | null;
  updatedAt: string;
}

export interface UpdateDashboardPreferencePayload {
  defaultProjectId?: string | null;
  autoRefreshEnabled?: boolean;
  refreshIntervalSeconds?: number;
  compactKpis?: boolean;
  preferredMapLayer?: string;
  savedFiltersJson?: string | null;
}

export interface CommandSyncMetadata {
  evaluatedAt: string;
  updateMode: 'CONTROLLED_POLLING' | string;
  recommendedPollingIntervalSeconds: number;
  autoRefreshEnabled: boolean;
}

export interface CommandCenterOverviewResponse {
  kpis: CommandCenterKpis;
  projectPerformance: CommandProjectPerformance[];
  mapZones: CommandMapZone[];
  vendorPerformance: CommandVendorMetric[];
  alerts: OperationalAlertItem[];
  totalAlertsCount: number;
  roleSection: CommandRoleSection;
  recentEvents: RecentActivityItem[];
  syncMetadata: CommandSyncMetadata;
  preferences: DashboardPreference;
}

export interface AlertFilterParams {
  projectId?: string;
  workZoneId?: string;
  vendorId?: string;
  severity?: string;
  category?: string;
  status?: string;
  search?: string;
}
