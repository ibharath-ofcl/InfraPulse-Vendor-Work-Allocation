import React, { useState, useEffect, useCallback } from 'react';
import { 
  GitFork, 
  Plus, 
  CheckCircle2, 
  ShieldAlert, 
  ArrowRight, 
  Filter, 
  RefreshCw, 
  Sliders
} from 'lucide-react';
import { PageContainer } from '../components/layout/PageContainer';
import { PageHeader } from '../components/common/PageHeader';
import { Modal } from '../components/common/Modal';
import { workDependencyService } from '../services/workDependencyService';
import { projectService } from '../services/projectService';
import { WorkTypeDependencyItem, WorkTypeEnum, CreateDependencyPayload } from '../types/workAssignment';
import { ProjectResponse } from '../types/project';
import { useAuth } from '../auth/useAuth';
import { CustomSelect } from '../components/common/CustomSelect';
import { buildAuthCacheScope, getRouteCache, setRouteCache } from '../utils/routeDataCache';

const WORK_TYPES: Array<{ code: WorkTypeEnum; label: string }> = [
  { code: 'TRENCHING', label: 'Trenching' },
  { code: 'UNDERGROUND_CABLE_INSTALLATION', label: 'Underground Cable Installation' },
  { code: 'BACKFILLING', label: 'Backfilling' },
  { code: 'ROAD_RESURFACING', label: 'Road Resurfacing' },
  { code: 'FINAL_INSPECTION', label: 'Final Inspection' },
];

function getWorkTypeLabel(code: WorkTypeEnum, backendLabel?: string): string {
  if (backendLabel) return backendLabel;
  return WORK_TYPES.find((w) => w.code === code)?.label || code.replace(/_/g, ' ');
}

export const WorkDependenciesPage: React.FC = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'PLATFORM_ADMIN';
  const cacheScope = buildAuthCacheScope(user?.id, user?.role);
  const initialRules = getRouteCache<WorkTypeDependencyItem[]>(cacheScope, 'work-deps:ALL:ALL');

  const [rules, setRules] = useState<WorkTypeDependencyItem[]>(initialRules ?? []);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  // Projects for scope filtering & creation
  const [projects, setProjects] = useState<ProjectResponse[]>([]);
  const [selectedProjectFilter, setSelectedProjectFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');

  // Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createPredecessor, setCreatePredecessor] = useState<WorkTypeEnum>('TRENCHING');
  const [createSuccessor, setCreateSuccessor] = useState<WorkTypeEnum>('UNDERGROUND_CABLE_INSTALLATION');
  const [createProjectId, setCreateProjectId] = useState<string>('');
  const [createPriority, setCreatePriority] = useState<number>(1);
  const [createReleaseRequired, setCreateReleaseRequired] = useState<boolean>(true);
  const [createDescription, setCreateDescription] = useState<string>('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // 1. Fetch accessible projects
  useEffect(() => {
    const fetchProjects = async () => {
      try {
        const res = await projectService.getProjects({ size: 100 });
        setProjects(res.content || []);
      } catch (err: any) {
        console.error('Failed to load projects', err);
      }
    };
    fetchProjects();
  }, []);

  // 2. Fetch dependency rules from backend
  const fetchRules = useCallback(async () => {
    const cacheKey = `work-deps:${selectedProjectFilter}:${statusFilter}`;
    const hasCached = Boolean(getRouteCache(cacheScope, cacheKey));
    try {
      if (!hasCached) setLoading(true);
      setError(null);
      const params: { projectId?: string; isActive?: boolean } = {};
      if (selectedProjectFilter !== 'ALL') {
        params.projectId = selectedProjectFilter;
      }
      if (statusFilter === 'ACTIVE') {
        params.isActive = true;
      } else if (statusFilter === 'INACTIVE') {
        params.isActive = false;
      }

      const res = await workDependencyService.getAllRules({ ...params, size: 50 });
      const loaded = res.content || [];
      setRules(loaded);
      setRouteCache(cacheScope, cacheKey, loaded);
    } catch (err: any) {
      if (!hasCached) {
        setError(err.response?.data?.message || 'Failed to load dependency rules from backend');
      }
    } finally {
      setLoading(false);
    }
  }, [selectedProjectFilter, statusFilter, cacheScope]);

  useEffect(() => {
    fetchRules();
  }, [fetchRules]);

  // Handle status toggle (Activate / Deactivate rule)
  const handleToggleStatus = async (rule: WorkTypeDependencyItem) => {
    if (!isAdmin) return;
    try {
      await workDependencyService.toggleStatus(rule.id, !rule.isActive);
      const predLabel = getWorkTypeLabel(
        rule.predecessorWorkType,
        rule.predecessorWorkTypeDisplayName || rule.predecessorDisplayName,
      );
      const succLabel = getWorkTypeLabel(
        rule.successorWorkType,
        rule.successorWorkTypeDisplayName || rule.successorDisplayName,
      );
      setSuccessToast(`Rule "${predLabel} → ${succLabel}" ${rule.isActive ? 'deactivated' : 'activated'} successfully.`);
      fetchRules();
      setTimeout(() => setSuccessToast(null), 4000);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to update rule status');
    }
  };

  // Handle Rule Creation
  const handleCreateRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    if (createPredecessor === createSuccessor) {
      setCreateError('Predecessor and successor work types must be distinct activities.');
      return;
    }

    try {
      setCreating(true);
      setCreateError(null);
      const payload: CreateDependencyPayload = {
        projectId: createProjectId ? createProjectId : null,
        predecessorWorkType: createPredecessor,
        successorWorkType: createSuccessor,
        requiredPredecessorStatus: 'COMPLETED',
        requiresReleaseApproval: createReleaseRequired,
        isActive: true,
        priority: Number(createPriority) || 1,
        description: createDescription.trim() || undefined,
      };

      await workDependencyService.createRule(payload);
      setShowCreateModal(false);
      setSuccessToast(`Dependency rule created successfully: ${createPredecessor} → ${createSuccessor}`);
      // Reset modal inputs
      setCreateDescription('');
      setCreateProjectId('');
      setCreatePriority(1);
      fetchRules();
      setTimeout(() => setSuccessToast(null), 5000);
    } catch (err: any) {
      setCreateError(err.response?.data?.message || 'Failed to create dependency rule.');
    } finally {
      setCreating(false);
    }
  };

  const activeCount = rules.filter((r) => r.isActive).length;
  const globalCount = rules.filter((r) => !r.projectId).length;
  const projectSpecificCount = rules.filter((r) => Boolean(r.projectId)).length;
  const releasePercentage = rules.length > 0
    ? Math.round((rules.filter((r) => r.requiresReleaseApproval).length / rules.length) * 100)
    : 100;

  return (
    <PageContainer>
      <PageHeader
        title="Infrastructure Work Dependency & Precedence Engine"
        subtitle="Manage configurable activity prerequisites and release requirements. Enforced at the backend database transaction level to prevent out-of-order execution."
        badge={
          <span className="px-2.5 py-1 text-xs font-semibold bg-indigo-50 text-indigo-700 rounded-md border border-indigo-200 flex items-center gap-1.5">
            <GitFork className="w-3.5 h-3.5 text-indigo-600" />
            Precedence Engine
          </span>
        }
        actions={
          isAdmin && (
            <button
              onClick={() => {
                setCreateError(null);
                setShowCreateModal(true);
              }}
              className="px-4 py-2 bg-[#2563EB] text-white shadow-[0_2px_8px_rgba(37,99,235,0.22)] rounded-lg text-sm font-semibold hover:bg-[#1D4ED8] transition-all flex items-center gap-2"
            >
              <Plus className="w-4 h-4 text-blue-100" />
              <span>New Dependency Rule</span>
            </button>
          )
        }
      />

      {/* Success Notification Banner */}
      {successToast && (
        <div className="mb-6 p-4 bg-emerald-50 border border-emerald-300 rounded-xl shadow-sm text-emerald-900 flex items-start justify-between gap-3 animate-in fade-in">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <p className="font-semibold text-xs">{successToast}</p>
          </div>
          <button 
            onClick={() => setSuccessToast(null)}
            className="text-emerald-700 hover:text-emerald-900 text-xs font-semibold"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Error Banner */}
      {error && (
        <div className="mb-6 p-4 bg-rose-50 border border-rose-300 rounded-xl shadow-sm text-rose-900 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0" />
            <p className="font-semibold text-xs">{error}</p>
          </div>
          <button onClick={() => setError(null)} className="text-rose-700 text-xs font-semibold">
            Dismiss
          </button>
        </div>
      )}

      {/* KPI Stats Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="p-4 bg-white border border-surface-border rounded-xl shadow-sm">
          <span className="text-xs font-semibold text-ink-secondary">Total Defined Rules</span>
          <p className="text-2xl font-bold text-ink-primary mt-1">{rules.length}</p>
          <span className="text-xs text-blue-600 font-medium">{projectSpecificCount} project-specific rules</span>
        </div>
        <div className="p-4 bg-white border border-surface-border rounded-xl shadow-sm">
          <span className="text-xs font-semibold text-ink-secondary">Active Rules Enforced</span>
          <p className="text-2xl font-bold text-emerald-600 mt-1">{activeCount}</p>
          <span className="text-xs text-ink-secondary font-medium">Blocking out-of-order work</span>
        </div>
        <div className="p-4 bg-white border border-surface-border rounded-xl shadow-sm">
          <span className="text-xs font-semibold text-ink-secondary">Global Baseline Pipeline</span>
          <p className="text-2xl font-bold text-indigo-600 mt-1">{globalCount}</p>
          <span className="text-xs text-ink-secondary font-medium">Applied across all projects</span>
        </div>
        <div className="p-4 bg-white border border-surface-border rounded-xl shadow-sm">
          <span className="text-xs font-semibold text-ink-secondary">Prerequisite Release</span>
          <p className="text-2xl font-bold text-amber-600 mt-1">{releasePercentage}%</p>
          <span className="text-xs text-ink-secondary font-medium">Mandatory clearance check</span>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="p-4 bg-white border border-surface-border rounded-xl shadow-sm mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-ink-secondary" />
            <span className="text-sm font-semibold text-ink-primary">Filter Scope:</span>
          </div>
          <CustomSelect
            value={selectedProjectFilter}
            onChange={(e) => setSelectedProjectFilter(e.target.value)}
            options={[
              { value: 'ALL', label: 'All Project Scopes', description: 'Global baseline & all project-specific rules' },
              { value: 'GLOBAL', label: 'Global Baseline Pipeline Only', description: 'Platform-wide rules applied to all projects' },
              ...projects.map((p) => ({
                value: p.id,
                label: `${p.projectCode} — ${p.projectName}`,
                description: `${p.district}, ${p.state} — ${p.status}`,
              })),
            ]}
            className="px-3.5 py-2 bg-slate-50 border border-surface-border rounded-lg text-sm text-ink-primary min-w-[240px]"
          />

          <CustomSelect
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="px-3.5 py-2 bg-slate-50 border border-surface-border rounded-lg text-sm text-ink-primary min-w-[150px]"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active Only</option>
            <option value="INACTIVE">Inactive Only</option>
          </CustomSelect>
        </div>

        <button
          onClick={fetchRules}
          disabled={loading}
          className="px-3.5 py-2 text-sm text-ink-primary bg-slate-100 hover:bg-slate-200 border border-surface-border rounded-lg font-semibold flex items-center gap-1.5 transition-all"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Rules</span>
        </button>
      </div>

      {/* Rules Table */}
      <div className="bg-white border border-surface-border rounded-xl shadow-sm overflow-hidden">
        <div className="p-4 border-b border-surface-border flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-blue-600" />
            <h2 className="font-bold text-base text-ink-primary">Configured Dependency Rules</h2>
          </div>
          <span className="text-[13px] text-ink-secondary">
            Rules execute in ascending priority order (1 = highest)
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead className="bg-slate-50 text-ink-secondary text-xs font-semibold border-b border-surface-border">
              <tr>
                <th className="py-3 px-3.5 whitespace-nowrap">Priority</th>
                <th className="py-3 px-3.5">Predecessor (Prerequisite)</th>
                <th className="py-3 px-2 text-center">Flow</th>
                <th className="py-3 px-3.5">Successor (Dependent Activity)</th>
                <th className="py-3 px-3.5 whitespace-nowrap">Required Status</th>
                <th className="py-3 px-3.5 whitespace-nowrap">Release Clearance</th>
                <th className="py-3 px-3.5">Project Scope & Rationale</th>
                <th className="py-3 px-3.5 whitespace-nowrap">Rule Status</th>
                {isAdmin && <th className="py-3 px-3.5 text-right whitespace-nowrap">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border">
              {loading && rules.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-ink-secondary text-sm">
                    <RefreshCw className="w-5 h-5 text-blue-600 animate-spin mx-auto mb-2" />
                    <span>Loading active dependency rules...</span>
                  </td>
                </tr>
              ) : rules.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-ink-secondary text-sm">
                    No dependency rules found matching the selected filters.
                  </td>
                </tr>
              ) : (
                rules.map((rule) => {
                  const predLabel = getWorkTypeLabel(
                    rule.predecessorWorkType,
                    rule.predecessorWorkTypeDisplayName || rule.predecessorDisplayName,
                  );
                  const succLabel = getWorkTypeLabel(
                    rule.successorWorkType,
                    rule.successorWorkTypeDisplayName || rule.successorDisplayName,
                  );
                  const matchedProject = rule.projectId ? projects.find((p) => p.id === rule.projectId) : undefined;
                  return (
                    <tr key={rule.id} className="hover:bg-slate-50/60 transition-colors align-top">
                      <td className="py-3.5 px-3.5 font-mono font-bold text-ink-primary whitespace-nowrap">
                        #{rule.priority}
                      </td>
                      <td className="py-3.5 px-3.5">
                        <span className="inline-block px-2.5 py-1 rounded-md bg-amber-50 text-amber-900 border border-amber-200 font-semibold text-xs">
                          {predLabel}
                        </span>
                        <div className="text-[11px] text-ink-secondary font-mono mt-1">{rule.predecessorWorkType}</div>
                      </td>
                      <td className="py-3.5 px-2 text-center text-ink-secondary">
                        <ArrowRight className="w-4 h-4 mx-auto mt-1 text-blue-600" />
                      </td>
                      <td className="py-3.5 px-3.5">
                        <span className="inline-block px-2.5 py-1 rounded-md bg-blue-50 text-blue-900 border border-blue-200 font-semibold text-xs">
                          {succLabel}
                        </span>
                        <div className="text-[11px] text-ink-secondary font-mono mt-1">{rule.successorWorkType}</div>
                      </td>
                      <td className="py-3.5 px-3.5 whitespace-nowrap">
                        <span className="px-2.5 py-1 rounded-md text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {rule.requiredPredecessorStatus}
                        </span>
                      </td>
                      <td className="py-3.5 px-3.5 whitespace-nowrap">
                        {rule.requiresReleaseApproval ? (
                          <span className="px-2.5 py-1 rounded-md text-xs font-semibold bg-blue-50 text-blue-800 border border-blue-200 flex items-center gap-1 w-fit">
                            <CheckCircle2 className="w-3.5 h-3.5 text-blue-600" />
                            <span>MANDATORY</span>
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-md text-xs font-semibold bg-slate-100 text-ink-secondary">
                            Auto
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-3.5 max-w-[300px]">
                        {rule.projectId ? (
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {matchedProject?.projectCode && (
                                <span className="px-2 py-0.5 rounded text-[11px] font-mono font-bold bg-slate-100 text-ink-primary border border-surface-border">
                                  {matchedProject.projectCode}
                                </span>
                              )}
                              <span className="font-semibold text-ink-primary leading-snug">
                                {rule.projectName || matchedProject?.projectName || rule.projectId}
                              </span>
                            </div>
                            {rule.description && (
                              <p className="text-xs text-ink-secondary leading-relaxed">
                                {rule.description}
                              </p>
                            )}
                          </div>
                        ) : (
                          <div className="space-y-1">
                            <span className="inline-block px-2.5 py-0.5 rounded text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                              GLOBAL BASELINE
                            </span>
                            {rule.description && (
                              <p className="text-xs text-ink-secondary leading-relaxed">
                                {rule.description}
                              </p>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-3.5 whitespace-nowrap">
                        {rule.isActive ? (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold bg-slate-100 text-ink-secondary border border-surface-border">
                            Inactive
                          </span>
                        )}
                      </td>
                      {isAdmin && (
                        <td className="py-3.5 px-3.5 text-right whitespace-nowrap">
                          <button
                            onClick={() => handleToggleStatus(rule)}
                            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                              rule.isActive
                                ? 'bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200'
                                : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200'
                            }`}
                          >
                            {rule.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Dependency Rule Modal */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Create Infrastructure Dependency Rule"
      >
        <form onSubmit={handleCreateRule} className="space-y-4 text-xs">
          <p className="text-slate-500 text-xs">
            Establish sequential dependencies between infrastructure activities. The work allocation engine verifies that predecessor activities are completed and released before dependent work is allowed.
          </p>

          {createError && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 text-xs flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{createError}</span>
            </div>
          )}

          <div>
            <label className="block font-semibold text-ink-primary mb-1">
              Project Scope (Optional)
            </label>
            <CustomSelect
              value={createProjectId}
              onChange={(e) => setCreateProjectId(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-surface-border rounded-lg text-ink-primary outline-none focus:bg-white"
            >
              <option value="">Global Baseline (Applies across all projects)</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.projectCode} — {p.projectName}
                </option>
              ))}
            </CustomSelect>
            <span className="text-[10px] text-ink-muted">
              Leave blank to enforce as platform-wide infrastructure rule.
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-ink-primary mb-1">
                Required Predecessor Activity <span className="text-rose-500">*</span>
              </label>
              <CustomSelect
                value={createPredecessor}
                onChange={(e) => setCreatePredecessor(e.target.value as WorkTypeEnum)}
                className="w-full px-3 py-2 bg-slate-50 border border-surface-border rounded-lg text-ink-primary outline-none focus:bg-white"
              >
                {WORK_TYPES.map((w) => (
                  <option key={w.code} value={w.code}>
                    {w.label}
                  </option>
                ))}
              </CustomSelect>
            </div>

            <div>
              <label className="block font-semibold text-ink-primary mb-1">
                Dependent Successor Activity <span className="text-rose-500">*</span>
              </label>
              <CustomSelect
                value={createSuccessor}
                onChange={(e) => setCreateSuccessor(e.target.value as WorkTypeEnum)}
                className="w-full px-3 py-2 bg-slate-50 border border-surface-border rounded-lg text-ink-primary outline-none focus:bg-white"
              >
                {WORK_TYPES.map((w) => (
                  <option key={w.code} value={w.code}>
                    {w.label}
                  </option>
                ))}
              </CustomSelect>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-ink-primary mb-1">
                Rule Priority (Execution Order)
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={createPriority}
                onChange={(e) => setCreatePriority(Number(e.target.value))}
                className="w-full px-3 py-2 bg-slate-50 border border-surface-border rounded-lg text-ink-primary outline-none focus:bg-white"
              />
            </div>

            <div className="flex items-center gap-2 pt-6">
              <input
                type="checkbox"
                id="requiresReleaseApproval"
                checked={createReleaseRequired}
                onChange={(e) => setCreateReleaseRequired(e.target.checked)}
                className="w-4 h-4 text-blue-600 rounded border-slate-300"
              />
              <label htmlFor="requiresReleaseApproval" className="font-semibold text-ink-primary cursor-pointer">
                Requires Authorized Clearance (RELEASED status)
              </label>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-ink-primary mb-1">
              Rule Rationale / Description
            </label>
            <textarea
              rows={2}
              value={createDescription}
              onChange={(e) => setCreateDescription(e.target.value)}
              placeholder="e.g. Municipal engineering guidelines require backfilling compaction before road surfacing"
              className="w-full px-3 py-2 bg-slate-50 border border-surface-border rounded-lg text-ink-primary outline-none focus:bg-white"
            />
          </div>

          <div className="pt-3 border-t border-surface-border flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreateModal(false)}
              className="px-4 py-2 border border-surface-border rounded-lg font-semibold text-ink-secondary hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              className="px-4 py-2 bg-[#2563EB] text-white shadow-[0_2px_8px_rgba(37,99,235,0.22)] rounded-lg font-semibold hover:bg-[#1D4ED8] disabled:opacity-50"
            >
              {creating ? 'Saving Rule...' : 'Save Dependency Rule'}
            </button>
          </div>
        </form>
      </Modal>
    </PageContainer>
  );
};
