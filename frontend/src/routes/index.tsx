import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { PublicVisionLayout } from '../layouts/PublicVisionLayout';
import { PublicLandingPage } from '../pages/public/PublicLandingPage';
import { PublicDirectoryPage } from '../pages/public/PublicDirectoryPage';
import { PublicProjectDetailPage } from '../pages/public/PublicProjectDetailPage';
import { PublicProject3DPage } from '../pages/public/PublicProject3DPage';
import { PublicSettingsPage } from '../pages/public/PublicSettingsPage';
import { OverviewPage } from '../pages/OverviewPage';
import { CommandCenterPage } from '../pages/CommandCenterPage';
import { ProjectsPage } from '../pages/ProjectsPage';
import { ProjectDetailPage } from '../pages/ProjectDetailPage';
import { WorkZonesPage } from '../pages/WorkZonesPage';
import { WorkAllocationPage } from '../pages/WorkAllocationPage';
import { WorkAssignmentDetailPage } from '../pages/WorkAssignmentDetailPage';
import { WorkDependenciesPage } from '../pages/WorkDependenciesPage';
import { VendorWorkPage } from '../pages/VendorWorkPage';
import { VendorsPage } from '../pages/VendorsPage';
import { VendorDetailPage } from '../pages/VendorDetailPage';
import { QualityInspectionPage } from '../pages/QualityInspectionPage';
import { HumanReviewQueuePage } from '../pages/HumanReviewQueuePage';
import { InspectionWorkspacePage } from '../pages/InspectionWorkspacePage';
import { CorrectiveActionsPage } from '../pages/CorrectiveActionsPage';
import { VendorCorrectiveActionsPage } from '../pages/VendorCorrectiveActionsPage';
import { EvidencePage } from '../pages/EvidencePage';
import { MilestonesPage } from '../pages/MilestonesPage';
import { AnalyticsPage } from '../pages/AnalyticsPage';
import { ProjectActivityPage } from '../pages/ProjectActivityPage';
import { VendorActivityPage } from '../pages/VendorActivityPage';
import { VendorAnalyticsDirectoryPage } from '../pages/VendorAnalyticsDirectoryPage';
import { VendorPerformanceDetailPage } from '../pages/VendorPerformanceDetailPage';
import { VendorComparisonPage } from '../pages/VendorComparisonPage';
import { ProjectAnalyticsPage } from '../pages/ProjectAnalyticsPage';
import { ReportsPage } from '../pages/ReportsPage';
import { AuditTrailPage } from '../pages/AuditTrailPage';
import { WorkerTrustDashboardPage } from '../pages/workertrust/WorkerTrustDashboardPage';
import { IntelligenceSuitePage } from '../pages/intelligence/IntelligenceSuitePage';
import { SmartBidHubPage } from '../pages/smartbid/SmartBidHubPage';
import { NanoStudioPage } from '../pages/NanoStudioPage';
import { UserManagementPage } from '../pages/UserManagementPage';
import { ProfilePage } from '../pages/ProfilePage';
import { SettingsPage } from '../pages/SettingsPage';
import { LoginPage } from '../pages/LoginPage';
import { UnauthorizedPage } from '../pages/UnauthorizedPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { ProtectedRoute } from '../auth/ProtectedRoute';
import { PermissionGuard } from '../auth/PermissionGuard';
import { RoleGuard } from '../auth/RoleGuard';
import { useAuth } from '../auth/useAuth';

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
              <PermissionGuard requiredPermission="VIEW_ASSIGNED_WORK">
                <VendorWorkPage />
              </PermissionGuard>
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
              <PermissionGuard requiredPermission="VIEW_ASSIGNED_WORK">
                <VendorCorrectiveActionsPage />
              </PermissionGuard>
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
  );
};
