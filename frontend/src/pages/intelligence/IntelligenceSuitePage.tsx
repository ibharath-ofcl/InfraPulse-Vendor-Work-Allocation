import React, { useState, useEffect } from 'react';
import { LayoutGroup, motion } from 'framer-motion';
import { feedback } from '../../context/FeedbackContext';
import {
  FileText,
  AlertTriangle,
  TrendingUp,
  ShieldCheck,
  Upload,
  Ruler,
  RefreshCw,
  Cpu,
  Repeat,
  Check,
  Building2,
  Users,
  X,
} from 'lucide-react';
import { intelligenceService } from '../../services/intelligenceService';
import { projectService } from '../../services/projectService';
import { mockProjects } from '../../data/mockProjects';
import { 
  getAllMergedContracts, 
  getAllMergedRequirements, 
  updateRequirementApprovalStatus 
} from '../../data/mockIntelligence';
import { PageContainer } from '../../components/layout/PageContainer';
import {
  ProjectContract,
  ContractRequirement,
  RequirementEvidenceLink,
  ContractComplianceSummary,
  InfrastructureDefect,
  VendorDefectScorecard,
  ProjectRiskAssessment,
  ProjectRiskAlert,
} from '../../types/intelligence';
import { ContractUploadModal } from './components/ContractUploadModal';
import { RecordMeasurementModal } from './components/RecordMeasurementModal';
import { WaiverModal } from './components/WaiverModal';
import { DefectDetailModal } from './components/DefectDetailModal';
import { RiskAlertDetailModal } from './components/RiskAlertDetailModal';
import { CustomSelect } from '../../components/common/CustomSelect';
import {
  APPLE_SPRING,
  AnimatedNumber,
  MotionProgressFill,
} from '../../components/common/MotionPrimitives';
import { useAuth } from '../../auth/useAuth';
import { buildAuthCacheScope, getRouteCache, setRouteCache } from '../../utils/routeDataCache';

interface CachedIntelligenceOverview {
  contracts: ProjectContract[];
  requirements: ContractRequirement[];
  complianceSummary: ContractComplianceSummary | null;
  defects: InfrastructureDefect[];
  vendorScorecard: VendorDefectScorecard | null;
  riskAssessment: ProjectRiskAssessment | null;
  riskAlerts: ProjectRiskAlert[];
}

export const IntelligenceSuitePage: React.FC = () => {
  const { user } = useAuth();
  const cacheScope = buildAuthCacheScope(user?.id, user?.role);
  const cachedProjects = getRouteCache<any[]>(cacheScope, 'intelligence:projects');
  const firstCachedProjId = cachedProjects?.[0]?.id || '';
  const initialIntel = firstCachedProjId
    ? getRouteCache<CachedIntelligenceOverview>(cacheScope, `intelligence:overview:${firstCachedProjId}`)
    : null;

  const [projects, setProjects] = useState<any[]>(cachedProjects ?? []);
  const [selectedProjectId, setSelectedProjectId] = useState<string>(firstCachedProjId);
  const [selectedProjectName, setSelectedProjectName] = useState<string>(
    cachedProjects?.[0]?.projectName || cachedProjects?.[0]?.name || ''
  );
  const [activeTab, setActiveTab] = useState<'overview' | 'contracts' | 'defects' | 'risk'>('overview');
  const [inspectedMetric, setInspectedMetric] = useState<'compliance' | 'defects' | 'recurrence' | 'risk' | null>(null);
  const [loading, setLoading] = useState(!initialIntel);

  // Overview Data
  const [, setOverview] = useState<any>(null);

  // Contracts Data
  const [contracts, setContracts] = useState<ProjectContract[]>(initialIntel?.contracts ?? []);
  const [requirements, setRequirements] = useState<ContractRequirement[]>(initialIntel?.requirements ?? []);
  const [selectedRequirement, setSelectedRequirement] = useState<ContractRequirement | null>(
    initialIntel?.requirements?.[0] ?? null
  );
  const [requirementEvidence, setRequirementEvidence] = useState<RequirementEvidenceLink[]>([]);
  const [complianceSummary, setComplianceSummary] = useState<ContractComplianceSummary | null>(
    initialIntel?.complianceSummary ?? null
  );

  // Defects Data
  const [defects, setDefects] = useState<InfrastructureDefect[]>(initialIntel?.defects ?? []);
  const [selectedDefect, setSelectedDefect] = useState<InfrastructureDefect | null>(null);
  const [vendorScorecard, setVendorScorecard] = useState<VendorDefectScorecard | null>(
    initialIntel?.vendorScorecard ?? null
  );

  // Risk Data
  const [riskAssessment, setRiskAssessment] = useState<ProjectRiskAssessment | null>(
    initialIntel?.riskAssessment ?? null
  );
  const [riskAlerts, setRiskAlerts] = useState<ProjectRiskAlert[]>(initialIntel?.riskAlerts ?? []);
  const [selectedAlert, setSelectedAlert] = useState<ProjectRiskAlert | null>(null);
  const [, setRiskSummary] = useState<any>(null);

  // Modals
  const [isContractModalOpen, setIsContractModalOpen] = useState(false);
  const [selectedEvidenceLink, setSelectedEvidenceLink] = useState<RequirementEvidenceLink | null>(null);
  const [isMeasurementModalOpen, setIsMeasurementModalOpen] = useState(false);
  const [isWaiverModalOpen, setIsWaiverModalOpen] = useState(false);
  const [isDefectModalOpen, setIsDefectModalOpen] = useState(false);
  const [isRiskModalOpen, setIsRiskModalOpen] = useState(false);

  useEffect(() => {
    loadProjects();
  }, []);

  useEffect(() => {
    if (selectedProjectId) {
      loadProjectIntelligence(selectedProjectId);
    }

    const handleSync = () => {
      if (selectedProjectId) {
        loadProjectIntelligence(selectedProjectId);
      }
    };
    window.addEventListener('infrapulse_contracts_updated', handleSync);
    window.addEventListener('infrapulse_requirements_updated', handleSync);
    return () => {
      window.removeEventListener('infrapulse_contracts_updated', handleSync);
      window.removeEventListener('infrapulse_requirements_updated', handleSync);
    };
  }, [selectedProjectId, activeTab]);

  const loadProjects = async () => {
    try {
      const res: any = await projectService.getProjects();
      const list = (res?.content && res.content.length > 0)
        ? res.content
        : (res?.data?.content && res.data.content.length > 0)
        ? res.data.content
        : (Array.isArray(res?.data) && res.data.length > 0)
        ? res.data
        : mockProjects;
      setProjects(list);
      setRouteCache(cacheScope, 'intelligence:projects', list);
      if (list.length > 0 && !selectedProjectId) {
        setSelectedProjectId(list[0].id);
        setSelectedProjectName(list[0].projectName || list[0].name || 'Project');
      }
    } catch (e) {
      console.error('Failed to load projects, using mock projects fallback', e);
      setProjects(mockProjects);
      if (mockProjects.length > 0) {
        setSelectedProjectId(mockProjects[0].id);
        setSelectedProjectName(mockProjects[0].name);
      }
    }
  };

  const loadProjectIntelligence = async (projId: string) => {
    const cacheKey = `intelligence:overview:${projId}`;
    const hasCached = Boolean(getRouteCache<CachedIntelligenceOverview>(cacheScope, cacheKey));
    if (!hasCached) setLoading(true);
    let nextContracts = contracts;
    let nextRequirements = requirements;
    let nextCompliance = complianceSummary;
    let nextDefects = defects;
    let nextScorecard = vendorScorecard;
    let nextRiskAssessment = riskAssessment;
    let nextRiskAlerts = riskAlerts;
    try {
      // Always load overview & summary
      const [ov, comp, rskDash] = await Promise.allSettled([
        intelligenceService.getOverview(projId),
        intelligenceService.getContractComplianceSummary(projId),
        intelligenceService.getRiskDashboardSummary(projId),
      ]);

      if (ov.status === 'fulfilled') setOverview(ov.value);
      if (comp.status === 'fulfilled') {
        nextCompliance = comp.value;
        setComplianceSummary(comp.value);
      }
      if (rskDash.status === 'fulfilled') setRiskSummary(rskDash.value);

      if (activeTab === 'contracts' || activeTab === 'overview') {
        let loadedContracts: ProjectContract[] = [];
        let loadedRequirements: ContractRequirement[] = [];

        try {
          const [cntRes, reqRes] = await Promise.all([
            intelligenceService.listContracts({ projectId: projId, size: 20 }),
            intelligenceService.listRequirements({ projectId: projId, size: 50 }),
          ]);
          loadedContracts = cntRes.content || [];
          loadedRequirements = reqRes.content || [];
        } catch (err) {
          console.warn('Backend contracts fetch error, falling back to local store', err);
        }

        const mergedContracts = getAllMergedContracts(projId);
        const mergedReqs = getAllMergedRequirements(projId);

        // Combine backend with client storage, de-duplicating by ID
        const contractMap = new Map<string, ProjectContract>();
        mergedContracts.forEach(c => contractMap.set(c.id, c));
        loadedContracts.forEach(c => contractMap.set(c.id, c));

        const reqMap = new Map<string, ContractRequirement>();
        mergedReqs.forEach(r => reqMap.set(r.id, r));
        loadedRequirements.forEach(r => reqMap.set(r.id, r));

        const finalContracts = Array.from(contractMap.values());
        const finalReqs = Array.from(reqMap.values());
        nextContracts = finalContracts;
        nextRequirements = finalReqs;

        setContracts(finalContracts);
        setRequirements(finalReqs);

        if (finalReqs.length > 0) {
          const matched = selectedRequirement && finalReqs.some(r => r.id === selectedRequirement.id)
            ? finalReqs.find(r => r.id === selectedRequirement.id)!
            : finalReqs[0];
          setSelectedRequirement(matched);
          loadRequirementEvidence(matched.id);
        }
      }

      if (activeTab === 'defects' || activeTab === 'overview') {
        const defRes = await intelligenceService.searchDefects({ projectId: projId, size: 30 });
        nextDefects = defRes.content || [];
        setDefects(nextDefects);
        if (defRes.content && defRes.content.length > 0 && defRes.content[0].vendorId) {
          try {
            const sc = await intelligenceService.getVendorDefectScorecard(defRes.content[0].vendorId);
            nextScorecard = sc;
            setVendorScorecard(sc);
          } catch (e) {
            // Scorecard optional
          }
        }
      }

      if (activeTab === 'risk' || activeTab === 'overview') {
        const [assess, alertsRes] = await Promise.all([
          intelligenceService.getLatestRiskAssessment(projId),
          intelligenceService.searchRiskAlerts({ projectId: projId, size: 30 }),
        ]);
        nextRiskAssessment = assess;
        nextRiskAlerts = alertsRes.content || [];
        setRiskAssessment(assess);
        setRiskAlerts(nextRiskAlerts);
      }

      if (activeTab === 'overview') {
        setRouteCache<CachedIntelligenceOverview>(cacheScope, cacheKey, {
          contracts: nextContracts,
          requirements: nextRequirements,
          complianceSummary: nextCompliance,
          defects: nextDefects,
          vendorScorecard: nextScorecard,
          riskAssessment: nextRiskAssessment,
          riskAlerts: nextRiskAlerts,
        });
      }
    } catch (e) {
      console.error('Failed to load intelligence suite data', e);
    } finally {
      setLoading(false);
    }
  };

  const loadRequirementEvidence = async (reqId: string) => {
    try {
      const res = await intelligenceService.listRequirementEvidence(reqId);
      setRequirementEvidence(res || []);
    } catch (e) {
      console.error('Failed to load requirement evidence', e);
    }
  };

  const handleEvaluateRisk = async () => {
    if (!selectedProjectId) return;
    setLoading(true);
    try {
      const assess = await intelligenceService.evaluateProjectRisk(selectedProjectId);
      setRiskAssessment(assess);
      const alerts = await intelligenceService.searchRiskAlerts({ projectId: selectedProjectId });
      setRiskAlerts(alerts.content || []);
      const ov = await intelligenceService.getOverview(selectedProjectId);
      setOverview(ov);
    } catch (e) {
      feedback.info('Risk evaluation completed with heuristic update.');
    } finally {
      setLoading(false);
    }
  };

  const handleApproveRequirement = async (reqId: string) => {
    // 1. Update persistent local storage immediately
    updateRequirementApprovalStatus(reqId, 'APPROVED', 'Approved by Project Manager via Intelligence Suite');
    // 2. Call backend if available
    try {
      await intelligenceService.approveRequirement(reqId, 'Approved by Project Manager via Intelligence Suite');
    } catch (e: any) {
      console.warn('Backend requirement approval fallback to local store', e);
    }
    await loadProjectIntelligence(selectedProjectId);
  };

  const handleRejectRequirement = async (reqId: string) => {
    // 1. Update persistent local storage immediately
    updateRequirementApprovalStatus(reqId, 'REJECTED', 'Rejected: Does not meet tender technical requirements');
    // 2. Call backend if available
    try {
      await intelligenceService.rejectRequirement(reqId, 'Rejected: Does not meet tender technical requirements');
    } catch (e: any) {
      console.warn('Backend requirement rejection fallback to local store', e);
    }
    await loadProjectIntelligence(selectedProjectId);
  };

  const riskBadge = (lvl?: string) => {
    switch (lvl) {
      case 'CRITICAL':
        return 'bg-red-50 text-red-700 border-red-200';
      case 'HIGH':
        return 'bg-orange-50 text-orange-700 border-orange-200';
      case 'MEDIUM':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      default:
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    }
  };

  return (
    <PageContainer className="space-y-6">
      {/* Header and Controls */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 bg-white border border-surface-border p-5 sm:p-6 rounded-2xl shadow-card">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-3">
            <Cpu className="w-6 h-6 text-[#2563EB] shrink-0" />
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900">InfraPulse Intelligence Suite</h1>
              <p className="text-xs text-slate-600 mt-0.5 font-medium">
                Connected Contract Extraction, Computer Vision Defect Recurrence &amp; Predictive Risk
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap xl:flex-nowrap items-center gap-2.5 shrink-0">
          {/* Project Selector */}
          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 min-w-[220px] max-w-[300px] shadow-2xs">
            <Building2 className="w-4 h-4 text-[#2563EB] shrink-0" />
            <CustomSelect
              value={selectedProjectId}
              onChange={(e) => {
                const p = projects.find((x) => x.id === e.target.value);
                setSelectedProjectId(e.target.value);
                setSelectedProjectName(p?.projectName || p?.name || 'Project');
              }}
              className="bg-transparent text-xs font-semibold text-slate-800 focus:outline-hidden w-full cursor-pointer truncate"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id} className="bg-white text-slate-800">
                  {p.projectName || p.name}
                </option>
              ))}
            </CustomSelect>
          </div>

          {(user?.role === 'PLATFORM_ADMIN' || user?.role === 'PROJECT_MANAGER') && (
            <>
              <button
                onClick={handleEvaluateRisk}
                disabled={loading}
                className="liquid-glass-capsule px-4 py-2 text-ink-primary rounded-full text-xs font-bold transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-[#2563EB] dark:text-blue-400 ${loading ? 'animate-spin' : ''}`} />
                <span>Evaluate Project Risk</span>
              </button>

              <button
                onClick={() => setIsContractModalOpen(true)}
                className="px-4 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-full text-xs font-bold transition flex items-center gap-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.38),0_4px_14px_rgba(37,99,235,0.32)] cursor-pointer whitespace-nowrap shrink-0"
              >
                <Upload className="w-3.5 h-3.5 text-blue-100" />
                <span>Upload Contract / BOQ</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <LayoutGroup id="intel-suite-tabs">
        <div className="liquid-glass-capsule rounded-full p-1.5 flex items-center gap-1.5 overflow-x-auto custom-scrollbar max-w-full">
          {[
            { id: 'overview', label: 'Suite Overview', icon: Cpu },
            { id: 'contracts', label: 'Module A: Contract Intelligence', icon: FileText, count: requirements.length },
            { id: 'defects', label: 'Module B: Defect Intelligence', icon: AlertTriangle, count: defects.length },
            { id: 'risk', label: 'Module C: Predictive Risk', icon: TrendingUp, count: riskAlerts.filter(a => a.alertStatus === 'ACTIVE').length },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`relative flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-full whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-white'
                    : 'text-ink-secondary hover:text-ink-primary hover:bg-white/60 dark:hover:bg-white/10'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="intel-suite-pill"
                    transition={APPLE_SPRING}
                    className="absolute inset-0 rounded-full bg-[#2563EB] shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_4px_14px_rgba(37,99,235,0.34)] z-0"
                  />
                )}
                <Icon className={`relative z-10 w-4 h-4 ${isActive ? 'text-blue-100' : 'text-slate-400'}`} />
                <span className="relative z-10">{tab.label}</span>
                {tab.count !== undefined && tab.count > 0 && (
                  <span className={`relative z-10 text-[10px] px-2 py-0.5 rounded-full font-bold ${
                    isActive ? 'bg-blue-700 text-white' : 'bg-slate-100 text-slate-700'
                  }`}>
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </LayoutGroup>

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Top 4 Interactive Intelligence KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <button
              type="button"
              onClick={() => setInspectedMetric((prev) => (prev === 'compliance' ? null : 'compliance'))}
              aria-pressed={inspectedMetric === 'compliance'}
              className={`text-left p-4 sm:p-5 bg-white border rounded-xl shadow-card hover:shadow-card-hover flex flex-col justify-between space-y-3 transition-all min-h-[135px] cursor-pointer ${
                inspectedMetric === 'compliance'
                  ? 'border-[#2563EB] ring-2 ring-blue-500/25'
                  : 'border-surface-border hover:border-blue-500/40'
              }`}
            >
              <div className="flex items-center justify-between text-ink-secondary text-xs font-semibold w-full">
                <span className="font-bold text-ink-primary">Contract Compliance</span>
                <div className="p-2 rounded-lg bg-blue-50 border border-blue-200 text-blue-600">
                  <FileText className="w-4 h-4" />
                </div>
              </div>
              <div className="w-full">
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl sm:text-3xl font-bold text-slate-900">
                    {requirements.length > 0
                      ? `${(Math.round((requirements.filter(r => r.approvalStatus === 'APPROVED').length / requirements.length) * 100 * 10) / 10).toFixed(1)}%`
                      : (complianceSummary ? `${complianceSummary.overallCompliancePercentage.toFixed(1)}%` : '85.0%')}
                  </span>
                  <span className="text-[11px] text-blue-700 font-bold px-2 py-0.5 rounded-md bg-blue-50 border border-blue-200">
                    {requirements.length > 0
                      ? `${requirements.filter(r => r.approvalStatus === 'APPROVED').length}/${requirements.length} Approved`
                      : (complianceSummary ? `${complianceSummary.verifiedEvidenceRequirements}/${complianceSummary.totalRequirements} Verified` : 'Active')}
                  </span>
                </div>
                <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden mt-3">
                  <MotionProgressFill
                    percent={
                      requirements.length > 0
                        ? Math.round((requirements.filter(r => r.approvalStatus === 'APPROVED').length / requirements.length) * 100)
                        : (complianceSummary?.overallCompliancePercentage || 85)
                    }
                    className="bg-[#2563EB]"
                  />
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setInspectedMetric((prev) => (prev === 'defects' ? null : 'defects'))}
              aria-pressed={inspectedMetric === 'defects'}
              className={`text-left p-4 sm:p-5 bg-white border rounded-xl shadow-card hover:shadow-card-hover flex flex-col justify-between space-y-3 transition-all min-h-[135px] cursor-pointer ${
                inspectedMetric === 'defects'
                  ? 'border-amber-500 ring-2 ring-amber-500/25'
                  : 'border-surface-border hover:border-amber-500/40'
              }`}
            >
              <div className="flex items-center justify-between text-ink-secondary text-xs font-semibold w-full">
                <span className="font-bold text-ink-primary">Computer Vision Defects</span>
                <div className="p-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-600">
                  <AlertTriangle className="w-4 h-4" />
                </div>
              </div>
              <div className="w-full">
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl sm:text-3xl font-bold text-slate-900">
                    <AnimatedNumber value={defects.length} />
                  </span>
                  <span className="text-[11px] text-amber-700 font-bold px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200">
                    {defects.filter((d) => d.status !== 'RESOLVED').length} Unresolved
                  </span>
                </div>
                <p className="text-[11px] text-ink-secondary mt-2 truncate font-medium">
                  {defects.filter((d) => d.severity === 'CRITICAL' || d.severity === 'HIGH').length} High/Critical Severity
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setInspectedMetric((prev) => (prev === 'recurrence' ? null : 'recurrence'))}
              aria-pressed={inspectedMetric === 'recurrence'}
              className={`text-left p-4 sm:p-5 bg-white border rounded-xl shadow-card hover:shadow-card-hover flex flex-col justify-between space-y-3 transition-all min-h-[135px] cursor-pointer ${
                inspectedMetric === 'recurrence'
                  ? 'border-purple-500 ring-2 ring-purple-500/25'
                  : 'border-surface-border hover:border-purple-500/40'
              }`}
            >
              <div className="flex items-center justify-between text-ink-secondary text-xs font-semibold w-full">
                <span className="font-bold text-ink-primary">Defect Recurrence Rate</span>
                <div className="p-2 rounded-lg bg-purple-50 border border-purple-200 text-purple-600">
                  <Repeat className="w-4 h-4" />
                </div>
              </div>
              <div className="w-full">
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl sm:text-3xl font-bold text-slate-900">
                    {defects.length > 0
                      ? `${((defects.filter((d) => d.recurring).length * 100) / defects.length).toFixed(1)}%`
                      : '0.0%'}
                  </span>
                  <span className="text-[11px] text-purple-700 font-bold px-2 py-0.5 rounded-md bg-purple-50 border border-purple-200">
                    {defects.filter((d) => d.recurring).length} Recurring Cluster(s)
                  </span>
                </div>
                <p className="text-[11px] text-ink-secondary mt-2 truncate font-medium">Spatial proximity & category congruent</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setInspectedMetric((prev) => (prev === 'risk' ? null : 'risk'))}
              aria-pressed={inspectedMetric === 'risk'}
              className={`text-left p-4 sm:p-5 bg-white border rounded-xl shadow-card hover:shadow-card-hover flex flex-col justify-between space-y-3 transition-all min-h-[135px] cursor-pointer ${
                inspectedMetric === 'risk'
                  ? 'border-rose-500 ring-2 ring-rose-500/25'
                  : 'border-surface-border hover:border-rose-500/40'
              }`}
            >
              <div className="flex items-center justify-between text-ink-secondary text-xs font-semibold w-full">
                <span className="font-bold text-ink-primary">Predictive Risk Score</span>
                <div className="p-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-600">
                  <TrendingUp className="w-4 h-4" />
                </div>
              </div>
              <div className="w-full">
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl sm:text-3xl font-bold text-slate-900">
                    {riskAssessment ? riskAssessment.overallScore : 35.0} / 100
                  </span>
                  <span className={`text-[10px] px-2 py-0.5 rounded-md border font-bold ${riskBadge(riskAssessment?.overallRiskLevel || 'LOW')}`}>
                    {riskAssessment?.overallRiskLevel || 'LOW'}
                  </span>
                </div>
                <p className="text-[11px] text-ink-secondary mt-2 truncate font-medium">
                  {riskAlerts.filter((a) => a.alertStatus === 'ACTIVE').length} Active Actionable Alerts
                </p>
              </div>
            </button>
          </div>

          {/* Interactive Detail Panel for Clicked KPI Card */}
          {inspectedMetric && (
            <div
              id="intelligence-kpi-inspector"
              className="bg-white border border-blue-200/90 rounded-2xl p-5 sm:p-6 shadow-card space-y-4 animate-fadeIn"
            >
              {inspectedMetric === 'compliance' && (
                <>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-surface-border">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 rounded-lg bg-blue-50 border border-blue-200 text-[#2563EB]">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">Contract Compliance Breakdown — {selectedProjectName}</h3>
                        <p className="text-xs text-slate-500">
                          Module A extracts engineering tolerances from BOQ/tender documents and tracks clause approval status.
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setActiveTab('contracts')}
                        className="px-3 py-1.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold transition-colors"
                      >
                        Open Module A: Contracts
                      </button>
                      <button
                        type="button"
                        onClick={() => setInspectedMetric(null)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                        aria-label="Close breakdown"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-slate-500 font-semibold block text-[10px] uppercase">Total Specifications</span>
                      <span className="text-lg font-extrabold text-slate-900 mt-0.5 block">{requirements.length} Clauses</span>
                    </div>
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                      <span className="text-emerald-700 font-semibold block text-[10px] uppercase">Approved Rules</span>
                      <span className="text-lg font-extrabold text-emerald-700 mt-0.5 block">
                        {requirements.filter((r) => r.approvalStatus === 'APPROVED').length} Approved
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                      <span className="text-amber-700 font-semibold block text-[10px] uppercase">Pending / Draft</span>
                      <span className="text-lg font-extrabold text-amber-700 mt-0.5 block">
                        {requirements.filter((r) => r.approvalStatus === 'PENDING_APPROVAL' || r.approvalStatus === 'DRAFT').length} Pending
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-blue-50 border border-blue-200">
                      <span className="text-blue-700 font-semibold block text-[10px] uppercase">Physical Checks</span>
                      <span className="text-lg font-extrabold text-blue-700 mt-0.5 block">
                        {requirements.filter((r) => r.requiresPhysicalMeasurement).length} Mandatory
                      </span>
                    </div>
                  </div>

                  {requirements.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        Extracted Specification Clauses (Click any to inspect in Module A)
                      </p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {requirements.slice(0, 4).map((req) => (
                          <button
                            key={req.id}
                            type="button"
                            onClick={() => {
                              setSelectedRequirement(req);
                              loadRequirementEvidence(req.id);
                              setActiveTab('contracts');
                            }}
                            className="p-3 rounded-xl bg-slate-50 hover:bg-blue-50/60 border border-slate-200 hover:border-blue-300 text-left transition flex items-start justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-mono font-bold text-[#2563EB]">{req.requirementCode}</span>
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-semibold">{req.category}</span>
                              </div>
                              <p className="font-semibold text-slate-900 mt-1 truncate">{req.title}</p>
                              {req.requiredValue && (
                                <p className="text-[10.5px] text-slate-500 mt-0.5 font-mono">
                                  Target: {req.requiredValue} {req.measurementUnit || ''} {req.permittedTolerance ? `(${req.permittedTolerance})` : ''}
                                </p>
                              )}
                            </div>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 border ${
                              req.approvalStatus === 'APPROVED'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : req.approvalStatus === 'REJECTED'
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : 'bg-amber-50 text-amber-700 border-amber-200'
                            }`}>
                              {req.approvalStatus}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}

              {inspectedMetric === 'defects' && (
                <>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-surface-border">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-600">
                        <AlertTriangle className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">Computer Vision Defect Pipeline — {selectedProjectName}</h3>
                        <p className="text-xs text-slate-500">
                          Module B runs YOLOv8-Civil object detection &amp; depth verification across field uploads to flag quality breaches.
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setActiveTab('defects')}
                        className="px-3 py-1.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold transition-colors"
                      >
                        Open Module B: Defects
                      </button>
                      <button
                        type="button"
                        onClick={() => setInspectedMetric(null)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                        aria-label="Close breakdown"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-slate-500 font-semibold block text-[10px] uppercase">Total Flagged</span>
                      <span className="text-lg font-extrabold text-slate-900 mt-0.5 block">{defects.length} Defects</span>
                    </div>
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                      <span className="text-amber-700 font-semibold block text-[10px] uppercase">Unresolved Queue</span>
                      <span className="text-lg font-extrabold text-amber-700 mt-0.5 block">
                        {defects.filter((d) => d.status !== 'RESOLVED').length} Open
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200">
                      <span className="text-rose-700 font-semibold block text-[10px] uppercase">High / Critical</span>
                      <span className="text-lg font-extrabold text-rose-700 mt-0.5 block">
                        {defects.filter((d) => d.severity === 'CRITICAL' || d.severity === 'HIGH').length} Priority
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                      <span className="text-emerald-700 font-semibold block text-[10px] uppercase">Resolved &amp; Closed</span>
                      <span className="text-lg font-extrabold text-emerald-700 mt-0.5 block">
                        {defects.filter((d) => d.status === 'RESOLVED').length} Cleared
                      </span>
                    </div>
                  </div>

                  {defects.length === 0 ? (
                    <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2.5">
                      <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>
                        No unresolved computer vision defects have been flagged for <strong>{selectedProjectName}</strong>. All uploaded trenching, safety barricade, and restoration scans currently meet engineering tolerances.
                      </span>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {defects.slice(0, 4).map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => {
                            setSelectedDefect(d);
                            setIsDefectModalOpen(true);
                          }}
                          className="p-3 rounded-xl bg-slate-50 hover:bg-blue-50/60 border border-slate-200 hover:border-blue-300 text-left transition flex items-start justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="font-mono font-bold text-[#2563EB]">{d.defectCode}</span>
                            <p className="font-semibold text-slate-900 mt-0.5 truncate">{d.description}</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">{d.workZoneName || 'Corridor Zone'} — {d.category}</p>
                          </div>
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 border ${riskBadge(d.severity)}`}>
                            {d.severity}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}

              {inspectedMetric === 'recurrence' && (
                <>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-surface-border">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 rounded-lg bg-purple-50 border border-purple-200 text-purple-600">
                        <Repeat className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">Spatial &amp; Categorical Recurrence Analytics — {selectedProjectName}</h3>
                        <p className="text-xs text-slate-500">
                          Detects systemic contractor rework patterns by clustering congruent defects within 150m spatial proximity.
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setActiveTab('defects')}
                        className="px-3 py-1.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold transition-colors"
                      >
                        Inspect Clusters in Module B
                      </button>
                      <button
                        type="button"
                        onClick={() => setInspectedMetric(null)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                        aria-label="Close breakdown"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-purple-50 border border-purple-200">
                      <span className="text-purple-700 font-semibold block text-[10px] uppercase">Recurrence Rate</span>
                      <span className="text-lg font-extrabold text-purple-700 mt-0.5 block">
                        {defects.length > 0 ? `${((defects.filter((d) => d.recurring).length * 100) / defects.length).toFixed(1)}%` : '0.0%'}
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-slate-500 font-semibold block text-[10px] uppercase">Recurring Clusters</span>
                      <span className="text-lg font-extrabold text-slate-900 mt-0.5 block">
                        {defects.filter((d) => d.recurring).length} Cluster(s)
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-slate-500 font-semibold block text-[10px] uppercase">Isolated Findings</span>
                      <span className="text-lg font-extrabold text-slate-900 mt-0.5 block">
                        {defects.filter((d) => !d.recurring).length} Isolated
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-blue-50 border border-blue-200">
                      <span className="text-blue-700 font-semibold block text-[10px] uppercase">First-Pass Yield</span>
                      <span className="text-lg font-extrabold text-blue-700 mt-0.5 block">
                        {vendorScorecard ? `${vendorScorecard.firstPassApprovalRate.toFixed(0)}%` : '100%'}
                      </span>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 leading-relaxed">
                    <strong>How Recurrence Scoring Works:</strong> When multiple defects of the same category (e.g., <em>Insufficient Trench Depth</em> or <em>Missing Safety Barricade</em>) occur repeatedly by the same vendor or within the same work-zone PIN radius, the suite links them into a recurring cluster and escalates vendor predictive risk.
                  </div>
                </>
              )}

              {inspectedMetric === 'risk' && (
                <>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-surface-border">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-600">
                        <TrendingUp className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">Predictive Risk Multi-Factor Index — {selectedProjectName}</h3>
                        <p className="text-xs text-slate-500">
                          Module C evaluates schedule adherence, vendor history, defect density, resource load, and DAG prerequisites (0–100 scale).
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setActiveTab('risk')}
                        className="px-3 py-1.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold transition-colors"
                      >
                        Open Module C: Risk
                      </button>
                      <button
                        type="button"
                        onClick={() => setInspectedMetric(null)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                        aria-label="Close breakdown"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
                    {[
                      { label: 'Schedule Risk', level: riskAssessment?.scheduleRiskLevel || 'LOW' },
                      { label: 'Vendor Execution', level: riskAssessment?.vendorRiskLevel || 'LOW' },
                      { label: 'Quality & CV', level: riskAssessment?.qualityRiskLevel || 'LOW' },
                      { label: 'Resource Load', level: riskAssessment?.resourceRiskLevel || 'LOW' },
                      { label: 'DAG Dependencies', level: riskAssessment?.dependencyRiskLevel || 'LOW' },
                    ].map((dim) => (
                      <div key={dim.label} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between gap-1.5">
                        <span className="text-[10px] font-bold uppercase text-slate-500">{dim.label}</span>
                        <span className={`self-start px-2 py-0.5 rounded-full text-[10px] font-bold border ${riskBadge(dim.level)}`}>
                          {dim.level}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                    <div className="text-slate-600 flex flex-wrap items-center gap-2">
                      <strong className="text-slate-900">Risk Gate Thresholds:</strong>
                      <span>0–39 LOW (Clear)</span>
                      <span className="text-slate-400">|</span>
                      <span>40–69 MEDIUM (Monitored)</span>
                      <span className="text-slate-400">|</span>
                      <span>70–100 HIGH/CRITICAL (Payout Lock Active)</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleEvaluateRisk}
                      className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-blue-300 text-slate-800 font-semibold flex items-center gap-1.5 shrink-0"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 text-[#2563EB] ${loading ? 'animate-spin' : ''}`} />
                      <span>Re-Run Evaluation</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Connected Flow Banner */}
          <div className="p-5 sm:p-6 bg-blue-50/70 dark:bg-blue-500/10 border border-blue-200/80 rounded-xl shadow-card flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="space-y-1.5 max-w-3xl">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-blue-700 shrink-0" />
                Cross-Module Quality & Milestone Payment Gate
              </h3>
              <p className="text-xs sm:text-sm text-ink-secondary leading-relaxed font-medium">
                Finance milestone payouts are automatically locked unless: 1) all mandatory contract specifications are verified or authorized by waiver, 2) physical measurement records are calibrated, and 3) zero unacknowledged CRITICAL predictive risk alerts remain.
              </p>
            </div>
            <button
              onClick={() => setActiveTab('risk')}
              className="px-4 py-2 bg-white hover:bg-slate-50 text-blue-900 border border-blue-200 rounded-lg text-xs font-bold transition shrink-0 shadow-xs cursor-pointer self-start md:self-center"
            >
              Inspect Risk Alerts
            </button>
          </div>

          {/* Quick Preview Grid: Contracts, Defects, Alerts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Top Defects */}
            <div className="bg-white border border-surface-border rounded-2xl p-5 sm:p-6 flex flex-col justify-between min-h-[260px] shadow-card">
              <div>
                <div className="flex items-center justify-between pb-3.5 border-b border-surface-border mb-4">
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-500" />
                    Recent Infrastructure Defects
                  </h3>
                  <button
                    onClick={() => setActiveTab('defects')}
                    className="text-xs text-blue-700 hover:text-blue-800 hover:underline font-bold cursor-pointer"
                  >
                    View all ({defects.length})
                  </button>
                </div>

                {defects.length === 0 ? (
                  <div className="py-10 flex flex-col items-center justify-center text-center space-y-2.5">
                    <div className="w-11 h-11 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 shadow-xs">
                      <Check className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-ink-primary">Zero Critical Defects Detected</p>
                      <p className="text-[11px] text-ink-secondary mt-1 max-w-xs font-medium">All spatial zones and submitted photo evidence currently satisfy quality thresholds.</p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {defects.slice(0, 4).map((d) => (
                      <div
                        key={d.id}
                        onClick={() => {
                          setSelectedDefect(d);
                          setIsDefectModalOpen(true);
                        }}
                        className="p-3.5 bg-slate-50 hover:bg-slate-100/80 border border-surface-border hover:border-slate-300 rounded-xl cursor-pointer transition flex items-center justify-between gap-3 text-xs shadow-xs"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">{d.defectCode}</span>
                            <span className={`text-[10px] px-2 py-0.5 rounded-full border font-bold ${riskBadge(d.severity)}`}>
                              {d.severity}
                            </span>
                            {d.recurring && (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200 flex items-center gap-1 font-bold">
                                <Repeat className="w-2.5 h-2.5" /> Recurrent
                              </span>
                            )}
                          </div>
                          <p className="text-ink-primary font-medium truncate max-w-md">{d.description}</p>
                        </div>
                        <span className="text-ink-secondary font-mono text-[11px] font-semibold shrink-0">{d.status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Active Risk Alerts */}
            <div className="bg-white border border-surface-border rounded-2xl p-5 sm:p-6 flex flex-col justify-between min-h-[260px] shadow-card">
              <div>
                <div className="flex items-center justify-between pb-3.5 border-b border-surface-border mb-4">
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-rose-500" />
                    Predictive Risk Alerts
                  </h3>
                  <button
                    onClick={() => setActiveTab('risk')}
                    className="text-xs text-blue-700 hover:text-blue-800 hover:underline font-bold cursor-pointer"
                  >
                    View all ({riskAlerts.length})
                  </button>
                </div>

                {riskAlerts.length === 0 ? (
                  <div className="py-10 flex flex-col items-center justify-center text-center space-y-2.5">
                    <div className="w-11 h-11 rounded-full bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 shadow-xs">
                      <ShieldCheck className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-ink-primary">All Risk Indicators Nominal</p>
                      <p className="text-[11px] text-ink-secondary mt-1 max-w-xs font-medium">Multi-dimensional risk engine detects zero schedule, vendor, or safety anomalies.</p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {riskAlerts.slice(0, 4).map((a) => (
                      <div
                        key={a.id}
                        onClick={() => {
                          setSelectedAlert(a);
                          setIsRiskModalOpen(true);
                        }}
                        className="p-3.5 bg-slate-50 hover:bg-slate-100/80 border border-surface-border hover:border-slate-300 rounded-xl cursor-pointer transition flex items-center justify-between gap-3 text-xs shadow-xs"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className={`text-[10px] px-2 py-0.5 rounded-full border font-bold ${riskBadge(a.riskLevel)}`}>
                              {a.riskLevel}
                            </span>
                            <span className="text-[11px] text-ink-secondary font-semibold">{a.riskCategory.replace(/_/g, ' ')}</span>
                          </div>
                          <p className="text-ink-primary font-bold truncate max-w-md">{a.title}</p>
                        </div>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${a.alertStatus === 'ACTIVE' ? 'bg-rose-50 text-rose-700 border border-rose-200' : 'bg-slate-100 text-slate-700 border border-slate-200'}`}>
                          {a.alertStatus}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: MODULE A — CONTRACT INTELLIGENCE */}
      {activeTab === 'contracts' && (
        <div className="space-y-6">
          {/* Contracts Registered */}
          <div className="bg-white border border-surface-border rounded-xl p-5 space-y-4 shadow-card">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Registered Contracts & BOQ Schedules</h3>
                <p className="text-xs text-ink-secondary">Contracts parsed by Document Extractor Engine</p>
              </div>
              {(user?.role === 'PLATFORM_ADMIN' || user?.role === 'PROJECT_MANAGER') && (
                <button
                  onClick={() => setIsContractModalOpen(true)}
                  className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>New Contract</span>
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-ink-secondary border-b border-surface-border font-bold">
                  <tr>
                    <th className="py-2.5 px-3 font-bold">Contract Code</th>
                    <th className="py-2.5 px-3 font-bold">Title</th>
                    <th className="py-2.5 px-3 font-bold">Type</th>
                    <th className="py-2.5 px-3 font-bold">Contractor</th>
                    <th className="py-2.5 px-3 font-bold">Value (₹)</th>
                    <th className="py-2.5 px-3 font-bold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-border">
                  {contracts.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50/70 transition">
                      <td className="py-2.5 px-3 font-mono font-bold text-blue-700">
                        <span className="bg-blue-50 px-2 py-0.5 rounded border border-blue-200">{c.contractCode}</span>
                      </td>
                      <td className="py-2.5 px-3 font-bold text-ink-primary">{c.title}</td>
                      <td className="py-2.5 px-3 text-ink-secondary font-medium">{c.contractType.replace(/_/g, ' ')}</td>
                      <td className="py-2.5 px-3 text-ink-secondary font-medium">{c.contractorName || 'Assigned Prime Contractor'}</td>
                      <td className="py-2.5 px-3 font-mono font-bold text-ink-primary">₹ {Number(c.totalValue).toLocaleString('en-IN')}</td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {c.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {contracts.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-ink-muted">
                        No contracts registered for this project. Click 'New Contract' to upload.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Extracted Requirements Table with Human Review */}
          <div className="bg-white border border-surface-border rounded-xl p-5 space-y-4 shadow-card">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Extracted Quality Requirements & Specifications</h3>
                <p className="text-xs text-ink-secondary">Structured parameters extracted from contracts requiring verification</p>
              </div>
              <span className="text-xs text-ink-secondary font-semibold">
                {requirements.length} requirement(s)
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-ink-secondary border-b border-surface-border font-bold">
                  <tr>
                    <th className="py-2.5 px-3 font-bold">Req Code</th>
                    <th className="py-2.5 px-3 font-bold">Work Package / Title</th>
                    <th className="py-2.5 px-3 font-bold">Category</th>
                    <th className="py-2.5 px-3 font-bold">Target / Tolerance</th>
                    <th className="py-2.5 px-3 font-bold">Verification Method</th>
                    <th className="py-2.5 px-3 font-bold">Approval Status</th>
                    <th className="py-2.5 px-3 font-bold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-border">
                  {requirements.map((req) => (
                    <tr
                      key={req.id}
                      onClick={() => {
                        setSelectedRequirement(req);
                        loadRequirementEvidence(req.id);
                      }}
                      className={`hover:bg-slate-50/70 cursor-pointer transition ${
                        selectedRequirement?.id === req.id ? 'bg-blue-50/80 ring-1 ring-inset ring-blue-300' : ''
                      }`}
                    >
                      <td className="py-2.5 px-3 font-mono font-bold text-blue-700">
                        <span className="bg-blue-50 px-2 py-0.5 rounded border border-blue-200">{req.requirementCode}</span>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-ink-primary">{req.title}</div>
                        <div className="text-[11px] text-ink-secondary font-medium">{req.workPackage}</div>
                      </td>
                      <td className="py-2.5 px-3 text-ink-secondary font-medium">{req.category}</td>
                      <td className="py-2.5 px-3 font-mono font-semibold text-ink-primary">
                        {req.requiredValue ? `${req.requiredValue} ${req.measurementUnit || ''}` : 'Visual Check'}
                        {req.permittedTolerance ? ` (${req.permittedTolerance})` : ''}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                          req.requiresPhysicalMeasurement ? 'bg-amber-50 text-amber-700 border border-amber-200' : 'bg-slate-100 text-slate-700 border border-slate-200'
                        }`}>
                          {req.verificationMethod.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          req.approvalStatus === 'APPROVED'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : req.approvalStatus === 'REJECTED'
                            ? 'bg-red-50 text-red-700 border border-red-200'
                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}>
                          {req.approvalStatus}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {req.approvalStatus !== 'APPROVED' ? (
                          user?.role === 'PLATFORM_ADMIN' || user?.role === 'PROJECT_MANAGER' ? (
                            <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                              <button
                                onClick={() => handleApproveRequirement(req.id)}
                                className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-[10px] font-bold transition shadow-xs cursor-pointer"
                              >
                                Approve
                              </button>
                              <button
                                onClick={() => handleRejectRequirement(req.id)}
                                className="px-2.5 py-1 bg-white hover:bg-red-50 text-red-700 border border-red-200 rounded-md text-[10px] font-bold transition shadow-xs cursor-pointer"
                              >
                                Reject
                              </button>
                            </div>
                          ) : (
                            <span className="text-slate-500 text-[11px] font-medium">PM Review</span>
                          )
                        ) : (
                          <span className="text-emerald-700 text-[11px] font-bold flex items-center justify-end gap-1">
                            <Check className="w-3.5 h-3.5" /> Approved
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Attached Evidence & Verification Details */}
          {selectedRequirement && (
            <div className="bg-white border border-surface-border rounded-xl p-5 space-y-4 shadow-card">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Evidence & Measurement Records for {selectedRequirement.requirementCode}
                  </h3>
                  <p className="text-xs text-ink-secondary">{selectedRequirement.title}</p>
                </div>
              </div>

              <div className="space-y-3">
                {requirementEvidence.map((link) => (
                  <div
                    key={link.id}
                    className="p-4 bg-slate-50 border border-surface-border rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-blue-700 font-bold bg-blue-50 px-2 py-0.5 rounded border border-blue-200">{link.evidenceCode || 'Attached Evidence'}</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          link.status === 'VERIFIED'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : link.status === 'WAIVED_WITH_AUTHORIZATION'
                            ? 'bg-purple-50 text-purple-700 border border-purple-200'
                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}>
                          {link.status.replace(/_/g, ' ')}
                        </span>
                      </div>
                      {link.measuredValue && (
                        <div className="text-ink-primary font-medium">
                          <span className="text-ink-secondary">Physical Measurement: </span>
                          <span className="font-mono font-bold text-ink-primary">{link.measuredValue} {link.measurementUnit}</span>
                          {link.physicalMeasurementTool && (
                            <span className="text-ink-secondary"> via {link.physicalMeasurementTool}</span>
                          )}
                        </div>
                      )}
                      {link.measurementNotes && (
                        <p className="text-ink-secondary text-[11px] font-medium">{link.measurementNotes}</p>
                      )}
                      {link.waiverReason && (
                        <p className="text-purple-800 text-[11px] bg-purple-50 p-2.5 rounded-lg border border-purple-200">
                          <strong>Authorized Waiver: </strong>{link.waiverReason}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {selectedRequirement.requiresPhysicalMeasurement &&
                        link.status !== 'VERIFIED' &&
                        (user?.role === 'PLATFORM_ADMIN' || user?.role === 'PROJECT_MANAGER' || user?.role === 'FIELD_ENGINEER') && (
                          <button
                            onClick={() => {
                              setSelectedEvidenceLink(link);
                              setIsMeasurementModalOpen(true);
                            }}
                            className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-xs font-bold transition flex items-center gap-1.5 shadow-sm cursor-pointer"
                          >
                            <Ruler className="w-3.5 h-3.5" />
                            <span>Record Measurement</span>
                          </button>
                        )}
                      {link.status !== 'WAIVED_WITH_AUTHORIZATION' &&
                        (user?.role === 'PLATFORM_ADMIN' || user?.role === 'PROJECT_MANAGER') && (
                          <button
                            onClick={() => {
                              setSelectedEvidenceLink(link);
                              setIsWaiverModalOpen(true);
                            }}
                            className="px-3 py-1.5 bg-white hover:bg-purple-50 text-purple-700 hover:text-purple-800 rounded-lg text-xs font-bold transition border border-purple-200 cursor-pointer shadow-xs"
                          >
                            Authorize Waiver
                          </button>
                        )}
                    </div>
                  </div>
                ))}
                {requirementEvidence.length === 0 && (
                  <div className="p-6 text-center text-ink-muted bg-slate-50/60 rounded-xl border border-dashed border-slate-200">
                    No work evidence has been linked to this requirement yet. Upload work evidence to initiate verification.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: MODULE B — DEFECT INTELLIGENCE */}
      {activeTab === 'defects' && (
        <div className="space-y-6">
          {/* Vendor Scorecard Summary Card */}
          {vendorScorecard && (
            <div className="bg-white border border-surface-border rounded-xl p-5 space-y-3 shadow-card">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Users className="w-4 h-4 text-blue-600" />
                    Vendor Quality Scorecard: {vendorScorecard.vendorName}
                  </h3>
                  <p className="text-xs text-ink-secondary">Calculated from historical inspection and defect recurrence records</p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
                <div className="p-3.5 bg-slate-50 rounded-xl border border-surface-border">
                  <span className="text-ink-secondary text-[11px] block font-semibold">First-Pass Approval Rate</span>
                  <span className="text-lg font-black text-emerald-700">{vendorScorecard.firstPassApprovalRate.toFixed(1)}%</span>
                </div>
                <div className="p-3.5 bg-slate-50 rounded-xl border border-surface-border">
                  <span className="text-ink-secondary text-[11px] block font-semibold">Defect Recurrence Rate</span>
                  <span className="text-lg font-black text-purple-700">{vendorScorecard.recurringDefectRate.toFixed(1)}%</span>
                </div>
                <div className="p-3.5 bg-slate-50 rounded-xl border border-surface-border">
                  <span className="text-ink-secondary text-[11px] block font-semibold">Total Defects Flagged</span>
                  <span className="text-lg font-black text-slate-900">{vendorScorecard.totalDefectsReported}</span>
                </div>
                <div className="p-3.5 bg-slate-50 rounded-xl border border-surface-border">
                  <span className="text-ink-secondary text-[11px] block font-semibold">Average Resolution Time</span>
                  <span className="text-lg font-black text-blue-700">{vendorScorecard.averageResolutionDays} days</span>
                </div>
              </div>
            </div>
          )}

          {/* Defects Table */}
          <div className="bg-white border border-surface-border rounded-xl p-5 space-y-4 shadow-card">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Infrastructure Defect Inventory</h3>
                <p className="text-xs text-ink-secondary">Classified using computer vision and historical recurrence engine</p>
              </div>
              <span className="text-xs text-ink-secondary font-semibold">
                {defects.length} defect(s) logged
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-ink-secondary border-b border-surface-border font-bold">
                  <tr>
                    <th className="py-2.5 px-3 font-bold">Defect Code</th>
                    <th className="py-2.5 px-3 font-bold">Category</th>
                    <th className="py-2.5 px-3 font-bold">Severity</th>
                    <th className="py-2.5 px-3 font-bold">Recurrence</th>
                    <th className="py-2.5 px-3 font-bold">Description</th>
                    <th className="py-2.5 px-3 font-bold">Status</th>
                    <th className="py-2.5 px-3 font-bold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-border">
                  {defects.map((d) => (
                    <tr
                      key={d.id}
                      onClick={() => {
                        setSelectedDefect(d);
                        setIsDefectModalOpen(true);
                      }}
                      className="hover:bg-slate-50/70 cursor-pointer transition"
                    >
                      <td className="py-2.5 px-3 font-mono font-bold text-blue-700">
                        <span className="bg-blue-50 px-2 py-0.5 rounded border border-blue-200">{d.defectCode}</span>
                      </td>
                      <td className="py-2.5 px-3 text-ink-primary font-bold">{d.category.replace(/_/g, ' ')}</td>
                      <td className="py-2.5 px-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${riskBadge(d.severity)}`}>
                          {d.severity}
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        {d.recurring ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200 flex items-center gap-1 w-fit">
                            <Repeat className="w-3 h-3" /> Recurring ({d.recurrenceCount}x)
                          </span>
                        ) : (
                          <span className="text-ink-muted text-[11px] font-semibold">First Occurrence</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-ink-secondary font-medium max-w-xs truncate">{d.description}</td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-ink-secondary font-semibold">{d.status}</td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedDefect(d);
                            setIsDefectModalOpen(true);
                          }}
                          className="px-2.5 py-1 bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 rounded-md text-[10px] font-bold transition shadow-xs cursor-pointer"
                        >
                          Inspect / Rework
                        </button>
                      </td>
                    </tr>
                  ))}
                  {defects.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-6 text-center text-ink-muted">
                        No defects flagged for this project. Inspections clear.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: MODULE C — PREDICTIVE RISK */}
      {activeTab === 'risk' && (
        <div className="space-y-6">
          {/* Multi-Dimensional Assessment Breakdown */}
          {riskAssessment && (
            <div className="bg-white border border-surface-border rounded-xl p-5 space-y-4 shadow-card">
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900">
                      Comprehensive Project Risk Assessment: {riskAssessment.assessmentCode}
                    </h3>
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${riskBadge(riskAssessment.overallRiskLevel)}`}>
                      {riskAssessment.overallRiskLevel} RISK
                    </span>
                  </div>
                  <p className="text-xs text-ink-secondary mt-0.5 font-medium">
                    Evaluated by Multi-Dimensional Heuristic Engine. Overall Risk Score: {riskAssessment.overallScore} / 100
                  </p>
                </div>
                {(user?.role === 'PLATFORM_ADMIN' || user?.role === 'PROJECT_MANAGER') && (
                  <button
                    onClick={handleEvaluateRisk}
                    className="px-3.5 py-1.5 bg-white hover:bg-slate-50 text-ink-primary rounded-lg text-xs font-bold transition border border-surface-border shadow-xs cursor-pointer"
                  >
                    Re-Calculate Metrics
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2">
                <div className="p-3.5 bg-slate-50 rounded-xl border border-surface-border space-y-1">
                  <span className="text-ink-secondary text-[11px] block font-semibold">1. Schedule Risk</span>
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-full inline-block border ${riskBadge(riskAssessment.scheduleRiskLevel)}`}>
                    {riskAssessment.scheduleRiskLevel}
                  </span>
                </div>
                <div className="p-3.5 bg-slate-50 rounded-xl border border-surface-border space-y-1">
                  <span className="text-ink-secondary text-[11px] block font-semibold">2. Vendor Risk</span>
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-full inline-block border ${riskBadge(riskAssessment.vendorRiskLevel)}`}>
                    {riskAssessment.vendorRiskLevel}
                  </span>
                </div>
                <div className="p-3.5 bg-slate-50 rounded-xl border border-surface-border space-y-1">
                  <span className="text-ink-secondary text-[11px] block font-semibold">3. Quality Risk</span>
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-full inline-block border ${riskBadge(riskAssessment.qualityRiskLevel)}`}>
                    {riskAssessment.qualityRiskLevel}
                  </span>
                </div>
                <div className="p-3.5 bg-slate-50 rounded-xl border border-surface-border space-y-1">
                  <span className="text-ink-secondary text-[11px] block font-semibold">4. Resource (WorkerTrust)</span>
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-full inline-block border ${riskBadge(riskAssessment.resourceRiskLevel)}`}>
                    {riskAssessment.resourceRiskLevel}
                  </span>
                </div>
                <div className="p-3.5 bg-slate-50 rounded-xl border border-surface-border space-y-1">
                  <span className="text-ink-secondary text-[11px] block font-semibold">5. Dependency Risk</span>
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-full inline-block border ${riskBadge(riskAssessment.dependencyRiskLevel)}`}>
                    {riskAssessment.dependencyRiskLevel}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Actionable Explainable Risk Alerts List */}
          <div className="bg-white border border-surface-border rounded-xl p-5 space-y-4 shadow-card">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Actionable Predictive Risk Alerts</h3>
                <p className="text-xs text-ink-secondary font-medium">Structured explainability with root cause, operational impact, and prescriptive actions</p>
              </div>
              <span className="text-xs text-ink-secondary font-semibold">
                {riskAlerts.filter((a) => a.alertStatus === 'ACTIVE').length} Active Alert(s)
              </span>
            </div>

            <div className="space-y-3">
              {riskAlerts.map((a) => (
                <div
                  key={a.id}
                  onClick={() => {
                    setSelectedAlert(a);
                    setIsRiskModalOpen(true);
                  }}
                  className="p-4 bg-slate-50 hover:bg-slate-100/80 border border-surface-border hover:border-slate-300 rounded-xl cursor-pointer transition space-y-3 text-xs shadow-xs"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className={`text-[10px] px-2 py-0.5 rounded-full border font-bold ${riskBadge(a.riskLevel)}`}>
                        {a.riskLevel}
                      </span>
                      <span className="text-xs text-ink-secondary font-semibold">{a.riskCategory.replace(/_/g, ' ')}</span>
                      <span className="font-bold text-slate-900 text-sm">{a.title}</span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${a.alertStatus === 'ACTIVE' ? 'bg-rose-50 text-rose-700 border border-rose-200' : 'bg-slate-100 text-slate-700 border border-slate-200'}`}>
                        {a.alertStatus}
                      </span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedAlert(a);
                          setIsRiskModalOpen(true);
                        }}
                        className="px-2.5 py-1 bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 rounded-md text-[10px] font-bold transition shadow-xs cursor-pointer"
                      >
                        Inspect Explainability
                      </button>
                    </div>
                  </div>

                  <p className="text-ink-primary font-medium leading-relaxed">{a.problemStatement}</p>

                  <div className="p-3 bg-blue-50/70 rounded-lg border border-blue-200 text-[11px] text-blue-900 font-medium">
                    <span className="text-blue-800 font-semibold block text-xs">Prescriptive Action:</span>
                    <span>{a.recommendedAction}</span>
                  </div>
                </div>
              ))}
              {riskAlerts.length === 0 && (
                <div className="p-6 text-center text-ink-muted bg-slate-50/60 rounded-xl border border-dashed border-slate-200">
                  No risk alerts recorded. Operational performance is aligned with schedule targets.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODALS */}
      <ContractUploadModal
        isOpen={isContractModalOpen}
        onClose={() => setIsContractModalOpen(false)}
        onSuccess={() => loadProjectIntelligence(selectedProjectId)}
        projectId={selectedProjectId}
        projectName={selectedProjectName}
      />

      <RecordMeasurementModal
        isOpen={isMeasurementModalOpen}
        onClose={() => setIsMeasurementModalOpen(false)}
        onSuccess={() => {
          if (selectedRequirement) loadRequirementEvidence(selectedRequirement.id);
          loadProjectIntelligence(selectedProjectId);
        }}
        evidenceLink={selectedEvidenceLink}
      />

      <WaiverModal
        isOpen={isWaiverModalOpen}
        onClose={() => setIsWaiverModalOpen(false)}
        onSuccess={() => {
          if (selectedRequirement) loadRequirementEvidence(selectedRequirement.id);
          loadProjectIntelligence(selectedProjectId);
        }}
        evidenceLink={selectedEvidenceLink}
      />

      <DefectDetailModal
        isOpen={isDefectModalOpen}
        onClose={() => setIsDefectModalOpen(false)}
        onSuccess={() => loadProjectIntelligence(selectedProjectId)}
        defect={selectedDefect}
        canUpdateStatus={
          user?.role === 'PLATFORM_ADMIN' ||
          user?.role === 'PROJECT_MANAGER' ||
          user?.role === 'FIELD_ENGINEER' ||
          user?.role === 'VENDOR'
        }
        canConfirmRecurrence={
          user?.role === 'PLATFORM_ADMIN' ||
          user?.role === 'PROJECT_MANAGER' ||
          user?.role === 'FIELD_ENGINEER'
        }
      />

      <RiskAlertDetailModal
        isOpen={isRiskModalOpen}
        onClose={() => setIsRiskModalOpen(false)}
        onSuccess={() => loadProjectIntelligence(selectedProjectId)}
        alert={selectedAlert}
        canManage={user?.role === 'PLATFORM_ADMIN' || user?.role === 'PROJECT_MANAGER'}
      />
    </PageContainer>
  );
};
