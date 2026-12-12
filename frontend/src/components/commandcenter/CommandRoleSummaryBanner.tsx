import React from 'react';
import { motion } from 'framer-motion';
import { Shield, Landmark, HardHat, FileCheck, Briefcase } from 'lucide-react';
import { CommandRoleSection } from '../../types/commandCenter';
import { useTheme } from '../../context/ThemeContext';
import { APPLE_EASE } from '../common/MotionPrimitives';

interface Props {
  roleSection: CommandRoleSection;
  onNavigate: (path: string) => void;
}

const formatMoney = (value: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value || 0);

export const CommandRoleSummaryBanner: React.FC<Props> = ({
  roleSection,
  onNavigate,
}) => {
  const { siteSettings } = useTheme();
  const { role, focusTitle, focusDescription } = roleSection;

  const renderRoleMetrics = () => {
    switch (role) {
      case 'PLATFORM_ADMIN':
        return (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {siteSettings.enableOperationalAlerts && (
              <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 font-semibold border border-slate-200">
                Pending Approvals: {roleSection.pendingManagerApprovals}
              </span>
            )}
            {siteSettings.enableWorkerTrustBadges && (
              <>
                <span className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 font-semibold border border-rose-200">
                  Security / Safety Open: {roleSection.securityAuditAlertsCount}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 font-semibold border border-amber-200">
                  Suspended Workers: {roleSection.suspendedWorkersCount}
                </span>
              </>
            )}
            <button
              type="button"
              onClick={() => onNavigate('/audit-trail')}
              className="px-3 py-1.5 rounded-lg bg-[#2563EB] text-white font-semibold hover:bg-[#1D4ED8] transition-colors"
            >
              Audit Trail
            </button>
          </div>
        );

      case 'PROJECT_MANAGER':
        return (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {siteSettings.enableOperationalAlerts && (
              <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 font-semibold border border-amber-200">
                Pending Approvals: {roleSection.pendingManagerApprovals}
              </span>
            )}
            <button
              type="button"
              onClick={() => onNavigate('/work-allocation')}
              className="px-3 py-1.5 rounded-lg bg-[#2563EB] text-white font-semibold hover:bg-[#1D4ED8] transition-colors"
            >
              Manage Allocations
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/workertrust')}
              className="px-3 py-1.5 rounded-lg bg-white text-slate-800 border border-slate-200 font-semibold hover:bg-slate-50 transition-colors"
            >
              Worker Approvals
            </button>
          </div>
        );

      case 'VENDOR':
        return (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-semibold border border-emerald-200">
              Available Workers: {roleSection.vendorAvailableWorkers}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 font-semibold border border-blue-200">
              Assigned Workers: {roleSection.vendorAssignedWorkers}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('/my-work')}
              className="px-3 py-1.5 rounded-lg bg-[#2563EB] text-white font-semibold hover:bg-[#1D4ED8] transition-colors"
            >
              My Work Orders
            </button>
          </div>
        );

      case 'FIELD_ENGINEER':
        return (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 font-semibold border border-blue-200">
              Evidence Submitted: {roleSection.fieldEvidenceSubmittedCount}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('/quality-inspection')}
              className="px-3 py-1.5 rounded-lg bg-[#2563EB] text-white font-semibold hover:bg-[#1D4ED8] transition-colors"
            >
              Inspection Queue
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/workertrust')}
              className="px-3 py-1.5 rounded-lg bg-white text-slate-800 border border-slate-200 font-semibold hover:bg-slate-50 transition-colors"
            >
              Site Gate Access
            </button>
          </div>
        );

      case 'FINANCE_OFFICER':
        return (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 font-semibold border border-amber-200">
              Milestones Ready: {roleSection.milestonesAwaitingFinancialReview}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 font-semibold border border-blue-200">
              Pay Requests: {roleSection.pendingPaymentRequestsCount}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-semibold border border-emerald-200">
              Authorized: {formatMoney(roleSection.authorizedExpenditureTotal)}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('/milestones')}
              className="px-3 py-1.5 rounded-lg bg-[#2563EB] text-white font-semibold hover:bg-[#1D4ED8] transition-colors"
            >
              Open Financial Gate
            </button>
          </div>
        );

      default:
        return null;
    }
  };

  const Icon =
    role === 'FINANCE_OFFICER'
      ? Landmark
      : role === 'VENDOR'
      ? HardHat
      : role === 'FIELD_ENGINEER'
      ? FileCheck
      : role === 'PROJECT_MANAGER'
      ? Briefcase
      : Shield;

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: APPLE_EASE }}
      aria-label="Role-Scoped Operational Command"
      className="bg-white rounded-2xl border border-slate-200/90 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-card"
    >
      <div className="flex items-start gap-3">
        <div className="p-2.5 rounded-xl bg-blue-50 border border-blue-200/80 text-[#2563EB] shrink-0">
          <Icon className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-sm font-bold text-slate-900">{focusTitle}</h2>
          <p className="text-xs text-slate-600 mt-0.5">{focusDescription}</p>
        </div>
      </div>

      {renderRoleMetrics()}
    </motion.section>
  );
};
