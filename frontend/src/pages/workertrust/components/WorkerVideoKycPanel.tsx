import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Clock,
  Cpu,
  FileCheck2,
  MapPin,
  Navigation,
  Plus,
  RefreshCw,
  Shield,
  ShieldCheck,
  Trash2,
  Upload,
  Video,
  VideoOff,
  XCircle,
} from 'lucide-react';
import {
  KycChallengeResponse,
  KycConsentNoticeResponse,
  KycDocumentCategory,
  KycEligibilityResponse,
  PythonKycHealthDto,
  VerificationReceiptDto,
  WorkerShiftDto,
  WorkerSummaryResponse,
  WorkerVerifyResponse,
} from '../../../types/workertrust';
import { ProjectResponse } from '../../../types/project';
import { WorkZoneItem } from '../../../types/workZone';
import { workertrustService } from '../../../services/workertrustService';
import { workZoneService } from '../../../services/workZoneService';
import { CustomSelect } from '../../../components/common/CustomSelect';
import { WorkerKycReceiptDialog } from './WorkerKycReceiptDialog';
import { WorkerKycGovernancePanel } from './WorkerKycGovernancePanel';

interface WorkerVideoKycPanelProps {
  workers: WorkerSummaryResponse[];
  projects: ProjectResponse[];
  canCheckEngineHealth: boolean;
  canReviewOrRevoke: boolean;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

interface CapturedFrameItem {
  id: string;
  blob: Blob;
  previewUrl: string;
  label: string;
}

const ALLOWED_IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_KYC_IMAGE_BYTES = 10 * 1024 * 1024;

const DOC_CATEGORY_OPTIONS: { value: KycDocumentCategory; label: string }[] = [
  { value: 'PAN', label: 'PAN Card (Masked Tax ID Extraction)' },
  { value: 'AADHAAR_OFFLINE', label: 'Aadhaar Offline / Masked Copy' },
  { value: 'DRIVING_LICENSE', label: 'Driving License' },
  { value: 'VOTER_ID', label: 'Voter Photo ID' },
  { value: 'PASSPORT', label: 'Passport' },
  { value: 'GOVT_ID', label: 'Other Government Photo ID' },
];

export const WorkerVideoKycPanel: React.FC<WorkerVideoKycPanelProps> = ({
  workers,
  projects,
  canCheckEngineHealth,
  canReviewOrRevoke,
  onSuccess,
  onError,
}) => {
  const [subTab, setSubTab] = useState<'gate' | 'governance'>('gate');

  // Target Scope
  const [selectedWorkerId, setSelectedWorkerId] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [zones, setZones] = useState<WorkZoneItem[]>([]);
  const [selectedZoneId, setSelectedZoneId] = useState('');
  const [shifts, setShifts] = useState<WorkerShiftDto[]>([]);
  const [selectedShiftId, setSelectedShiftId] = useState('');

  // Inline Create Shift
  const [showCreateShift, setShowCreateShift] = useState(false);
  const [newShiftName, setNewShiftName] = useState('Day Shift A');
  const [creatingShift, setCreatingShift] = useState(false);

  // Engine Health & Eligibility & Consent & Challenge
  const [engineHealth, setEngineHealth] = useState<PythonKycHealthDto | null>(null);
  const [eligibility, setEligibility] = useState<KycEligibilityResponse | null>(null);
  const [checkingEligibility, setCheckingEligibility] = useState(false);
  const [consentNotice, setConsentNotice] = useState<KycConsentNoticeResponse | null>(null);
  const [consentChecked, setConsentChecked] = useState(false);
  const [recordingConsent, setRecordingConsent] = useState(false);

  const [challenge, setChallenge] = useState<KycChallengeResponse | null>(null);
  const [challengeRemainingSec, setChallengeRemainingSec] = useState(0);
  const [issuingChallenge, setIssuingChallenge] = useState(false);

  // Evidence Capture
  const [documentType, setDocumentType] = useState<KycDocumentCategory>('PAN');
  const [idImageFile, setIdImageFile] = useState<File | null>(null);
  const [idImagePreviewUrl, setIdImagePreviewUrl] = useState<string | null>(null);

  const [frames, setFrames] = useState<CapturedFrameItem[]>([]);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [capturingSequence, setCapturingSequence] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const framesRef = useRef<CapturedFrameItem[]>([]);
  const idPreviewRef = useRef<string | null>(null);

  // Optional GPS Coordinates (EPSG:4326)
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lng: number; accuracy: number } | null>(null);
  const [gpsStatus, setGpsStatus] = useState('Optional browser GPS not attached');

  // Verification Result & History
  const [submittingVerify, setSubmittingVerify] = useState(false);
  const [verifyResult, setVerifyResult] = useState<WorkerVerifyResponse | null>(null);
  const [workerHistory, setWorkerHistory] = useState<WorkerVerifyResponse[]>([]);
  const [receiptDialogData, setReceiptDialogData] = useState<VerificationReceiptDto | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    framesRef.current = frames;
  }, [frames]);

  useEffect(() => {
    idPreviewRef.current = idImagePreviewUrl;
  }, [idImagePreviewUrl]);

  // Clean up camera tracks and object URLs on unmount
  useEffect(() => {
    return () => {
      stopCamera();
      framesRef.current.forEach((f) => URL.revokeObjectURL(f.previewUrl));
      if (idPreviewRef.current) URL.revokeObjectURL(idPreviewRef.current);
    };
  }, [stopCamera]);

  // Load initial defaults for worker/project & optional Python health
  useEffect(() => {
    if (!selectedProjectId && projects.length > 0) {
      setSelectedProjectId(projects[0].id);
    }
  }, [projects, selectedProjectId]);

  useEffect(() => {
    if (!canCheckEngineHealth) return;
    workertrustService
      .getKycServiceHealth()
      .then((res) => setEngineHealth(res))
      .catch(() => setEngineHealth(null));
  }, [canCheckEngineHealth]);

  // Load zones when project changes
  useEffect(() => {
    if (!selectedProjectId) {
      setZones([]);
      setSelectedZoneId('');
      return;
    }
    workZoneService
      .getWorkZones({ projectId: selectedProjectId, size: 50 })
      .then((res) => {
        const list = res.content || [];
        setZones(list);
        if (list.length > 0) {
          setSelectedZoneId((prev) => (list.some((z) => z.id === prev) ? prev : list[0].id));
        } else {
          setSelectedZoneId('');
        }
      })
      .catch(() => setZones([]));
  }, [selectedProjectId]);

  // Load shifts for selected project + zone
  const refreshShifts = useCallback(async () => {
    if (!selectedProjectId) {
      setShifts([]);
      setSelectedShiftId('');
      return;
    }
    try {
      const list = await workertrustService.listKycShifts({
        projectId: selectedProjectId,
        workZoneId: selectedZoneId || undefined,
      });
      setShifts(list);
      if (list.length > 0) {
        setSelectedShiftId((prev) => (list.some((s) => s.id === prev) ? prev : list[0].id));
      } else {
        setSelectedShiftId('');
      }
    } catch {
      setShifts([]);
    }
  }, [selectedProjectId, selectedZoneId]);

  useEffect(() => {
    refreshShifts();
  }, [refreshShifts]);

  // Load DPDP consent notice & KYC history whenever worker changes
  const refreshWorkerContext = useCallback(async () => {
    if (!selectedWorkerId) {
      setConsentNotice(null);
      setConsentChecked(false);
      setWorkerHistory([]);
      setEligibility(null);
      setChallenge(null);
      return;
    }
    try {
      const [notice, history] = await Promise.all([
        workertrustService.getKycConsentNotice(selectedWorkerId),
        workertrustService.getWorkerKycHistory(selectedWorkerId).catch(() => []),
      ]);
      setConsentNotice(notice);
      setConsentChecked(notice.currentlyGranted);
      setWorkerHistory(history);
    } catch {
      // Handled gracefully
    }
  }, [selectedWorkerId]);

  useEffect(() => {
    refreshWorkerContext();
  }, [refreshWorkerContext]);

  // Evaluate 10-point eligibility automatically when scope is complete
  const handleEvaluateEligibility = useCallback(async () => {
    if (!selectedWorkerId || !selectedProjectId || !selectedZoneId || !selectedShiftId) {
      setEligibility(null);
      return;
    }
    setCheckingEligibility(true);
    try {
      const res = await workertrustService.checkKycEligibility(
        selectedWorkerId,
        selectedProjectId,
        selectedZoneId,
        selectedShiftId,
      );
      setEligibility(res);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      onError(e.response?.data?.message || 'Unable to verify worker KYC eligibility.');
    } finally {
      setCheckingEligibility(false);
    }
  }, [selectedWorkerId, selectedProjectId, selectedZoneId, selectedShiftId, onError]);

  useEffect(() => {
    handleEvaluateEligibility();
  }, [handleEvaluateEligibility]);

  // Challenge countdown timer
  useEffect(() => {
    if (!challenge) {
      setChallengeRemainingSec(0);
      return;
    }
    const updateRemaining = () => {
      const ms = new Date(challenge.expiresAt).getTime() - Date.now();
      setChallengeRemainingSec(Math.max(0, Math.ceil(ms / 1000)));
    };
    updateRemaining();
    const timer = window.setInterval(updateRemaining, 1000);
    return () => window.clearInterval(timer);
  }, [challenge]);

  const handleRecordConsent = async (grant: boolean) => {
    if (!selectedWorkerId) {
      onError('Select a worker first before recording biometric consent.');
      return;
    }
    setRecordingConsent(true);
    try {
      if (grant) {
        await workertrustService.recordKycConsent(selectedWorkerId, true, consentNotice?.policyVersion);
        onSuccess('Informed biometric verification consent recorded in compliance log.');
      } else {
        await workertrustService.withdrawKycConsent(selectedWorkerId);
        onSuccess('Biometric verification consent withdrawn for worker.');
      }
      await refreshWorkerContext();
      await handleEvaluateEligibility();
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      onError(e.response?.data?.message || 'Unable to update consent status.');
    } finally {
      setRecordingConsent(false);
    }
  };

  const handleIssueChallenge = async () => {
    if (!selectedWorkerId || !selectedProjectId || !selectedZoneId || !selectedShiftId) {
      onError('Select worker, project, work zone, and shift before requesting a challenge.');
      return;
    }
    setIssuingChallenge(true);
    try {
      const issued = await workertrustService.issueKycChallenge(
        selectedWorkerId,
        selectedProjectId,
        selectedZoneId,
        selectedShiftId,
      );
      setChallenge(issued);
      onSuccess(`Challenge ${issued.challengeCode} ready: ${issued.instruction}`);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      onError(e.response?.data?.message || 'Unable to issue liveness challenge.');
    } finally {
      setIssuingChallenge(false);
    }
  };

  const handleCreateShift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProjectId || !selectedZoneId || !newShiftName.trim()) {
      onError('Project, work zone, and shift name are required.');
      return;
    }
    setCreatingShift(true);
    try {
      const now = new Date();
      const shiftDate = now.toISOString().split('T')[0];
      const startTime = new Date(now.getTime() - 15 * 60 * 1000).toISOString();
      const endTime = new Date(now.getTime() + 8 * 60 * 60 * 1000).toISOString();
      const created = await workertrustService.createKycShift({
        projectId: selectedProjectId,
        workZoneId: selectedZoneId,
        shiftName: newShiftName.trim(),
        shiftDate,
        startTime,
        endTime,
      });
      await refreshShifts();
      setSelectedShiftId(created.id);
      setShowCreateShift(false);
      onSuccess(`Shift ${created.shiftCode} created cleanly.`);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      onError(e.response?.data?.message || 'Failed to schedule shift.');
    } finally {
      setCreatingShift(false);
    }
  };

  const handleStartCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Live webcam API is unavailable in this browser. Use the selfie image upload fallback below.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
    } catch {
      setCameraError('Camera permission denied or no webcam detected. Use the selfie image upload fallback below.');
      stopCamera();
    }
  };

  const captureSingleFrameFromVideo = useCallback(async (label: string) => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !streamRef.current) return null;

    const width = video.videoWidth || 640;
    const height = video.videoHeight || 480;
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.9),
    );
    if (!blob) return null;

    return {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      blob,
      previewUrl: URL.createObjectURL(blob),
      label,
    } satisfies CapturedFrameItem;
  }, []);

  const handleCaptureFrame = async () => {
    const captured = await captureSingleFrameFromVideo(`Live Frame ${frames.length + 1}`);
    if (!captured) {
      onError('Camera video stream is not ready yet.');
      return;
    }
    setFrames((prev) => [...prev.slice(-4), captured]);
  };

  const handleCaptureSequence = async () => {
    if (!cameraActive) return;
    setCapturingSequence(true);
    try {
      const batch: CapturedFrameItem[] = [];
      for (let i = 0; i < 3; i += 1) {
        const item = await captureSingleFrameFromVideo(`Sequence Frame ${i + 1}`);
        if (item) batch.push(item);
        if (i < 2) {
          await new Promise((r) => setTimeout(r, 320));
        }
      }
      if (batch.length > 0) {
        setFrames((prev) => [...prev, ...batch].slice(-5));
      }
    } finally {
      setCapturingSequence(false);
    }
  };

  const handleUploadSelfieFallback = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const added: CapturedFrameItem[] = [];
    for (const file of Array.from(fileList)) {
      if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
        onError(`Unsupported selfie format for "${file.name}". Only JPEG, PNG, and WebP images are accepted.`);
        continue;
      }
      if (file.size > MAX_KYC_IMAGE_BYTES || file.size === 0) {
        onError(`Selfie file "${file.name}" must be non-empty and under 10 MB.`);
        continue;
      }
      added.push({
        id: `${Date.now()}-${added.length}-${file.name}`,
        blob: file,
        previewUrl: URL.createObjectURL(file),
        label: file.name,
      });
    }
    if (added.length > 0) {
      setFrames((prev) => [...prev, ...added].slice(-5));
    }
  };

  const handleIdFileChange = (file: File | null) => {
    if (file) {
      if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
        onError(`Unsupported ID image format (${file.type || 'unknown'}). Upload JPEG, PNG, or WebP.`);
        return;
      }
      if (file.size > MAX_KYC_IMAGE_BYTES || file.size === 0) {
        onError('ID card image must be non-empty and under 10 MB.');
        return;
      }
    }
    if (idPreviewRef.current) URL.revokeObjectURL(idPreviewRef.current);
    setIdImageFile(file);
    setIdImagePreviewUrl(file ? URL.createObjectURL(file) : null);
  };

  const handleRemoveFrame = (id: string) => {
    setFrames((prev) => {
      const target = prev.find((f) => f.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((f) => f.id !== id);
    });
  };

  const handleAttachGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus('Device GPS unsupported by this browser');
      return;
    }
    setGpsStatus('Acquiring device-reported GPS coordinates...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsCoords({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
          accuracy: Math.round(pos.coords.accuracy || 15),
        });
        setGpsStatus(
          `Device-reported: ${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)} (±${Math.round(pos.coords.accuracy || 15)}m)`,
        );
      },
      () => {
        setGpsCoords(null);
        setGpsStatus('Browser GPS permission denied or unavailable; supervisor review fallback available');
      },
      { enableHighAccuracy: true, timeout: 7000 },
    );
  };

  const canSubmitVerify = useMemo(() => {
    return (
      Boolean(selectedWorkerId) &&
      Boolean(selectedProjectId) &&
      Boolean(selectedZoneId) &&
      Boolean(selectedShiftId) &&
      Boolean(challenge?.challengeId) &&
      consentChecked &&
      Boolean(idImageFile) &&
      frames.length >= 2 &&
      !submittingVerify
    );
  }, [
    selectedWorkerId,
    selectedProjectId,
    selectedZoneId,
    selectedShiftId,
    challenge,
    consentChecked,
    idImageFile,
    frames.length,
    submittingVerify,
  ]);

  const handleSubmitVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingVerify) return;
    if (!idImageFile || !challenge || frames.length < 2) {
      onError('Select scope, record consent, generate challenge, upload ID image, and capture at least 2 live selfie frames.');
      return;
    }
    const wasCameraActive = cameraActive;
    stopCamera();
    setSubmittingVerify(true);
    try {
      const result = await workertrustService.verifyWorkerPreShift({
        workerId: selectedWorkerId,
        projectId: selectedProjectId,
        workZoneId: selectedZoneId,
        shiftId: selectedShiftId,
        challengeId: challenge.challengeId,
        documentType,
        consentConfirmed: true,
        idImage: idImageFile,
        selfieFrames: frames.map((f) => f.blob),
        gpsLat: gpsCoords?.lat,
        gpsLng: gpsCoords?.lng,
        gpsAccuracy: gpsCoords?.accuracy,
        captureMetadata: JSON.stringify({
          source: wasCameraActive ? 'WEBCAM_CANVAS_CAPTURE' : 'FALLBACK_FRAME_UPLOAD',
          frameCount: frames.length,
          capturedAt: new Date().toISOString(),
        }),
      });
      setVerifyResult(result);
      setChallenge(null);
      await refreshWorkerContext();
      if (result.overallStatus === 'AUTHORIZED' || result.overallStatus === 'VERIFIED') {
        framesRef.current.forEach((f) => URL.revokeObjectURL(f.previewUrl));
        setFrames([]);
        handleIdFileChange(null);
        onSuccess(
          `Pre-Shift Video KYC AUTHORIZED (${result.publicAuthorizationReference || result.sessionReference}).`,
        );
      } else {
        onError(
          result.failureSummary ||
            `Verification completed with status ${result.overallStatus}. See breakdown for details.`,
        );
      }
    } catch (err: unknown) {
      const ex = err as { response?: { data?: { message?: string } } };
      onError(ex.response?.data?.message || 'Pre-shift Video KYC verification failed.');
    } finally {
      setSubmittingVerify(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation & Internal Service Status */}
      <div className="bg-surface-card p-4 rounded-[24px] border border-surface-border shadow-card flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('gate')}
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-colors ${
              subTab === 'gate'
                ? 'bg-[#2563EB] text-white shadow-sm'
                : 'bg-surface-hover text-ink-secondary hover:text-ink-primary'
            }`}
          >
            <Camera className="w-4 h-4" />
            Pre-Shift Verification Gate
          </button>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              setSubTab('governance');
            }}
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-colors ${
              subTab === 'governance'
                ? 'bg-[#2563EB] text-white shadow-sm'
                : 'bg-surface-hover text-ink-secondary hover:text-ink-primary'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            Review Queue &amp; Authorizations
          </button>
        </div>

        {canCheckEngineHealth && (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-surface-hover/60 border border-surface-border text-[11px]">
            <Cpu className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            <span className="font-semibold text-ink-primary">
              Video KYC Engine:{' '}
              {engineHealth
                ? engineHealth.available
                  ? `Ready (${engineHealth.faceBackend || 'CPU'})`
                  : `Unavailable (${engineHealth.message || engineHealth.status})`
                : 'Checking'}
            </span>
          </div>
        )}
      </div>

      {subTab === 'governance' ? (
        <WorkerKycGovernancePanel
          canReviewOrRevoke={canReviewOrRevoke}
          projects={projects}
          workers={workers}
          onSuccess={onSuccess}
          onError={onError}
        />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Left Column: Scope, Eligibility, Consent & Challenge */}
          <div className="xl:col-span-5 space-y-5">
            <div className="bg-surface-card p-5 rounded-[24px] border border-surface-border shadow-card space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-ink-primary flex items-center gap-2">
                  <Shield className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  Worker &amp; Shift Assignment Scope
                </h3>
                <button
                  type="button"
                  onClick={() => setShowCreateShift((v) => !v)}
                  className="px-2.5 py-1 rounded-xl bg-surface-hover border border-surface-border text-[11px] font-semibold text-ink-primary inline-flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" />
                  Schedule Shift
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-ink-secondary mb-1">Worker *</label>
                  <CustomSelect
                    aria-label="Select worker for Pre-Shift Video KYC"
                    value={selectedWorkerId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setSelectedWorkerId(nextId);
                      const picked = workers.find((w) => w.id === nextId);
                      if (picked?.activeProjectId && projects.some((p) => p.id === picked.activeProjectId)) {
                        setSelectedProjectId(picked.activeProjectId);
                      }
                      if (picked?.activeWorkZoneId) {
                        setSelectedZoneId(picked.activeWorkZoneId);
                      }
                    }}
                    className="w-full text-xs rounded-xl border border-surface-border bg-surface-card text-ink-primary p-2"
                  >
                    <option value="">Choose approved worker...</option>
                    {workers.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.fullName} ({w.workerCode}) — {w.currentStatus}
                      </option>
                    ))}
                  </CustomSelect>
                </div>

                <div>
                  <label className="block font-semibold text-ink-secondary mb-1">Project Site *</label>
                  <CustomSelect
                    aria-label="Select project site for Pre-Shift Video KYC"
                    value={selectedProjectId}
                    onChange={(e) => setSelectedProjectId(e.target.value)}
                    className="w-full text-xs rounded-xl border border-surface-border bg-surface-card text-ink-primary p-2"
                  >
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.projectName} ({p.projectCode})
                      </option>
                    ))}
                  </CustomSelect>
                </div>

                <div>
                  <label className="block font-semibold text-ink-secondary mb-1">Work Zone (EPSG:4326) *</label>
                  <CustomSelect
                    aria-label="Select work zone for Pre-Shift Video KYC"
                    value={selectedZoneId}
                    onChange={(e) => setSelectedZoneId(e.target.value)}
                    className="w-full text-xs rounded-xl border border-surface-border bg-surface-card text-ink-primary p-2"
                  >
                    <option value="">Select work zone...</option>
                    {zones.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.zoneName} ({z.zoneCode})
                      </option>
                    ))}
                  </CustomSelect>
                </div>

                <div>
                  <label className="block font-semibold text-ink-secondary mb-1">Shift *</label>
                  <CustomSelect
                    aria-label="Select active shift for Pre-Shift Video KYC"
                    value={selectedShiftId}
                    onChange={(e) => setSelectedShiftId(e.target.value)}
                    className="w-full text-xs rounded-xl border border-surface-border bg-surface-card text-ink-primary p-2"
                  >
                    <option value="">Select shift...</option>
                    {shifts.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.shiftName} ({s.shiftCode}) {s.eligibleNow ? '[Active Window]' : `[${s.shiftStatus}]`}
                      </option>
                    ))}
                  </CustomSelect>
                </div>
              </div>

              {showCreateShift && (
                <form
                  onSubmit={handleCreateShift}
                  className="p-3.5 rounded-2xl bg-surface-hover/50 border border-surface-border space-y-2.5 text-xs"
                >
                  <p className="font-bold text-ink-primary">Quick Shift Schedule (8h Window)</p>
                  <input
                    type="text"
                    required
                    value={newShiftName}
                    onChange={(e) => setNewShiftName(e.target.value)}
                    placeholder="Shift name e.g. Morning Trenching Shift"
                    className="w-full rounded-xl border border-surface-border bg-surface-card text-ink-primary p-2 text-xs"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowCreateShift(false)}
                      className="px-3 py-1.5 rounded-xl bg-surface-card border border-surface-border text-ink-secondary font-semibold"
                    >
                      Close
                    </button>
                    <button
                      type="submit"
                      disabled={creatingShift}
                      className="px-3 py-1.5 rounded-xl bg-[#2563EB] text-white font-bold"
                    >
                      {creatingShift ? 'Creating...' : 'Create Shift'}
                    </button>
                  </div>
                </form>
              )}

              {/* Eligibility Result Box */}
              {selectedWorkerId && selectedProjectId && selectedZoneId && selectedShiftId && (
                <div className="pt-2 border-t border-surface-border space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-ink-primary">Pre-Shift Eligibility</span>
                    <button
                      type="button"
                      onClick={handleEvaluateEligibility}
                      className="text-blue-600 dark:text-blue-400 font-semibold inline-flex items-center gap-1"
                    >
                      <RefreshCw className={`w-3 h-3 ${checkingEligibility ? 'animate-spin' : ''}`} />
                      Recheck
                    </button>
                  </div>

                  {eligibility && (
                    <div
                      className={`p-3 rounded-2xl border space-y-2 ${
                        eligibility.eligible
                          ? 'bg-emerald-500/10 border-emerald-500/35'
                          : 'bg-amber-500/10 border-amber-500/35'
                      }`}
                    >
                      <div className="flex items-center gap-2 font-bold">
                        {eligibility.eligible ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                        ) : (
                          <AlertCircle className="w-4 h-4 text-amber-500" />
                        )}
                        <span className="text-ink-primary">
                          {eligibility.eligible ? 'Worker Eligible for Video KYC' : 'Prerequisites Incomplete'}
                        </span>
                      </div>
                      <ul className="space-y-1 text-[11px]">
                        {eligibility.checks.map((chk) => (
                          <li key={chk.code} className="flex items-start gap-1.5 text-ink-secondary">
                            {chk.passed ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                            ) : (
                              <XCircle className="w-3.5 h-3.5 text-red-500 shrink-0 mt-0.5" />
                            )}
                            <span>
                              <strong className="text-ink-primary">{chk.label}:</strong> {chk.detail}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* DPDP Biometric Consent Disclosure */}
            <div className="bg-surface-card p-5 rounded-[24px] border border-surface-border shadow-card space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-ink-primary">DPDP Biometric Consent Disclosure</h3>
                {consentNotice && (
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                      consentNotice.currentlyGranted
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    {consentNotice.currentlyGranted ? 'Granted' : 'Required'}
                  </span>
                )}
              </div>

              {consentNotice ? (
                <div className="space-y-2.5">
                  <p className="text-ink-secondary leading-relaxed">{consentNotice.purposeNotice}</p>
                  <div className="p-3 rounded-xl bg-surface-hover/50 border border-surface-border space-y-1 text-[11px] text-ink-secondary">
                    <p>
                      <strong className="text-ink-primary">Service:</strong> {consentNotice.processingService}
                    </p>
                    <p>
                      <strong className="text-ink-primary">Retention:</strong> {consentNotice.retentionDisclosure}
                    </p>
                    <p>
                      <strong className="text-ink-primary">Alternative:</strong> {consentNotice.alternativeMethodNotice}
                    </p>
                  </div>

                  <label className="flex items-start gap-2.5 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={consentChecked}
                      onChange={(e) => setConsentChecked(e.target.checked)}
                      className="mt-0.5 rounded text-blue-600"
                    />
                    <span className="text-ink-primary font-medium leading-snug">
                      Worker acknowledges policy {consentNotice.policyVersion} and consents to ID OCR, live liveness, and temporary face comparison.
                    </span>
                  </label>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      disabled={!selectedWorkerId || !consentChecked || recordingConsent}
                      onClick={() => handleRecordConsent(true)}
                      className="px-3.5 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold disabled:opacity-50"
                    >
                      {recordingConsent ? 'Saving...' : 'Record Informed Consent'}
                    </button>
                    {consentNotice.currentlyGranted && (
                      <button
                        type="button"
                        disabled={recordingConsent}
                        onClick={() => handleRecordConsent(false)}
                        className="px-3.5 py-2 rounded-xl bg-surface-hover border border-surface-border text-ink-secondary font-semibold"
                      >
                        Withdraw Consent
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <p className="text-ink-muted">Select a worker above to view the statutory privacy notice.</p>
              )}
            </div>

            {/* Randomized Server-Side Liveness Challenge */}
            <div className="bg-surface-card p-5 rounded-[24px] border border-surface-border shadow-card space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-ink-primary flex items-center gap-2">
                  <Clock className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  Single-Use Liveness Challenge
                </h3>
                <button
                  type="button"
                  disabled={issuingChallenge || !selectedWorkerId || !selectedShiftId || !consentChecked}
                  onClick={handleIssueChallenge}
                  className="px-3 py-1.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold disabled:opacity-50"
                >
                  {issuingChallenge ? 'Generating...' : challenge ? 'Re-issue Challenge' : 'Generate Challenge'}
                </button>
              </div>

              {challenge ? (
                <div className="p-3.5 rounded-2xl bg-blue-500/10 border border-blue-500/30 space-y-1.5">
                  <div className="flex items-center justify-between font-bold text-ink-primary">
                    <span>Prompt: {challenge.instruction}</span>
                    <span
                      className={`font-mono px-2 py-0.5 rounded-full text-[11px] ${
                        challengeRemainingSec > 15
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-red-500/15 text-red-700 dark:text-red-300'
                      }`}
                    >
                      {challengeRemainingSec}s TTL
                    </span>
                  </div>
                  <p className="font-mono text-[11px] text-ink-secondary">
                    {challenge.challengeCode} ({challenge.challengeType})
                  </p>
                </div>
              ) : (
                <p className="text-ink-muted">
                  Generate a server-side randomized prompt before capturing selfie frames.
                </p>
              )}
            </div>
          </div>

          {/* Right Column: ID Document + Webcam/Fallback Capture + GPS + Results & History */}
          <div className="xl:col-span-7 space-y-5">
            <form
              onSubmit={handleSubmitVerification}
              className="bg-surface-card p-6 rounded-[24px] border border-surface-border shadow-card space-y-5 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-surface-border">
                <div>
                  <h3 className="text-sm font-bold text-ink-primary">
                    Document Capture &amp; Live Selfie Frames
                  </h3>
                  <p className="text-xs text-ink-muted mt-0.5">
                    OCR extracts masked references only and does not verify against external UIDAI/ITD APIs without credentials
                  </p>
                </div>
              </div>

              {/* Document Type + File Input */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-ink-secondary mb-1.5">
                    Identity Document Category *
                  </label>
                  <CustomSelect
                    value={documentType}
                    onChange={(e) => setDocumentType(e.target.value as KycDocumentCategory)}
                    className="w-full text-xs rounded-xl border border-surface-border bg-surface-card text-ink-primary p-2"
                  >
                    {DOC_CATEGORY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </CustomSelect>
                </div>

                <div>
                  <label className="block font-bold text-ink-secondary mb-1.5" htmlFor="kyc-id-upload">
                    ID Card Photograph *
                  </label>
                  <input
                    id="kyc-id-upload"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => handleIdFileChange(e.target.files?.[0] || null)}
                    className="w-full text-xs text-ink-secondary file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-blue-500/15 file:text-blue-700 dark:file:text-blue-300 hover:file:bg-blue-500/25 cursor-pointer"
                  />
                </div>
              </div>

              {idImagePreviewUrl && (
                <div className="p-3 rounded-2xl bg-surface-hover/40 border border-surface-border flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={idImagePreviewUrl}
                      alt="Uploaded ID document preview"
                      className="w-20 h-14 object-cover rounded-xl border border-surface-border"
                    />
                    <div>
                      <p className="font-bold text-ink-primary">{idImageFile?.name}</p>
                      <p className="text-[11px] text-ink-muted">
                        Ready for CPU ID enhancement, masked OCR, and face crop comparison
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleIdFileChange(null)}
                    className="px-2.5 py-1.5 rounded-xl bg-surface-card border border-surface-border text-ink-secondary font-semibold"
                  >
                    Clear
                  </button>
                </div>
              )}

              {/* Webcam Capture + Accessible Fallback */}
              <div className="p-4 rounded-2xl bg-surface-hover/35 border border-surface-border space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-bold text-ink-primary flex items-center gap-1.5">
                      <Video className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      Live Camera Capture ({frames.length}/5 frames, minimum 2)
                    </h4>
                    <p className="text-[11px] text-ink-muted">
                      Browser liveness validates multi-frame variation and cannot stop every presentation attack
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {!cameraActive ? (
                      <button
                        type="button"
                        onClick={handleStartCamera}
                        className="px-3.5 py-1.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold inline-flex items-center gap-1.5"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        Start Camera
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={handleCaptureFrame}
                          disabled={capturingSequence}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                        >
                          Capture Frame
                        </button>
                        <button
                          type="button"
                          onClick={handleCaptureSequence}
                          disabled={capturingSequence}
                          className="px-3 py-1.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold"
                        >
                          {capturingSequence ? 'Capturing 3...' : 'Capture Sequence (3)'}
                        </button>
                        <button
                          type="button"
                          onClick={stopCamera}
                          className="px-3 py-1.5 rounded-xl bg-surface-card border border-surface-border text-ink-primary font-semibold inline-flex items-center gap-1"
                        >
                          <VideoOff className="w-3.5 h-3.5" />
                          Stop
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {cameraError && (
                  <p className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-[11px]">
                    {cameraError}
                  </p>
                )}

                <div className={cameraActive ? 'grid grid-cols-1 sm:grid-cols-2 gap-4 items-start' : 'hidden'}>
                  <div className="rounded-2xl overflow-hidden bg-slate-950 border border-surface-border aspect-video">
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="space-y-2 text-[11px] text-ink-secondary">
                    <p className="font-semibold text-ink-primary">
                      {challenge ? `Instruction: ${challenge.instruction}` : 'Center face under even site lighting'}
                    </p>
                    <p>Capture 2 to 5 frames while completing the prompt.</p>
                  </div>
                </div>
                <canvas ref={canvasRef} className="hidden" aria-hidden="true" />

                {/* Fallback Upload when camera is blocked or operator uses saved site captures */}
                <div className="pt-2 border-t border-surface-border flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="kyc-selfie-fallback-upload"
                    className="text-[11px] font-semibold text-ink-secondary flex items-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                    Fallback Selfie Frame Upload (JPEG/PNG, 2+ frames):
                  </label>
                  <input
                    id="kyc-selfie-fallback-upload"
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => handleUploadSelfieFallback(e.target.files)}
                    className="text-[11px] text-ink-secondary file:mr-2 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:font-semibold file:bg-surface-card file:text-ink-primary cursor-pointer"
                  />
                </div>

                {frames.length > 0 && (
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5 pt-2">
                    {frames.map((frame) => (
                      <div
                        key={frame.id}
                        className="relative group rounded-xl overflow-hidden border border-surface-border bg-surface-card aspect-square"
                      >
                        <img
                          src={frame.previewUrl}
                          alt={frame.label}
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveFrame(frame.id)}
                          aria-label={`Remove ${frame.label}`}
                          className="absolute top-1.5 right-1.5 p-1 rounded-lg bg-red-600/90 text-white opacity-90 hover:opacity-100"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Optional Geofence Telemetry */}
              <div className="p-3.5 rounded-2xl bg-surface-hover/35 border border-surface-border flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <span className="font-semibold text-ink-primary flex items-center gap-1.5">
                    <Navigation className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                    {gpsStatus}
                  </span>
                  <p className="text-[11px] text-ink-muted">
                    Device-reported GPS is evaluated against the EPSG:4326 work-zone polygon and is not cryptographic proof of physical location
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleAttachGps}
                    className="px-3 py-1.5 rounded-xl bg-surface-card border border-surface-border hover:bg-surface-hover text-ink-primary font-semibold inline-flex items-center gap-1"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    Attach GPS
                  </button>
                  {gpsCoords && (
                    <button
                      type="button"
                      onClick={() => {
                        setGpsCoords(null);
                        setGpsStatus('Optional browser GPS cleared');
                      }}
                      className="px-2.5 py-1.5 rounded-xl bg-surface-card border border-surface-border text-ink-muted font-semibold"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={!canSubmitVerify}
                  className="px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold text-xs shadow disabled:opacity-50"
                >
                  {submittingVerify ? 'Running Video KYC Pipeline...' : 'Run Pre-Shift Verification'}
                </button>
              </div>
            </form>

            {/* Structured Multi-Stage Verification Result Card */}
            {verifyResult && (
              <div className="bg-surface-card p-6 rounded-[24px] border border-surface-border shadow-card space-y-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-surface-border">
                  <div>
                    <h4 className="text-sm font-bold text-ink-primary">
                      Verification Decision: {verifyResult.overallStatus.replace(/_/g, ' ')}
                    </h4>
                    <p className="font-mono text-[11px] text-ink-muted">
                      Session {verifyResult.sessionReference}
                      {verifyResult.publicAuthorizationReference
                        ? ` | Ref ${verifyResult.publicAuthorizationReference}`
                        : ''}
                    </p>
                  </div>
                  {verifyResult.verificationReceipt && (
                    <button
                      type="button"
                      onClick={() => setReceiptDialogData(verifyResult.verificationReceipt!)}
                      className="px-3.5 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold inline-flex items-center gap-1.5"
                    >
                      <FileCheck2 className="w-4 h-4" />
                      Open SHA-256 Receipt
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="p-3 rounded-xl bg-surface-hover/40 border border-surface-border">
                    <span className="text-[11px] text-ink-muted block">ID Document OCR</span>
                    <p className="font-bold text-ink-primary mt-0.5">{verifyResult.ocrStatus || 'N/A'}</p>
                    <p className="font-mono text-[11px] text-ink-secondary">
                      {verifyResult.maskedDocumentReference || 'No ID Ref'}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-surface-hover/40 border border-surface-border">
                    <span className="text-[11px] text-ink-muted block">Face Comparison</span>
                    <p className="font-bold text-ink-primary mt-0.5">
                      {verifyResult.faceMatchTier || verifyResult.faceMatchStatus || 'N/A'}
                    </p>
                    <p className="font-mono text-[11px] text-ink-secondary">
                      {verifyResult.faceMatchScore !== undefined && verifyResult.faceMatchScore !== null
                        ? `Score ${(verifyResult.faceMatchScore * 100).toFixed(1)}%`
                        : 'Pending'}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-surface-hover/40 border border-surface-border">
                    <span className="text-[11px] text-ink-muted block">Challenge Liveness</span>
                    <p className="font-bold text-ink-primary mt-0.5">{verifyResult.livenessStatus || 'N/A'}</p>
                    <p className="font-mono text-[11px] text-ink-secondary">
                      {verifyResult.livenessScore !== undefined && verifyResult.livenessScore !== null
                        ? `Score ${(verifyResult.livenessScore * 100).toFixed(1)}%`
                        : verifyResult.livenessMethod || 'Frame checks'}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-surface-hover/40 border border-surface-border">
                    <span className="text-[11px] text-ink-muted block">Zone Geofence</span>
                    <p className="font-bold text-ink-primary mt-0.5">
                      {(verifyResult.geofenceStatus || 'UNVERIFIED_NO_GPS').replace(/_/g, ' ')}
                    </p>
                    <p className="font-mono text-[11px] text-ink-secondary">
                      {verifyResult.distanceMeters !== undefined && verifyResult.distanceMeters !== null
                        ? `${verifyResult.distanceMeters.toFixed(1)}m (${verifyResult.coordinateReferenceSystem || 'EPSG:4326'})`
                        : verifyResult.coordinateReferenceSystem || 'EPSG:4326'}
                    </p>
                  </div>
                </div>

                {verifyResult.blockingOrReviewReasons?.length > 0 && (
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-1">
                    <p className="font-bold text-amber-700 dark:text-amber-300">Review or Blocking Notes</p>
                    <ul className="list-disc pl-4 space-y-0.5 text-ink-secondary">
                      {verifyResult.blockingOrReviewReasons.map((reason, idx) => (
                        <li key={idx}>{reason}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {verifyResult.disclaimers?.length > 0 && (
                  <div className="p-3 rounded-xl bg-surface-hover/40 border border-surface-border space-y-1 text-[11px] text-ink-muted">
                    {verifyResult.disclaimers.map((d, idx) => (
                      <p key={idx}>{d}</p>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Selected Worker Recent KYC Sessions */}
            {selectedWorkerId && (
              <div className="bg-surface-card p-5 rounded-[24px] border border-surface-border shadow-card space-y-3 text-xs">
                <h4 className="text-sm font-bold text-ink-primary">Recent KYC Attempts for Selected Worker</h4>
                <div className="space-y-2">
                  {workerHistory.slice(0, 5).map((item) => (
                    <div
                      key={item.sessionId}
                      className="p-3 rounded-xl bg-surface-hover/40 border border-surface-border flex flex-wrap items-center justify-between gap-2"
                    >
                      <div>
                        <p className="font-mono font-bold text-ink-primary">{item.sessionReference}</p>
                        <p className="text-[11px] text-ink-secondary">
                          {item.projectCode} / {item.zoneCode} / {item.shiftCode} — {item.overallStatus.replace(/_/g, ' ')}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {item.publicAuthorizationReference && (
                          <span className="font-mono text-[11px] text-blue-600 dark:text-blue-300">
                            {item.publicAuthorizationReference}
                          </span>
                        )}
                        {(item.publicAuthorizationReference || item.verificationReceipt) && (
                          <button
                            type="button"
                            onClick={async () => {
                              if (item.verificationReceipt) {
                                setReceiptDialogData(item.verificationReceipt);
                                return;
                              }
                              try {
                                const fetched = await workertrustService.getKycVerificationReceipt(
                                  item.publicAuthorizationReference || item.sessionReference,
                                );
                                setReceiptDialogData(fetched);
                              } catch {
                                onError('Receipt unavailable for this KYC session.');
                              }
                            }}
                            className="px-2.5 py-1 rounded-xl bg-surface-card border border-surface-border text-ink-primary font-semibold"
                          >
                            Receipt
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                  {workerHistory.length === 0 && (
                    <p className="text-ink-muted py-2">No previous Video KYC sessions recorded for this worker.</p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <WorkerKycReceiptDialog receipt={receiptDialogData} onClose={() => setReceiptDialogData(null)} />
    </div>
  );
};
