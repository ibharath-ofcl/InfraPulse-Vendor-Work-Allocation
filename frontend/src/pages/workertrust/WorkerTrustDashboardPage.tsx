import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Shield,
  Users,
  UserCheck,
  UserPlus,
  QrCode,
  Award,
  AlertTriangle,
  Activity,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  Clock,
  ChevronRight,
  ChevronLeft,
  RefreshCw,
  AlertCircle,
  Building2,
  MapPin,
  FileText,
  Ban,
  History,
  Bell,
  DollarSign,
  Video,
  HeartHandshake,
} from 'lucide-react';
import {
  WorkerSummaryResponse,
  WorkerDetailResponse,
  WorkforceAnalyticsResponse,
  EmergencyHeadcountResponse,
  WorkerIncidentDto,
  WorkerSiteAccessDto,
  WorkerNotificationDto,
  WorkerStatus,
  CertificationType,
  SiteAccessScanResult,
} from '../../types/workertrust';
import { workertrustService } from '../../services/workertrustService';
import { projectService } from '../../services/projectService';
import { workZoneService } from '../../services/workZoneService';
import { vendorService } from '../../services/vendorService';
import { ProjectResponse } from '../../types/project';
import { WorkZoneItem } from '../../types/workZone';
import { VendorResponse } from '../../types/vendor';
import { useAuth } from '../../auth/useAuth';
import { useTheme } from '../../context/ThemeContext';
import { WorkerDetailModal } from './WorkerDetailModal';
import { WorkerPhotoAvatar } from './components/WorkerPhotoAvatar';
import { WorkerRegistrationPanel } from './components/WorkerRegistrationPanel';
import {
  WorkerApprovalQueuePanel,
  WorkerVerificationSummaryPanel,
  WorkerAssignmentsPanel,
  SuspendedWorkersPanel,
} from './components/WorkerComplianceOpsPanels';
import {
  GateTerminalPanel,
  EmergencyHeadcountPanel,
  SafetyIncidentsPanel,
} from './components/WorkerSiteSecurityPanels';
import {
  WorkerAdminAuditPolicyPanel,
  FinanceWorkforcePanel,
} from './components/WorkerAdminFinancePanels';
import { WorkerVideoKycPanel } from './components/WorkerVideoKycPanel';
import { WorksiteWelfarePanel } from './components/WorksiteWelfarePanel';
import { CustomSelect } from '../../components/common/CustomSelect';
import {
  APPLE_EASE,
  APPLE_SPRING,
  AnimatedNumber,
  MotionStaggerCard,
  MotionStaggerGrid,
} from '../../components/common/MotionPrimitives';
import { buildAuthCacheScope, getRouteCache, setRouteCache } from '../../utils/routeDataCache';

interface CachedWorkerTrustOverview {
  analytics: WorkforceAnalyticsResponse | null;
  workers: WorkerSummaryResponse[];
  headcount: EmergencyHeadcountResponse | null;
  incidents: WorkerIncidentDto[];
  attendanceLogs: WorkerSiteAccessDto[];
}

type WorkerTrustTab =
  | 'overview'
  | 'directory'
  | 'register'
  | 'identity'
  | 'documents'
  | 'verification'
  | 'video-kyc'
  | 'certifications'
  | 'assignments'
  | 'site-access'
  | 'emergency-headcount'
  | 'safety'
  | 'suspended'
  | 'attendance'
  | 'audit-policies'
  | 'finance'
  | 'worksite-welfare';

export const WorkerTrustDashboardPage: React.FC = () => {
  const { user, hasPermission } = useAuth();
  const { siteSettings } = useTheme();
  const cacheScope = buildAuthCacheScope(user?.id, user?.role);
  const initialWt = getRouteCache<CachedWorkerTrustOverview>(cacheScope, 'workertrust:overview');

  const isVendor = user?.role === 'VENDOR';
  const isPM = user?.role === 'PROJECT_MANAGER';
  const isAdmin = user?.role === 'PLATFORM_ADMIN';
  const isField = user?.role === 'FIELD_ENGINEER';
  const isFinance = user?.role === 'FINANCE_OFFICER';
  const canViewSiteAccess = isAdmin || isPM || isField || hasPermission('WORKER_SITE_ACCESS');
  const canViewHeadcount = isAdmin || isPM || isField || isFinance || hasPermission('WORKER_HEADCOUNT');
  const canViewSafety = isAdmin || isPM || isField || isVendor || hasPermission('WORKER_SAFETY');

  const [activeTab, setActiveTab] = useState<WorkerTrustTab>(() => {
    if (typeof window !== 'undefined') {
      const queryTab = new URLSearchParams(window.location.search).get('tab');
      if (queryTab === 'video-kyc' && user?.role !== 'FINANCE_OFFICER') {
        return 'video-kyc';
      }
    }
    if (user?.role === 'VENDOR') return 'directory';
    if (user?.role === 'FIELD_ENGINEER') return 'site-access';
    if (user?.role === 'FINANCE_OFFICER') return 'finance';
    if (user?.role === 'PROJECT_MANAGER') return 'verification';
    return 'overview';
  });

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Notifications
  const [notifications, setNotifications] = useState<WorkerNotificationDto[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotifDrawer, setShowNotifDrawer] = useState(false);

  // Analytics & Directory
  const [analytics, setAnalytics] = useState<WorkforceAnalyticsResponse | null>(
    initialWt?.analytics ?? null
  );
  const [workers, setWorkers] = useState<WorkerSummaryResponse[]>(initialWt?.workers ?? []);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<WorkerStatus | 'ALL'>('ALL');
  const [dirPage, setDirPage] = useState(0);
  const [dirTotalPages, setDirTotalPages] = useState(1);

  const [selectedWorkerDetail, setSelectedWorkerDetail] = useState<WorkerDetailResponse | null>(null);

  // Master Data
  const [projects, setProjects] = useState<ProjectResponse[]>([]);
  const [workZones, setWorkZones] = useState<WorkZoneItem[]>([]);
  const [vendors, setVendors] = useState<VendorResponse[]>([]);

  // Gate Scanner State
  const [scannerInput, setScannerInput] = useState('');
  const [gateShiftAuthRef, setGateShiftAuthRef] = useState('');
  const [selectedScanProject, setSelectedScanProject] = useState('');
  const [selectedScanZone, setSelectedScanZone] = useState('');
  const [scanResult, setScanResult] = useState<SiteAccessScanResult | null>(null);
  const [scanning, setScanning] = useState(false);

  // Headcount & Incidents
  const [headcount, setHeadcount] = useState<EmergencyHeadcountResponse | null>(
    initialWt?.headcount ?? null
  );
  const [incidents, setIncidents] = useState<WorkerIncidentDto[]>(initialWt?.incidents ?? []);

  // Certifications State
  const [newCertWorkerId, setNewCertWorkerId] = useState('');
  const [newCertType, setNewCertType] = useState<CertificationType>('GENERAL_CONSTRUCTION_SAFETY');
  const [newCertAuthority, setNewCertAuthority] = useState('');
  const [newCertNumber, setNewCertNumber] = useState('');
  const [newCertIssueDate, setNewCertIssueDate] = useState('');
  const [newCertExpiryDate, setNewCertExpiryDate] = useState('');
  const [submittingCert, setSubmittingCert] = useState(false);

  // Work Assignment State
  const [assignWorkerId, setAssignWorkerId] = useState('');
  const [assignProjId, setAssignProjId] = useState('');
  const [assignZoneId, setAssignZoneId] = useState('');
  const [assignStartDate, setAssignStartDate] = useState('');
  const [assignEndDate, setAssignEndDate] = useState('');
  const [submittingAssign, setSubmittingAssign] = useState(false);

  // Attendance History
  const [attendanceLogs, setAttendanceLogs] = useState<WorkerSiteAccessDto[]>(
    initialWt?.attendanceLogs ?? []
  );

  useEffect(() => {
    const queryTab = new URLSearchParams(window.location.search).get('tab');
    if (queryTab === 'video-kyc' && !isFinance) {
      setActiveTab('video-kyc');
      return;
    }
    if (isVendor) {
      setActiveTab((prev) => (prev === 'overview' ? 'directory' : prev));
    } else if (isField) {
      setActiveTab((prev) => (prev === 'overview' ? 'site-access' : prev));
    } else if (isFinance) {
      setActiveTab((prev) => (prev === 'overview' ? 'finance' : prev));
    } else if (isPM) {
      setActiveTab((prev) => (prev === 'overview' ? 'verification' : prev));
    }
  }, [isVendor, isField, isFinance, isPM]);

  const loadZonesForProject = async (projectId: string) => {
    if (!projectId) return;
    try {
      const res = await workZoneService.getWorkZones({ projectId, size: 50 });
      setWorkZones(res.content || []);
      if (res.content && res.content.length > 0) {
        setSelectedScanZone(res.content[0].id);
        setAssignZoneId(res.content[0].id);
      }
    } catch {
      // Handled gracefully
    }
  };

  useEffect(() => {
    const loadMasterData = async () => {
      try {
        const [projRes, vendorRes] = await Promise.all([
          projectService.getProjects({ size: 50 }),
          vendorService.getVendors({ size: 50 }),
        ]);
        setProjects(projRes.content || []);
        setVendors(vendorRes.content || []);
        if (projRes.content?.length > 0) {
          const firstProjId = projRes.content[0].id;
          setSelectedScanProject(firstProjId);
          setAssignProjId(firstProjId);
          loadZonesForProject(firstProjId);
        }
      } catch {
        // Master lists fallback gracefully if empty
      }
    };
    loadMasterData();
  }, []);

  const refreshNotifications = useCallback(async () => {
    try {
      const [notifRes, count] = await Promise.all([
        workertrustService.listNotifications(0, 15),
        workertrustService.getUnreadNotificationCount(),
      ]);
      setNotifications(notifRes.content || []);
      setUnreadCount(count);
    } catch {
      // Ignore if endpoint unavailable
    }
  }, []);

  const refreshData = useCallback(async () => {
    const hasOverviewCache =
      activeTab === 'overview' &&
      Boolean(getRouteCache<CachedWorkerTrustOverview>(cacheScope, 'workertrust:overview'));
    if (!hasOverviewCache) setLoading(true);
    setErrorMsg(null);
    try {
      refreshNotifications();
      if (activeTab === 'overview') {
        const [data, workersRes, headcountRes, incidentsRes, attendanceRes] = await Promise.all([
          workertrustService.getAnalytics(),
          workertrustService.listWorkers({ page: 0, size: 8 }).catch(() => null),
          canViewHeadcount ? workertrustService.getEmergencyHeadcount().catch(() => null) : Promise.resolve(null),
          canViewSafety ? workertrustService.listIncidents({ page: 0, size: 5 }).catch(() => null) : Promise.resolve(null),
          canViewSiteAccess ? workertrustService.getAttendanceHistory(undefined, 0, 6).catch(() => null) : Promise.resolve(null),
        ]);
        const nextWorkers = workersRes?.content || [];
        const nextIncidents = incidentsRes?.content || [];
        const nextAttendance = attendanceRes?.content || [];
        setAnalytics(data);
        if (workersRes) setWorkers(nextWorkers);
        if (headcountRes) setHeadcount(headcountRes);
        if (incidentsRes) setIncidents(nextIncidents);
        if (attendanceRes) setAttendanceLogs(nextAttendance);
        setRouteCache<CachedWorkerTrustOverview>(cacheScope, 'workertrust:overview', {
          analytics: data,
          workers: nextWorkers,
          headcount: headcountRes,
          incidents: nextIncidents,
          attendanceLogs: nextAttendance,
        });
      } else if (
        activeTab === 'directory' ||
        activeTab === 'identity' ||
        activeTab === 'documents' ||
        activeTab === 'verification' ||
        activeTab === 'certifications' ||
        activeTab === 'assignments' ||
        activeTab === 'suspended'
      ) {
        const pageNum = activeTab === 'directory' ? dirPage : 0;
        const pageSize = activeTab === 'directory' ? 12 : 50;
        const st = activeTab === 'directory' ? statusFilter : 'ALL';
        const res = await workertrustService.listWorkers({
          status: st,
          search: activeTab === 'directory' ? searchQuery : undefined,
          page: pageNum,
          size: pageSize,
        });
        setWorkers(res.content || []);
        setDirTotalPages(Math.max(1, res.totalPages || 1));
      } else if (activeTab === 'site-access') {
        const [hc, listRes] = await Promise.all([
          canViewHeadcount
            ? workertrustService.getEmergencyHeadcount(selectedScanProject || undefined)
            : Promise.resolve(null),
          workertrustService.listWorkers({ size: 50 }),
        ]);
        if (hc) setHeadcount(hc);
        setWorkers(listRes.content || []);
      } else if (activeTab === 'emergency-headcount' && canViewHeadcount) {
        const data = await workertrustService.getEmergencyHeadcount();
        setHeadcount(data);
      } else if (activeTab === 'safety' && canViewSafety) {
        const [incRes, wRes] = await Promise.all([
          workertrustService.listIncidents({ size: 30 }),
          workertrustService.listWorkers({ size: 50 }),
        ]);
        setIncidents(incRes.content || []);
        setWorkers(wRes.content || []);
      } else if (activeTab === 'attendance' && canViewSiteAccess) {
        const res = await workertrustService.getAttendanceHistory(undefined, 0, 50);
        setAttendanceLogs(res.content || []);
      } else if (activeTab === 'video-kyc') {
        const res = await workertrustService.listWorkers({ size: 50 });
        setWorkers(res.content || []);
      }
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      setErrorMsg(e.response?.data?.message || 'Failed to fetch WorkerTrust data.');
    } finally {
      setLoading(false);
    }
  }, [activeTab, statusFilter, searchQuery, dirPage, selectedScanProject, refreshNotifications, cacheScope, canViewHeadcount, canViewSafety, canViewSiteAccess]);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  const handleOpenWorkerModal = async (workerId: string) => {
    try {
      const detail = await workertrustService.getWorkerDetail(workerId);
      setSelectedWorkerDetail(detail);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      setErrorMsg(e.response?.data?.message || 'Failed to load worker profile.');
    }
  };

  const handleMarkNotifRead = async (id: string) => {
    try {
      await workertrustService.markNotificationRead(id);
      refreshNotifications();
    } catch {
      // Ignore cleanly
    }
  };

  const handleValidateQrOnly = async () => {
    if (!scannerInput.trim() || !selectedScanProject) return;
    setScanning(true);
    setErrorMsg(null);
    try {
      const result = await workertrustService.validateQrAccess({
        tokenOrWorkerCode: scannerInput.trim(),
        projectId: selectedScanProject,
        workZoneId: selectedScanZone || undefined,
        shiftAuthorizationRef: gateShiftAuthRef.trim() || undefined,
      });
      setScanResult(result);
      if (result.allowed) {
        setSuccessMsg(`QR Verified: ${result.fullName} (${result.workerCode}) — compare registered photo before recording entry.`);
      } else {
        setErrorMsg(`Validation Blocked: ${result.humanReadableReason}`);
      }
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      setErrorMsg(e.response?.data?.message || 'QR lookup validation failed.');
    } finally {
      setScanning(false);
    }
  };

  const handleGateCheckIn = async (e: React.FormEvent, gps?: { lat: number; lng: number }) => {
    e.preventDefault();
    if (!scannerInput.trim() || !selectedScanProject) return;
    setScanning(true);
    setErrorMsg(null);
    try {
      const result = await workertrustService.checkIn({
        tokenOrWorkerCode: scannerInput.trim(),
        projectId: selectedScanProject,
        workZoneId: selectedScanZone || undefined,
        deviceReference: 'GATE-WEB-TERMINAL',
        gpsLatitude: gps?.lat,
        gpsLongitude: gps?.lng,
        locationSource: gps ? 'DEVICE_REPORTED' : 'NOT_PROVIDED',
        shiftAuthorizationRef: gateShiftAuthRef.trim() || undefined,
      });
      setScanResult(result);
      if (result.allowed) {
        setSuccessMsg(`Site entry ALLOWED: ${result.fullName} (${result.workerCode}) checked in.`);
      } else {
        setErrorMsg(`Site entry BLOCKED: ${result.humanReadableReason}`);
      }
      refreshData();
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      setErrorMsg(e.response?.data?.message || 'Gate check-in failed.');
    } finally {
      setScanning(false);
    }
  };

  const handleCheckOut = async (identifier: string) => {
    try {
      await workertrustService.checkOut(identifier);
      setSuccessMsg('Worker site check-out recorded successfully.');
      refreshData();
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      setErrorMsg(e.response?.data?.message || 'Failed to record check-out.');
    }
  };

  const handleAssignWorker = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignWorkerId || !assignProjId || !assignZoneId || !assignStartDate || !assignEndDate) {
      setErrorMsg('All fields are mandatory for zone assignment.');
      return;
    }
    setSubmittingAssign(true);
    setErrorMsg(null);
    try {
      await workertrustService.assignWorker(assignWorkerId, {
        projectId: assignProjId,
        workZoneId: assignZoneId,
        startDate: assignStartDate,
        endDate: assignEndDate,
      });
      setSuccessMsg('Worker assigned to project work zone successfully.');
      refreshData();
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      setErrorMsg(e.response?.data?.message || 'Assignment rejected by compliance checks.');
    } finally {
      setSubmittingAssign(false);
    }
  };

  const handleCancelActiveAssignment = async (workerId: string) => {
    try {
      const detail = await workertrustService.getWorkerDetail(workerId);
      const activeAssign = detail.assignments?.find((a) => a.assignmentStatus === 'ACTIVE');
      if (!activeAssign) {
        setErrorMsg('No active assignment found to cancel.');
        return;
      }
      await workertrustService.cancelAssignment(activeAssign.id);
      setSuccessMsg(`Assignment ${activeAssign.projectCode} / ${activeAssign.workZoneCode} removed cleanly.`);
      refreshData();
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      setErrorMsg(e.response?.data?.message || 'Failed to cancel assignment.');
    }
  };

  const handleAddCertification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCertWorkerId || !newCertAuthority || !newCertIssueDate) {
      setErrorMsg('Worker, issuing authority, and issue date are required.');
      return;
    }
    setSubmittingCert(true);
    setErrorMsg(null);
    try {
      await workertrustService.addCertification(newCertWorkerId, {
        certificationType: newCertType,
        issuingAuthority: newCertAuthority,
        certificateNumber: newCertNumber || undefined,
        issueDate: newCertIssueDate,
        expiryDate: newCertExpiryDate || undefined,
      });
      setSuccessMsg('Safety certification recorded successfully.');
      setNewCertAuthority('');
      setNewCertNumber('');
      setNewCertIssueDate('');
      setNewCertExpiryDate('');
      refreshData();
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      setErrorMsg(e.response?.data?.message || 'Failed to record certification.');
    } finally {
      setSubmittingCert(false);
    }
  };

  const tabs: { id: WorkerTrustTab; label: string; icon: React.ComponentType<{ className?: string }>; visible: boolean }[] = [
    { id: 'overview', label: 'Dashboard', icon: Activity, visible: !isField },
    { id: 'directory', label: 'Worker Directory', icon: Users, visible: true },
    { id: 'register', label: 'Register Worker', icon: UserPlus, visible: isAdmin || isVendor },
    { id: 'identity', label: 'Identity Verification', icon: Shield, visible: isAdmin || isPM || isVendor },
    { id: 'documents', label: 'Document Review', icon: FileText, visible: isAdmin || isPM || isVendor },
    { id: 'verification', label: 'Approval Queue', icon: UserCheck, visible: isAdmin || isPM },
    { id: 'video-kyc', label: 'Video KYC Gate', icon: Video, visible: isAdmin || isPM || isVendor || isField },
    { id: 'certifications', label: 'Certifications', icon: Award, visible: !isFinance },
    { id: 'assignments', label: 'Project Assignments', icon: MapPin, visible: isAdmin || isPM || isVendor },
    { id: 'site-access', label: 'QR Gate Terminal', icon: QrCode, visible: isAdmin || isPM || isField },
    { id: 'emergency-headcount', label: 'Emergency Headcount', icon: AlertTriangle, visible: isAdmin || isPM || isField || isFinance },
    { id: 'safety', label: 'Safety Incidents', icon: AlertCircle, visible: isAdmin || isPM || isField || isVendor },
    { id: 'suspended', label: 'Suspended Workers', icon: Ban, visible: isAdmin || isPM },
    { id: 'attendance', label: 'Attendance Log', icon: Clock, visible: canViewSiteAccess },
    { id: 'audit-policies', label: 'Audit & Admin Policy', icon: History, visible: isAdmin || isPM },
    { id: 'finance', label: 'Commercial Workforce', icon: DollarSign, visible: isFinance || isAdmin },
    { id: 'worksite-welfare', label: 'Worksite Welfare', icon: HeartHandshake, visible: true },
  ];

  return (
    <div className="space-y-6 w-full">
      {/* Top Banner */}
      <div className="bg-[#1E40AF] rounded-xl shadow-sm p-6 text-white relative overflow-hidden border border-blue-500/30">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <Shield className="w-6 h-6 text-blue-100 shrink-0" />
              <div>
                <p className="text-xs text-blue-100 font-medium">
                  InfraPulse Site Security &amp; Workforce Governance
                </p>
                <h1 className="text-2xl sm:text-3xl font-bold text-white">
                  InfraPulse WorkerTrust
                </h1>
              </div>
            </div>
            <p className="mt-2 text-xs sm:text-sm text-blue-100/90 max-w-3xl leading-relaxed">
              Worker identity verification, DPDP consent, manager approval, opaque QR badges, gate attendance, and evidence-based site safety management.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              to="/worker-support"
              className="px-4 py-2 rounded-full bg-emerald-500/90 hover:bg-emerald-500 border border-white/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] text-xs font-bold text-white flex items-center gap-2 transition-all"
            >
              <HeartHandshake className="w-3.5 h-3.5" />
              <span>Worker Support</span>
            </Link>

            <button
              onClick={() => setShowNotifDrawer((p) => !p)}
              className="relative px-4 py-2 rounded-full bg-white/15 hover:bg-white/25 border border-white/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] text-xs font-semibold text-white flex items-center gap-2 transition-all cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5" />
              Alerts
              {siteSettings.enableWorkerTrustBadges && unreadCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-amber-400 text-slate-950 font-black text-[10px]">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              onClick={() => refreshData()}
              disabled={loading}
              aria-label="Refresh WorkerTrust"
              className="px-4 py-2 rounded-full bg-white/15 hover:bg-white/25 border border-white/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] text-xs font-semibold text-white flex items-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>

            {(isAdmin || isVendor) && (
              <button
                onClick={() => setActiveTab('register')}
                className="px-4 py-2 rounded-full bg-white hover:bg-blue-50 text-xs font-bold text-[#1D4ED8] dark:bg-[#0F172A] dark:text-white dark:border dark:border-blue-300/40 dark:hover:bg-slate-800 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_4px_12px_rgba(15,23,42,0.16)] flex items-center gap-2 transition-colors cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                Register Worker
              </button>
            )}
          </div>
        </div>

        {/* Animated Notifications Inline Drawer */}
        <AnimatePresence initial={false}>
          {showNotifDrawer && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.22, ease: APPLE_EASE }}
              className="mt-4 p-4 rounded-xl bg-slate-950/50 backdrop-blur-sm border border-white/20 space-y-2 max-h-56 overflow-y-auto overflow-hidden"
            >
              <div className="flex items-center justify-between text-xs font-bold text-blue-100">
                <span>Role Notifications ({notifications.length})</span>
                <button onClick={() => setShowNotifDrawer(false)} className="text-[11px] underline">Close</button>
              </div>
              {notifications.length === 0 ? (
                <p className="text-xs text-blue-100/80">No notifications for your role yet.</p>
              ) : (
                notifications.map((n) => (
                  <div key={n.id} className={`p-2.5 rounded-lg flex items-center justify-between gap-3 text-xs ${n.isRead ? 'bg-white/5 text-blue-100/75' : 'bg-white/15 text-white font-semibold'}`}>
                    <div>
                      <span className="font-mono text-[10px] uppercase text-blue-200 mr-2">[{n.notificationType}]</span>
                      <span>{n.message}</span>
                    </div>
                    {!n.isRead && (
                      <button onClick={() => handleMarkNotifRead(n.id)} className="px-2 py-0.5 rounded bg-white text-blue-700 text-[10px] font-bold shrink-0">
                        Mark Read
                      </button>
                    )}
                  </div>
                ))
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Banners */}
        {errorMsg && (
          <div className="mt-4 p-3 rounded-xl bg-red-500/25 border border-red-400/50 flex items-center gap-2.5 text-xs text-white">
            <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-200" />
            <span>{errorMsg}</span>
          </div>
        )}
        {successMsg && (
          <div className="mt-4 p-3 rounded-xl bg-emerald-500/25 border border-emerald-400/50 flex items-center gap-2.5 text-xs text-white">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-200" />
            <span>{successMsg}</span>
          </div>
        )}
      </div>

      {/* Role-Aware Tab Navigation Bar with Spring Sliding Optical Capsule */}
      <div className="liquid-glass-capsule rounded-full p-1.5 flex items-center gap-1 overflow-x-auto custom-scrollbar max-w-full">
        {tabs
          .filter((t) => t.visible)
          .map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`relative px-3.5 py-2 rounded-full text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'text-white'
                    : 'text-ink-secondary hover:text-ink-primary hover:bg-white/60 dark:hover:bg-white/10'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="workertrust-tab-pill"
                    transition={APPLE_SPRING}
                    className="absolute inset-0 rounded-full bg-[#2563EB] shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_4px_14px_rgba(37,99,235,0.34)] z-0"
                  />
                )}
                <Icon className="relative z-10 w-3.5 h-3.5" />
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
      </div>

      {/* ========================================================= */}
      {/* TAB 1: WORKERTRUST DASHBOARD (ANALYTICS & OVERVIEW)       */}
      {/* ========================================================= */}
      {activeTab === 'overview' && analytics && (
        <motion.div
          key="workertrust-overview"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: APPLE_EASE }}
          className="space-y-6"
        >
          <MotionStaggerGrid className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
            <MotionStaggerCard className="bg-surface-card p-4 rounded-xl border border-surface-border shadow-card">
              <span className="text-xs font-semibold text-ink-muted">Registered</span>
              <div className="mt-2 flex items-baseline justify-between">
                <span className="text-2xl font-bold text-ink-primary">
                  <AnimatedNumber value={analytics.totalRegisteredWorkers} />
                </span>
                <Users className="w-4 h-4 text-blue-600" />
              </div>
            </MotionStaggerCard>
            <MotionStaggerCard className="bg-surface-card p-4 rounded-xl border border-surface-border shadow-card">
              <span className="text-xs font-semibold text-ink-muted">Approved</span>
              <div className="mt-2 flex items-baseline justify-between">
                <span className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                  <AnimatedNumber value={analytics.approvedWorkers} />
                </span>
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              </div>
            </MotionStaggerCard>
            <MotionStaggerCard className="bg-surface-card p-4 rounded-xl border border-surface-border shadow-card">
              <span className="text-xs font-semibold text-ink-muted">Pending Queue</span>
              <div className="mt-2 flex items-baseline justify-between">
                <span className="text-2xl font-bold text-amber-600 dark:text-amber-400">
                  <AnimatedNumber value={analytics.pendingVerification} />
                </span>
                <Clock className="w-4 h-4 text-amber-500" />
              </div>
            </MotionStaggerCard>
            <MotionStaggerCard className="bg-surface-card p-4 rounded-xl border border-surface-border shadow-card">
              <span className="text-xs font-semibold text-ink-muted">On Site Now</span>
              <div className="mt-2 flex items-baseline justify-between">
                <span className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                  <AnimatedNumber value={analytics.activeOnSiteWorkers} />
                </span>
                <Activity className="w-4 h-4 text-blue-500" />
              </div>
            </MotionStaggerCard>
            <MotionStaggerCard className="bg-surface-card p-4 rounded-xl border border-surface-border shadow-card">
              <span className="text-xs font-semibold text-ink-muted">Suspended</span>
              <div className="mt-2 flex items-baseline justify-between">
                <span className="text-2xl font-bold text-red-600 dark:text-red-400">
                  <AnimatedNumber value={analytics.suspendedWorkers} />
                </span>
                <XCircle className="w-4 h-4 text-red-500" />
              </div>
            </MotionStaggerCard>
            <MotionStaggerCard className="bg-surface-card p-4 rounded-xl border border-surface-border shadow-card">
              <span className="text-xs font-semibold text-ink-muted">Cert Compliance</span>
              <div className="mt-2 flex items-baseline justify-between">
                <span className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                  <AnimatedNumber value={analytics.certificationComplianceRate} suffix="%" />
                </span>
                <Award className="w-4 h-4 text-blue-500" />
              </div>
            </MotionStaggerCard>
          </MotionStaggerGrid>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="bg-surface-card p-5 rounded-2xl border border-surface-border shadow-card">
              <h3 className="text-sm font-bold text-ink-primary mb-4 flex items-center gap-2">
                <Shield className="w-4 h-4 text-blue-600" />
                Workforce Status Breakdown
              </h3>
              <div className="space-y-3">
                {Object.entries(analytics.workersByStatus || {}).map(([st, count]) => {
                  const pct = analytics.totalRegisteredWorkers > 0 ? Math.round((count / analytics.totalRegisteredWorkers) * 100) : 0;
                  return (
                    <div key={st}>
                      <div className="flex justify-between text-xs font-semibold text-ink-secondary mb-1">
                        <span>{st.replace(/_/g, ' ')}</span>
                        <span>{count} ({pct}%)</span>
                      </div>
                      <div className="w-full bg-surface-hover rounded-full h-2 overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${pct}%` }}
                          transition={{ duration: 0.55, ease: APPLE_EASE }}
                          className="h-full rounded-full bg-[#2563EB]"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-surface-card p-5 rounded-2xl border border-surface-border shadow-card flex flex-col justify-between gap-4">
              <div>
                <h3 className="text-sm font-bold text-ink-primary mb-3 flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-blue-600" />
                  Workforce by Contractor &amp; Project
                </h3>
                <div className="space-y-2">
                  {Object.entries(analytics.workersByVendor || {}).map(([vName, count]) => (
                    <div key={vName} className="p-2.5 bg-surface-hover/50 rounded-xl flex items-center justify-between text-xs">
                      <span className="font-semibold text-ink-primary truncate pr-2">{vName}</span>
                      <span className="px-2.5 py-0.5 bg-blue-500/15 text-blue-600 dark:text-blue-300 font-bold rounded-full shrink-0">{count} workers</span>
                    </div>
                  ))}
                  {Object.entries(analytics.workersByProject || {}).length > 0 && (
                    <div className="pt-2 border-t border-surface-border space-y-1.5">
                      <p className="text-[11px] font-semibold text-ink-muted">Assigned by Project</p>
                      {Object.entries(analytics.workersByProject || {}).map(([projName, count]) => (
                        <div key={projName} className="flex items-center justify-between text-xs py-1">
                          <span className="text-ink-secondary truncate pr-2">{projName}</span>
                          <span className="font-bold text-ink-primary shrink-0">{count}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-3 border-t border-surface-border text-xs">
                <div className="p-2.5 rounded-xl bg-surface-hover/40">
                  <span className="text-[11px] text-ink-muted block">Active Assignments</span>
                  <span className="text-base font-bold text-ink-primary">{analytics.activeAssignmentsCount}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-surface-hover/40">
                  <span className="text-[11px] text-ink-muted block">Open Incidents</span>
                  <span className={`text-base font-bold ${analytics.openSafetyIncidents > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                    {analytics.openSafetyIncidents}
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-surface-card p-5 rounded-2xl border border-surface-border shadow-card flex flex-col justify-between gap-4">
              <div>
                <h3 className="text-sm font-bold text-ink-primary mb-4 flex items-center gap-2">
                  <Clock className="w-4 h-4 text-blue-600" />
                  7-Day Attendance Activity
                </h3>
                <div className="h-40 flex items-end justify-between gap-2 pt-4">
                  {(analytics.dailyAttendanceTrend || []).map((day) => {
                    const maxCount = Math.max(...analytics.dailyAttendanceTrend.map((d) => d.count), 5);
                    const heightPct = Math.max(Math.round((day.count / maxCount) * 100), 12);
                    return (
                      <div key={day.date} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                        <span className="text-[10px] font-bold text-ink-secondary">{day.count}</span>
                        <div className="w-full bg-[#2563EB] hover:bg-[#3B82F6] rounded-t-lg transition-all" style={{ height: `${heightPct}%` }} title={`${day.date}: ${day.count}`} />
                        <span className="text-[9px] font-mono text-ink-muted truncate w-full text-center">{day.date.substring(5)}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-3 border-t border-surface-border text-xs">
                <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20">
                  <span className="text-[11px] text-amber-700 dark:text-amber-300 block">Expiring (&lt;30d)</span>
                  <span className="text-base font-bold text-amber-700 dark:text-amber-300">{analytics.expiringWithin30DaysCertificationsCount}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20">
                  <span className="text-[11px] text-rose-700 dark:text-rose-300 block">Expired Certs</span>
                  <span className="text-base font-bold text-rose-700 dark:text-rose-300">{analytics.expiredCertificationsCount}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Actionable Operations Grid: Registered Roster + Live Site Presence & Incidents */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            {/* Workforce Roster & Quick Review Table (7 cols) */}
            <div className="xl:col-span-7 bg-surface-card rounded-2xl border border-surface-border shadow-card overflow-hidden flex flex-col">
              <div className="p-4 sm:p-5 border-b border-surface-border flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-ink-primary flex items-center gap-2">
                    <Users className="w-4 h-4 text-blue-600" />
                    Registered Workforce &amp; Verification Status
                  </h3>
                  <p className="text-xs text-ink-muted mt-0.5">
                    Click any worker to inspect DPDP consent, documents, QR credential, or approval actions
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {(isAdmin || isPM) && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('verification')}
                      className="px-3 py-1.5 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25 text-xs font-semibold hover:bg-amber-500/25 transition-colors"
                    >
                      Approval Queue
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveTab('directory')}
                    className="px-3 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8] transition-colors"
                  >
                    Full Directory
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto flex-1">
                <table className="w-full text-left text-xs">
                  <thead className="bg-surface-hover/60 text-ink-muted font-semibold border-b border-surface-border">
                    <tr>
                      <th className="py-3 px-4">Worker</th>
                      <th className="py-3 px-4">Contractor &amp; Role</th>
                      <th className="py-3 px-4">ID Check</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Profile</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-border">
                    {workers.slice(0, 6).map((w) => (
                      <tr key={w.id} className="hover:bg-surface-hover/40 transition-colors">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <WorkerPhotoAvatar
                              workerId={w.id}
                              photoReference={w.photoReference}
                              fullName={w.fullName}
                              sizeClass="w-8 h-8 text-xs"
                            />
                            <div className="min-w-0">
                              <p className="font-bold text-ink-primary truncate">{w.fullName}</p>
                              <p className="text-[11px] font-mono text-ink-muted">{w.workerCode}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-semibold text-ink-primary truncate">{w.jobRole}</p>
                          <p className="text-[11px] text-ink-muted truncate">{w.vendorName}</p>
                        </td>
                        <td className="py-3 px-4">
                          <span className={`px-2 py-0.5 rounded font-semibold text-[11px] ${
                            w.identityVerificationStatus === 'VERIFIED'
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : w.identityVerificationStatus === 'REJECTED'
                              ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                              : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                          }`}>
                            {(w.identityVerificationStatus || 'NOT_SUBMITTED').replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span className={`px-2 py-0.5 rounded font-semibold text-[11px] ${
                            w.isSuspended
                              ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                              : w.isCurrentlyOnSite
                              ? 'bg-blue-500/15 text-blue-700 dark:text-blue-300'
                              : w.currentStatus === 'APPROVED' || w.currentStatus === 'ASSIGNED'
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-slate-500/15 text-slate-700 dark:text-slate-300'
                          }`}>
                            {w.currentStatus.replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleOpenWorkerModal(w.id)}
                            className="px-2.5 py-1 rounded-lg bg-surface-hover hover:bg-[#2563EB] hover:text-white text-ink-primary text-xs font-semibold transition-colors"
                          >
                            Inspect
                          </button>
                        </td>
                      </tr>
                    ))}
                    {workers.length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-ink-muted">
                          No registered workers found yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Right Stack: Active Site Roll Call + Safety Incidents (5 cols) */}
            <div className="xl:col-span-5 space-y-6 flex flex-col">
              {/* On Site Now */}
              <div className="bg-surface-card p-5 rounded-2xl border border-surface-border shadow-card space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-ink-primary flex items-center gap-2">
                    <Activity className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    Active Site Presence ({headcount?.totalCheckedIn ?? analytics.activeOnSiteWorkers})
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveTab(
                        isAdmin || isPM || isField
                          ? 'site-access'
                          : isFinance
                          ? 'emergency-headcount'
                          : 'attendance'
                      )
                    }
                    className="text-xs font-semibold text-[#2563EB] dark:text-blue-400 hover:underline"
                  >
                    {isAdmin || isPM || isField
                      ? 'Gate Terminal'
                      : isFinance
                      ? 'Emergency Headcount'
                      : 'Attendance Log'}
                  </button>
                </div>

                {headcount && headcount.activePersonnel.length > 0 ? (
                  <div className="space-y-2.5">
                    {headcount.activePersonnel.slice(0, 4).map((person) => (
                      <div
                        key={person.id}
                        className="p-3 rounded-xl bg-surface-hover/50 border border-surface-border flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-ink-primary truncate">
                            {person.workerName} <span className="font-mono text-ink-muted font-normal">({person.workerCode})</span>
                          </p>
                          <p className="text-[11px] text-ink-muted truncate mt-0.5">
                            {person.projectName || 'Active Site'} / {person.workZoneName || 'General Zone'}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold text-[11px] block">
                            Checked In
                          </span>
                          <span className="text-[10px] text-ink-muted mt-0.5 block">
                            {new Date(person.entryTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-surface-hover/40 text-xs text-ink-muted">
                    No workers currently checked in at active gates.
                  </div>
                )}
              </div>

              {/* Site Safety & Incidents Snapshot */}
              <div className="bg-surface-card p-5 rounded-2xl border border-surface-border shadow-card space-y-3.5 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-ink-primary flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    Recent Site Safety Incidents ({incidents.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab('safety')}
                    className="text-xs font-semibold text-[#2563EB] dark:text-blue-400 hover:underline"
                  >
                    Manage Incidents
                  </button>
                </div>

                {incidents.length > 0 ? (
                  <div className="space-y-2.5">
                    {incidents.slice(0, 3).map((inc) => (
                      <div
                        key={inc.id}
                        className="p-3 rounded-xl bg-surface-hover/50 border border-surface-border space-y-1 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-bold text-ink-primary">{inc.incidentReference}</span>
                          <span className={`px-2 py-0.5 rounded font-semibold text-[10px] ${
                            inc.severity === 'CRITICAL' || inc.severity === 'HIGH'
                              ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                              : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                          }`}>
                            {inc.severity} | {inc.incidentStatus}
                          </span>
                        </div>
                        <p className="text-ink-secondary line-clamp-2">{inc.description}</p>
                        <p className="text-[11px] text-ink-muted">
                          {inc.projectName || 'Corridor Site'} ({inc.workZoneName || 'General'})
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-surface-hover/40 text-xs text-ink-muted">
                    No active safety incidents recorded across authorized sites.
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Bottom Strip: Recent Gate Check-In & Access Events */}
          <div className="bg-surface-card rounded-2xl border border-surface-border shadow-card overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-surface-border flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <QrCode className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-bold text-ink-primary">Recent Gate Access &amp; Attendance Events</h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('attendance')}
                className="text-xs font-semibold text-[#2563EB] dark:text-blue-400 hover:underline"
              >
                Full Attendance Ledger
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-surface-hover/60 text-ink-muted font-semibold border-b border-surface-border">
                  <tr>
                    <th className="py-2.5 px-4">Worker</th>
                    <th className="py-2.5 px-4">Project &amp; Work Zone</th>
                    <th className="py-2.5 px-4">Gate Decision</th>
                    <th className="py-2.5 px-4">Recorded At</th>
                    <th className="py-2.5 px-4">Duty Officer</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-border">
                  {attendanceLogs.slice(0, 5).map((log) => (
                    <tr key={log.id} className="hover:bg-surface-hover/40">
                      <td className="py-2.5 px-4 font-semibold text-ink-primary">
                        {log.workerName} <span className="font-mono text-ink-muted font-normal">({log.workerCode})</span>
                      </td>
                      <td className="py-2.5 px-4 text-ink-secondary">
                        {log.projectName || 'Site'} / {log.workZoneName || 'General'}
                      </td>
                      <td className="py-2.5 px-4">
                        <span className={`px-2 py-0.5 rounded font-semibold text-[11px] ${
                          log.accessStatus === 'ALLOW_ENTRY'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                        }`}>
                          {log.accessStatus.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 font-mono text-ink-muted">
                        {new Date(log.entryTime).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-4 text-ink-muted">
                        {log.recordingOfficerName || 'Gate Officer'}
                      </td>
                    </tr>
                  ))}
                  {attendanceLogs.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-ink-muted">
                        No gate check-in events recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </motion.div>
      )}

      {/* ========================================================= */}
      {/* TAB 2: WORKER DIRECTORY (SEARCH, FILTER & PAGINATION)     */}
      {/* ========================================================= */}
      {activeTab === 'directory' && (
        <div className="space-y-4">
          <div className="bg-surface-card p-4 rounded-xl border border-surface-border shadow-card flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setDirPage(0);
                  setSearchQuery(e.target.value);
                }}
                placeholder="Search by Worker ID, name, or mobile..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-surface-border bg-surface-card text-ink-primary focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <Filter className="w-3.5 h-3.5 text-ink-muted" />
              <CustomSelect
                value={statusFilter}
                onChange={(e) => {
                  setDirPage(0);
                  setStatusFilter(e.target.value as WorkerStatus | 'ALL');
                }}
                className="text-xs rounded-lg border border-surface-border bg-surface-card text-ink-primary py-1.5 px-3"
              >
                <option value="ALL">All Statuses</option>
                <option value="APPROVED">Approved</option>
                <option value="ACTIVE_ON_SITE">Active On Site</option>
                <option value="ASSIGNED">Assigned</option>
                <option value="PENDING_REVIEW">Pending Review</option>
                <option value="UNDER_VERIFICATION">Under Verification</option>
                <option value="REQUIRES_CORRECTION">Correction Required</option>
                <option value="SUSPENDED">Suspended</option>
                <option value="REJECTED">Rejected</option>
              </CustomSelect>
            </div>
          </div>

          <div className="bg-surface-card rounded-xl border border-surface-border shadow-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-surface-hover/70 border-b border-surface-border text-ink-muted font-bold uppercase tracking-wider">
                  <tr>
                    <th className="py-3.5 px-4">Worker ID &amp; Name</th>
                    <th className="py-3.5 px-4">Trade &amp; Contractor</th>
                    <th className="py-3.5 px-4">Verification</th>
                    <th className="py-3.5 px-4">Active Zone</th>
                    <th className="py-3.5 px-4">Safety Certs</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-right">Profile &amp; QR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-border">
                  {workers.map((w) => (
                    <tr key={w.id} className="hover:bg-surface-hover/40 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <WorkerPhotoAvatar workerId={w.id} fullName={w.fullName} photoReference={w.photoReference} sizeClass="w-8 h-8 text-xs" />
                          <div>
                            <p className="font-bold text-ink-primary">{w.fullName}</p>
                            <p className="font-mono text-[11px] text-ink-muted">{w.workerCode}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-ink-primary">{w.jobRole.replace(/_/g, ' ')}</p>
                        <p className="text-[11px] text-ink-muted">{w.vendorName}</p>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                          w.identityVerificationStatus === 'VERIFIED'
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                            : isFinance
                              ? 'bg-surface-hover text-ink-muted'
                              : 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                        }`}>
                          {isFinance ? 'RESTRICTED' : (w.identityVerificationStatus || 'PENDING')}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        {w.activeWorkZoneName ? (
                          <div>
                            <p className="font-medium text-ink-primary">{w.activeWorkZoneName}</p>
                            <p className="text-[11px] text-ink-muted">{w.activeProjectName}</p>
                          </div>
                        ) : (
                          <span className="text-ink-muted">Unassigned</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5">
                          <span className="px-2 py-0.5 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 rounded font-bold">
                            {w.activeCertificationsCount} Valid
                          </span>
                          {w.expiredCertificationsCount > 0 && (
                            <span className="px-2 py-0.5 bg-red-500/15 text-red-600 dark:text-red-300 rounded font-bold">
                              {w.expiredCertificationsCount} Expired
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={`px-2.5 py-1 rounded-md font-bold text-[10px] uppercase ${
                          w.currentStatus === 'APPROVED' ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300' :
                          w.currentStatus === 'ACTIVE_ON_SITE' ? 'bg-blue-500/15 text-blue-600 dark:text-blue-300' :
                          w.currentStatus === 'ASSIGNED' ? 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-300' :
                          w.currentStatus === 'PENDING_REVIEW' || w.currentStatus === 'UNDER_VERIFICATION' ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300' :
                          w.currentStatus === 'SUSPENDED' ? 'bg-red-500/15 text-red-600 dark:text-red-300' :
                          'bg-surface-hover text-ink-secondary'
                        }`}>
                          {w.currentStatus.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => handleOpenWorkerModal(w.id)}
                          className="px-3 py-1.5 bg-surface-hover hover:bg-blue-500/15 text-ink-primary rounded-lg text-xs font-semibold inline-flex items-center border border-surface-border"
                        >
                          View Profile
                        </button>
                      </td>
                    </tr>
                  ))}
                  {workers.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-ink-muted">
                        No workers found matching criteria.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {dirTotalPages > 1 && (
              <div className="p-3 border-t border-surface-border flex items-center justify-between text-xs text-ink-secondary">
                <span>Page {dirPage + 1} of {dirTotalPages}</span>
                <div className="flex items-center gap-2">
                  <button
                    disabled={dirPage <= 0}
                    onClick={() => setDirPage((p) => Math.max(0, p - 1))}
                    className="px-2.5 py-1 rounded border border-surface-border disabled:opacity-40 inline-flex items-center gap-1"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" /> Prev
                  </button>
                  <button
                    disabled={dirPage >= dirTotalPages - 1}
                    onClick={() => setDirPage((p) => p + 1)}
                    className="px-2.5 py-1 rounded border border-surface-border disabled:opacity-40 inline-flex items-center gap-1"
                  >
                    Next <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: REGISTER WORKER */}
      {activeTab === 'register' && (isAdmin || isVendor) && (
        <WorkerRegistrationPanel
          isVendor={isVendor}
          vendors={vendors}
          onRegistered={(msg) => {
            setSuccessMsg(msg);
            setErrorMsg(null);
            setActiveTab('directory');
          }}
          onError={(msg) => setErrorMsg(msg)}
        />
      )}

      {/* TAB 4 & 5: IDENTITY VERIFICATION & DOCUMENT REVIEW */}
      {activeTab === 'identity' && (
        <WorkerVerificationSummaryPanel mode="identity" workers={workers} onInspectWorker={handleOpenWorkerModal} />
      )}
      {activeTab === 'documents' && (
        <WorkerVerificationSummaryPanel mode="documents" workers={workers} onInspectWorker={handleOpenWorkerModal} />
      )}

      {/* TAB 6: PM APPROVAL QUEUE */}
      {activeTab === 'verification' && (isAdmin || isPM) && (
        <WorkerApprovalQueuePanel workers={workers} onInspectWorker={handleOpenWorkerModal} />
      )}

      {/* TAB 6B: VIDEO KYC & PRE-SHIFT VERIFICATION GATE */}
      {activeTab === 'video-kyc' && !isFinance && (
        <WorkerVideoKycPanel
          workers={workers}
          projects={projects}
          canCheckEngineHealth={isAdmin || isPM || isField}
          canReviewOrRevoke={isAdmin || isPM || isField}
          onSuccess={(m) => {
            setSuccessMsg(m);
            setErrorMsg(null);
          }}
          onError={(m) => setErrorMsg(m)}
        />
      )}

      {/* TAB 7: SAFETY CERTIFICATIONS */}
      {activeTab === 'certifications' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1 bg-surface-card p-6 rounded-2xl border border-surface-border shadow-card space-y-4">
            <h3 className="text-sm font-bold text-ink-primary flex items-center gap-2">
              <Award className="w-4 h-4 text-blue-600" />
              Register Safety Certification
            </h3>
            <form onSubmit={handleAddCertification} className="space-y-3">
              <CustomSelect required value={newCertWorkerId} onChange={(e) => setNewCertWorkerId(e.target.value)} className="w-full text-xs rounded-lg border border-surface-border bg-surface-card text-ink-primary p-2">
                <option value="">Select Worker...</option>
                {workers.map((w) => (
                  <option key={w.id} value={w.id}>{w.fullName} ({w.workerCode})</option>
                ))}
              </CustomSelect>
              <CustomSelect value={newCertType} onChange={(e) => setNewCertType(e.target.value as CertificationType)} className="w-full text-xs rounded-lg border border-surface-border bg-surface-card text-ink-primary p-2">
                <option value="GENERAL_CONSTRUCTION_SAFETY">General Construction Safety</option>
                <option value="EXCAVATION_SAFETY">Excavation &amp; Trenching Safety</option>
                <option value="ELECTRICAL_SAFETY">Electrical Safety &amp; High Voltage</option>
                <option value="WORKING_AT_HEIGHT">Working at Height &amp; Scaffolding</option>
                <option value="PPE_TRAINING">PPE Mandatory Training</option>
                <option value="FIRST_AID">First Aid &amp; Emergency Response</option>
                <option value="HEAVY_EQUIPMENT_OPERATION">Heavy Equipment Operation</option>
              </CustomSelect>
              <input type="text" required value={newCertAuthority} onChange={(e) => setNewCertAuthority(e.target.value)} placeholder="Issuing Authority *" className="w-full text-xs rounded-lg border border-surface-border bg-surface-card text-ink-primary p-2" />
              <input type="text" value={newCertNumber} onChange={(e) => setNewCertNumber(e.target.value)} placeholder="Certificate Number" className="w-full text-xs rounded-lg border border-surface-border bg-surface-card text-ink-primary p-2" />
              <div className="grid grid-cols-2 gap-2">
                <input type="date" required value={newCertIssueDate} onChange={(e) => setNewCertIssueDate(e.target.value)} className="w-full text-xs rounded-lg border border-surface-border bg-surface-card text-ink-primary p-2" />
                <input type="date" value={newCertExpiryDate} onChange={(e) => setNewCertExpiryDate(e.target.value)} className="w-full text-xs rounded-lg border border-surface-border bg-surface-card text-ink-primary p-2" />
              </div>
              <button type="submit" disabled={submittingCert} className="w-full py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold text-xs rounded-lg shadow">
                {submittingCert ? 'Recording...' : 'Add Certification Record'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-2 bg-surface-card p-6 rounded-2xl border border-surface-border shadow-card space-y-3">
            <h3 className="text-sm font-bold text-ink-primary">Certification Compliance Overview</h3>
            {workers.map((w) => (
              <div key={w.id} className="p-3.5 bg-surface-hover/40 rounded-xl border border-surface-border flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-bold text-ink-primary">{w.fullName} ({w.workerCode})</p>
                  <p className="text-[11px] text-ink-muted">{w.jobRole.replace(/_/g, ' ')} — {w.vendorName}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 font-bold rounded">{w.activeCertificationsCount} Valid</span>
                  {w.expiredCertificationsCount > 0 && (
                    <span className="px-2 py-0.5 bg-red-500/15 text-red-600 dark:text-red-300 font-bold rounded">{w.expiredCertificationsCount} Expired</span>
                  )}
                  <button onClick={() => handleOpenWorkerModal(w.id)} className="px-2.5 py-1 bg-surface-card border border-surface-border text-ink-primary rounded font-semibold">
                    Inspect
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 8: PROJECT WORKER ASSIGNMENTS (VENDORS + PMs + ADMIN) */}
      {activeTab === 'assignments' && (
        <WorkerAssignmentsPanel
          workers={workers}
          projects={projects}
          workZones={workZones}
          assignWorkerId={assignWorkerId}
          assignProjId={assignProjId}
          assignZoneId={assignZoneId}
          assignStartDate={assignStartDate}
          assignEndDate={assignEndDate}
          submittingAssign={submittingAssign}
          onWorkerChange={setAssignWorkerId}
          onProjectChange={(v) => {
            setAssignProjId(v);
            loadZonesForProject(v);
          }}
          onZoneChange={setAssignZoneId}
          onStartDateChange={setAssignStartDate}
          onEndDateChange={setAssignEndDate}
          onSubmit={handleAssignWorker}
          onInspectWorker={handleOpenWorkerModal}
          onCancelWorkerActiveAssignment={handleCancelActiveAssignment}
        />
      )}

      {/* TAB 9: QR GATE TERMINAL */}
      {activeTab === 'site-access' && (
        <GateTerminalPanel
          projects={projects}
          workZones={workZones}
          workers={workers}
          selectedProject={selectedScanProject}
          selectedZone={selectedScanZone}
          scannerInput={scannerInput}
          shiftAuthorizationRef={gateShiftAuthRef}
          scanResult={scanResult}
          scanning={scanning}
          headcount={headcount}
          onProjectChange={(v) => {
            setSelectedScanProject(v);
            loadZonesForProject(v);
          }}
          onZoneChange={setSelectedScanZone}
          onScannerInputChange={setScannerInput}
          onShiftAuthRefChange={setGateShiftAuthRef}
          onValidateOnly={handleValidateQrOnly}
          onCheckIn={handleGateCheckIn}
          onCheckOut={handleCheckOut}
          onInspectWorker={handleOpenWorkerModal}
        />
      )}

      {/* TAB 10: EMERGENCY HEADCOUNT */}
      {activeTab === 'emergency-headcount' && <EmergencyHeadcountPanel headcount={headcount} />}

      {/* TAB 11: SAFETY & INCIDENT MANAGEMENT */}
      {activeTab === 'safety' && (
        <SafetyIncidentsPanel
          incidents={incidents}
          projects={projects}
          workers={workers}
          canResolve={isAdmin || isPM}
          onRefresh={refreshData}
          onSuccess={(m) => setSuccessMsg(m)}
          onError={(m) => setErrorMsg(m)}
        />
      )}

      {/* TAB 12: SUSPENDED WORKERS */}
      {activeTab === 'suspended' && (isAdmin || isPM) && (
        <SuspendedWorkersPanel workers={workers} onInspectWorker={handleOpenWorkerModal} />
      )}

      {/* TAB 13: ATTENDANCE HISTORY */}
      {activeTab === 'attendance' && (
        <div className="bg-surface-card rounded-2xl border border-surface-border shadow-card overflow-hidden">
          <div className="p-4 bg-surface-hover/50 border-b border-surface-border flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-ink-primary">Site Attendance &amp; Access Ledger</h3>
            <span className="text-xs text-ink-muted">Entry/exit timestamps, officer attribution &amp; optional GPS source</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface-hover/70 text-ink-muted font-bold uppercase border-b border-surface-border">
                <tr>
                  <th className="py-3 px-4">Worker ID &amp; Name</th>
                  <th className="py-3 px-4">Contractor</th>
                  <th className="py-3 px-4">Project &amp; Zone</th>
                  <th className="py-3 px-4">Entry Time</th>
                  <th className="py-3 px-4">Exit Time</th>
                  <th className="py-3 px-4">Decision &amp; GPS</th>
                  <th className="py-3 px-4">Officer</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {attendanceLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-surface-hover/40">
                    <td className="py-3 px-4 font-bold text-ink-primary">{log.workerName} ({log.workerCode})</td>
                    <td className="py-3 px-4 text-ink-secondary">{log.vendorName}</td>
                    <td className="py-3 px-4 text-ink-secondary">{log.projectName || 'Site'} ({log.workZoneName || 'General'})</td>
                    <td className="py-3 px-4 font-mono text-ink-muted">{new Date(log.entryTime).toLocaleString()}</td>
                    <td className="py-3 px-4 font-mono text-ink-muted">{log.exitTime ? new Date(log.exitTime).toLocaleString() : <span className="text-blue-600 dark:text-blue-400 font-bold">On Site</span>}</td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                        log.accessStatus === 'ALLOW_ENTRY' ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300' : 'bg-red-500/15 text-red-600 dark:text-red-300'
                      }`}>
                        {log.accessStatus}
                      </span>
                      {log.locationSource && log.locationSource !== 'NOT_PROVIDED' && (
                        <span className="block text-[10px] text-ink-muted mt-0.5">{log.locationSource}</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-ink-muted">{log.recordingOfficerName}</td>
                  </tr>
                ))}
                {attendanceLogs.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-ink-muted">No attendance records available.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 14: AUDIT HISTORY & ADMIN POLICIES */}
      {activeTab === 'audit-policies' && (isAdmin || isPM) && (
        <WorkerAdminAuditPolicyPanel
          isAdmin={isAdmin}
          onSuccess={(m) => setSuccessMsg(m)}
          onError={(m) => setErrorMsg(m)}
        />
      )}

      {/* TAB 15: FINANCE WORKFORCE COMMERCIAL LINKAGE */}
      {activeTab === 'finance' && (isFinance || isAdmin) && <FinanceWorkforcePanel />}

      {/* TAB 16: WORKSITE WELFARE CHECKLISTS & FACILITY SAFETY */}
      {activeTab === 'worksite-welfare' && (
        <WorksiteWelfarePanel
          projects={projects}
          canSubmitChecklist={isAdmin || isPM || isVendor || isField}
          canResolveIssues={isAdmin || isPM || isField}
        />
      )}

      {/* Worker Detail Modal */}
      {selectedWorkerDetail && (
        <WorkerDetailModal
          worker={selectedWorkerDetail}
          onClose={() => setSelectedWorkerDetail(null)}
          onRefresh={() => {
            refreshData();
            handleOpenWorkerModal(selectedWorkerDetail.id);
          }}
        />
      )}
    </div>
  );
};
