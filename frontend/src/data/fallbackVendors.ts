import { FALLBACK_VENDORS_WORKLOAD } from './fallbackDashboard';
import { mockVendors } from './mockVendors';
import { getAllMergedAssignments } from './fallbackAssignments';
import { FALLBACK_PROJECTS } from './fallbackProjects';
import { AuditRecord } from '../types/project';
import {
  CreateVendorPayload,
  ServiceCategory,
  VendorDetailResponse,
  VendorProjectItem,
  VendorResponse,
  VendorStatus,
} from '../types/vendor';

const LOCAL_VENDORS_KEY = 'infrapulse_local_vendors_v1';

interface VendorMetadataPreset {
  email: string;
  phoneNumber: string;
  alternatePhone?: string;
  addressLine: string;
  city: string;
  district: string;
  state: string;
  pincode: string;
  gstNumber: string;
  registrationNumber: string;
}

const WORKLOAD_VENDOR_META: Record<string, VendorMetadataPreset> = {
  'vnd-1001': {
    email: 'ops@abcinfra.in',
    phoneNumber: '+91 98401 44120',
    alternatePhone: '+91 44 2615 8820',
    addressLine: 'No. 48, 2nd Main Road, Anna Nagar East',
    city: 'Chennai',
    district: 'Chennai',
    state: 'Tamil Nadu',
    pincode: '600040',
    gstNumber: '33AABCA4812K1Z4',
    registrationNumber: 'U45201TN2019PTC128410',
  },
  'vnd-1002': {
    email: 'dispatch@metroutility.in',
    phoneNumber: '+91 98802 77315',
    alternatePhone: '+91 80 4112 9044',
    addressLine: 'Plot 19, Industrial Estate, Indiranagar Stage II',
    city: 'Bengaluru',
    district: 'Bengaluru Urban',
    state: 'Karnataka',
    pincode: '560038',
    gstNumber: '29AADCM7291P1Z9',
    registrationNumber: 'U45309KA2020PTC139512',
  },
  'vnd-1003': {
    email: 'contracts@southernroadworks.co.in',
    phoneNumber: '+91 98410 91234',
    addressLine: '74 Mount Road, Guindy Industrial Corridor',
    city: 'Chennai',
    district: 'Chennai',
    state: 'Tamil Nadu',
    pincode: '600032',
    gstNumber: '33AAECS6104D1Z2',
    registrationNumber: 'U45203TN2017PTC114029',
  },
};

const normalizeCategory = (raw: string): ServiceCategory => {
  const upper = raw.trim().toUpperCase().replace(/\s+/g, '_');
  const valid: ServiceCategory[] = [
    'TRENCHING',
    'UNDERGROUND_CABLE_INSTALLATION',
    'BACKFILLING',
    'ROAD_RESURFACING',
    'FINAL_INSPECTION',
    'OTHER',
  ];
  return valid.includes(upper as ServiceCategory) ? (upper as ServiceCategory) : 'OTHER';
};

const normalizeVendorStatus = (raw: string): VendorStatus => {
  if (raw === 'ACTIVE' || raw === 'INACTIVE' || raw === 'SUSPENDED' || raw === 'PENDING_VERIFICATION') {
    return raw;
  }
  return raw === 'PROBATION' ? 'PENDING_VERIFICATION' : 'ACTIVE';
};

function readStoredVendors(): Record<string, VendorDetailResponse> {
  if (typeof window === 'undefined' || !window.localStorage) return {};
  try {
    const raw = window.localStorage.getItem(LOCAL_VENDORS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeStoredVendors(map: Record<string, VendorDetailResponse>): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(LOCAL_VENDORS_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

function buildAssociatedProjects(vendorId: string, vendorCode: string, companyName: string): VendorProjectItem[] {
  const assignments = getAllMergedAssignments().filter(
    (a) =>
      a.vendorId === vendorId ||
      a.vendorCode === vendorCode ||
      a.vendorName?.toLowerCase() === companyName.toLowerCase(),
  );

  const byProject = new Map<string, VendorProjectItem>();

  for (const asn of assignments) {
    if (byProject.has(asn.projectId)) continue;
    const project = FALLBACK_PROJECTS.find(
      (p) => p.id === asn.projectId || p.projectCode === asn.projectCode,
    );
    byProject.set(asn.projectId, {
      associationId: `assoc-${vendorId}-${asn.projectId}`,
      projectId: asn.projectId,
      projectCode: asn.projectCode || project?.projectCode || asn.projectId,
      projectName: asn.projectName || project?.projectName || 'Infrastructure Corridor',
      projectType: project?.projectType || 'FIBER_OPTIC',
      projectStatus: project?.status || 'ACTIVE',
      region: project?.region || asn.locality || 'Operational Zone',
      state: project?.state || 'India',
      startDate: project?.startDate || asn.plannedStartDate,
      targetEndDate: project?.targetEndDate || asn.targetEndDate,
      associationStatus: 'ACTIVE',
      associatedAt: asn.createdAt || '2026-11-01T09:00:00Z',
      notes: `${asn.workTypeDisplayName} allocation in ${asn.zoneName} (${asn.pincode})`,
    });
  }

  return Array.from(byProject.values());
}

function buildBaseDetail(
  id: string,
  vendorCode: string,
  companyName: string,
  contactPerson: string,
  status: VendorStatus,
  serviceCategories: ServiceCategory[],
  meta: VendorMetadataPreset,
  createdAt = '2026-10-15T09:00:00Z',
): VendorDetailResponse {
  const associatedProjects = buildAssociatedProjects(id, vendorCode, companyName);
  const auditTrail: AuditRecord[] = [
    {
      id: `aud-${id}-2`,
      eventType: 'CONTRACTOR_EMPANELMENT_VERIFIED',
      entityType: 'VENDOR',
      entityId: id,
      summary: `${companyName} verified for ${serviceCategories.map((c) => c.replace(/_/g, ' ')).join(', ')}.`,
      reason: 'GST, safety compliance, and municipal contractor empanelment cleared.',
      createdAt: '2026-10-20T11:30:00Z',
    },
    {
      id: `aud-${id}-1`,
      eventType: 'VENDOR_REGISTERED',
      entityType: 'VENDOR',
      entityId: id,
      summary: `Contractor dossier created under ${vendorCode} with primary contact ${contactPerson}.`,
      createdAt,
    },
  ];

  return {
    id,
    vendorCode,
    companyName,
    contactPerson,
    email: meta.email,
    phoneNumber: meta.phoneNumber,
    alternatePhone: meta.alternatePhone,
    addressLine: meta.addressLine,
    city: meta.city,
    district: meta.district,
    state: meta.state,
    pincode: meta.pincode,
    gstNumber: meta.gstNumber,
    registrationNumber: meta.registrationNumber,
    status,
    serviceCategories,
    createdAt,
    updatedAt: '2026-11-16T10:00:00Z',
    activeProjectsCount: associatedProjects.length,
    associatedProjects,
    auditTrail,
  };
}

function buildCatalogDetails(): VendorDetailResponse[] {
  const workloadEntries = FALLBACK_VENDORS_WORKLOAD.map((w) => {
    const meta = WORKLOAD_VENDOR_META[w.vendorId] ?? {
      email: `ops@${w.vendorId}.in`,
      phoneNumber: '+91 98400 10000',
      addressLine: 'Municipal Contractor Annex',
      city: 'Chennai',
      district: 'Chennai',
      state: 'Tamil Nadu',
      pincode: '600001',
      gstNumber: '33AAACA1001A1Z5',
      registrationNumber: 'U45200TN2020PTC100001',
    };
    return buildBaseDetail(
      w.vendorId,
      w.vendorCode,
      w.companyName,
      w.contactPerson,
      normalizeVendorStatus(w.status),
      w.serviceCategories.map(normalizeCategory),
      meta,
    );
  });

  const mockEntries = mockVendors.map((m) =>
    buildBaseDetail(
      m.id,
      m.id,
      m.companyName,
      m.contactPerson,
      normalizeVendorStatus(m.status),
      m.serviceCategories.map(normalizeCategory),
      {
        email: m.email,
        phoneNumber: m.phone,
        addressLine: 'Bengaluru Infrastructure Corridor Hub',
        city: 'Bengaluru',
        district: 'Bengaluru Urban',
        state: 'Karnataka',
        pincode: '560001',
        gstNumber: `29AABCM${m.id.slice(-3)}1Z5`,
        registrationNumber: m.registrationNo,
      },
      `${m.joinedDate}T09:00:00Z`,
    ),
  );

  const stored = readStoredVendors();
  const mergedMap = new Map<string, VendorDetailResponse>();

  for (const entry of [...workloadEntries, ...mockEntries]) {
    mergedMap.set(entry.id, entry);
  }
  for (const [id, entry] of Object.entries(stored)) {
    mergedMap.set(id, {
      ...entry,
      associatedProjects:
        entry.associatedProjects?.length > 0
          ? entry.associatedProjects
          : buildAssociatedProjects(entry.id, entry.vendorCode, entry.companyName),
    });
  }

  return Array.from(mergedMap.values());
}

export function resolveFallbackVendorById(id: string): VendorDetailResponse | null {
  const normalized = id.trim().toLowerCase();
  const all = buildCatalogDetails();
  return (
    all.find(
      (v) => v.id.toLowerCase() === normalized || v.vendorCode.toLowerCase() === normalized,
    ) ?? null
  );
}

export function getAllFallbackVendors(): VendorResponse[] {
  return buildCatalogDetails().map(({ associatedProjects: _p, auditTrail: _a, ...summary }) => summary);
}

export function upsertLocalFallbackVendor(
  id: string,
  patch: Partial<VendorDetailResponse>,
  auditEntry?: Omit<AuditRecord, 'id' | 'createdAt'>,
): VendorDetailResponse | null {
  const current = resolveFallbackVendorById(id);
  if (!current) return null;

  const now = new Date().toISOString();
  const nextAudit = auditEntry
    ? [
        {
          ...auditEntry,
          id: `aud-${Date.now()}`,
          createdAt: now,
        },
        ...current.auditTrail,
      ]
    : current.auditTrail;

  const updated: VendorDetailResponse = {
    ...current,
    ...patch,
    updatedAt: now,
    auditTrail: nextAudit,
  };

  const stored = readStoredVendors();
  stored[current.id] = updated;
  writeStoredVendors(stored);
  return updated;
}

export function createLocalFallbackVendor(payload: CreateVendorPayload): VendorResponse {
  const now = new Date().toISOString();
  const id = `vnd-${Date.now().toString().slice(-4)}`;
  const vendorCode = `VND-${Date.now().toString().slice(-4)}`;
  const detail: VendorDetailResponse = {
    id,
    vendorCode,
    companyName: payload.companyName,
    contactPerson: payload.contactPerson,
    email: payload.email,
    phoneNumber: payload.phoneNumber,
    alternatePhone: payload.alternatePhone,
    addressLine: payload.addressLine,
    city: payload.city,
    district: payload.district,
    state: payload.state,
    pincode: payload.pincode,
    gstNumber: payload.gstNumber,
    registrationNumber: payload.registrationNumber,
    status: 'ACTIVE',
    serviceCategories: payload.serviceCategories,
    userId: payload.userId,
    createdAt: now,
    updatedAt: now,
    activeProjectsCount: 0,
    associatedProjects: [],
    auditTrail: [
      {
        id: `aud-${Date.now()}`,
        eventType: 'VENDOR_REGISTERED',
        entityType: 'VENDOR',
        entityId: id,
        summary: `Contractor dossier created under ${vendorCode} with primary contact ${payload.contactPerson}.`,
        createdAt: now,
      },
    ],
  };

  const stored = readStoredVendors();
  stored[id] = detail;
  writeStoredVendors(stored);
  const { associatedProjects: _p, auditTrail: _a, ...summary } = detail;
  return summary;
}
