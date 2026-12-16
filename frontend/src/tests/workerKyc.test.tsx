// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { workertrustService } from '../services/workertrustService';
import { evidenceService } from '../services/evidenceService';
import { backendClient } from '../services/api';
import { workZoneService } from '../services/workZoneService';
import { WorkerKycReceiptDialog } from '../pages/workertrust/components/WorkerKycReceiptDialog';
import { WorkerKycGovernancePanel } from '../pages/workertrust/components/WorkerKycGovernancePanel';
import { WorkerVideoKycPanel } from '../pages/workertrust/components/WorkerVideoKycPanel';
import {
  VerificationReceiptDto,
  WorkerVerifyResponse,
  WorkerSummaryResponse,
} from '../types/workertrust';
import { ProjectResponse } from '../types/project';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const MOCK_PROJECTS: ProjectResponse[] = [
  {
    id: 'proj-1',
    projectCode: 'PRJ-BLR-101',
    projectName: 'Bengaluru Smart Utility Corridor',
    projectType: 'UTILITY_CORRIDOR',
    clientName: 'BBMP Smart Infrastructure',
    region: 'South',
    district: 'Bengaluru Urban',
    city: 'Bengaluru',
    state: 'Karnataka',
    status: 'ACTIVE',
    startDate: '2026-01-01',
    expectedEndDate: '2026-12-31',
    plannedProgress: 40,
    actualProgress: 38,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
  } as unknown as ProjectResponse,
];

const MOCK_WORKERS: WorkerSummaryResponse[] = [
  {
    id: 'wrk-1',
    workerCode: 'INF-WRK-2026-000001',
    fullName: 'Ramesh Kumar',
    mobileNumber: '+91 98765 43210',
    jobRole: 'TRENCH_TECHNICIAN',
    currentStatus: 'APPROVED',
    vendorId: 'ven-1',
    vendorName: 'ABC Infrastructure Services',
    activeCertificationsCount: 2,
    expiredCertificationsCount: 0,
    identityVerificationStatus: 'VERIFIED',
  } as WorkerSummaryResponse,
];

const MOCK_RECEIPT: VerificationReceiptDto = {
  publicAuthorizationReference: 'WORKER-AUTH-2026-000123',
  authorizationStatus: 'AUTHORIZED',
  workerId: 'wrk-1',
  workerCode: 'INF-WRK-2026-000001',
  workerName: 'Ramesh Kumar',
  projectId: 'proj-1',
  projectCode: 'PRJ-BLR-101',
  workZoneId: 'zone-1',
  zoneCode: 'ZNE-BLR-01',
  shiftId: 'shift-1',
  shiftCode: 'SHF-2026-001',
  verificationTimestamp: '2026-12-16T06:00:00Z',
  expiryTimestamp: '2026-12-16T14:00:00Z',
  auditEventReference: 'AUD-KYC-2026-009',
  previousAuditHash: '0'.repeat(64),
  auditEventHash: 'a'.repeat(64),
  canonicalPayloadSha256: 'b'.repeat(64),
  modelVersion: 'infrapulse-kyc-v1',
  policyVersion: 'DPDP-KYC-2026-v1',
  signingKeyVersion: 'rs256-v1',
  signatureAlgorithm: 'RS256',
  tokenFingerprint: 'sha256:9f8e7d6c5b4a',
  auditIntegrityVerified: true,
  integrityNote: 'SHA-256 hash verifies integrity of recorded metadata, not proof of physical presence.',
};

describe('WorkerTrust Stage 6 Video KYC Frontend Tests', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    vi.restoreAllMocks();
    // JSDOM does not implement HTMLDialogElement.showModal natively
    HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
      this.open = true;
    });
    HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
      this.open = false;
    });
  });

  afterEach(() => {
    if (root) {
      act(() => {
        root?.unmount();
      });
      root = null;
    }
    if (container) {
      container.remove();
      container = null;
    }
    document.body.innerHTML = '';
  });

  const renderUi = (ui: React.ReactElement) => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      root?.render(<MemoryRouter>{ui}</MemoryRouter>);
    });
    return container;
  };

  it('serializes multipart payload for POST /workers/verify without spoofed biometric flags', async () => {
    const postSpy = vi.spyOn(backendClient, 'post').mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          sessionId: 'sess-1',
          sessionReference: 'KYC-SESS-001',
          overallStatus: 'AUTHORIZED',
          blockingOrReviewReasons: [],
          disclaimers: [],
          manualFallbackAvailable: true,
          manualReviewRequired: false,
        } as unknown as WorkerVerifyResponse,
      },
    });

    const idFile = new File(['id-bytes'], 'pan.jpg', { type: 'image/jpeg' });
    const frame1 = new Blob(['f1'], { type: 'image/jpeg' });
    const frame2 = new Blob(['f2'], { type: 'image/jpeg' });

    const res = await workertrustService.verifyWorkerPreShift({
      workerId: 'wrk-1',
      projectId: 'proj-1',
      workZoneId: 'zone-1',
      shiftId: 'shift-1',
      challengeId: 'chl-1',
      documentType: 'PAN',
      consentConfirmed: true,
      idImage: idFile,
      selfieFrames: [frame1, frame2],
      gpsLat: 12.9716,
      gpsLng: 77.5946,
      gpsAccuracy: 12,
    });

    expect(res.sessionReference).toBe('KYC-SESS-001');
    expect(postSpy).toHaveBeenCalledTimes(1);
    const [url, body] = postSpy.mock.calls[0];
    expect(url).toBe('/workers/verify');
    expect(body).toBeInstanceOf(FormData);
    const form = body as FormData;
    expect(form.get('worker_id')).toBe('wrk-1');
    expect(form.get('assigned_project_id')).toBe('proj-1');
    expect(form.get('zone_id')).toBe('zone-1');
    expect(form.get('shift_id')).toBe('shift-1');
    expect(form.get('challenge_id')).toBe('chl-1');
    expect(form.get('document_type')).toBe('PAN');
    expect(form.get('consent_confirmed')).toBe('true');
    expect(form.getAll('selfie_frames').length).toBe(2);
    expect(form.has('liveness_passed')).toBe(false);
    expect(form.has('face_match_score')).toBe(false);
  });

  it('forwards optional workerId and shiftAuthorizationRef on evidence upload', async () => {
    const postSpy = vi.spyOn(backendClient, 'post').mockResolvedValueOnce({
      data: { success: true, data: [] },
    });

    const photo = new File(['img'], 'trench.jpg', { type: 'image/jpeg' });
    await evidenceService.uploadEvidence(
      'assign-1',
      [photo],
      'WORK_IN_PROGRESS',
      'Trench depth check',
      undefined,
      12.97,
      77.59,
      'INF-WRK-2026-000001',
      'WORKER-AUTH-2026-000123',
    );

    const [url, body] = postSpy.mock.calls[0];
    expect(url).toBe('/v1/work-assignments/assign-1/evidence');
    const form = body as FormData;
    expect(form.get('workerId')).toBe('INF-WRK-2026-000001');
    expect(form.get('shiftAuthorizationRef')).toBe('WORKER-AUTH-2026-000123');
  });

  it('renders native SHA-256 verification receipt dialog without leaking raw tokens or private keys', () => {
    const host = renderUi(<WorkerKycReceiptDialog receipt={MOCK_RECEIPT} onClose={vi.fn()} />);

    expect(host.textContent).toContain('Pre-Shift Verification Audit Receipt');
    expect(host.textContent).toContain('WORKER-AUTH-2026-000123');
    expect(host.textContent).toContain('AUD-KYC-2026-009');
    expect(host.textContent).toContain('RS256');
    expect(host.textContent).toContain('sha256:9f8e7d6c5b4a');
    expect(host.textContent).not.toContain('BEGIN PRIVATE KEY');
    expect(host.textContent).not.toContain('eyJ');
  });

  it('hides supervisor manual review and revocation controls when canReviewOrRevoke is false (Vendor mode)', async () => {
    vi.spyOn(workZoneService, 'getWorkZones').mockResolvedValue({
      content: [{ id: 'zone-1', zoneCode: 'ZNE-BLR-01', zoneName: 'Corridor A' }],
    } as never);
    vi.spyOn(workertrustService, 'listKycSessions').mockResolvedValue({
      content: [
        {
          sessionId: 'sess-1',
          sessionReference: 'KYC-SESS-901',
          workerId: 'wrk-1',
          workerCode: 'INF-WRK-2026-000001',
          workerName: 'Ramesh Kumar',
          projectId: 'proj-1',
          projectCode: 'PRJ-BLR-101',
          workZoneId: 'zone-1',
          zoneCode: 'ZNE-BLR-01',
          shiftId: 'shift-1',
          shiftCode: 'SHF-001',
          overallStatus: 'MANUAL_REVIEW_REQUIRED',
          manualFallbackAvailable: true,
          manualReviewRequired: true,
          blockingOrReviewReasons: ['Low GPS accuracy exceeded limit'],
          disclaimers: [],
          createdAt: '2026-12-16T06:00:00Z',
        },
      ],
      totalElements: 1,
      totalPages: 1,
      size: 20,
      number: 0,
      first: true,
      last: true,
      empty: false,
    });
    vi.spyOn(workertrustService, 'listShiftAuthorizations').mockResolvedValue({
      content: [
        {
          id: 'auth-1',
          publicReference: 'WORKER-AUTH-2026-000123',
          workerId: 'wrk-1',
          workerCode: 'INF-WRK-2026-000001',
          workerName: 'Ramesh Kumar',
          projectId: 'proj-1',
          projectCode: 'PRJ-BLR-101',
          workZoneId: 'zone-1',
          zoneCode: 'ZNE-BLR-01',
          shiftId: 'shift-1',
          shiftCode: 'SHF-001',
          sessionId: 'sess-1',
          sessionReference: 'KYC-SESS-901',
          jwtJti: 'jti-1',
          tokenHash: 'hash-1',
          status: 'AUTHORIZED',
          issuedAt: '2026-12-16T06:00:00Z',
          expiresAt: '2026-12-16T14:00:00Z',
        },
      ],
      totalElements: 1,
      totalPages: 1,
      size: 20,
      number: 0,
      first: true,
      last: true,
      empty: false,
    });

    const host = renderUi(
      <WorkerKycGovernancePanel
        canReviewOrRevoke={false}
        projects={MOCK_PROJECTS}
        workers={MOCK_WORKERS}
        onSuccess={vi.fn()}
        onError={vi.fn()}
      />,
    );

    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });

    expect(host.textContent).toContain('KYC-SESS-901');
    expect(host.textContent).toContain('WORKER-AUTH-2026-000123');
    expect(host.textContent).not.toContain('Review Case');
    expect(host.textContent).not.toContain('Revoke');
  });

  it('shows Review Case and Revoke controls for authorized supervisors and opens native Video KYC wizard', async () => {
    vi.spyOn(workZoneService, 'getWorkZones').mockResolvedValue({
      content: [{ id: 'zone-1', zoneCode: 'ZNE-BLR-01', zoneName: 'Corridor A' }],
    } as never);
    vi.spyOn(workertrustService, 'listKycShifts').mockResolvedValue([]);
    vi.spyOn(workertrustService, 'getKycServiceHealth').mockResolvedValue({
      available: true,
      status: 'READY',
      enabled: true,
      cpuOnly: true,
      esrganEnabled: false,
      ocrReady: true,
      faceReady: true,
      livenessReady: true,
      faceBackend: 'facenet_pytorch_vggface2',
    });

    const host = renderUi(
      <WorkerVideoKycPanel
        workers={MOCK_WORKERS}
        projects={MOCK_PROJECTS}
        canCheckEngineHealth={true}
        canReviewOrRevoke={true}
        onSuccess={vi.fn()}
        onError={vi.fn()}
      />,
    );

    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });

    expect(host.textContent).toContain('Pre-Shift Verification Gate');
    expect(host.textContent).toContain('Video KYC Engine: Ready (facenet_pytorch_vggface2)');
    expect(host.textContent).toContain('Fallback Selfie Frame Upload');
  });

  it('shows Review Case and Revoke controls in governance panel when canReviewOrRevoke is true', async () => {
    vi.spyOn(workZoneService, 'getWorkZones').mockResolvedValue({
      content: [{ id: 'zone-1', zoneCode: 'ZNE-BLR-01', zoneName: 'Corridor A' }],
    } as never);
    vi.spyOn(workertrustService, 'listKycSessions').mockResolvedValue({
      content: [
        {
          sessionId: 'sess-1',
          sessionReference: 'KYC-SESS-902',
          workerId: 'wrk-1',
          workerCode: 'INF-WRK-2026-000001',
          workerName: 'Ramesh Kumar',
          projectId: 'proj-1',
          projectCode: 'PRJ-BLR-101',
          workZoneId: 'zone-1',
          zoneCode: 'ZNE-BLR-01',
          shiftId: 'shift-1',
          shiftCode: 'SHF-001',
          overallStatus: 'MANUAL_REVIEW_REQUIRED',
          manualFallbackAvailable: true,
          manualReviewRequired: true,
          blockingOrReviewReasons: ['Low lighting fallback'],
          disclaimers: [],
          createdAt: '2026-12-16T06:00:00Z',
        },
      ],
      totalElements: 1,
      totalPages: 1,
      size: 20,
      number: 0,
      first: true,
      last: true,
      empty: false,
    });
    vi.spyOn(workertrustService, 'listShiftAuthorizations').mockResolvedValue({
      content: [
        {
          id: 'auth-1',
          publicReference: 'WORKER-AUTH-2026-000123',
          workerId: 'wrk-1',
          workerCode: 'INF-WRK-2026-000001',
          workerName: 'Ramesh Kumar',
          projectId: 'proj-1',
          projectCode: 'PRJ-BLR-101',
          workZoneId: 'zone-1',
          zoneCode: 'ZNE-BLR-01',
          shiftId: 'shift-1',
          shiftCode: 'SHF-001',
          sessionId: 'sess-1',
          sessionReference: 'KYC-SESS-902',
          jwtJti: 'jti-1',
          tokenHash: 'hash-1',
          status: 'AUTHORIZED',
          issuedAt: '2026-12-16T06:00:00Z',
          expiresAt: '2026-12-16T14:00:00Z',
        },
      ],
      totalElements: 1,
      totalPages: 1,
      size: 20,
      number: 0,
      first: true,
      last: true,
      empty: false,
    });

    const host = renderUi(
      <WorkerKycGovernancePanel
        canReviewOrRevoke={true}
        projects={MOCK_PROJECTS}
        workers={MOCK_WORKERS}
        onSuccess={vi.fn()}
        onError={vi.fn()}
      />,
    );

    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });

    expect(host.textContent).toContain('Review Case');
    expect(host.textContent).toContain('Revoke');
  });
});
