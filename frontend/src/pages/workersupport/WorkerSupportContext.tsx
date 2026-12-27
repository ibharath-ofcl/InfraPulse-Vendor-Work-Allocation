import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../auth/useAuth';
import { useFeedback } from '../../context/FeedbackContext';
import {
  getStoredWorkerSummary,
  getWorkerSupportToken,
  workerSupportService,
} from '../../services/workerSupportService';
import {
  LocationSearchCandidate,
  WorkerIdentitySummary,
  WorkerSupportHomeResponse,
} from '../../types/workerSupport';

export type OriginSelectionMode =
  | 'ASSIGNED_CONSTRUCTION_SITE'
  | 'CURRENT_LOCATION_OPT_IN'
  | 'MANUAL_LOCATION_SEARCH';

export interface ActiveOriginState {
  mode: OriginSelectionMode;
  lat: number | null;
  lng: number | null;
  label: string;
}

interface WorkerSupportContextValue {
  hasAccess: boolean;
  isWorkerSession: boolean;
  isOperatorView: boolean;
  loading: boolean;
  error: string | null;
  workerSummary: WorkerIdentitySummary | null;
  eligibleWorkers: WorkerIdentitySummary[];
  selectedOperatorWorkerId: string | undefined;
  homeData: WorkerSupportHomeResponse | null;
  origin: ActiveOriginState;
  radiusKm: number;
  setRadiusKm: (km: number) => void;
  signInWithPhone: (workerCode: string, mobileNumber: string) => Promise<void>;
  signInWithQr: (qrPayload: string) => Promise<void>;
  signOutWorker: () => void;
  selectOperatorWorker: (workerId: string) => Promise<void>;
  switchSite: (projectId: string, workZoneId: string) => Promise<void>;
  useAssignedSiteOrigin: () => void;
  requestGpsOrigin: () => void;
  selectManualLocation: (candidate: LocationSearchCandidate) => void;
  markNotificationRead: (notificationId: string) => Promise<void>;
  refreshHome: () => Promise<void>;
}

const WorkerSupportContext = createContext<WorkerSupportContextValue | null>(null);

export const useWorkerSupport = (): WorkerSupportContextValue => {
  const ctx = useContext(WorkerSupportContext);
  if (!ctx) {
    throw new Error('useWorkerSupport must be used inside WorkerSupportProvider');
  }
  return ctx;
};

export const WorkerSupportProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated: operatorAuthenticated, isLoading: operatorLoading } = useAuth();
  const feedback = useFeedback();

  const [workerToken, setWorkerToken] = useState<string | null>(() => getWorkerSupportToken());
  const [workerSummary, setWorkerSummary] = useState<WorkerIdentitySummary | null>(() =>
    getStoredWorkerSummary()
  );
  const [eligibleWorkers, setEligibleWorkers] = useState<WorkerIdentitySummary[]>([]);
  const [selectedOperatorWorkerId, setSelectedOperatorWorkerId] = useState<string | undefined>(
    undefined
  );
  const [homeData, setHomeData] = useState<WorkerSupportHomeResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [originMode, setOriginMode] = useState<OriginSelectionMode>('ASSIGNED_CONSTRUCTION_SITE');
  const [customOrigin, setCustomOrigin] = useState<{ lat: number; lng: number; label: string } | null>(
    null
  );
  const [radiusKm, setRadiusKm] = useState<number>(5);

  const isWorkerSession = Boolean(workerToken);
  const isOperatorView = !isWorkerSession && operatorAuthenticated;
  const hasAccess = isWorkerSession || isOperatorView;

  const syncHome = useCallback(
    async (explicitWorkerId?: string) => {
      const currentWorkerToken = getWorkerSupportToken();
      if (!currentWorkerToken && !operatorAuthenticated) {
        return;
      }

      setLoading(true);
      setError(null);
      try {
        let targetWorkerId = explicitWorkerId;
        if (!currentWorkerToken && operatorAuthenticated) {
          const workers = await workerSupportService.listEligibleWorkersForOperator();
          setEligibleWorkers(workers);
          if (!targetWorkerId) {
            targetWorkerId = selectedOperatorWorkerId || workers[0]?.workerId;
          }
          setSelectedOperatorWorkerId(targetWorkerId);
          if (!targetWorkerId) {
            setHomeData(null);
            return;
          }
        }

        const home = await workerSupportService.getHome(
          currentWorkerToken ? undefined : targetWorkerId
        );
        setHomeData(home);
        setWorkerSummary(home.worker);
      } catch (err: unknown) {
        const message =
          (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Unable to load Worker Support home details.';
        setError(message);
        if ((err as { response?: { status?: number } })?.response?.status === 401 && currentWorkerToken) {
          workerSupportService.clearSession();
          setWorkerToken(null);
          setWorkerSummary(null);
        }
      } finally {
        setLoading(false);
      }
    },
    [operatorAuthenticated, selectedOperatorWorkerId]
  );

  useEffect(() => {
    if (operatorLoading) return;
    if (hasAccess) {
      void syncHome(selectedOperatorWorkerId);
    }
  }, [hasAccess, operatorLoading, syncHome, selectedOperatorWorkerId]);

  const signInWithPhone = useCallback(
    async (workerCode: string, mobileNumber: string) => {
      setLoading(true);
      setError(null);
      try {
        const res = await workerSupportService.createSession(workerCode, mobileNumber);
        setWorkerToken(res.accessToken);
        setWorkerSummary(res.worker);
        setOriginMode('ASSIGNED_CONSTRUCTION_SITE');
        setCustomOrigin(null);
        const home = await workerSupportService.getHome();
        setHomeData(home);
        feedback.success(`Signed in as ${res.worker.fullName}`, 'Worker Support Ready');
      } finally {
        setLoading(false);
      }
    },
    [feedback]
  );

  const signInWithQr = useCallback(
    async (qrPayload: string) => {
      setLoading(true);
      setError(null);
      try {
        const res = await workerSupportService.createQrSession(qrPayload);
        setWorkerToken(res.accessToken);
        setWorkerSummary(res.worker);
        setOriginMode('ASSIGNED_CONSTRUCTION_SITE');
        setCustomOrigin(null);
        const home = await workerSupportService.getHome();
        setHomeData(home);
        feedback.success(`QR Pass verified for ${res.worker.fullName}`, 'Worker Support Ready');
      } finally {
        setLoading(false);
      }
    },
    [feedback]
  );

  const signOutWorker = useCallback(() => {
    workerSupportService.clearSession();
    setWorkerToken(null);
    setWorkerSummary(null);
    setHomeData(null);
    setCustomOrigin(null);
    setOriginMode('ASSIGNED_CONSTRUCTION_SITE');
    feedback.info('Signed out of Worker Support self-service session.');
  }, [feedback]);

  const selectOperatorWorker = useCallback(
    async (workerId: string) => {
      setSelectedOperatorWorkerId(workerId);
      await syncHome(workerId);
    },
    [syncHome]
  );

  const switchSite = useCallback(
    async (projectId: string, workZoneId: string) => {
      const targetId = isWorkerSession ? undefined : selectedOperatorWorkerId;
      const updated = await workerSupportService.selectActiveSite(projectId, workZoneId, targetId);
      setHomeData(updated);
      setOriginMode('ASSIGNED_CONSTRUCTION_SITE');
      setCustomOrigin(null);
      feedback.success(
        `Switched reference site to ${updated.selectedSite?.zoneName || 'selected zone'}.`
      );
    },
    [feedback, isWorkerSession, selectedOperatorWorkerId]
  );

  const useAssignedSiteOrigin = useCallback(() => {
    setOriginMode('ASSIGNED_CONSTRUCTION_SITE');
    setCustomOrigin(null);
  }, []);

  const requestGpsOrigin = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      feedback.warning(
        'Browser GPS is unavailable on this device. Continuing with your assigned construction site.',
        'GPS Unavailable'
      );
      setOriginMode('ASSIGNED_CONSTRUCTION_SITE');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCustomOrigin({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
          label: `Current Device Location (±${Math.round(pos.coords.accuracy)}m)`,
        });
        setOriginMode('CURRENT_LOCATION_OPT_IN');
        feedback.success('Using your current GPS location for nearby discovery.');
      },
      (geoErr) => {
        feedback.warning(
          geoErr.code === 1
            ? 'Location permission declined. Continuing safely with your assigned construction site.'
            : 'Unable to determine current GPS coordinates. Continuing with assigned construction site.',
          'Location Optional'
        );
        setOriginMode('ASSIGNED_CONSTRUCTION_SITE');
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
    );
  }, [feedback]);

  const selectManualLocation = useCallback(
    (candidate: LocationSearchCandidate) => {
      setCustomOrigin({
        lat: candidate.latitude,
        lng: candidate.longitude,
        label: candidate.displayName,
      });
      setOriginMode('MANUAL_LOCATION_SEARCH');
      feedback.info(`Anchored search to ${candidate.locality || candidate.displayName}`);
    },
    [feedback]
  );

  const markNotificationRead = useCallback(
    async (notificationId: string) => {
      const targetId = isWorkerSession ? undefined : selectedOperatorWorkerId;
      await workerSupportService.markNotificationRead(notificationId, targetId);
      await syncHome(targetId);
    },
    [isWorkerSession, selectedOperatorWorkerId, syncHome]
  );

  const origin: ActiveOriginState = useMemo(() => {
    if (originMode !== 'ASSIGNED_CONSTRUCTION_SITE' && customOrigin) {
      return {
        mode: originMode,
        lat: customOrigin.lat,
        lng: customOrigin.lng,
        label: customOrigin.label,
      };
    }
    const site = homeData?.selectedSite;
    return {
      mode: 'ASSIGNED_CONSTRUCTION_SITE',
      lat: site?.centerLatitude ?? null,
      lng: site?.centerLongitude ?? null,
      label: site
        ? `${site.zoneName || 'Assigned Site'}${site.pincode ? ` (${site.pincode})` : ''}`
        : 'Unassigned Site',
    };
  }, [customOrigin, homeData?.selectedSite, originMode]);

  return (
    <WorkerSupportContext.Provider
      value={{
        hasAccess,
        isWorkerSession,
        isOperatorView,
        loading,
        error,
        workerSummary,
        eligibleWorkers,
        selectedOperatorWorkerId,
        homeData,
        origin,
        radiusKm,
        setRadiusKm,
        signInWithPhone,
        signInWithQr,
        signOutWorker,
        selectOperatorWorker,
        switchSite,
        useAssignedSiteOrigin,
        requestGpsOrigin,
        selectManualLocation,
        markNotificationRead,
        refreshHome: () => syncHome(selectedOperatorWorkerId),
      }}
    >
      {children}
    </WorkerSupportContext.Provider>
  );
};
