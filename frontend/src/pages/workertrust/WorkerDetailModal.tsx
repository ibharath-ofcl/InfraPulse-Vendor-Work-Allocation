import React, { useState } from 'react';
import { feedback } from '../../context/FeedbackContext';
import {
  X,
  Shield,
  CheckCircle2,
  AlertTriangle,
  QrCode,
  FileText,
  Award,
  UserCheck,
  Ban,
  RotateCcw,
  Phone,
  Mail,
  User,
  Clock,
  MapPin,
  Building2,
  AlertCircle,
  Edit3,
  Upload,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import {
  WorkerDetailResponse,
  ApprovalDecision,
  DocumentType,
  VerificationMethod,
  CertificationStatus,
  VerificationStatus,
} from '../../types/workertrust';
import { workertrustService } from '../../services/workertrustService';
import { useAuth } from '../../auth/useAuth';
import { WorkerQrSvg } from './components/WorkerQrSvg';
import { WorkerPhotoAvatar } from './components/WorkerPhotoAvatar';
import { CustomSelect } from '../../components/common/CustomSelect';

interface WorkerDetailModalProps {
  worker: WorkerDetailResponse;
  onClose: () => void;
  onRefresh: () => void;
}

export const WorkerDetailModal: React.FC<WorkerDetailModalProps> = ({ worker, onClose, onRefresh }) => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'profile' | 'documents' | 'certifications' | 'badge' | 'history'>('profile');
  const [loadingAction, setLoadingAction] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Edit Profile State
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(worker.fullName);
  const [editMobile, setEditMobile] = useState(worker.mobileNumber);
  const [editEmail, setEditEmail] = useState(worker.email || '');
  const [editRole, setEditRole] = useState(worker.jobRole);
  const [editAddress, setEditAddress] = useState(worker.addressSummary || '');
  const [editExpYears, setEditExpYears] = useState(String(worker.experienceYears ?? 0));
  const [editQuals, setEditQuals] = useState(worker.qualifications || '');
  const [editTraining, setEditTraining] = useState(worker.safetyTrainingDetails || '');
  const [editSkills, setEditSkills] = useState(worker.skillsExperience || '');
  const [editEmergencyName, setEditEmergencyName] = useState(worker.emergencyContactName || '');
  const [editEmergencyPhone, setEditEmergencyPhone] = useState(worker.emergencyContactPhone || '');

  // Document & Photo Upload State
  const [uploadDocType, setUploadDocType] = useState<DocumentType>('GOVT_ID_OFFLINE_VERIFY');
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadingDoc, setUploadingDoc] = useState(false);

  // Verification Submission State
  const [showVerifForm, setShowVerifForm] = useState(false);
  const [verifMethod, setVerifMethod] = useState<VerificationMethod>('OFFLINE_UIDAI_XML_CONSENT');
  const [verifRef, setVerifRef] = useState('');
  const [verifPurpose, setVerifPurpose] = useState('');
  const [verifConsent, setVerifConsent] = useState(false);

  // Approval / Suspend / Reactivate modals
  const [showApprovalModal, setShowApprovalModal] = useState(false);
  const [approvalDecision, setApprovalDecision] = useState<ApprovalDecision>('APPROVED');
  const [approvalReason, setApprovalReason] = useState('');

  const [showSuspendModal, setShowSuspendModal] = useState(false);
  const [suspendReason, setSuspendReason] = useState('');

  const [showReactivateModal, setShowReactivateModal] = useState(false);
  const [reactivateNotes, setReactivateNotes] = useState('');

  const isAdmin = user?.role === 'PLATFORM_ADMIN';
  const isPM = user?.role === 'PROJECT_MANAGER';
  const isProjectManagerOrAdmin = isAdmin || isPM;
  const isVendor = user?.role === 'VENDOR';
  const isFinance = user?.role === 'FINANCE_OFFICER';
  const isField = user?.role === 'FIELD_ENGINEER';
  const canEditWorker = isAdmin || isVendor;

  const extractErr = (err: unknown, fallback: string) => {
    const e = err as { response?: { data?: { message?: string } } };
    return e.response?.data?.message || fallback;
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingAction(true);
    setErrorMsg(null);
    try {
      await workertrustService.updateWorker(worker.id, {
        fullName: editName,
        mobileNumber: editMobile,
        email: editEmail || undefined,
        jobRole: editRole,
        addressSummary: editAddress || undefined,
        experienceYears: Number(editExpYears) || 0,
        qualifications: editQuals || undefined,
        safetyTrainingDetails: editTraining || undefined,
        skillsExperience: editSkills || undefined,
        emergencyContactName: editEmergencyName || undefined,
        emergencyContactPhone: editEmergencyPhone || undefined,
      });
      setSuccessMsg('Worker profile updated and queued cleanly.');
      setIsEditing(false);
      onRefresh();
    } catch (err) {
      setErrorMsg(extractErr(err, 'Failed to update worker profile.'));
    } finally {
      setLoadingAction(false);
    }
  };

  const handlePhotoUpload = async (file: File | undefined) => {
    if (!file) return;
    setLoadingAction(true);
    setErrorMsg(null);
    try {
      await workertrustService.uploadPhoto(worker.id, file);
      setSuccessMsg('Profile photograph updated in secure WorkerTrust vault.');
      onRefresh();
    } catch (err) {
      setErrorMsg(extractErr(err, 'Failed to upload photograph.'));
    } finally {
      setLoadingAction(false);
    }
  };

  const handleUploadDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile) {
      setErrorMsg('Please select a PDF, JPEG, PNG, or WebP document file.');
      return;
    }
    setUploadingDoc(true);
    setErrorMsg(null);
    try {
      await workertrustService.uploadDocumentFile(worker.id, uploadDocType, uploadFile);
      setSuccessMsg(`Document "${uploadFile.name}" uploaded securely.`);
      setUploadFile(null);
      onRefresh();
    } catch (err) {
      setErrorMsg(extractErr(err, 'Document upload failed.'));
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleDownloadDoc = async (docRef: string, filename: string) => {
    try {
      if (docRef.startsWith('/api/')) {
        const url = await workertrustService.fetchProtectedBlobUrl(docRef);
        const a = document.createElement('a');
        a.href = url;
        a.target = '_blank';
        a.download = filename;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
      } else {
        setSuccessMsg(`Vault metadata reference: ${docRef} (${filename})`);
      }
    } catch (err) {
      setErrorMsg(extractErr(err, 'Access to document binary denied or unavailable.'));
    }
  };

  const handleReviewDoc = async (docId: string, status: 'VERIFIED' | 'REJECTED' | 'REQUIRES_CORRECTION') => {
    let notes = 'Document verified manually by reviewer';
    if (status !== 'VERIFIED') {
      const entered = await feedback.prompt({
        title: 'Document Review Notes',
        message: 'Enter mandatory review observations for this document decision.',
        label: 'Review Notes',
        placeholder: 'Correction requested by reviewer',
        confirmLabel: 'Submit Review',
      });
      if (entered === null) return;
      notes = entered || 'Correction requested by reviewer';
    }
    setLoadingAction(true);
    setErrorMsg(null);
    try {
      await workertrustService.reviewDocument(docId, status, notes);
      setSuccessMsg(`Document marked ${status}.`);
      onRefresh();
    } catch (err) {
      setErrorMsg(extractErr(err, 'Failed to review document.'));
    } finally {
      setLoadingAction(false);
    }
  };

  const handleSubmitVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifConsent) {
      setErrorMsg('Informed worker consent must be checked before submitting verification.');
      return;
    }
    setLoadingAction(true);
    setErrorMsg(null);
    try {
      await workertrustService.submitVerification(worker.id, {
        verificationMethod: verifMethod,
        verificationReference: verifRef,
        purposeExplanation: verifPurpose || undefined,
        consentGranted: verifConsent,
      });
      setSuccessMsg('Identity verification submitted for manual compliance review.');
      setVerifRef('');
      setShowVerifForm(false);
      onRefresh();
    } catch (err) {
      setErrorMsg(extractErr(err, 'Failed to submit verification.'));
    } finally {
      setLoadingAction(false);
    }
  };

  const handleReviewVerification = async (verId: string, status: VerificationStatus) => {
    setLoadingAction(true);
    setErrorMsg(null);
    try {
      const notes =
        status === 'VERIFIED'
          ? 'Identity document manually inspected and confirmed (masked reference stored).'
          : 'Requires correction or clearer identification proof.';
      await workertrustService.reviewVerification(verId, status, notes);
      setSuccessMsg(`Identity verification updated to ${status}.`);
      onRefresh();
    } catch (err) {
      setErrorMsg(extractErr(err, 'Failed to update identity verification.'));
    } finally {
      setLoadingAction(false);
    }
  };

  const handleVerifyCert = async (certId: string, status: CertificationStatus) => {
    setLoadingAction(true);
    setErrorMsg(null);
    try {
      await workertrustService.verifyCertification(certId, status);
      setSuccessMsg(`Certification marked ${status}.`);
      onRefresh();
    } catch (err) {
      setErrorMsg(extractErr(err, 'Failed to verify certification.'));
    } finally {
      setLoadingAction(false);
    }
  };

  const handleApprovalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approvalReason.trim()) {
      setErrorMsg('A documented reason is mandatory for approval decisions.');
      return;
    }
    setLoadingAction(true);
    setErrorMsg(null);
    try {
      await workertrustService.approveWorker(worker.id, {
        decision: approvalDecision,
        reason: approvalReason,
      });
      setSuccessMsg(`Decision '${approvalDecision}' recorded successfully.`);
      setShowApprovalModal(false);
      setApprovalReason('');
      onRefresh();
    } catch (err) {
      setErrorMsg(extractErr(err, 'Failed to record approval decision.'));
    } finally {
      setLoadingAction(false);
    }
  };

  const handleSuspendSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!suspendReason.trim()) {
      setErrorMsg('A documented suspension justification is mandatory.');
      return;
    }
    setLoadingAction(true);
    setErrorMsg(null);
    try {
      await workertrustService.suspendWorker(worker.id, { reason: suspendReason });
      setSuccessMsg('Worker access suspended & active QR credential revoked.');
      setShowSuspendModal(false);
      setSuspendReason('');
      onRefresh();
    } catch (err) {
      setErrorMsg(extractErr(err, 'Failed to suspend worker.'));
    } finally {
      setLoadingAction(false);
    }
  };

  const handleReactivateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reactivateNotes.trim()) {
      setErrorMsg('A documented reactivation justification is mandatory.');
      return;
    }
    setLoadingAction(true);
    setErrorMsg(null);
    try {
      await workertrustService.reactivateWorker(worker.id, { resolutionNotes: reactivateNotes });
      setSuccessMsg('Worker reactivated and new QR credential issued.');
      setShowReactivateModal(false);
      setReactivateNotes('');
      onRefresh();
    } catch (err) {
      setErrorMsg(extractErr(err, 'Failed to reactivate worker.'));
    } finally {
      setLoadingAction(false);
    }
  };

  const handleRevokeQr = async () => {
    const confirmed = await feedback.confirm({
      title: 'Revoke QR Credential',
      message: 'Revoke current QR badge immediately? Worker will be blocked at site gates until regenerated.',
      confirmLabel: 'Revoke Badge',
      destructive: true,
    });
    if (!confirmed) return;
    setLoadingAction(true);
    setErrorMsg(null);
    try {
      await workertrustService.revokeQrBadge(worker.id);
      setSuccessMsg('QR credential revoked cleanly.');
      onRefresh();
    } catch (err) {
      setErrorMsg(extractErr(err, 'Failed to revoke QR credential.'));
    } finally {
      setLoadingAction(false);
    }
  };

  const handleRegenerateQr = async () => {
    setLoadingAction(true);
    setErrorMsg(null);
    try {
      await workertrustService.regenerateQrBadge(worker.id);
      setSuccessMsg('New opaque QR credential generated and old badge invalidated.');
      onRefresh();
    } catch (err) {
      setErrorMsg(extractErr(err, 'Failed to regenerate QR credential.'));
    } finally {
      setLoadingAction(false);
    }
  };

  const headerBadgeClasses = 'px-2.5 py-0.5 text-[11px] font-bold rounded-full bg-white/20 text-white border border-white/30';

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="relative bg-surface-card text-ink-primary rounded-2xl shadow-2xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden border border-surface-border">
        {/* Modal Header */}
        <div className="px-6 py-4 bg-[#1E3A8A] text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <WorkerPhotoAvatar
              workerId={worker.id}
              fullName={worker.fullName}
              photoReference={worker.photoReference}
              sizeClass="w-12 h-12 text-lg"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold text-white truncate">{worker.fullName}</h2>
                <span className={headerBadgeClasses}>
                  {worker.currentStatus.replace(/_/g, ' ')}
                </span>
              </div>
              <p className="text-xs text-blue-100/90 flex flex-wrap items-center gap-2 mt-0.5">
                <span className="font-mono">{worker.workerCode}</span>
                <span>—</span>
                <span>{worker.jobRole.replace(/_/g, ' ')}</span>
                <span>—</span>
                <span>{worker.vendorName}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            {canEditWorker && !isFinance && (
              <label className="px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-[11px] font-semibold text-white cursor-pointer flex items-center gap-1.5 transition-colors">
                <Upload className="w-3.5 h-3.5" />
                Photo
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => handlePhotoUpload(e.target.files?.[0])}
                />
              </label>
            )}
            <button
              onClick={onClose}
              className="p-2 rounded-lg text-blue-100 hover:text-white hover:bg-white/15 transition-colors"
              aria-label="Close worker dossier"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Alerts */}
        {errorMsg && (
          <div className="mx-6 mt-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center gap-2 text-xs text-red-600 dark:text-red-300">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
        {successMsg && (
          <div className="mx-6 mt-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Tab Navigation */}
        <div className="flex border-b border-surface-border px-6 bg-surface-hover/50 overflow-x-auto">
          {[
            { id: 'profile', label: 'Profile & Identity', icon: User, visible: true },
            { id: 'documents', label: `Documents (${worker.documents?.length || 0})`, icon: FileText, visible: !isFinance && !isField },
            { id: 'certifications', label: `Certifications (${worker.certifications?.length || 0})`, icon: Award, visible: true },
            { id: 'badge', label: 'QR Digital Badge', icon: QrCode, visible: !isFinance },
            { id: 'history', label: 'Audit & Site History', icon: Clock, visible: true },
          ]
            .filter((t) => t.visible)
            .map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  onClick={() => setActiveTab(t.id as typeof activeTab)}
                  className={`py-3 px-4 font-semibold text-xs border-b-2 flex items-center gap-2 whitespace-nowrap transition-colors ${
                    activeTab === t.id
                      ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                      : 'border-transparent text-ink-secondary hover:text-ink-primary'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {t.label}
                </button>
              );
            })}
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* TAB 1: Profile & Identity */}
          {activeTab === 'profile' && (
            <div className="space-y-5">
              {canEditWorker && !isEditing && (
                <div className="flex justify-end">
                  <button
                    onClick={() => setIsEditing(true)}
                    className="px-3 py-1.5 rounded-lg border border-surface-border bg-surface-hover hover:bg-blue-500/10 text-xs font-semibold text-ink-primary flex items-center gap-1.5"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-blue-600" />
                    Edit Worker Particulars
                  </button>
                </div>
              )}

              {isEditing ? (
                <form onSubmit={handleSaveEdit} className="p-4 rounded-xl border border-blue-500/30 bg-blue-500/5 space-y-3">
                  <h4 className="text-xs font-bold text-ink-primary uppercase tracking-wider">Edit Worker Registration Details</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <input value={editName} onChange={(e) => setEditName(e.target.value)} required placeholder="Full Legal Name" className="rounded-lg border border-surface-border bg-surface-card p-2 text-ink-primary" />
                    <input value={editMobile} onChange={(e) => setEditMobile(e.target.value)} required placeholder="Mobile Number" className="rounded-lg border border-surface-border bg-surface-card p-2 text-ink-primary" />
                    <input value={editEmail} onChange={(e) => setEditEmail(e.target.value)} placeholder="Email" className="rounded-lg border border-surface-border bg-surface-card p-2 text-ink-primary" />
                    <input value={editRole} onChange={(e) => setEditRole(e.target.value)} placeholder="Occupation / Trade" className="rounded-lg border border-surface-border bg-surface-card p-2 text-ink-primary" />
                    <input value={editAddress} onChange={(e) => setEditAddress(e.target.value)} placeholder="Limited Work Address (City / PIN)" className="rounded-lg border border-surface-border bg-surface-card p-2 text-ink-primary" />
                    <input type="number" min={0} value={editExpYears} onChange={(e) => setEditExpYears(e.target.value)} placeholder="Years Experience" className="rounded-lg border border-surface-border bg-surface-card p-2 text-ink-primary" />
                    <input value={editEmergencyName} onChange={(e) => setEditEmergencyName(e.target.value)} placeholder="Emergency Contact Name" className="rounded-lg border border-surface-border bg-surface-card p-2 text-ink-primary" />
                    <input value={editEmergencyPhone} onChange={(e) => setEditEmergencyPhone(e.target.value)} placeholder="Emergency Contact Mobile" className="rounded-lg border border-surface-border bg-surface-card p-2 text-ink-primary" />
                  </div>
                  <input value={editQuals} onChange={(e) => setEditQuals(e.target.value)} placeholder="Qualifications & Trade Certifications" className="w-full text-xs rounded-lg border border-surface-border bg-surface-card p-2 text-ink-primary" />
                  <input value={editTraining} onChange={(e) => setEditTraining(e.target.value)} placeholder="Safety Training Details" className="w-full text-xs rounded-lg border border-surface-border bg-surface-card p-2 text-ink-primary" />
                  <textarea rows={2} value={editSkills} onChange={(e) => setEditSkills(e.target.value)} placeholder="Skills & Experience" className="w-full text-xs rounded-lg border border-surface-border bg-surface-card p-2 text-ink-primary" />
                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => setIsEditing(false)} className="px-3 py-1.5 text-xs rounded-lg border border-surface-border text-ink-secondary">Cancel</button>
                    <button type="submit" disabled={loadingAction} className="px-4 py-1.5 text-xs font-bold rounded-lg bg-[#2563EB] text-white">Save Changes</button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl border border-surface-border bg-surface-hover/50">
                      <span className="text-[11px] font-bold text-ink-muted uppercase tracking-wider">Mobile Contact</span>
                      <p className="text-sm font-semibold text-ink-primary mt-1 flex items-center gap-2">
                        <Phone className="w-4 h-4 text-ink-muted" />
                        {isFinance ? 'Redacted for Finance Privacy' : worker.mobileNumber}
                      </p>
                    </div>
                    <div className="p-4 rounded-xl border border-surface-border bg-surface-hover/50">
                      <span className="text-[11px] font-bold text-ink-muted uppercase tracking-wider">Email</span>
                      <p className="text-sm font-semibold text-ink-primary mt-1 flex items-center gap-2">
                        <Mail className="w-4 h-4 text-ink-muted" />
                        {isFinance ? 'Redacted for Finance Privacy' : (worker.email || 'Not provided')}
                      </p>
                    </div>
                    <div className="p-4 rounded-xl border border-surface-border bg-surface-hover/50">
                      <span className="text-[11px] font-bold text-ink-muted uppercase tracking-wider">Contractor / Vendor</span>
                      <p className="text-sm font-semibold text-ink-primary mt-1 flex items-center gap-2">
                        <Building2 className="w-4 h-4 text-ink-muted" />
                        {worker.vendorName} {worker.vendorCode && `(${worker.vendorCode})`}
                      </p>
                    </div>
                    <div className="p-4 rounded-xl border border-surface-border bg-surface-hover/50">
                      <span className="text-[11px] font-bold text-ink-muted uppercase tracking-wider">Active Work Zone</span>
                      <p className="text-sm font-semibold text-ink-primary mt-1 flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-ink-muted" />
                        {worker.activeWorkZoneName ? `${worker.activeWorkZoneName} (${worker.activeProjectName})` : 'No active project allocation'}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl border border-surface-border bg-surface-card">
                      <span className="text-xs font-semibold text-ink-muted">Skills &amp; Qualifications</span>
                      <p className="text-xs font-semibold text-ink-primary mt-1">
                        {worker.experienceYears ?? 0} yrs experience — {worker.qualifications || 'Standard Trade Qualification'}
                      </p>
                      <p className="text-xs text-ink-secondary mt-1.5 leading-relaxed">
                        {worker.skillsExperience || 'General infrastructure execution & safety compliance.'}
                      </p>
                    </div>
                    <div className="p-4 rounded-xl border border-surface-border bg-surface-card">
                      <span className="text-xs font-semibold text-ink-muted">Safety Training &amp; Location</span>
                      <p className="text-xs text-ink-primary font-medium mt-1">
                        {worker.safetyTrainingDetails || 'Mandatory onboarding safety briefing recorded.'}
                      </p>
                      {!isFinance && (
                        <p className="text-xs text-ink-muted mt-1.5">
                          Locality: {worker.addressSummary || 'Not specified'}
                        </p>
                      )}
                    </div>
                  </div>

                  {!isFinance && (
                    <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/10">
                      <span className="text-xs font-semibold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Designated Emergency Contact
                      </span>
                      <div className="mt-1.5 text-xs text-ink-primary flex flex-wrap gap-4">
                        <span><strong>Name:</strong> {worker.emergencyContactName || 'On-site Supervisor'}</span>
                        <span><strong>Phone:</strong> {worker.emergencyContactPhone || worker.mobileNumber}</span>
                      </div>
                    </div>
                  )}

                  {/* Consented Identity Verification Section */}
                  {!isFinance && (
                    <div className="p-4 rounded-xl border border-surface-border bg-surface-hover/40 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-ink-primary flex items-center gap-2">
                          <Shield className="w-4 h-4 text-blue-600" />
                          Consented Identity Verification (Masked Storage — Manual Review)
                        </span>
                        {canEditWorker && (
                          <button
                            onClick={() => setShowVerifForm((p) => !p)}
                            className="px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-[#2563EB] text-white"
                          >
                            {showVerifForm ? 'Close' : '+ Submit / Resubmit Verification'}
                          </button>
                        )}
                      </div>

                      {showVerifForm && (
                        <form onSubmit={handleSubmitVerification} className="p-3.5 rounded-lg border border-blue-500/30 bg-surface-card space-y-2.5 text-xs">
                          <p className="text-[11px] text-ink-muted">
                            Notice: Direct UIDAI/PAN government APIs are not connected. Verification requests route to authorized Project Managers for manual inspection with masked last-4 reference & AES-256-GCM encryption at rest.
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <CustomSelect value={verifMethod} onChange={(e) => setVerifMethod(e.target.value as VerificationMethod)} className="rounded-lg border border-surface-border bg-surface-card p-2 text-ink-primary">
                              <option value="OFFLINE_UIDAI_XML_CONSENT">Aadhaar Offline XML (Consent Only)</option>
                              <option value="DRIVING_LICENSE">Driving License (Manual Review)</option>
                              <option value="VOTER_ID">Voter ID (Manual Review)</option>
                              <option value="PASSPORT">Passport (Manual Review)</option>
                              <option value="PAN_TAX_VERIFICATION">PAN Verification (Tax / Payment Purposes Only)</option>
                              <option value="POLICE_CLEARANCE_CERT">Official Background Clearance</option>
                            </CustomSelect>
                            <input required value={verifRef} onChange={(e) => setVerifRef(e.target.value)} placeholder="Reference / Masked Number (last 4 retained)" className="rounded-lg border border-surface-border bg-surface-card p-2 text-ink-primary" />
                          </div>
                          <input value={verifPurpose} onChange={(e) => setVerifPurpose(e.target.value)} placeholder="Purpose explanation (optional)" className="w-full rounded-lg border border-surface-border bg-surface-card p-2 text-ink-primary" />
                          <label className="flex items-start gap-2 text-[11px] text-ink-secondary">
                            <input type="checkbox" checked={verifConsent} onChange={(e) => setVerifConsent(e.target.checked)} className="mt-0.5" />
                            Worker informed consent obtained after explaining why verification data is collected (DPDP compliant).
                          </label>
                          <button type="submit" disabled={loadingAction || !verifConsent} className="px-3.5 py-1.5 rounded-lg bg-[#2563EB] text-white font-bold disabled:opacity-50">
                            Submit for Manual Review
                          </button>
                        </form>
                      )}

                      <div className="space-y-2">
                        {worker.verifications?.length > 0 ? (
                          worker.verifications.map((v) => (
                            <div key={v.id} className="p-3 bg-surface-card rounded-lg border border-surface-border flex flex-wrap items-center justify-between gap-2 text-xs">
                              <div>
                                <span className="font-semibold text-ink-primary">{v.verificationMethod.replace(/_/g, ' ')}</span>
                                <span className="text-ink-muted font-mono ml-2">Ref: {v.verificationReference || 'Masked'}</span>
                                {v.purposeExplanation && <p className="text-[11px] text-ink-muted mt-0.5">{v.purposeExplanation}</p>}
                                {v.reviewNotes && <p className="text-[11px] text-ink-secondary mt-0.5">{v.reviewNotes}</p>}
                              </div>
                              <div className="flex items-center gap-2">
                                <span className={`px-2 py-0.5 text-[11px] font-bold rounded ${
                                  v.verificationStatus === 'VERIFIED' ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300' :
                                  v.verificationStatus === 'REJECTED' || v.verificationStatus === 'EXPIRED' ? 'bg-red-500/15 text-red-600 dark:text-red-300' :
                                  'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                                }`}>
                                  {v.verificationStatus}
                                </span>
                                {isProjectManagerOrAdmin && v.verificationStatus !== 'VERIFIED' && (
                                  <>
                                    <button onClick={() => handleReviewVerification(v.id, 'VERIFIED')} className="px-2 py-1 rounded bg-emerald-600 text-white text-[10px] font-bold">Verify</button>
                                    <button onClick={() => handleReviewVerification(v.id, 'REQUIRES_RESUBMISSION')} className="px-2 py-1 rounded bg-amber-600 text-white text-[10px] font-bold">Resubmit</button>
                                  </>
                                )}
                              </div>
                            </div>
                          ))
                        ) : (
                          <p className="text-xs text-ink-muted">No identity verification submissions recorded.</p>
                        )}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* TAB 2: Documents */}
          {activeTab === 'documents' && !isFinance && !isField && (
            <div className="space-y-4">
              {canEditWorker && (
                <form onSubmit={handleUploadDocument} className="p-4 rounded-xl border border-surface-border bg-surface-hover/50 space-y-3">
                  <h4 className="text-xs font-bold text-ink-primary uppercase tracking-wider">Upload Encrypted Verification Document</h4>
                  <div className="flex flex-wrap items-center gap-2.5 text-xs">
                    <CustomSelect value={uploadDocType} onChange={(e) => setUploadDocType(e.target.value as DocumentType)} className="rounded-lg border border-surface-border bg-surface-card p-2 text-ink-primary">
                      <option value="GOVT_ID_OFFLINE_VERIFY">Government ID Offline Proof</option>
                      <option value="PHOTO_ID">Worker Photograph</option>
                      <option value="SKILL_CERTIFICATE">Skill / Trade Certificate</option>
                      <option value="SAFETY_TRAINING_RECORD">Safety Training Record</option>
                      <option value="MEDICAL_FITNESS">Medical Fitness Certificate</option>
                    </CustomSelect>
                    <input
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg,.webp"
                      onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                      className="text-xs text-ink-secondary file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-blue-600 file:text-white file:font-semibold"
                    />
                    <button type="submit" disabled={uploadingDoc || !uploadFile} className="px-3.5 py-2 rounded-lg bg-[#2563EB] text-white font-bold disabled:opacity-50">
                      {uploadingDoc ? 'Uploading...' : 'Upload to Vault'}
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-2.5">
                {worker.documents?.length > 0 ? (
                  worker.documents.map((doc) => (
                    <div key={doc.id} className="p-4 bg-surface-hover/40 rounded-xl border border-surface-border flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-lg bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-600 dark:text-blue-300 flex-shrink-0">
                          <FileText className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-ink-primary truncate">{doc.originalFilename}</p>
                          <p className="text-[11px] text-ink-muted">
                            {doc.documentType.replace(/_/g, ' ')} — {(doc.fileSize / 1024).toFixed(1)} KB — {new Date(doc.uploadedAt).toLocaleDateString()}
                          </p>
                          {doc.reviewNotes && <p className="text-[11px] text-ink-secondary mt-0.5">Notes: {doc.reviewNotes}</p>}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          onClick={() => handleDownloadDoc(doc.secureStorageReference, doc.originalFilename)}
                          className="px-2.5 py-1 rounded-lg border border-surface-border bg-surface-card text-[11px] font-semibold text-ink-primary hover:bg-surface-hover inline-flex items-center gap-1"
                        >
                          <ExternalLink className="w-3 h-3" />
                          View
                        </button>
                        <span className={`px-2 py-0.5 text-[11px] font-bold rounded-full ${
                          doc.documentStatus === 'VERIFIED' ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300' :
                          doc.documentStatus === 'REJECTED' ? 'bg-red-500/15 text-red-600 dark:text-red-300' :
                          'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                        }`}>
                          {doc.documentStatus}
                        </span>
                        {isProjectManagerOrAdmin && doc.documentStatus === 'PENDING' && (
                          <>
                            <button onClick={() => handleReviewDoc(doc.id, 'VERIFIED')} className="px-2 py-1 rounded bg-emerald-600 text-white text-[10px] font-bold">Verify</button>
                            <button onClick={() => handleReviewDoc(doc.id, 'REJECTED')} className="px-2 py-1 rounded bg-red-600 text-white text-[10px] font-bold">Reject</button>
                          </>
                        )}
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-8 text-ink-muted bg-surface-hover/40 rounded-xl border border-dashed border-surface-border">
                    <FileText className="w-8 h-8 mx-auto mb-2 opacity-50" />
                    <p className="text-xs">No documents uploaded for this worker yet.</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: Certifications */}
          {activeTab === 'certifications' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {worker.certifications?.length > 0 ? (
                worker.certifications.map((cert) => (
                  <div key={cert.id} className="p-4 bg-surface-hover/40 rounded-xl border border-surface-border relative overflow-hidden">
                    {cert.isExpired && (
                      <div className="absolute top-0 right-0 bg-red-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-bl">
                        EXPIRED
                      </div>
                    )}
                    <div className="flex items-start gap-3">
                      <div className="p-2.5 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30">
                        <Award className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="text-xs font-bold text-ink-primary truncate">{cert.certificationType.replace(/_/g, ' ')}</h4>
                        <p className="text-[11px] text-ink-muted mt-0.5">{cert.issuingAuthority}</p>
                        {cert.certificateNumber && <p className="text-[11px] font-mono text-ink-secondary mt-0.5">No: {cert.certificateNumber}</p>}
                        <div className="mt-3 pt-2 border-t border-surface-border flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <span className="text-ink-muted">
                            Expires: {cert.expiryDate ? new Date(cert.expiryDate).toLocaleDateString() : 'Permanent'}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <span className={`px-2 py-0.5 font-bold rounded ${
                              cert.verificationStatus === 'VERIFIED' ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300' :
                              cert.verificationStatus === 'REJECTED' || cert.verificationStatus === 'EXPIRED' ? 'bg-red-500/15 text-red-600 dark:text-red-300' :
                              'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                            }`}>
                              {cert.verificationStatus}
                            </span>
                            {isProjectManagerOrAdmin && cert.verificationStatus === 'PENDING' && (
                              <button onClick={() => handleVerifyCert(cert.id, 'VERIFIED')} className="px-2 py-0.5 rounded bg-emerald-600 text-white font-bold">
                                Verify
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="col-span-2 text-center py-8 text-ink-muted bg-surface-hover/40 rounded-xl border border-dashed border-surface-border">
                  <Award className="w-8 h-8 mx-auto mb-2 opacity-50" />
                  <p className="text-xs">No certifications registered.</p>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: Scannable QR Badge */}
          {activeTab === 'badge' && !isFinance && (
            <div className="flex flex-col items-center justify-center py-4 gap-4">
              {worker.qrBadge && worker.qrBadge.isValid ? (
                <div className="w-full max-w-sm bg-[#0F172A] text-white p-6 rounded-xl shadow-lg border border-blue-400/30 text-center">
                  <div className="text-xs font-medium text-blue-200 mb-4">
                    InfraPulse WorkerTrust Credential
                  </div>
                  <div className="flex flex-col items-center">
                    <WorkerPhotoAvatar workerId={worker.id} fullName={worker.fullName} photoReference={worker.photoReference} sizeClass="w-16 h-16 text-xl mb-3" />
                    <h3 className="text-lg font-bold text-white">{worker.fullName}</h3>
                    <p className="text-xs text-blue-200 font-mono">{worker.workerCode}</p>
                    <span className="mt-1.5 px-2.5 py-0.5 bg-blue-500/25 text-blue-100 border border-blue-400/30 text-[11px] font-semibold rounded-md">
                      {worker.jobRole.replace(/_/g, ' ')}
                    </span>
                  </div>

                  <div className="mt-5 p-3 bg-white rounded-xl inline-block shadow-md">
                    <WorkerQrSvg value={worker.qrBadge.opaqueToken} workerCode={worker.workerCode} size={156} showDownload />
                  </div>

                  <p className="mt-3 text-[10px] font-mono text-blue-200/80 break-all">
                    Opaque Ref Only (Zero PII): {worker.qrBadge.opaqueToken}
                  </p>
                  <div className="mt-3 pt-3 border-t border-white/15 text-xs text-blue-100/85 space-y-1">
                    <p><strong>Contractor:</strong> {worker.vendorName}</p>
                    {worker.activeProjectName && <p><strong>Project:</strong> {worker.activeProjectName}</p>}
                    <p className="text-[10px] text-blue-200/70 font-mono">
                      Expires: {new Date(worker.qrBadge.expiresAt).toLocaleDateString()}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="text-center py-8 text-ink-muted max-w-md">
                  <Shield className="w-12 h-12 mx-auto text-ink-muted mb-3 opacity-60" />
                  <h4 className="text-sm font-bold text-ink-primary">QR Badge Inactive / Revoked</h4>
                  <p className="text-xs mt-1">
                    Active QR badges are issued only after Manager Approval and zero active suspensions.
                  </p>
                </div>
              )}

              {isProjectManagerOrAdmin && (worker.currentStatus === 'APPROVED' || worker.currentStatus === 'ASSIGNED' || worker.currentStatus === 'ACTIVE_ON_SITE') && (
                <div className="flex flex-wrap items-center gap-2">
                  {worker.qrBadge?.isValid && (
                    <button onClick={handleRevokeQr} disabled={loadingAction} className="px-3.5 py-2 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-red-600 dark:text-red-300 border border-red-500/30 text-xs font-bold">
                      Revoke QR Credential
                    </button>
                  )}
                  <button onClick={handleRegenerateQr} disabled={loadingAction} className="px-3.5 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold inline-flex items-center gap-1.5">
                    <RefreshCw className="w-3.5 h-3.5" />
                    Regenerate / Rotate QR
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB 5: Audit, Approvals, Site Access & Incidents */}
          {activeTab === 'history' && (
            <div className="space-y-5">
              {!isFinance && worker.approvals && worker.approvals.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold text-ink-muted uppercase tracking-wider mb-2">Manager Approval & Review Decisions</h4>
                  <div className="space-y-2">
                    {worker.approvals.map((ap) => (
                      <div key={ap.id} className="p-3 bg-surface-hover/40 rounded-xl border border-surface-border text-xs flex justify-between gap-3">
                        <div>
                          <span className="font-bold text-ink-primary">{ap.decision.replace(/_/g, ' ')}</span>
                          <span className="text-ink-muted ml-2">by {ap.reviewerName}</span>
                          <p className="text-ink-secondary mt-1">{ap.reason}</p>
                        </div>
                        <span className="text-[11px] font-mono text-ink-muted flex-shrink-0">{new Date(ap.decidedAt).toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <h4 className="text-xs font-bold text-ink-muted uppercase tracking-wider mb-2">Gate Access & Attendance Logs</h4>
                <div className="space-y-2">
                  {worker.recentSiteAccess?.length > 0 ? (
                    worker.recentSiteAccess.map((sa) => (
                      <div key={sa.id} className="p-3 bg-surface-hover/40 rounded-xl border border-surface-border text-xs flex items-center justify-between gap-3">
                        <div>
                          <span className="font-bold text-ink-primary">{sa.projectName || 'Project Site'}</span>
                          <span className="text-ink-muted ml-2">Zone: {sa.workZoneName || 'General'}</span>
                          <p className="text-ink-secondary mt-0.5">
                            In: {new Date(sa.entryTime).toLocaleString()} {sa.exitTime && `— Out: ${new Date(sa.exitTime).toLocaleString()}`}
                          </p>
                          {sa.gpsLatitude != null && sa.gpsLongitude != null && (
                            <p className="text-[10px] font-mono text-blue-600 dark:text-blue-400 mt-0.5">
                              GPS: {sa.gpsLatitude.toFixed(5)}, {sa.gpsLongitude.toFixed(5)} ({sa.locationSource || 'DEVICE_REPORTED'})
                            </p>
                          )}
                        </div>
                        <span className={`px-2 py-0.5 font-bold rounded text-[11px] ${
                          sa.accessStatus === 'ALLOW_ENTRY' ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300' : 'bg-red-500/15 text-red-600 dark:text-red-300'
                        }`}>
                          {sa.accessStatus}
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-ink-muted">No recorded site gate entries.</p>
                  )}
                </div>
              </div>

              {!isFinance && (
                <div>
                  <h4 className="text-xs font-semibold text-ink-muted mb-2">Safety Incidents &amp; Suspensions</h4>
                  <div className="space-y-2">
                    {worker.incidents?.length > 0 ? (
                      worker.incidents.map((inc) => (
                        <div key={inc.id} className="p-3 bg-red-500/10 rounded-xl border border-red-500/30 text-xs flex items-start justify-between gap-3">
                          <div>
                            <span className="font-bold text-red-600 dark:text-red-300 font-mono">{inc.incidentReference}</span>
                            <span className="ml-2 font-semibold text-ink-primary">{inc.incidentType.replace(/_/g, ' ')}</span>
                            <p className="text-ink-secondary mt-1">{inc.description}</p>
                            {inc.resolution && <p className="text-emerald-600 dark:text-emerald-300 mt-1">Resolution: {inc.resolution}</p>}
                          </div>
                          <span className="px-2 py-0.5 bg-red-500/20 text-red-600 dark:text-red-300 font-bold rounded text-[10px]">
                            {inc.severity}
                          </span>
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-ink-muted">Zero safety violations or incidents recorded.</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-surface-hover/50 border-t border-surface-border flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-ink-muted">
            Registered: {new Date(worker.createdAt).toLocaleDateString()}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isProjectManagerOrAdmin &&
              (worker.currentStatus === 'PENDING_REVIEW' || worker.currentStatus === 'UNDER_VERIFICATION' || worker.currentStatus === 'REQUIRES_CORRECTION') && (
                <button
                  onClick={() => setShowApprovalModal(true)}
                  className="px-4 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold rounded-lg shadow-sm flex items-center gap-1.5"
                >
                  <UserCheck className="w-4 h-4" />
                  Review &amp; Decide
                </button>
              )}

            {isProjectManagerOrAdmin && worker.currentStatus !== 'SUSPENDED' && (
              <button
                onClick={() => setShowSuspendModal(true)}
                className="px-3.5 py-2 bg-red-500/15 hover:bg-red-500/25 text-red-600 dark:text-red-300 border border-red-500/30 text-xs font-bold rounded-lg flex items-center gap-1.5"
              >
                <Ban className="w-4 h-4" />
                Suspend Access
              </button>
            )}

            {isProjectManagerOrAdmin && worker.currentStatus === 'SUSPENDED' && (
              <button
                onClick={() => setShowReactivateModal(true)}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg shadow-sm flex items-center gap-1.5"
              >
                <RotateCcw className="w-4 h-4" />
                Reactivate Worker
              </button>
            )}

            <button
              onClick={onClose}
              className="px-4 py-2 bg-surface-card hover:bg-surface-hover text-ink-primary border border-surface-border text-xs font-semibold rounded-lg"
            >
              Close
            </button>
          </div>
        </div>

        {/* Sub-modals */}
        {showApprovalModal && (
          <div className="fixed inset-0 z-60 bg-black/60 flex items-center justify-center p-4">
            <div className="bg-surface-card text-ink-primary rounded-xl shadow-xl max-w-md w-full p-6 border border-surface-border">
              <h3 className="text-base font-bold mb-1">Worker Review &amp; Approval Decision</h3>
              <p className="text-xs text-ink-muted mb-4">Mandatory documented justification required by audit policy.</p>
              <form onSubmit={handleApprovalSubmit} className="space-y-4">
                <CustomSelect
                  value={approvalDecision}
                  onChange={(e) => setApprovalDecision(e.target.value as ApprovalDecision)}
                  className="w-full text-xs rounded-lg border border-surface-border bg-surface-card text-ink-primary p-2.5"
                >
                  <option value="APPROVED">APPROVE — Clear for site assignment &amp; QR badge</option>
                  <option value="CORRECTION_REQUESTED">REQUEST ADDITIONAL INFO — Return to vendor</option>
                  <option value="REJECTED">REJECT — Deny site clearance</option>
                </CustomSelect>
                <textarea
                  required
                  rows={3}
                  value={approvalReason}
                  onChange={(e) => setApprovalReason(e.target.value)}
                  placeholder="Document identity checks, certifications reviewed, or rejection rationale..."
                  className="w-full text-xs rounded-lg border border-surface-border bg-surface-card text-ink-primary p-2.5"
                />
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setShowApprovalModal(false)} className="px-3 py-1.5 text-xs text-ink-secondary">Cancel</button>
                  <button type="submit" disabled={loadingAction} className="px-4 py-1.5 bg-[#2563EB] text-white text-xs font-bold rounded-lg">
                    {loadingAction ? 'Recording...' : 'Submit Decision'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {showSuspendModal && (
          <div className="fixed inset-0 z-60 bg-black/60 flex items-center justify-center p-4">
            <div className="bg-surface-card text-ink-primary rounded-xl shadow-xl max-w-md w-full p-6 border border-surface-border">
              <h3 className="text-base font-bold text-red-600 dark:text-red-400 mb-1">Suspend Worker Access</h3>
              <p className="text-xs text-ink-muted mb-4">Immediately blocks site entry and revokes active QR credentials.</p>
              <form onSubmit={handleSuspendSubmit} className="space-y-4">
                <textarea
                  required
                  rows={3}
                  value={suspendReason}
                  onChange={(e) => setSuspendReason(e.target.value)}
                  placeholder="Document evidence-based reason for suspension..."
                  className="w-full text-xs rounded-lg border border-surface-border bg-surface-card text-ink-primary p-2.5"
                />
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setShowSuspendModal(false)} className="px-3 py-1.5 text-xs text-ink-secondary">Cancel</button>
                  <button type="submit" disabled={loadingAction} className="px-4 py-1.5 bg-red-600 text-white text-xs font-bold rounded-lg">
                    Confirm Suspension
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {showReactivateModal && (
          <div className="fixed inset-0 z-60 bg-black/60 flex items-center justify-center p-4">
            <div className="bg-surface-card text-ink-primary rounded-xl shadow-xl max-w-md w-full p-6 border border-surface-border">
              <h3 className="text-base font-bold text-emerald-600 dark:text-emerald-400 mb-1">Reactivate Worker</h3>
              <p className="text-xs text-ink-muted mb-4">Lifts suspension after authorized review and restores QR credential.</p>
              <form onSubmit={handleReactivateSubmit} className="space-y-4">
                <textarea
                  required
                  rows={3}
                  value={reactivateNotes}
                  onChange={(e) => setReactivateNotes(e.target.value)}
                  placeholder="Document safety retraining, verification clearance, or appeal resolution..."
                  className="w-full text-xs rounded-lg border border-surface-border bg-surface-card text-ink-primary p-2.5"
                />
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setShowReactivateModal(false)} className="px-3 py-1.5 text-xs text-ink-secondary">Cancel</button>
                  <button type="submit" disabled={loadingAction} className="px-4 py-1.5 bg-emerald-600 text-white text-xs font-bold rounded-lg">
                    Confirm Reactivation
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
