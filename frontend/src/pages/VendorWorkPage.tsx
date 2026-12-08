import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Briefcase,
  CheckCircle2,
  Play,
  XCircle,
  AlertCircle,
  Search,
  MapPin,
  Calendar,
  RotateCw,
  HardHat,
  ChevronRight,
  Building2,
} from 'lucide-react';
import { PageContainer } from '../components/layout/PageContainer';
import { PageHeader } from '../components/common/PageHeader';
import { StatusBadge } from '../components/common/StatusBadge';
import { Modal } from '../components/common/Modal';
import { CustomSelect } from '../components/common/CustomSelect';
import { workAssignmentService } from '../services/workAssignmentService';
import { WorkAssignmentItem, AssignmentStatusEnum } from '../types/workAssignment';
import { useAuth } from '../auth/useAuth';

export const VendorWorkPage: React.FC = () => {
  const { user } = useAuth();
  const isVendorUser = user?.role === 'VENDOR';
  const canManageOrders = isVendorUser || user?.role === 'PLATFORM_ADMIN' || user?.role === 'PROJECT_MANAGER';

  const [assignments, setAssignments] = useState<WorkAssignmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [projectFilter, setProjectFilter] = useState<string>('ALL');
  const [vendorFilter, setVendorFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');

  // Action modal & inline transition state
  const [selectedAssignment, setSelectedAssignment] = useState<WorkAssignmentItem | null>(null);
  const [actionType, setActionType] = useState<'ACCEPT' | 'REJECT' | 'START' | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [actionSubmitting, setActionSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const fetchMyAssignments = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = isVendorUser
        ? await workAssignmentService.getVendorMyAssignments({ size: 50 })
        : await workAssignmentService.getAssignments({ size: 50 });
      setAssignments(data.content || []);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to fetch vendor work assignments.');
    } finally {
      setLoading(false);
    }
  }, [isVendorUser]);

  useEffect(() => {
    fetchMyAssignments();
  }, [fetchMyAssignments]);

  const projectOptions = useMemo(() => {
    const map = new Map<string, { code: string; name: string }>();
    for (const a of assignments) {
      if (a.projectId && !map.has(a.projectId)) {
        map.set(a.projectId, { code: a.projectCode, name: a.projectName });
      }
    }
    return [
      { value: 'ALL', label: 'All Projects', description: `Across ${map.size} project corridor(s)` },
      ...Array.from(map.entries()).map(([id, info]) => ({
        value: id,
        label: info.name,
        description: info.code,
      })),
    ];
  }, [assignments]);

  const vendorOptions = useMemo(() => {
    const map = new Map<string, { code: string; name: string }>();
    for (const a of assignments) {
      const displayVendor = a.vendorCompanyName || a.vendorName || a.vendorCode;
      if (a.vendorId && !map.has(a.vendorId)) {
        map.set(a.vendorId, { code: a.vendorCode, name: displayVendor });
      }
    }
    return [
      { value: 'ALL', label: 'All Contractors', description: `${map.size} active vendor(s)` },
      ...Array.from(map.entries()).map(([id, info]) => ({
        value: id,
        label: info.name,
        description: info.code,
      })),
    ];
  }, [assignments]);

  const metrics = useMemo(() => {
    return {
      total: assignments.length,
      pending: assignments.filter((a) => a.status === 'ASSIGNED').length,
      accepted: assignments.filter((a) => a.status === 'ACCEPTED').length,
      inProgress: assignments.filter((a) => a.status === 'IN_PROGRESS').length,
      closed: assignments.filter(
        (a) => a.status === 'COMPLETED' || a.status === 'CANCELLED' || a.status === 'REJECTED' || a.status === 'SUBMITTED_FOR_REVIEW',
      ).length,
    };
  }, [assignments]);

  const filteredAssignments = useMemo(() => {
    return assignments.filter((a) => {
      const matchesStatus =
        statusFilter === 'ALL' ||
        (statusFilter === 'PENDING' && a.status === 'ASSIGNED') ||
        (statusFilter === 'ACCEPTED' && a.status === 'ACCEPTED') ||
        (statusFilter === 'IN_PROGRESS' && a.status === 'IN_PROGRESS') ||
        (statusFilter === 'CLOSED' &&
          (a.status === 'COMPLETED' || a.status === 'CANCELLED' || a.status === 'REJECTED' || a.status === 'SUBMITTED_FOR_REVIEW'));

      const matchesProject = projectFilter === 'ALL' || a.projectId === projectFilter;
      const matchesVendor = vendorFilter === 'ALL' || a.vendorId === vendorFilter;

      const q = search.toLowerCase();
      const matchesSearch =
        !q ||
        a.assignmentCode.toLowerCase().includes(q) ||
        a.title.toLowerCase().includes(q) ||
        a.projectName.toLowerCase().includes(q) ||
        a.projectCode.toLowerCase().includes(q) ||
        (a.vendorCompanyName || a.vendorName || '').toLowerCase().includes(q) ||
        a.zoneName.toLowerCase().includes(q) ||
        a.pincode.includes(q) ||
        (a.workTypeDisplayName || a.workType).toLowerCase().includes(q);

      return matchesStatus && matchesProject && matchesVendor && matchesSearch;
    });
  }, [assignments, statusFilter, projectFilter, vendorFilter, search]);

  const executeStatusTransition = async (
    assignment: WorkAssignmentItem,
    type: 'ACCEPT' | 'REJECT' | 'START',
    reasonText?: string,
  ) => {
    try {
      setActionSubmitting(true);
      setActionError(null);
      setError(null);

      let targetStatus: AssignmentStatusEnum = 'ACCEPTED';
      let reason: string | undefined;

      if (type === 'ACCEPT') {
        targetStatus = 'ACCEPTED';
      } else if (type === 'REJECT') {
        targetStatus = 'REJECTED';
        reason = reasonText?.trim();
      } else if (type === 'START') {
        targetStatus = 'IN_PROGRESS';
      }

      await workAssignmentService.updateAssignmentStatus(assignment.id, {
        status: targetStatus,
        reason,
      });

      setSelectedAssignment(null);
      setActionType(null);
      setRejectReason('');
      await fetchMyAssignments();
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Failed to update work assignment status.';
      if (type === 'REJECT') {
        setActionError(msg);
      } else {
        setError(msg);
      }
    } finally {
      setActionSubmitting(false);
    }
  };

  const handleActionConfirm = async () => {
    if (!selectedAssignment || !actionType) return;
    await executeStatusTransition(selectedAssignment, actionType, rejectReason);
  };

  const getPriorityStyle = (priority: string) => {
    switch (priority) {
      case 'CRITICAL':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      case 'HIGH':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'MEDIUM':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      default:
        return 'bg-slate-100 text-ink-secondary border-surface-border';
    }
  };

  return (
    <PageContainer>
      <PageHeader
        title="Vendor Work Orders"
        subtitle={
          isVendorUser
            ? 'Manage and execute assigned infrastructure work packages across authorized geographical zones.'
            : 'Track and manage contractor work packages assigned across all active infrastructure projects and corridors.'
        }
        badge={
          <span className="px-3 py-1 text-xs font-semibold bg-blue-50 text-blue-700 rounded-full border border-blue-200 flex items-center gap-1.5">
            <HardHat className="w-3.5 h-3.5" />
            {isVendorUser ? 'Vendor Portal' : 'Cross-Project Work Orders'}
          </span>
        }
      />

      {/* KPI Metric Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
        <button
          type="button"
          onClick={() => setStatusFilter('ALL')}
          className={`p-4 rounded-xl border text-left transition-all ${
            statusFilter === 'ALL'
              ? 'bg-[#2563EB] text-white border-[#2563EB] shadow-md'
              : 'bg-surface-card text-ink-primary border-surface-border hover:border-blue-300'
          }`}
        >
          <div className={`text-xs font-semibold uppercase tracking-wider ${statusFilter === 'ALL' ? 'text-blue-100' : 'text-ink-secondary'}`}>
            Total Orders
          </div>
          <div className="text-2xl font-bold mt-1">{metrics.total}</div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('PENDING')}
          className={`p-4 rounded-xl border text-left transition-all ${
            statusFilter === 'PENDING'
              ? 'bg-amber-600 text-white border-amber-600 shadow-md'
              : 'bg-surface-card border-surface-border hover:border-amber-300'
          }`}
        >
          <div className={`text-xs font-semibold uppercase tracking-wider ${statusFilter === 'PENDING' ? 'text-amber-100' : 'text-amber-700'}`}>
            Pending Acceptance
          </div>
          <div className={`text-2xl font-bold mt-1 ${statusFilter === 'PENDING' ? 'text-white' : 'text-amber-600'}`}>
            {metrics.pending}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('ACCEPTED')}
          className={`p-4 rounded-xl border text-left transition-all ${
            statusFilter === 'ACCEPTED'
              ? 'bg-emerald-600 text-white border-emerald-600 shadow-md'
              : 'bg-surface-card border-surface-border hover:border-emerald-300'
          }`}
        >
          <div className={`text-xs font-semibold uppercase tracking-wider ${statusFilter === 'ACCEPTED' ? 'text-emerald-100' : 'text-emerald-700'}`}>
            Accepted Work
          </div>
          <div className={`text-2xl font-bold mt-1 ${statusFilter === 'ACCEPTED' ? 'text-white' : 'text-emerald-600'}`}>
            {metrics.accepted}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('IN_PROGRESS')}
          className={`p-4 rounded-xl border text-left transition-all ${
            statusFilter === 'IN_PROGRESS'
              ? 'bg-blue-600 text-white border-blue-600 shadow-md'
              : 'bg-surface-card border-surface-border hover:border-blue-300'
          }`}
        >
          <div className={`text-xs font-semibold uppercase tracking-wider ${statusFilter === 'IN_PROGRESS' ? 'text-blue-100' : 'text-blue-700'}`}>
            In Progress
          </div>
          <div className={`text-2xl font-bold mt-1 ${statusFilter === 'IN_PROGRESS' ? 'text-white' : 'text-blue-600'}`}>
            {metrics.inProgress}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('CLOSED')}
          className={`p-4 rounded-xl border text-left transition-all ${
            statusFilter === 'CLOSED'
              ? 'bg-slate-700 text-white border-slate-700 shadow-md'
              : 'bg-surface-card border-surface-border hover:border-slate-300'
          }`}
        >
          <div className={`text-xs font-semibold uppercase tracking-wider ${statusFilter === 'CLOSED' ? 'text-slate-200' : 'text-ink-secondary'}`}>
            Completed / Review
          </div>
          <div className={`text-2xl font-bold mt-1 ${statusFilter === 'CLOSED' ? 'text-white' : 'text-ink-primary'}`}>
            {metrics.closed}
          </div>
        </button>
      </div>

      {/* Filter Toolbar: Search, Project, Contractor & Refresh */}
      <div className="p-4 bg-surface-card border border-surface-border rounded-xl shadow-sm mb-6 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[230px]">
            <Search className="w-4 h-4 text-ink-secondary absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search code, project, contractor, zone, or PIN..."
              className="w-full pl-10 pr-3.5 py-2 text-sm border border-surface-border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 bg-slate-50 text-ink-primary"
            />
          </div>

          <CustomSelect
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            options={projectOptions}
            className="px-3.5 py-2 text-sm bg-slate-50 border border-surface-border rounded-lg text-ink-primary min-w-[210px]"
          />

          {!isVendorUser && (
            <CustomSelect
              value={vendorFilter}
              onChange={(e) => setVendorFilter(e.target.value)}
              options={vendorOptions}
              className="px-3.5 py-2 text-sm bg-slate-50 border border-surface-border rounded-lg text-ink-primary min-w-[200px]"
            />
          )}
        </div>

        <button
          type="button"
          onClick={fetchMyAssignments}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-slate-50 hover:bg-slate-100 text-ink-primary border border-surface-border rounded-lg text-sm font-semibold shadow-sm transition-colors shrink-0"
        >
          <RotateCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh Orders
        </button>
      </div>

      {/* Loading & Error States */}
      {loading && (
        <div className="flex flex-col items-center justify-center py-16 text-ink-secondary">
          <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mb-3" />
          <p className="text-sm font-medium">Fetching authorized work orders...</p>
        </div>
      )}

      {error && !loading && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm mb-6 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold">Unable to load vendor orders</div>
            <div>{error}</div>
          </div>
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && filteredAssignments.length === 0 && (
        <div className="bg-surface-card rounded-xl border border-surface-border p-12 text-center shadow-card">
          <Briefcase className="w-12 h-12 text-ink-muted mx-auto mb-3" />
          <h3 className="text-base font-bold text-ink-primary mb-1">No Work Orders Found</h3>
          <p className="text-sm text-ink-secondary max-w-md mx-auto">
            {search || statusFilter !== 'ALL' || projectFilter !== 'ALL' || vendorFilter !== 'ALL'
              ? 'No work orders match your current search or filter criteria.'
              : 'There are currently no active infrastructure work packages assigned.'}
          </p>
        </div>
      )}

      {/* Cards Grid */}
      {!loading && !error && filteredAssignments.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredAssignments.map((assignment) => (
            <div
              key={assignment.id}
              className="bg-surface-card rounded-xl border border-surface-border p-5 shadow-card hover:shadow-card-hover transition-all flex flex-col justify-between"
            >
              <div>
                {/* Header: Code & Status */}
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="font-mono text-xs font-bold text-blue-700 bg-blue-50 px-2.5 py-1 rounded border border-blue-200">
                    {assignment.assignmentCode}
                  </span>
                  <StatusBadge status={assignment.status} />
                </div>

                {/* Title & Badges */}
                <h3 className="font-bold text-base text-ink-primary mb-2 leading-snug line-clamp-2" title={assignment.title}>
                  {assignment.title}
                </h3>
                <div className="flex flex-wrap items-center gap-2 mb-3.5">
                  <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${getPriorityStyle(assignment.priority)}`}>
                    {assignment.priority}
                  </span>
                  <span className="text-xs font-medium text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200">
                    {assignment.workTypeDisplayName || assignment.workType}
                  </span>
                </div>

                {/* Project, Contractor & Geographical Context */}
                <div className="space-y-2 py-3 border-y border-surface-border text-[13px] text-ink-secondary mb-4">
                  <div className="flex items-center gap-2">
                    <Briefcase className="w-4 h-4 text-ink-muted shrink-0" />
                    <span className="truncate font-medium text-ink-primary" title={assignment.projectName}>
                      {assignment.projectCode ? `${assignment.projectCode} — ` : ''}{assignment.projectName}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-ink-muted shrink-0" />
                    <span className="truncate font-medium text-ink-primary" title={assignment.vendorCompanyName || assignment.vendorName || assignment.vendorCode}>
                      {assignment.vendorCompanyName || assignment.vendorName || assignment.vendorCode}{' '}
                      <span className="font-mono text-xs text-ink-secondary">({assignment.vendorCode})</span>
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-ink-muted shrink-0" />
                    <span className="truncate font-mono text-xs text-ink-primary">
                      PIN: {assignment.pincode} • {assignment.zoneName}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-ink-muted shrink-0" />
                    <span className="text-xs">
                      {assignment.plannedStartDate} → {assignment.targetEndDate}
                    </span>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-2 pt-1">
                {canManageOrders && assignment.status === 'ASSIGNED' && (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={actionSubmitting}
                      onClick={() => executeStatusTransition(assignment, 'ACCEPT')}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Accept
                    </button>
                    <button
                      type="button"
                      disabled={actionSubmitting}
                      onClick={() => {
                        setSelectedAssignment(assignment);
                        setActionType('REJECT');
                        setActionError(null);
                      }}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Reject
                    </button>
                  </div>
                )}

                {canManageOrders && assignment.status === 'ACCEPTED' && (
                  <button
                    type="button"
                    disabled={actionSubmitting}
                    onClick={() => executeStatusTransition(assignment, 'START')}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-lg text-xs font-semibold shadow-sm transition-colors disabled:opacity-50"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Start Work Operations
                  </button>
                )}

                {assignment.status === 'IN_PROGRESS' && (
                  <div className="p-2 rounded-lg bg-blue-50 border border-blue-200 text-center text-xs font-semibold text-blue-700">
                    Operations in Progress on Site
                  </div>
                )}

                <Link
                  to={`/work-allocation/${assignment.id}`}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-50 hover:bg-slate-100 text-ink-primary border border-surface-border rounded-lg text-xs font-semibold transition-colors"
                >
                  View Details & Instructions
                  <ChevronRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Reject Modal */}
      <Modal
        isOpen={actionType === 'REJECT'}
        onClose={() => {
          setActionType(null);
          setSelectedAssignment(null);
          setRejectReason('');
          setActionError(null);
        }}
        title="Decline Work Assignment"
      >
        <div className="space-y-4">
          <p className="text-sm text-ink-secondary">
            Please provide a valid rationale for rejecting assignment{' '}
            <strong className="text-ink-primary">{selectedAssignment?.assignmentCode}</strong>.
            This explanation will be shared with the project director.
          </p>

          {actionError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
              {actionError}
            </div>
          )}

          <div>
            <label className="block text-sm font-semibold text-ink-primary mb-1.5">
              Rejection Reason *
            </label>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g., Resource constraints in specified work zone during the scheduled dates..."
              className="w-full px-3.5 py-2.5 text-sm border border-surface-border bg-slate-50 text-ink-primary rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
            />
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-surface-border">
            <button
              type="button"
              onClick={() => {
                setActionType(null);
                setSelectedAssignment(null);
                setRejectReason('');
              }}
              disabled={actionSubmitting}
              className="px-4 py-2 text-sm font-semibold text-ink-secondary hover:bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleActionConfirm}
              disabled={actionSubmitting || !rejectReason.trim()}
              className="px-4 py-2 text-sm font-semibold bg-rose-600 hover:bg-rose-700 text-white rounded-lg disabled:opacity-50"
            >
              {actionSubmitting ? 'Declining...' : 'Confirm Rejection'}
            </button>
          </div>
        </div>
      </Modal>
    </PageContainer>
  );
};
