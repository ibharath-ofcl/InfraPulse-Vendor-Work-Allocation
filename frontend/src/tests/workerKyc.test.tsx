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

  it('grants camera stream via getUserMedia and stops all MediaStream tracks on Stop and unmount', async () => {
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
    });

    const stopTrackSpy = vi.fn();
    const getUserMediaSpy = vi.fn().mockResolvedValue({
      getTracks: () => [{ stop: stopTrackSpy }],
    });
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: getUserMediaSpy },
    });
    HTMLMediaElement.prototype.play = vi.fn().mockResolvedValue(undefined);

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

    const startBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Start Camera'),
    ) as HTMLButtonElement;
    expect(startBtn).toBeDefined();

    await act(async () => {
      startBtn.click();
      await Promise.resolve();
    });

    expect(getUserMediaSpy).toHaveBeenCalledTimes(1);
    const stopBtn = Array.from(host.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Stop',
    ) as HTMLButtonElement;
    expect(stopBtn).toBeDefined();

    await act(async () => {
      stopBtn.click();
    });
    expect(stopTrackSpy).toHaveBeenCalledTimes(1);

    // Start again and verify unmount revokes the active webcam stream
    const restartBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Start Camera'),
    ) as HTMLButtonElement;
    await act(async () => {
      restartBtn.click();
      await Promise.resolve();
    });

    act(() => {
      root?.unmount();
    });
    root = null;
    expect(stopTrackSpy).toHaveBeenCalledTimes(2);
  });

  it('shows non-blocking fallback notice when camera permission is denied or API is unavailable', async () => {
    vi.spyOn(workZoneService, 'getWorkZones').mockResolvedValue({
      content: [{ id: 'zone-1', zoneCode: 'ZNE-BLR-01', zoneName: 'Corridor A' }],
    } as never);
    vi.spyOn(workertrustService, 'listKycShifts').mockResolvedValue([]);

    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockRejectedValue(new DOMException('Permission denied', 'NotAllowedError')),
      },
    });

    const host = renderUi(
      <WorkerVideoKycPanel
        workers={MOCK_WORKERS}
        projects={MOCK_PROJECTS}
        canCheckEngineHealth={false}
        canReviewOrRevoke={false}
        onSuccess={vi.fn()}
        onError={vi.fn()}
      />,
    );

    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });

    const startBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Start Camera'),
    ) as HTMLButtonElement;

    await act(async () => {
      startBtn.click();
      await Promise.resolve();
    });

    expect(host.textContent).toContain('Fallback Selfie Frame Upload');
    expect(host.querySelector('p.text-amber-700')?.textContent?.toLowerCase()).toContain('camera');

    // Clean unmount & verify unavailable mediaDevices fallback
    act(() => {
      root?.unmount();
    });
    root = null;
    container?.remove();
    container = null;

    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: undefined,
    });

    const host2 = renderUi(
      <WorkerVideoKycPanel
        workers={MOCK_WORKERS}
        projects={MOCK_PROJECTS}
        canCheckEngineHealth={false}
        canReviewOrRevoke={false}
        onSuccess={vi.fn()}
        onError={vi.fn()}
      />,
    );

    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });

    const startBtn2 = Array.from(host2.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Start Camera'),
    ) as HTMLButtonElement;
    await act(async () => {
      startBtn2.click();
      await Promise.resolve();
    });

    expect(host2.querySelector('p.text-amber-700')?.textContent?.toLowerCase()).toContain('unavailable');
  });

  it('rejects unsupported MIME types or oversized KYC uploads and supports ID Clear retake', async () => {
    vi.spyOn(workZoneService, 'getWorkZones').mockResolvedValue({
      content: [{ id: 'zone-1', zoneCode: 'ZNE-BLR-01', zoneName: 'Corridor A' }],
    } as never);
    vi.spyOn(workertrustService, 'listKycShifts').mockResolvedValue([]);

    const createUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:id-preview');
    const revokeUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const onError = vi.fn();

    const host = renderUi(
      <WorkerVideoKycPanel
        workers={MOCK_WORKERS}
        projects={MOCK_PROJECTS}
        canCheckEngineHealth={false}
        canReviewOrRevoke={false}
        onSuccess={vi.fn()}
        onError={onError}
      />,
    );

    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });

    const idInput = host.querySelector('#kyc-id-upload') as HTMLInputElement;
    expect(idInput).toBeTruthy();

    // Unsupported executable file
    const badMime = new File(['MZ'], 'payload.exe', { type: 'application/x-msdownload' });
    await act(async () => {
      Object.defineProperty(idInput, 'files', { configurable: true, value: [badMime] });
      idInput.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(onError).toHaveBeenCalledWith(expect.stringContaining('JPEG, PNG, or WebP'));

    // Oversized JPEG (> 10 MB)
    const oversized = new File(['huge'], 'oversized.jpg', { type: 'image/jpeg' });
    Object.defineProperty(oversized, 'size', { value: 11 * 1024 * 1024 });
    await act(async () => {
      Object.defineProperty(idInput, 'files', { configurable: true, value: [oversized] });
      idInput.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(onError).toHaveBeenCalledWith(expect.stringContaining('10 MB'));

    // Unsupported selfie frame fallback MIME
    const fallbackInput = host.querySelector('#kyc-selfie-fallback-upload') as HTMLInputElement;
    await act(async () => {
      Object.defineProperty(fallbackInput, 'files', { configurable: true, value: [badMime] });
      fallbackInput.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(onError).toHaveBeenCalledWith(expect.stringContaining('Unsupported selfie format'));

    // Valid ID upload + Clear retake
    const validId = new File(['valid-jpeg'], 'pan_card.jpg', { type: 'image/jpeg' });
    await act(async () => {
      Object.defineProperty(idInput, 'files', { configurable: true, value: [validId] });
      idInput.dispatchEvent(new Event('change', { bubbles: true }));
    });

    expect(createUrlSpy).toHaveBeenCalledTimes(1);
    expect(host.textContent).toContain('pan_card.jpg');

    const clearBtn = Array.from(host.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Clear',
    ) as HTMLButtonElement;
    expect(clearBtn).toBeDefined();

    await act(async () => {
      clearBtn.click();
    });
    expect(host.textContent).not.toContain('pan_card.jpg');
    expect(revokeUrlSpy).toHaveBeenCalledWith('blob:id-preview');
  });

  it('handles browser GPS permission granted, cleared, and denied gracefully', async () => {
    vi.spyOn(workZoneService, 'getWorkZones').mockResolvedValue({
      content: [{ id: 'zone-1', zoneCode: 'ZNE-BLR-01', zoneName: 'Corridor A' }],
    } as never);
    vi.spyOn(workertrustService, 'listKycShifts').mockResolvedValue([]);

    let mockBehavior: 'grant' | 'deny' = 'grant';
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: vi.fn((ok: PositionCallback, err?: PositionErrorCallback) => {
          if (mockBehavior === 'grant') {
            ok({
              coords: { latitude: 12.9716, longitude: 77.5946, accuracy: 9.2 },
            } as GeolocationPosition);
          } else if (err) {
            err({ code: 1, message: 'User denied Geolocation' } as GeolocationPositionError);
          }
        }),
      },
    });

    const host = renderUi(
      <WorkerVideoKycPanel
        workers={MOCK_WORKERS}
        projects={MOCK_PROJECTS}
        canCheckEngineHealth={false}
        canReviewOrRevoke={false}
        onSuccess={vi.fn()}
        onError={vi.fn()}
      />,
    );

    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });

    const attachBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Attach GPS'),
    ) as HTMLButtonElement;
    await act(async () => {
      attachBtn.click();
    });

    const clearGpsBtn = Array.from(host.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Clear',
    ) as HTMLButtonElement;
    expect(clearGpsBtn).toBeDefined();

    await act(async () => {
      clearGpsBtn.click();
    });
    expect(host.textContent).toContain('Optional browser GPS cleared');

    mockBehavior = 'deny';
    await act(async () => {
      attachBtn.click();
    });
    expect(
      Array.from(host.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'Clear'),
    ).toBeUndefined();
  });

  it('executes full UI wizard with challenge TTL, loading lock, AUTHORIZED receipt, INCONCLUSIVE and error handling', async () => {
    vi.spyOn(URL, 'createObjectURL').mockImplementation(() => 'blob:kyc-frame');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    vi.spyOn(workZoneService, 'getWorkZones').mockResolvedValue({
      content: [{ id: 'zone-1', zoneCode: 'ZNE-BLR-01', zoneName: 'Corridor A' }],
    } as never);
    vi.spyOn(workertrustService, 'listKycShifts').mockResolvedValue([
      {
        id: 'shift-1',
        shiftCode: 'SHF-2026-001',
        projectId: 'proj-1',
        projectCode: 'PRJ-BLR-101',
        projectName: 'Bengaluru Smart Utility Corridor',
        workZoneId: 'zone-1',
        zoneCode: 'ZNE-BLR-01',
        zoneName: 'Corridor A',
        shiftName: 'Morning Shift',
        shiftDate: '2026-12-16',
        startTime: '2026-12-16T06:00:00Z',
        endTime: '2026-12-16T14:00:00Z',
        shiftStatus: 'ACTIVE',
        eligibleNow: true,
        createdAt: '2026-12-16T05:30:00Z',
      },
    ]);
    vi.spyOn(workertrustService, 'getKycConsentNotice').mockResolvedValue({
      policyVersion: 'DPDP-KYC-2026-v1',
      purposeNotice: 'Pre-shift identity verification',
      dataProcessed: ['ID crop', 'Live selfie frames'],
      processingService: 'Local Video KYC FastAPI',
      retentionDisclosure: 'Raw frames transient',
      authorizedRecipients: ['Project Manager', 'Field Engineer'],
      reviewRequestProcess: 'Manual supervisor review available',
      alternativeMethodNotice: 'Supervisor gate attestation',
      currentlyGranted: true,
    });
    vi.spyOn(workertrustService, 'getWorkerKycHistory').mockResolvedValue([]);
    vi.spyOn(workertrustService, 'checkKycEligibility').mockResolvedValue({
      eligible: true,
      workerId: 'wrk-1',
      workerCode: 'INF-WRK-2026-000001',
      workerName: 'Ramesh Kumar',
      workerStatus: 'APPROVED',
      blockingReasons: [],
      projectId: 'proj-1',
      projectCode: 'PRJ-BLR-101',
      workZoneId: 'zone-1',
      zoneCode: 'ZNE-BLR-01',
      shiftId: 'shift-1',
      shiftCode: 'SHF-2026-001',
      hasActiveBiometricConsent: true,
      manualFallbackAvailable: true,
      checks: [{ code: 'APPROVAL', label: 'Manager Approved', passed: true, detail: 'Approved' }],
    });
    vi.spyOn(workertrustService, 'issueKycChallenge').mockResolvedValue({
      challengeId: 'chl-101',
      challengeCode: 'CHL-9910',
      workerId: 'wrk-1',
      projectId: 'proj-1',
      workZoneId: 'zone-1',
      shiftId: 'shift-1',
      challengeType: 'TURN_LEFT',
      instruction: 'Turn head slightly left',
      nonce: 'nonce-abc-123',
      issuedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 90_000).toISOString(),
      ttlSeconds: 90,
      consumed: false,
    });

    const onSuccess = vi.fn();
    const onError = vi.fn();
    const host = renderUi(
      <WorkerVideoKycPanel
        workers={MOCK_WORKERS}
        projects={MOCK_PROJECTS}
        canCheckEngineHealth={false}
        canReviewOrRevoke={true}
        onSuccess={onSuccess}
        onError={onError}
      />,
    );

    await act(async () => {
      await new Promise((r) => setTimeout(r, 30));
    });

    // Open Worker CustomSelect & choose Ramesh Kumar
    const workerSelectTrigger = host.querySelector(
      'button[aria-label="Select worker for Pre-Shift Video KYC"]',
    ) as HTMLButtonElement;
    await act(async () => {
      workerSelectTrigger.click();
    });
    const workerOpt = Array.from(document.body.querySelectorAll('button[role="option"]')).find(
      (btn) => btn.textContent?.includes('Ramesh Kumar'),
    ) as HTMLButtonElement;
    expect(workerOpt).toBeDefined();
    await act(async () => {
      workerOpt.click();
    });

    await act(async () => {
      await new Promise((r) => setTimeout(r, 30));
    });

    // Issue Liveness Challenge
    const challengeBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Generate Challenge'),
    ) as HTMLButtonElement;
    expect(challengeBtn.disabled).toBe(false);
    await act(async () => {
      challengeBtn.click();
      await Promise.resolve();
    });

    expect(host.textContent).toContain('Prompt: Turn head slightly left');
    expect(host.textContent).toContain('s TTL');

    // Upload ID + 2 fallback selfie frames
    const uploadInputs = async () => {
      const idInput = host.querySelector('#kyc-id-upload') as HTMLInputElement;
      const selfieInput = host.querySelector('#kyc-selfie-fallback-upload') as HTMLInputElement;
      const idFile = new File(['id'], 'id.jpg', { type: 'image/jpeg' });
      const f1 = new File(['f1'], 'f1.jpg', { type: 'image/jpeg' });
      const f2 = new File(['f2'], 'f2.jpg', { type: 'image/jpeg' });
      await act(async () => {
        Object.defineProperty(idInput, 'files', { configurable: true, value: [idFile] });
        idInput.dispatchEvent(new Event('change', { bubbles: true }));
        Object.defineProperty(selfieInput, 'files', { configurable: true, value: [f1, f2] });
        selfieInput.dispatchEvent(new Event('change', { bubbles: true }));
      });
    };

    await uploadInputs();

    // Deferred AUTHORIZED response verifies loading state & duplicate-submit lock
    let resolveVerify!: (val: WorkerVerifyResponse) => void;
    const verifySpy = vi.spyOn(workertrustService, 'verifyWorkerPreShift').mockImplementation(
      () =>
        new Promise<WorkerVerifyResponse>((resolve) => {
          resolveVerify = resolve;
        }),
    );

    const submitBtn = host.querySelector('button[type="submit"]') as HTMLButtonElement;
    expect(submitBtn.disabled).toBe(false);

    await act(async () => {
      submitBtn.click();
    });

    expect(submitBtn.textContent).toContain('Running Video KYC Pipeline...');
    expect(submitBtn.disabled).toBe(true);
    expect(verifySpy).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveVerify({
        sessionId: 'sess-auth-1',
        sessionReference: 'KYC-SESS-801',
        workerId: 'wrk-1',
        workerCode: 'INF-WRK-2026-000001',
        workerName: 'Ramesh Kumar',
        projectId: 'proj-1',
        projectCode: 'PRJ-BLR-101',
        workZoneId: 'zone-1',
        zoneCode: 'ZNE-BLR-01',
        shiftId: 'shift-1',
        shiftCode: 'SHF-2026-001',
        publicAuthorizationReference: 'WORKER-AUTH-2026-000123',
        overallStatus: 'AUTHORIZED',
        ocrStatus: 'PASSED',
        maskedDocumentReference: 'ABCDE****F',
        faceMatchStatus: 'PASSED',
        faceMatchTier: 'STRONG_MATCH',
        faceMatchScore: 0.91,
        livenessStatus: 'PASSED',
        livenessScore: 0.88,
        geofenceStatus: 'UNVERIFIED_NO_GPS',
        blockingOrReviewReasons: [],
        disclaimers: [],
        manualFallbackAvailable: true,
        manualReviewRequired: false,
        verificationReceipt: MOCK_RECEIPT,
        createdAt: '2026-12-16T06:00:00Z',
      });
      await new Promise((r) => setTimeout(r, 20));
    });

    expect(host.textContent).toContain('Verification Decision: AUTHORIZED');
    expect(host.textContent).toContain('Open SHA-256 Receipt');
    expect(onSuccess).toHaveBeenCalledWith(expect.stringContaining('AUTHORIZED'));

    // Re-upload, re-issue single-use challenge (cleared after prior attempt), and verify INCONCLUSIVE path
    await uploadInputs();
    const challengeBtn2 = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Generate Challenge'),
    ) as HTMLButtonElement;
    await act(async () => {
      challengeBtn2.click();
      await Promise.resolve();
    });

    verifySpy.mockResolvedValueOnce({
      sessionId: 'sess-inc-2',
      sessionReference: 'KYC-SESS-802',
      workerId: 'wrk-1',
      workerCode: 'INF-WRK-2026-000001',
      workerName: 'Ramesh Kumar',
      projectId: 'proj-1',
      projectCode: 'PRJ-BLR-101',
      workZoneId: 'zone-1',
      zoneCode: 'ZNE-BLR-01',
      shiftId: 'shift-1',
      shiftCode: 'SHF-2026-001',
      overallStatus: 'INCONCLUSIVE',
      faceMatchStatus: 'INCONCLUSIVE',
      livenessStatus: 'INCONCLUSIVE',
      blockingOrReviewReasons: ['Low lighting fallback'],
      disclaimers: [],
      manualFallbackAvailable: true,
      manualReviewRequired: true,
      failureSummary: 'Low lighting fallback',
      createdAt: '2026-12-16T06:05:00Z',
    });

    await act(async () => {
      (host.querySelector('button[type="submit"]') as HTMLButtonElement).click();
      await new Promise((r) => setTimeout(r, 20));
    });
    expect(host.textContent).toContain('Verification Decision: INCONCLUSIVE');
    expect(onError).toHaveBeenCalledWith(expect.stringContaining('Low lighting fallback'));

    // Re-issue challenge & verify network failure path re-enables form cleanly
    const challengeBtn3 = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Generate Challenge'),
    ) as HTMLButtonElement;
    await act(async () => {
      challengeBtn3.click();
      await Promise.resolve();
    });

    verifySpy.mockRejectedValueOnce({
      response: { data: { message: 'KYC engine timeout during verification' } },
    });
    await act(async () => {
      (host.querySelector('button[type="submit"]') as HTMLButtonElement).click();
      await new Promise((r) => setTimeout(r, 20));
    });
    expect(onError).toHaveBeenCalledWith('KYC engine timeout during verification');
    expect((host.querySelector('button[type="submit"]') as HTMLButtonElement).disabled).toBe(false);
  });
});
