import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  MapPin,
  Eye,
  Camera,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  ShieldAlert,
  Clock,
  Fingerprint,
  UploadCloud,
  RefreshCw,
  FilterX,
  Image as ImageIcon,
} from 'lucide-react';
import { PageContainer } from '../components/layout/PageContainer';
import { PageHeader } from '../components/common/PageHeader';
import { SearchInput } from '../components/common/SearchInput';
import { StatusBadge } from '../components/common/StatusBadge';
import { Modal } from '../components/common/Modal';
import { CustomSelect } from '../components/common/CustomSelect';
import { useAuth } from '../auth/useAuth';
import { evidenceService } from '../services/evidenceService';
import { workAssignmentService } from '../services/workAssignmentService';
import {
  EvidenceCategory,
  EvidenceDetail,
  EvidenceIntegrityResponse,
  EvidenceReviewStatus,
} from '../types/evidence';
import { WorkAssignmentItem } from '../types/workAssignment';

const CATEGORY_OPTIONS: Array<{ value: EvidenceCategory | 'ALL'; label: string }> = [
  { value: 'ALL', label: 'All Stages' },
  { value: 'BEFORE_WORK', label: 'Before Work' },
  { value: 'WORK_IN_PROGRESS', label: 'Work In Progress' },
  { value: 'AFTER_WORK', label: 'After Work' },
  { value: 'MATERIAL_EVIDENCE', label: 'Material Evidence' },
  { value: 'SITE_CONDITION', label: 'Site Condition' },
  { value: 'COMPLETION_EVIDENCE', label: 'Completion Evidence' },
  { value: 'SUPPORTING_DOCUMENT', label: 'Supporting Document' },
];

const AuthorizedEvidenceImage: React.FC<{
  url: string;
  alt: string;
  className?: string;
}> = ({ url, alt, className = '' }) => {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;
    setFailed(false);
    setBlobUrl(null);

    if (!url) {
      setFailed(true);
      return;
    }

    evidenceService
      .fetchAuthorizedImageBlobUrl(url)
      .then((objUrl) => {
        if (!active) {
          URL.revokeObjectURL(objUrl);
          return;
        }
        createdUrl = objUrl;
        setBlobUrl(objUrl);
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [url]);

  if (failed || !blobUrl) {
    return (
      <div className={`flex flex-col items-center justify-center bg-slate-100 text-slate-400 ${className}`}>
        <ImageIcon className="w-7 h-7 mb-1 opacity-70" />
        <span className="text-[11px]">{failed ? 'Stored Binary Unavailable' : 'Loading preview...'}</span>
      </div>
    );
  }

  return <img src={blobUrl} alt={alt} className={className} />;
};

export const EvidencePage: React.FC = () => {
  const { user, hasPermission } = useAuth();
  const isVendor = user?.role === 'VENDOR';
  const canReviewEvidence =
    user?.role === 'PLATFORM_ADMIN' ||
    user?.role === 'PROJECT_MANAGER' ||
    user?.role === 'FIELD_ENGINEER' ||
    hasPermission('REVIEW_EVIDENCE');
  const canSubmitEvidence =
    user?.role === 'PLATFORM_ADMIN' ||
    user?.role === 'VENDOR' ||
    user?.role === 'PROJECT_MANAGER' ||
    user?.role === 'FIELD_ENGINEER' ||
    hasPermission('SUBMIT_EVIDENCE');

  const [evidenceList, setEvidenceList] = useState<EvidenceDetail[]>([]);
  const [totalElements, setTotalElements] = useState(0);
  const [assignments, setAssignments] = useState<WorkAssignmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [reviewFilter, setReviewFilter] = useState<EvidenceReviewStatus | 'ALL'>('ALL');
  const [stageFilter, setStageFilter] = useState<EvidenceCategory | 'ALL'>('ALL');

  const [activePreview, setActivePreview] = useState<EvidenceDetail | null>(null);
  const [integrityReport, setIntegrityReport] = useState<EvidenceIntegrityResponse | null>(null);
  const [verifyingIntegrity, setVerifyingIntegrity] = useState(false);
  const [reviewNotes, setReviewNotes] = useState('');
  const [actionBanner, setActionBanner] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Upload Modal State
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [selectedAssignmentId, setSelectedAssignmentId] = useState('');
  const [selectedStage, setSelectedStage] = useState<EvidenceCategory>('WORK_IN_PROGRESS');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [description, setDescription] = useState('');
  const [gpsLat, setGpsLat] = useState('12.9756');
  const [gpsLng, setGpsLng] = useState('77.6066');
  const [gpsCapturing, setGpsCapturing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadEvidence = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [evPage, assignPage] = await Promise.all([
        evidenceService.listEvidence({
          category: stageFilter,
          reviewStatus: reviewFilter,
          search: search.trim() || undefined,
          page: 0,
          size: 36,
        }),
        (isVendor
          ? workAssignmentService.getVendorMyAssignments({ size: 50 })
          : workAssignmentService.getAssignments({ size: 50 })
        ).catch(() => ({ content: [] as WorkAssignmentItem[] })),
      ]);

      setEvidenceList(evPage.evidence || []);
      setTotalElements(evPage.totalElements || 0);
      const loadedAssignments = assignPage.content || [];
      setAssignments(loadedAssignments);
      if (loadedAssignments.length > 0 && !selectedAssignmentId) {
        setSelectedAssignmentId(loadedAssignments[0].id);
      }
    } catch {
      setErrorMsg('Unable to fetch persisted evidence ledger from backend vault. Retry or check connectivity.');
      setEvidenceList([]);
      setTotalElements(0);
    } finally {
      setLoading(false);
    }
  }, [stageFilter, reviewFilter, search, isVendor, selectedAssignmentId]);

  useEffect(() => {
    loadEvidence();
  }, [loadEvidence]);

  const approvedCount = useMemo(
    () => evidenceList.filter((e) => e.reviewStatus === 'APPROVED').length,
    [evidenceList]
  );
  const pendingCount = useMemo(
    () => evidenceList.filter((e) => e.reviewStatus === 'NOT_REVIEWED' || e.reviewStatus === 'PENDING_REVIEW').length,
    [evidenceList]
  );
  const rejectedCount = useMemo(
    () => evidenceList.filter((e) => e.reviewStatus === 'REJECTED').length,
    [evidenceList]
  );

  const handleCaptureBrowserGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setActionError('Browser geolocation unavailable; enter site coordinates manually.');
      return;
    }
    setGpsCapturing(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsLat(pos.coords.latitude.toFixed(6));
        setGpsLng(pos.coords.longitude.toFixed(6));
        setGpsCapturing(false);
      },
      () => {
        setActionError('Unable to obtain GPS fix; retain manual site coordinates.');
        setGpsCapturing(false);
      },
      { timeout: 6000 }
    );
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    if (!selectedAssignmentId) {
      setActionError('Select a Work Assignment package before uploading photographic evidence.');
      return;
    }
    if (!selectedFile) {
      setActionError('Choose a JPEG, PNG, or WebP site photograph to upload.');
      return;
    }

    setIsSubmitting(true);
    try {
      const latNum = Number.parseFloat(gpsLat);
      const lngNum = Number.parseFloat(gpsLng);
      const created = await evidenceService.uploadEvidence(
        selectedAssignmentId,
        [selectedFile],
        selectedStage,
        description.trim() || undefined,
        new Date().toISOString(),
        Number.isFinite(latNum) ? latNum : undefined,
        Number.isFinite(lngNum) ? lngNum : undefined
      );
      setActionBanner(
        `Persisted ${created.length} photographic evidence record (${created[0]?.evidenceCode}) with SHA-256 checksum to backend storage.`
      );
      setIsUploadOpen(false);
      setSelectedFile(null);
      setDescription('');
      await loadEvidence();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setActionError(msg || 'Evidence upload rejected by server validation or geofence/WorkerTrust gate.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyIntegrity = async (item: EvidenceDetail) => {
    setVerifyingIntegrity(true);
    setIntegrityReport(null);
    try {
      const res = await evidenceService.verifyIntegrity(item.id);
      setIntegrityReport(res);
    } catch {
      setActionError('Failed to verify SHA-256 integrity against stored binary.');
    } finally {
      setVerifyingIntegrity(false);
    }
  };

  const handleReviewEvidence = async (item: EvidenceDetail, status: EvidenceReviewStatus) => {
    setActionError(null);
    try {
      const updated = await evidenceService.reviewEvidence(
        item.id,
        status,
        reviewNotes.trim() || undefined
      );
      setActivePreview(updated);
      setReviewNotes('');
      setActionBanner(`Evidence ${updated.evidenceCode} marked ${updated.reviewStatus}.`);
      await loadEvidence();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setActionError(msg || 'Failed recording evidence QA decision.');
    }
  };

  const isFiltered = Boolean(search.trim()) || reviewFilter !== 'ALL' || stageFilter !== 'ALL';

  return (
    <PageContainer>
      <PageHeader
        title="Photographic Evidence Vault"
        subtitle="Cryptographically hashed field evidence persisted in PostgreSQL and verified object storage."
        badge={
          <span className="px-2.5 py-1 text-xs font-semibold bg-blue-50 text-blue-700 rounded-full border border-blue-200">
            {totalElements} Persisted Record{totalElements === 1 ? '' : 's'}
          </span>
        }
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadEvidence}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-surface-border bg-white text-xs font-semibold text-ink-primary hover:bg-slate-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            {canSubmitEvidence && (
              <button
                type="button"
                onClick={() => setIsUploadOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#1F3FAC] hover:bg-[#2563EB] text-white text-xs font-semibold shadow-sm"
              >
                <UploadCloud className="w-3.5 h-3.5" />
                <span>Upload Site Evidence</span>
              </button>
            )}
          </div>
        }
      />

      {actionBanner && (
        <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{actionBanner}</span>
        </div>
      )}

      {actionError && (
        <div className="mb-4 p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {errorMsg && (
        <div className="mb-6 p-4 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center justify-between gap-3">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={loadEvidence}
            className="px-3 py-1 rounded-lg bg-rose-600 text-white font-semibold hover:bg-rose-700"
          >
            Retry
          </button>
        </div>
      )}

      {/* Telemetry Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white rounded-xl p-4 border border-surface-border shadow-card">
          <p className="text-[11px] font-semibold text-ink-muted uppercase">Vault Records</p>
          <p className="text-2xl font-bold text-ink-primary mt-1">{totalElements}</p>
        </div>
        <div className="bg-white rounded-xl p-4 border border-surface-border shadow-card">
          <p className="text-[11px] font-semibold text-ink-muted uppercase">Approved QA</p>
          <p className="text-2xl font-bold text-emerald-600 mt-1">{approvedCount}</p>
        </div>
        <div className="bg-white rounded-xl p-4 border border-surface-border shadow-card">
          <p className="text-[11px] font-semibold text-ink-muted uppercase">Pending Review</p>
          <p className="text-2xl font-bold text-amber-600 mt-1">{pendingCount}</p>
        </div>
        <div className="bg-white rounded-xl p-4 border border-surface-border shadow-card">
          <p className="text-[11px] font-semibold text-ink-muted uppercase">Rejected</p>
          <p className="text-2xl font-bold text-rose-600 mt-1">{rejectedCount}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl p-4 border border-surface-border shadow-card mb-6 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <CustomSelect
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value as EvidenceCategory | 'ALL')}
            className="text-xs px-3 py-1.5 border border-surface-border rounded-lg bg-slate-50"
          >
            {CATEGORY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </CustomSelect>

          <CustomSelect
            value={reviewFilter}
            onChange={(e) => setReviewFilter(e.target.value as EvidenceReviewStatus | 'ALL')}
            className="text-xs px-3 py-1.5 border border-surface-border rounded-lg bg-slate-50"
          >
            <option value="ALL">All QA Statuses</option>
            <option value="NOT_REVIEWED">Not Reviewed</option>
            <option value="PENDING_REVIEW">Pending Review</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
          </CustomSelect>

          {isFiltered && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setReviewFilter('ALL');
                setStageFilter('ALL');
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-slate-600 hover:text-slate-900"
            >
              <FilterX className="w-3.5 h-3.5" /> Reset
            </button>
          )}
        </div>

        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search code, filename, zone, assignment..."
          className="w-full md:w-72"
        />
      </div>

      {/* Evidence Grid */}
      {loading ? (
        <div className="bg-white rounded-xl p-12 border border-surface-border text-center text-xs text-ink-muted">
          Loading photographic evidence vault from PostgreSQL...
        </div>
      ) : evidenceList.length === 0 ? (
        <div className="bg-white rounded-xl p-12 border border-surface-border text-center space-y-2">
          <Camera className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-sm font-semibold text-ink-primary">No persisted evidence found</p>
          <p className="text-xs text-ink-secondary">
            Upload geotagged photographs from an active work assignment to register cryptographic SHA-256 records.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {evidenceList.map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-xl border border-surface-border shadow-card overflow-hidden flex flex-col"
            >
              <div className="relative h-48 bg-slate-100">
                <AuthorizedEvidenceImage
                  url={item.hasPreview ? item.previewUrl : item.fileDownloadUrl}
                  alt={item.originalFileName}
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-2.5 left-2.5">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-slate-900/80 text-white">
                    {item.evidenceCode}
                  </span>
                </div>
                <div className="absolute top-2.5 right-2.5">
                  <StatusBadge status={item.reviewStatus} size="sm" />
                </div>
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between space-y-3 text-xs">
                <div className="space-y-1">
                  <p className="font-bold text-ink-primary truncate">{item.workZoneName || item.assignmentCode}</p>
                  <p className="text-[11px] text-ink-secondary truncate">
                    {item.projectName} • {item.evidenceCategoryDisplayName || item.evidenceCategory}
                  </p>
                  <p className="text-[11px] text-ink-muted flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    <span>{new Date(item.uploadedAt).toLocaleString()}</span>
                  </p>
                  <p className="text-[10px] font-mono text-slate-500 truncate flex items-center gap-1">
                    <Fingerprint className="w-3 h-3 text-blue-600 shrink-0" />
                    <span>SHA-256: {item.checksumSha256.slice(0, 18)}...</span>
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-ink-muted truncate">
                    {item.vendorName} ({item.fileSizeFormatted})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setActivePreview(item);
                      setIntegrityReport(null);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-[11px]"
                  >
                    <Eye className="w-3 h-3" /> Inspect
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Upload Modal */}
      {isUploadOpen && (
        <Modal
          isOpen={isUploadOpen}
          onClose={() => setIsUploadOpen(false)}
          title="Upload Geotagged Site Evidence"
          subtitle="Stores original binary with SHA-256 checksum & thumbnail preview on server storage"
          footer={
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setIsUploadOpen(false)}
                className="px-3 py-1.5 text-xs text-ink-secondary hover:text-ink-primary"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="upload-evidence-form"
                disabled={isSubmitting}
                className="px-4 py-1.5 bg-[#1F3FAC] hover:bg-[#2563EB] disabled:opacity-60 text-white rounded-lg text-xs font-semibold"
              >
                {isSubmitting ? 'Uploading & Hashing...' : 'Persist Evidence'}
              </button>
            </div>
          }
        >
          <form id="upload-evidence-form" onSubmit={handleUploadSubmit} className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold text-ink-primary mb-1">Work Assignment Package *</label>
              <CustomSelect
                value={selectedAssignmentId}
                onChange={(e) => setSelectedAssignmentId(e.target.value)}
                className="w-full px-3 py-2 border border-surface-border rounded-lg"
              >
                {assignments.length === 0 ? (
                  <option value="">No active work assignments available</option>
                ) : (
                  assignments.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.assignmentCode} — {a.zoneName || a.title}
                    </option>
                  ))
                )}
              </CustomSelect>
            </div>

            <div>
              <label className="block font-semibold text-ink-primary mb-1">Stage Category *</label>
              <CustomSelect
                value={selectedStage}
                onChange={(e) => setSelectedStage(e.target.value as EvidenceCategory)}
                className="w-full px-3 py-2 border border-surface-border rounded-lg"
              >
                {CATEGORY_OPTIONS.filter((c) => c.value !== 'ALL').map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </CustomSelect>
            </div>

            <div>
              <label className="block font-semibold text-ink-primary mb-1">Site Photograph (JPEG, PNG, WebP) *</label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                className="w-full text-xs border border-surface-border rounded-lg p-2 bg-slate-50"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold text-ink-primary mb-1">Latitude</label>
                <input
                  type="text"
                  value={gpsLat}
                  onChange={(e) => setGpsLat(e.target.value)}
                  className="w-full px-3 py-1.5 border border-surface-border rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-ink-primary mb-1">Longitude</label>
                <input
                  type="text"
                  value={gpsLng}
                  onChange={(e) => setGpsLng(e.target.value)}
                  className="w-full px-3 py-1.5 border border-surface-border rounded-lg"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleCaptureBrowserGps}
              className="inline-flex items-center gap-1.5 text-blue-700 font-semibold hover:underline"
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>{gpsCapturing ? 'Acquiring GPS...' : 'Capture Browser GPS Fix'}</span>
            </button>

            <div>
              <label className="block font-semibold text-ink-primary mb-1">Field Notes</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe trench depth, conduit spacing, or site observation"
                className="w-full px-3 py-1.5 border border-surface-border rounded-lg"
              />
            </div>
          </form>
        </Modal>
      )}

      {/* Detail & Integrity Modal */}
      {activePreview && (
        <Modal
          isOpen={!!activePreview}
          onClose={() => setActivePreview(null)}
          title={`Evidence Dossier — ${activePreview.evidenceCode}`}
          subtitle={`${activePreview.projectName} • ${activePreview.workZoneName}`}
          footer={
            <button
              type="button"
              onClick={() => setActivePreview(null)}
              className="px-4 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-semibold"
            >
              Close
            </button>
          }
        >
          <div className="space-y-4 text-xs">
            <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-900 h-64">
              <AuthorizedEvidenceImage
                url={activePreview.fileDownloadUrl}
                alt={activePreview.originalFileName}
                className="w-full h-full object-contain"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200">
              <div>
                <span className="text-ink-muted block">Assignment / Work Type</span>
                <span className="font-semibold text-ink-primary">
                  {activePreview.assignmentCode} ({activePreview.workTypeDisplayName || activePreview.workType})
                </span>
              </div>
              <div>
                <span className="text-ink-muted block">Uploaded By</span>
                <span className="font-semibold text-ink-primary">
                  {activePreview.uploadedByName} ({activePreview.vendorName})
                </span>
              </div>
              <div>
                <span className="text-ink-muted block">Stored SHA-256 Digest</span>
                <span className="font-mono text-[11px] break-all text-slate-700">{activePreview.checksumSha256}</span>
              </div>
              <div>
                <span className="text-ink-muted block">GPS Coordinates</span>
                <span className="font-mono text-ink-primary">
                  {activePreview.latitude ?? '—'}, {activePreview.longitude ?? '—'}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                disabled={verifyingIntegrity}
                onClick={() => handleVerifyIntegrity(activePreview)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-200 bg-blue-50 text-blue-800 font-semibold hover:bg-blue-100"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{verifyingIntegrity ? 'Verifying Checksum...' : 'Verify Server SHA-256 Integrity'}</span>
              </button>

              {integrityReport && (
                <span
                  className={`inline-flex items-center gap-1 font-semibold px-2.5 py-1 rounded-full ${
                    integrityReport.integrityValid
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  {integrityReport.integrityValid ? <ShieldCheck className="w-3.5 h-3.5" /> : <ShieldAlert className="w-3.5 h-3.5" />}
                  {integrityReport.integrityValid ? 'SHA-256 Binary Match Verified' : 'Integrity Mismatch Detected'}
                </span>
              )}
            </div>

            {canReviewEvidence && (
              <div className="p-3 border border-surface-border rounded-xl space-y-2 bg-white">
                <label className="block font-semibold text-ink-primary">Field QA Decision Notes</label>
                <textarea
                  rows={2}
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  placeholder="Enter engineering review notes prior to approval or rejection..."
                  className="w-full px-3 py-1.5 border border-surface-border rounded-lg"
                />
                <div className="flex gap-2 justify-end">
                  <button
                    type="button"
                    onClick={() => handleReviewEvidence(activePreview, 'REJECTED')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold"
                  >
                    <XCircle className="w-3.5 h-3.5" /> Reject Evidence
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReviewEvidence(activePreview, 'APPROVED')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Approve Evidence
                  </button>
                </div>
              </div>
            )}
          </div>
        </Modal>
      )}
    </PageContainer>
  );
};
