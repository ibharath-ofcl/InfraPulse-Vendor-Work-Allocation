import React, { useEffect, useId, useRef, useState } from 'react';
import { Check, Copy, FileCheck2, Printer, ShieldCheck, X } from 'lucide-react';
import { VerificationReceiptDto } from '../../../types/workertrust';

interface WorkerKycReceiptDialogProps {
  receipt: VerificationReceiptDto | null;
  onClose: () => void;
}

export const WorkerKycReceiptDialog: React.FC<WorkerKycReceiptDialogProps> = ({
  receipt,
  onClose,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [copiedRef, setCopiedRef] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (receipt) {
      if (!dialog.open && typeof dialog.showModal === 'function') {
        dialog.showModal();
      }
    } else if (dialog.open && typeof dialog.close === 'function') {
      dialog.close();
    }
  }, [receipt]);

  const handleCopyRef = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedRef(true);
      setTimeout(() => setCopiedRef(false), 1800);
    } catch {
      // Clipboard fallback not critical
    }
  };

  const handleBackdropClick = (e: React.MouseEvent<HTMLDialogElement>) => {
    if (e.target === dialogRef.current) {
      onClose();
    }
  };

  if (!receipt) {
    return (
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        className="infrapulse-native-dialog hidden"
      />
    );
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={handleBackdropClick}
      className="infrapulse-native-dialog m-auto w-full max-w-2xl rounded-[24px] bg-surface-card text-ink-primary border border-surface-border shadow-modal p-0 overflow-hidden"
    >
      <div className="px-6 py-4 bg-surface-hover/60 border-b border-surface-border flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-blue-500/15 text-blue-600 dark:text-blue-300 border border-blue-500/30 shrink-0">
            <FileCheck2 className="w-5 h-5" />
          </div>
          <div>
            <h2 id={titleId} className="text-base font-bold text-ink-primary">
              Pre-Shift Verification Audit Receipt
            </h2>
            <p className="text-xs text-ink-secondary mt-0.5">
              Append-only SHA-256 verification record without biometric payloads or full government identifiers
            </p>
          </div>
        </div>
        <button
          type="button"
          autoFocus
          onClick={onClose}
          aria-label="Close verification receipt"
          className="p-2 rounded-xl text-ink-muted hover:text-ink-primary hover:bg-surface-hover border border-transparent hover:border-surface-border transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto custom-scrollbar text-xs">
        {/* Authorization Reference Banner */}
        <div className="p-4 rounded-2xl bg-surface-hover/50 border border-surface-border flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-semibold text-ink-muted block">
              Shift Authorization Reference
            </span>
            <span className="text-base font-mono font-bold text-ink-primary tracking-tight">
              {receipt.publicAuthorizationReference}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`px-3 py-1 rounded-full font-bold text-[11px] border ${
                receipt.authorizationStatus === 'AUTHORIZED' || receipt.authorizationStatus === 'VERIFIED'
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                  : receipt.authorizationStatus === 'REVOKED' || receipt.authorizationStatus === 'FAILED'
                    ? 'bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30'
                    : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
              }`}
            >
              {receipt.authorizationStatus.replace(/_/g, ' ')}
            </span>
            <button
              type="button"
              onClick={() => handleCopyRef(receipt.publicAuthorizationReference)}
              className="px-3 py-1.5 rounded-xl bg-surface-card border border-surface-border hover:bg-surface-hover text-ink-primary font-semibold inline-flex items-center gap-1.5"
            >
              {copiedRef ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedRef ? 'Copied' : 'Copy Ref'}
            </button>
          </div>
        </div>

        {/* Assignment & Timing Metadata */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-3.5 rounded-xl bg-surface-hover/40 border border-surface-border space-y-1">
            <span className="text-[11px] text-ink-muted block">Worker Scope</span>
            <p className="font-bold text-ink-primary">{receipt.workerName}</p>
            <p className="font-mono text-ink-secondary">{receipt.workerCode}</p>
          </div>
          <div className="p-3.5 rounded-xl bg-surface-hover/40 border border-surface-border space-y-1">
            <span className="text-[11px] text-ink-muted block">Project, Zone &amp; Shift</span>
            <p className="font-bold text-ink-primary">
              {receipt.projectCode} / {receipt.zoneCode}
            </p>
            <p className="font-mono text-ink-secondary">Shift: {receipt.shiftCode}</p>
          </div>
          <div className="p-3.5 rounded-xl bg-surface-hover/40 border border-surface-border space-y-1">
            <span className="text-[11px] text-ink-muted block">Verified At</span>
            <p className="font-mono font-semibold text-ink-primary">
              {new Date(receipt.verificationTimestamp).toLocaleString()}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-surface-hover/40 border border-surface-border space-y-1">
            <span className="text-[11px] text-ink-muted block">Authorization Expires At</span>
            <p className="font-mono font-semibold text-ink-primary">
              {receipt.expiryTimestamp ? new Date(receipt.expiryTimestamp).toLocaleString() : 'Pending supervisor issuance'}
            </p>
          </div>
        </div>

        {/* Cryptographic Hash Chain & Signature Summary */}
        <div className="p-4 rounded-2xl bg-surface-hover/40 border border-surface-border space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold text-ink-primary flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              SHA-256 Ledger &amp; Signature Metadata
            </h3>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                receipt.auditIntegrityVerified
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
              }`}
            >
              {receipt.auditIntegrityVerified ? 'Hash Chain Verified' : 'Integrity Pending'}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2 font-mono text-[11px] text-ink-secondary break-all">
            {receipt.auditEventReference && (
              <div>
                <span className="text-ink-muted">Audit Reference: </span>
                <span className="text-ink-primary">{receipt.auditEventReference}</span>
              </div>
            )}
            {receipt.auditEventHash && (
              <div>
                <span className="text-ink-muted">Event SHA-256: </span>
                <span className="text-ink-primary">{receipt.auditEventHash}</span>
              </div>
            )}
            {receipt.previousAuditHash && (
              <div>
                <span className="text-ink-muted">Previous Hash: </span>
                <span className="text-ink-primary">{receipt.previousAuditHash}</span>
              </div>
            )}
            {receipt.canonicalPayloadSha256 && (
              <div>
                <span className="text-ink-muted">Canonical Payload SHA-256: </span>
                <span className="text-ink-primary">{receipt.canonicalPayloadSha256}</span>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              <div>
                <span className="text-ink-muted">Key / Algorithm: </span>
                <span className="text-ink-primary">
                  {receipt.signingKeyVersion || 'N/A'} ({receipt.signatureAlgorithm || 'RS256'})
                </span>
              </div>
              <div>
                <span className="text-ink-muted">Token Fingerprint: </span>
                <span className="text-ink-primary">{receipt.tokenFingerprint || 'None issued'}</span>
              </div>
              <div>
                <span className="text-ink-muted">Model Version: </span>
                <span className="text-ink-primary">{receipt.modelVersion || 'N/A'}</span>
              </div>
              <div>
                <span className="text-ink-muted">Policy Version: </span>
                <span className="text-ink-primary">{receipt.policyVersion || 'N/A'}</span>
              </div>
            </div>
          </div>

          {receipt.integrityNote && (
            <p className="text-[11px] text-ink-secondary pt-2 border-t border-surface-border leading-relaxed">
              {receipt.integrityNote}
            </p>
          )}
        </div>
      </div>

      <div className="px-6 py-3.5 bg-surface-hover/40 border-t border-surface-border flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => window.print()}
          className="px-4 py-2 rounded-xl bg-surface-card border border-surface-border hover:bg-surface-hover text-ink-primary font-semibold text-xs inline-flex items-center gap-1.5"
        >
          <Printer className="w-3.5 h-3.5" />
          Print Receipt
        </button>
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-xs"
        >
          Done
        </button>
      </div>
    </dialog>
  );
};
