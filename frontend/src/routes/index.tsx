import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { PublicVisionLayout } from '../layouts/PublicVisionLayout';
import { LoginPage } from '../pages/LoginPage';
import { ProtectedRoute } from '../auth/ProtectedRoute';
import { PermissionGuard } from '../auth/PermissionGuard';
import { RoleGuard } from '../auth/RoleGuard';
import { ErrorBoundary } from '../components/common/ErrorBoundary';
import { useAuth } from '../auth/useAuth';

function lazyPage<T extends Record<string, React.ComponentType<any>>, K extends keyof T>(
  loader: () => Promise<T>,
  exportName: K
) {
  return lazy(async () => {
    const mod = await loader();
    return { default: mod[exportName] };
  });
}

const PublicLandingPage = lazyPage(() => import('../pages/public/PublicLandingPage'), 'PublicLandingPage');
const PublicDirectoryPage = lazyPage(() => import('../pages/public/PublicDirectoryPage'), 'PublicDirectoryPage');
const PublicProjectDetailPage = lazyPage(() => import('../pages/public/PublicProjectDetailPage'), 'PublicProjectDetailPage');
const PublicProject3DPage = lazyPage(() => import('../pages/public/PublicProject3DPage'), 'PublicProject3DPage');
const PublicSettingsPage = lazyPage(() => import('../pages/public/PublicSettingsPage'), 'PublicSettingsPage');

const WorkerSupportLoginPage = lazyPage(() => import('../pages/workersupport/WorkerSupportLoginPage'), 'WorkerSupportLoginPage');
const WorkerSupportLayout = lazyPage(() => import('../pages/workersupport/WorkerSupportLayout'), 'WorkerSupportLayout');
const WorkerSupportHomePage = lazyPage(() => import('../pages/workersupport/WorkerSupportHomePage'), 'WorkerSupportHomePage');
const WorkerSupportNearbyPage = lazyPage(() => import('../pages/workersupport/WorkerSupportExplorerPages'), 'WorkerSupportNearbyPage');
const WorkerSupportFoodStayPage = lazyPage(() => import('../pages/workersupport/WorkerSupportExplorerPages'), 'WorkerSupportFoodStayPage');
const WorkerSupportHealthcarePage = lazyPage(() => import('../pages/workersupport/WorkerSupportExplorerPages'), 'WorkerSupportHealthcarePage');
const WorkerSupportSavedPage = lazyPage(() => import('../pages/workersupport/WorkerSupportSavedPage'), 'WorkerSupportSavedPage');
const WorkerSupportSchemesPage = lazyPage(() => import('../pages/workersupport/WorkerSupportSchemesPage'), 'WorkerSupportSchemesPage');
const WorkerSupportRecommendationsPage = lazyPage(() => import('../pages/workersupport/WorkerSupportRecommendationsPage'), 'WorkerSupportRecommendationsPage');
const WorkerSupportHelpPage = lazyPage(() => import('../pages/workersupport/WorkerSupportHelpPage'), 'WorkerSupportHelpPage');
const WorkerSupportModulePreviewPage = lazyPage(() => import('../pages/workersupport/WorkerSupportModulePreviewPage'), 'WorkerSupportModulePreviewPage');

const OverviewPage = lazyPage(() => import('../pages/OverviewPage'), 'OverviewPage');
const CommandCenterPage = lazyPage(() => import('../pages/CommandCenterPage'), 'CommandCenterPage');
const ProjectsPage = lazyPage(() => import('../pages/ProjectsPage'), 'ProjectsPage');
const ProjectDetailPage = lazyPage(() => import('../pages/ProjectDetailPage'), 'ProjectDetailPage');
const ProjectActivityPage = lazyPage(() => import('../pages/ProjectActivityPage'), 'ProjectActivityPage');
const WorkZonesPage = lazyPage(() => import('../pages/WorkZonesPage'), 'WorkZonesPage');
const WorkAllocationPage = lazyPage(() => import('../pages/WorkAllocationPage'), 'WorkAllocationPage');
const WorkAssignmentDetailPage = lazyPage(() => import('../pages/WorkAssignmentDetailPage'), 'WorkAssignmentDetailPage');
const WorkDependenciesPage = lazyPage(() => import('../pages/WorkDependenciesPage'), 'WorkDependenciesPage');
const VendorWorkPage = lazyPage(() => import('../pages/VendorWorkPage'), 'VendorWorkPage');
const VendorsPage = lazyPage(() => import('../pages/VendorsPage'), 'VendorsPage');
const VendorDetailPage = lazyPage(() => import('../pages/VendorDetailPage'), 'VendorDetailPage');
const VendorActivityPage = lazyPage(() => import('../pages/VendorActivityPage'), 'VendorActivityPage');
const WorkerTrustDashboardPage = lazyPage(() => import('../pages/workertrust/WorkerTrustDashboardPage'), 'WorkerTrustDashboardPage');
const IntelligenceSuitePage = lazyPage(() => import('../pages/intelligence/IntelligenceSuitePage'), 'IntelligenceSuitePage');
const SmartBidHubPage = lazyPage(() => import('../pages/smartbid/SmartBidHubPage'), 'SmartBidHubPage');
const NanoStudioPage = lazyPage(() => import('../pages/NanoStudioPage'), 'NanoStudioPage');
const QualityInspectionPage = lazyPage(() => import('../pages/QualityInspectionPage'), 'QualityInspectionPage');
const HumanReviewQueuePage = lazyPage(() => import('../pages/HumanReviewQueuePage'), 'HumanReviewQueuePage');
const InspectionWorkspacePage = lazyPage(() => import('../pages/InspectionWorkspacePage'), 'InspectionWorkspacePage');
const CorrectiveActionsPage = lazyPage(() => import('../pages/CorrectiveActionsPage'), 'CorrectiveActionsPage');
const VendorCorrectiveActionsPage = lazyPage(() => import('../pages/VendorCorrectiveActionsPage'), 'VendorCorrectiveActionsPage');
const EvidencePage = lazyPage(() => import('../pages/EvidencePage'), 'EvidencePage');
const MilestonesPage = lazyPage(() => import('../pages/MilestonesPage'), 'MilestonesPage');
const AnalyticsPage = lazyPage(() => import('../pages/AnalyticsPage'), 'AnalyticsPage');
const VendorAnalyticsDirectoryPage = lazyPage(() => import('../pages/VendorAnalyticsDirectoryPage'), 'VendorAnalyticsDirectoryPage');
const VendorPerformanceDetailPage = lazyPage(() => import('../pages/VendorPerformanceDetailPage'), 'VendorPerformanceDetailPage');
const VendorComparisonPage = lazyPage(() => import('../pages/VendorComparisonPage'), 'VendorComparisonPage');
const ProjectAnalyticsPage = lazyPage(() => import('../pages/ProjectAnalyticsPage'), 'ProjectAnalyticsPage');
const ReportsPage = lazyPage(() => import('../pages/ReportsPage'), 'ReportsPage');
const AuditTrailPage = lazyPage(() => import('../pages/AuditTrailPage'), 'AuditTrailPage');
const UserManagementPage = lazyPage(() => import('../pages/UserManagementPage'), 'UserManagementPage');
const ProfilePage = lazyPage(() => import('../pages/ProfilePage'), 'ProfilePage');
const SettingsPage = lazyPage(() => import('../pages/SettingsPage'), 'SettingsPage');
const UnauthorizedPage = lazyPage(() => import('../pages/UnauthorizedPage'), 'UnauthorizedPage');
const NotFoundPage = lazyPage(() => import('../pages/NotFoundPage'), 'NotFoundPage');

const RouteLoadingFallback: React.FC = () => (
  <div role="status" aria-label="Loading module" className="min-h-[50vh] flex items-center justify-center p-8">
    <div className="liquid-glass-panel rounded-2xl px-6 py-4 flex items-center gap-3 shadow-sm border border-surface-border">
      <span className="w-4 h-4 rounded-full border-2 border-[#1F3FAC] border-t-transparent animate-spin" aria-hidden="true" />
      <span className="text-xs font-semibold text-ink-secondary">Loading workspace module...</span>
    </div>
  </div>
);

export const AppRoutes: React.FC = () => {
  const { isAuthenticated, user } = useAuth();

  const getRoleLandingRoute = (role?: string) => {
    switch (role) {
      case 'PLATFORM_ADMIN': return '/overview';
      case 'PROJECT_MANAGER': return '/overview';
      case 'VENDOR': return '/my-work';
      case 'FIELD_ENGINEER': return '/quality-inspection';
      case 'FINANCE_OFFICER': return '/milestones';
      default: return '/overview';
    }
  };

  return (
    <ErrorBoundary variant="route">
      <Suspense fallback={<RouteLoadingFallback />}>
        <Routes>
      {/* Public Routes */}
      <Route 
        path="/login" 
        element={
          isAuthenticated 
            ? <Navigate to={getRoleLandingRoute(user?.role)} replace /> 
            : <LoginPage />
        } 
      />
      <Route path="/unauthorized" element={<UnauthorizedPage />} />

      {/* Public Transparency Mode (InfraPulse Public Vision - Unauthenticated Read-Only Portal) */}
      <Route path="/public" element={<PublicVisionLayout />}>
        <Route index element={<PublicLandingPage />} />
        <Route path="projects" element={<PublicDirectoryPage />} />
        <Route path="projects/:publicId" element={<PublicProjectDetailPage />} />
        <Route path="projects/:publicId/3d" element={<PublicProject3DPage />} />
        <Route path="settings" element={<PublicSettingsPage />} />
      </Route>

      {/* Mobile-First Worker Support & Welfare Self-Service Experience (Non-Admin Role Scope) */}
      <Route path="/worker-support/login" element={<WorkerSupportLoginPage />} />
      <Route path="/worker-support" element={<WorkerSupportLayout />}>
        <Route index element={<WorkerSupportHomePage />} />
        <Route path="nearby" element={<WorkerSupportNearbyPage />} />
        <Route path="food-stay" element={<WorkerSupportFoodStayPage />} />
        <Route path="healthcare" element={<WorkerSupportHealthcarePage />} />
        <Route path="saved" element={<WorkerSupportSavedPage />} />
        <Route path="schemes" element={<WorkerSupportSchemesPage />} />
        <Route path="recommendations" element={<WorkerSupportRecommendationsPage />} />
        <Route path="assistant" element={<WorkerSupportModulePreviewPage module="assistant" />} />
        <Route path="help" element={<WorkerSupportHelpPage />} />
      </Route>

      {/* Protected Routes */}
      <Route element={<ProtectedRoute />}>
        <Route element={<DashboardLayout />}>
          <Route index element={<Navigate to="/overview" replace />} />

          {/* Overview & Command Center */}
          <Route 
            path="overview" 
            element={
              <PermissionGuard requiredPermission="VIEW_OVERVIEW">
                <OverviewPage />
              </PermissionGuard>
            } 
          />
          <Route 
            path="command-center" 
            element={
              <RoleGuard allowedRoles={['PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER', 'FINANCE_OFFICER']}>
                <CommandCenterPage />
              </RoleGuard>
            } 
          />

          {/* Projects */}
          <Route 
            path="projects" 
            element={
              <PermissionGuard requiredPermission="VIEW_PROJECTS">
                <ProjectsPage />
              </PermissionGuard>
            } 
          />
          <Route 
            path="projects/:id" 
            element={
              <PermissionGuard requiredPermission="VIEW_PROJECTS">
                <ProjectDetailPage />
              </PermissionGuard>
            } 
          />
          <Route 
            path="projects/:id/activity" 
            element={
              <PermissionGuard requiredPermission="VIEW_PROJECTS">
                <ProjectActivityPage />
              </PermissionGuard>
            } 
          />

          {/* Work Zones */}
          <Route 
            path="work-zones" 
            element={
              <PermissionGuard requiredPermission="VIEW_WORK_ZONES">
                <WorkZonesPage />
              </PermissionGuard>
            } 
          />

          {/* Work Allocation Ledger & Creation */}
          <Route 
            path="work-allocation" 
            element={
              <PermissionGuard requiredPermission="VIEW_ASSIGNED_WORK">
                <WorkAllocationPage />
              </PermissionGuard>
            } 
          />
          <Route 
            path="work-allocation/:id" 
            element={
              <PermissionGuard requiredPermission="VIEW_ASSIGNED_WORK">
                <WorkAssignmentDetailPage />
              </PermissionGuard>
            } 
          />
          <Route 
            path="work-assignments/:id" 
            element={
              <PermissionGuard requiredPermission="VIEW_ASSIGNED_WORK">
                <WorkAssignmentDetailPage />
              </PermissionGuard>
            } 
          />

          {/* Stage 6 Work Type Dependencies */}
          <Route 
            path="work-dependencies" 
            element={
              <PermissionGuard requiredPermission="DEPENDENCY_VIEW">
                <WorkDependenciesPage />
              </PermissionGuard>
            } 
          />

          {/* Vendor Portal: My Work Orders */}
          <Route 
            path="my-work" 
            element={
              <RoleGuard allowedRoles={['VENDOR']}>
                <PermissionGuard requiredPermission="VIEW_ASSIGNED_WORK">
                  <VendorWorkPage />
                </PermissionGuard>
              </RoleGuard>
            } 
          />

          {/* Vendors */}
          <Route 
            path="vendors" 
            element={
              <PermissionGuard requiredPermission="VENDOR_VIEW">
                <VendorsPage />
              </PermissionGuard>
            } 
          />
          <Route 
            path="vendors/:id" 
            element={
              <PermissionGuard requiredPermission="VENDOR_VIEW">
                <VendorDetailPage />
              </PermissionGuard>
            } 
          />
          <Route 
            path="vendors/:id/activity" 
            element={
              <PermissionGuard requiredPermission="VIEW_ASSIGNED_WORK">
                <VendorActivityPage />
              </PermissionGuard>
            } 
          />

          {/* WorkerTrust Workforce Management & Site Safety */}
          <Route 
            path="workertrust" 
            element={
              <PermissionGuard requiredPermission="WORKER_VIEW">
                <WorkerTrustDashboardPage />
              </PermissionGuard>
            } 
          />

          {/* InfraPulse Intelligence Suite */}
          <Route 
            path="intelligence" 
            element={
              <PermissionGuard requiredPermission="VIEW_PROJECTS">
                <IntelligenceSuitePage />
              </PermissionGuard>
            } 
          />

          {/* Nano Banana Visual Studio */}
          <Route
            path="nano-studio"
            element={
              <PermissionGuard requiredPermission="INTELLIGENCE_VIEW">
                <NanoStudioPage />
              </PermissionGuard>
            }
          />

          {/* Quality Inspection */}
          <Route 
            path="quality-inspection" 
            element={
              <PermissionGuard requiredPermission="REVIEW_EVIDENCE">
                <QualityInspectionPage />
              </PermissionGuard>
            } 
          />

          {/* Stage 11: Human Review Queue & Inspection Workspace */}
          <Route 
            path="human-review" 
            element={
              <PermissionGuard requiredPermission="REVIEW_EVIDENCE">
                <HumanReviewQueuePage />
              </PermissionGuard>
            } 
          />
          <Route 
            path="human-review/:reviewId" 
            element={
              <PermissionGuard requiredPermission="REVIEW_EVIDENCE">
                <InspectionWorkspacePage />
              </PermissionGuard>
            } 
          />

          {/* Stage 11: Corrective Actions */}
          <Route 
            path="corrective-actions" 
            element={
              <PermissionGuard requiredPermission="REVIEW_EVIDENCE">
                <CorrectiveActionsPage />
              </PermissionGuard>
            } 
          />
          <Route 
            path="my-corrective-actions" 
            element={
              <RoleGuard allowedRoles={['VENDOR']}>
                <PermissionGuard requiredPermission="VIEW_ASSIGNED_WORK">
                  <VendorCorrectiveActionsPage />
                </PermissionGuard>
              </RoleGuard>
            } 
          />

          {/* Evidence Center */}
          <Route 
            path="evidence" 
            element={
              <PermissionGuard requiredPermission="SUBMIT_EVIDENCE">
                <EvidencePage />
              </PermissionGuard>
            } 
          />

          {/* Milestones & Payments */}
          <Route 
            path="milestones" 
            element={
              <PermissionGuard requiredPermission="VIEW_MILESTONES">
                <MilestonesPage />
              </PermissionGuard>
            } 
          />

          {/* Analytics Hub */}
          <Route 
            path="analytics" 
            element={
              <PermissionGuard requiredPermission="VIEW_ANALYTICS">
                <AnalyticsPage />
              </PermissionGuard>
            } 
          />
          <Route 
            path="analytics/vendors" 
            element={
              <PermissionGuard requiredPermission="VIEW_ANALYTICS">
                <VendorAnalyticsDirectoryPage />
              </PermissionGuard>
            } 
          />
          <Route 
            path="analytics/vendors/:id" 
            element={
              <PermissionGuard requiredPermission="VIEW_ANALYTICS">
                <VendorPerformanceDetailPage />
              </PermissionGuard>
            } 
          />
          <Route 
            path="analytics/vendor-comparison" 
            element={
              <PermissionGuard requiredPermission="VIEW_ANALYTICS">
                <VendorComparisonPage />
              </PermissionGuard>
            } 
          />
          <Route 
            path="analytics/projects" 
            element={
              <PermissionGuard requiredPermission="VIEW_ANALYTICS">
                <ProjectAnalyticsPage />
              </PermissionGuard>
            } 
          />

          {/* Audit Trail & Logs */}
          <Route 
            path="audit-trail" 
            element={
              <PermissionGuard requiredPermission="VIEW_AUDIT_TRAIL">
                <AuditTrailPage />
              </PermissionGuard>
            } 
          />
          <Route 
            path="audit-logs" 
            element={
              <PermissionGuard requiredPermission="VIEW_AUDIT_TRAIL">
                <AuditTrailPage />
              </PermissionGuard>
            } 
          />

          {/* Reports Export */}
          <Route 
            path="reports" 
            element={
              <PermissionGuard requiredPermission="EXPORT_REPORTS">
                <ReportsPage />
              </PermissionGuard>
            } 
          />

          {/* User Management (Platform Admin Only) */}
          <Route 
            path="users" 
            element={
              <PermissionGuard requiredPermission="MANAGE_USERS">
                <UserManagementPage />
              </PermissionGuard>
            } 
          />

          {/* SmartBid Procurement & Contractor Selection */}
          <Route
            path="smartbid"
            element={
              <PermissionGuard requiredPermission="SMARTBID_VIEW">
                <SmartBidHubPage />
              </PermissionGuard>
            }
          />
          <Route
            path="smartbid/:tab"
            element={
              <PermissionGuard requiredPermission="SMARTBID_VIEW">
                <SmartBidHubPage />
              </PermissionGuard>
            }
          />

          {/* Operator Profile & Website Settings */}
          <Route path="profile" element={<ProfilePage />} />
          <Route path="settings" element={<SettingsPage />} />

          {/* 404 Fallback */}
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
};
