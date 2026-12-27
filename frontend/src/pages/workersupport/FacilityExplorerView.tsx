import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  BookmarkCheck,
  Car,
  CheckCircle2,
  Clock,
  ExternalLink,
  Flag,
  Footprints,
  Map as MapIcon,
  MapPin,
  Navigation,
  Phone,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Star,
  List as ListIcon,
  PencilLine,
  Plus,
  X,
} from 'lucide-react';
import { useAuth } from '../../auth/useAuth';
import { useFeedback } from '../../context/FeedbackContext';
import { CustomSelect } from '../../components/common/CustomSelect';
import { Modal } from '../../components/common/Modal';
import { WorkerSupportMap } from '../../components/maps/WorkerSupportMap';
import { workerSupportService } from '../../services/workerSupportService';
import {
  CreateFacilityPayload,
  FacilityAvailabilityStatus,
  FacilityCategory,
  FacilityDirectionsResponse,
  FacilityIssueSeverity,
  FacilityIssueType,
  FacilityItem,
  FacilityOwnershipType,
  FacilityVerificationStatus,
  NearbyFacilitiesResponse,
} from '../../types/workerSupport';
import { useWorkerSupport } from './WorkerSupportContext';
import { LocationSelectorBar } from './LocationSelectorBar';

const CATEGORY_OPTIONS: Array<{ id: FacilityCategory; label: string }> = [
  { id: 'FOOD', label: 'Food & Mess' },
  { id: 'ACCOMMODATION', label: 'Stay & Hostels' },
  { id: 'HEALTHCARE', label: 'Healthcare' },
  { id: 'DRINKING_WATER', label: 'Drinking Water' },
  { id: 'SANITATION_REST', label: 'Toilets & Rest' },
  { id: 'GOVT_ASSISTANCE', label: 'Govt CSC / e-Sevai' },
  { id: 'EDUCATION', label: 'Schools & Training' },
];

const DISTANCE_PRESETS = [1, 3, 5, 10];

interface FacilityExplorerViewProps {
  title: string;
  subtitle: string;
  allowedCategories: FacilityCategory[];
  initialCategory?: FacilityCategory | 'ALL';
  showDietaryFilter?: boolean;
  showOwnershipFilter?: boolean;
}

export const FacilityExplorerView: React.FC<FacilityExplorerViewProps> = ({
  title,
  subtitle,
  allowedCategories,
  initialCategory = 'ALL',
  showDietaryFilter = false,
  showOwnershipFilter = true,
}) => {
  const { user: operatorUser } = useAuth();
  const {
    homeData,
    origin,
    radiusKm,
    setRadiusKm,
    isWorkerSession,
    isOperatorView,
    selectedOperatorWorkerId,
    loading: contextLoading,
    refreshHome,
  } = useWorkerSupport();
  const feedback = useFeedback();

  const canCreateFacility =
    isOperatorView &&
    operatorUser != null &&
    ['PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER'].includes(operatorUser.role);
  const canVerifyFacility =
    isOperatorView &&
    operatorUser != null &&
    ['PLATFORM_ADMIN', 'PROJECT_MANAGER', 'FIELD_ENGINEER'].includes(operatorUser.role);

  const [selectedCategory, setSelectedCategory] = useState<FacilityCategory | 'ALL'>(
    initialCategory
  );
  const [searchTerm, setSearchTerm] = useState('');
  const [ownershipFilter, setOwnershipFilter] = useState<FacilityOwnershipType | 'ALL'>('ALL');
  const [vegetarianOnly, setVegetarianOnly] = useState(false);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [maxPriceInr, setMaxPriceInr] = useState<string>('');
  const [customRadiusInput, setCustomRadiusInput] = useState('');

  const [viewMode, setViewMode] = useState<'split' | 'list' | 'map'>('split');
  const [response, setResponse] = useState<NearbyFacilitiesResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [syncingOsm, setSyncingOsm] = useState(false);

  const [selectedFacility, setSelectedFacility] = useState<FacilityItem | null>(null);
  const [directions, setDirections] = useState<FacilityDirectionsResponse | null>(null);
  const [directionsLoading, setDirectionsLoading] = useState(false);
  const [travelMode, setTravelMode] = useState<'WALKING' | 'DRIVING'>('WALKING');

  // Issue reporting modal state
  const [issueFacility, setIssueFacility] = useState<FacilityItem | null>(null);
  const [issueType, setIssueType] = useState<FacilityIssueType>('NON_FUNCTIONAL');
  const [issueSeverity, setIssueSeverity] = useState<FacilityIssueSeverity>('HIGH');
  const [issueDesc, setIssueDesc] = useState('');
  const [submittingIssue, setSubmittingIssue] = useState(false);

  // Operator: Create Curated Facility Modal
  const [createFacilityOpen, setCreateFacilityOpen] = useState(false);
  const [submittingCreate, setSubmittingCreate] = useState(false);
  const [newFacForm, setNewFacForm] = useState<{
    name: string;
    category: FacilityCategory;
    ownershipType: FacilityOwnershipType;
    addressLine: string;
    locality: string;
    district: string;
    state: string;
    pincode: string;
    priceRangeLabel: string;
    operatingHours: string;
    contactPhone: string;
    vegetarianOption: boolean;
    availabilityConfirmedByProvider: boolean;
  }>({
    name: '',
    category: allowedCategories[0] || 'FOOD',
    ownershipType: 'GOVERNMENT',
    addressLine: '',
    locality: '',
    district: '',
    state: '',
    pincode: '',
    priceRangeLabel: '',
    operatingHours: '07:00 - 21:00',
    contactPhone: '',
    vegetarianOption: true,
    availabilityConfirmedByProvider: true,
  });

  // Operator: Verify Facility Status Modal
  const [verifyTarget, setVerifyTarget] = useState<FacilityItem | null>(null);
  const [verifyStatus, setVerifyStatus] = useState<FacilityVerificationStatus>('VERIFIED');
  const [verifyAvailStatus, setVerifyAvailStatus] =
    useState<FacilityAvailabilityStatus>('CONFIRMED_AVAILABLE');
  const [verifyConfirmed, setVerifyConfirmed] = useState(true);
  const [verifyHours, setVerifyHours] = useState('');
  const [verifyPrice, setVerifyPrice] = useState('');
  const [submittingVerify, setSubmittingVerify] = useState(false);

  const effectiveWorkerId = isWorkerSession ? undefined : selectedOperatorWorkerId;

  const fetchFacilities = useCallback(
    async (triggerOsmSync = false) => {
      if (isOperatorView && !effectiveWorkerId && contextLoading) {
        return;
      }
      if (triggerOsmSync) {
        setSyncingOsm(true);
      } else {
        setLoading(true);
      }
      try {
        const parsedMaxPrice = maxPriceInr.trim() ? Number(maxPriceInr) : undefined;
        const activeCategoryParam =
          selectedCategory !== 'ALL'
            ? selectedCategory
            : allowedCategories.length === 1
            ? allowedCategories[0]
            : undefined;

        const res = await workerSupportService.discoverFacilities({
          workerId: effectiveWorkerId,
          lat: origin.lat ?? undefined,
          lng: origin.lng ?? undefined,
          radiusKm,
          category: activeCategoryParam,
          search: searchTerm.trim() || undefined,
          ownershipType: ownershipFilter === 'ALL' ? undefined : ownershipFilter,
          maxPriceInr: parsedMaxPrice && !Number.isNaN(parsedMaxPrice) ? parsedMaxPrice : undefined,
          vegetarianOnly: vegetarianOnly ? true : undefined,
          verifiedOnly: verifiedOnly ? true : undefined,
          syncOsm: triggerOsmSync,
        });

        // Keep strictly within this view's allowed categories when selectedCategory === 'ALL'
        const filteredByView: NearbyFacilitiesResponse = {
          ...res,
          facilities: res.facilities.filter((f) => allowedCategories.includes(f.category)),
        };
        filteredByView.totalCount = filteredByView.facilities.length;
        setResponse(filteredByView);

        if (triggerOsmSync) {
          feedback.info(res.osmSyncMessage, 'OpenStreetMap Sync');
        }
      } catch (err: unknown) {
        const msg =
          (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Failed to load nearby essential facilities.';
        feedback.error(msg);
      } finally {
        setLoading(false);
        setSyncingOsm(false);
      }
    },
    [
      allowedCategories,
      contextLoading,
      effectiveWorkerId,
      feedback,
      isOperatorView,
      maxPriceInr,
      origin.lat,
      origin.lng,
      ownershipFilter,
      radiusKm,
      searchTerm,
      selectedCategory,
      vegetarianOnly,
      verifiedOnly,
    ]
  );

  useEffect(() => {
    if (!searchTerm.trim() && !maxPriceInr.trim()) {
      void fetchFacilities(false);
      return;
    }
    const timer = setTimeout(() => {
      void fetchFacilities(false);
    }, 220);
    return () => clearTimeout(timer);
  }, [fetchFacilities, searchTerm, maxPriceInr]);

  const loadDirections = async (facility: FacilityItem, mode: 'WALKING' | 'DRIVING' = travelMode) => {
    setSelectedFacility(facility);
    setDirectionsLoading(true);
    try {
      const dir = await workerSupportService.getDirections(facility.id, {
        workerId: effectiveWorkerId,
        originLat: origin.lat ?? undefined,
        originLng: origin.lng ?? undefined,
        travelMode: mode,
      });
      setDirections(dir);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Unable to calculate route. Refer to the verified facility address directly.';
      feedback.warning(msg);
    } finally {
      setDirectionsLoading(false);
    }
  };

  const handleToggleSave = async (facility: FacilityItem) => {
    try {
      if (facility.savedByWorker) {
        await workerSupportService.unsaveFacility(facility.id, effectiveWorkerId);
        feedback.info(`Removed ${facility.name} from Saved Places`);
      } else {
        await workerSupportService.saveFacility(facility.id, undefined, effectiveWorkerId);
        feedback.success(`Saved ${facility.name} to your bookmarked places`);
      }
      await Promise.all([fetchFacilities(false), refreshHome()]);
    } catch {
      feedback.error('Could not update saved places.');
    }
  };

  const handleSubmitIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!issueFacility || !issueDesc.trim()) return;
    setSubmittingIssue(true);
    try {
      const created = await workerSupportService.reportFacilityIssue(
        issueFacility.id,
        {
          issueType,
          severity: issueSeverity,
          description: issueDesc.trim(),
          projectId: homeData?.selectedSite?.projectId ?? undefined,
          workZoneId: homeData?.selectedSite?.workZoneId ?? undefined,
        },
        effectiveWorkerId
      );
      feedback.success(
        `Safety report ${created.issueCode} submitted for review.`,
        'Facility Issue Logged'
      );
      setIssueFacility(null);
      setIssueDesc('');
      await Promise.all([fetchFacilities(false), refreshHome()]);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to submit issue report.';
      feedback.error(msg);
    } finally {
      setSubmittingIssue(false);
    }
  };

  const handleCreateCuratedFacility = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetLat = origin.lat ?? homeData?.selectedSite?.centerLatitude;
    const targetLng = origin.lng ?? homeData?.selectedSite?.centerLongitude;
    if (targetLat == null || targetLng == null) {
      feedback.error('Select a worksite or search location before pinning a facility on the map.');
      return;
    }
    setSubmittingCreate(true);
    try {
      const payload: CreateFacilityPayload = {
        name: newFacForm.name.trim(),
        category: newFacForm.category,
        ownershipType: newFacForm.ownershipType,
        addressLine: newFacForm.addressLine.trim() || undefined,
        locality: newFacForm.locality.trim() || homeData?.selectedSite?.locality || undefined,
        district: newFacForm.district.trim() || homeData?.selectedSite?.district || undefined,
        state: newFacForm.state.trim() || homeData?.selectedSite?.state || undefined,
        pincode: newFacForm.pincode.trim() || homeData?.selectedSite?.pincode || undefined,
        latitude: targetLat,
        longitude: targetLng,
        priceRangeLabel: newFacForm.priceRangeLabel.trim() || undefined,
        vegetarianOption: newFacForm.category === 'FOOD' ? newFacForm.vegetarianOption : undefined,
        operatingHours: newFacForm.operatingHours.trim() || undefined,
        contactPhone: newFacForm.contactPhone.trim() || undefined,
        availabilityConfirmedByProvider: newFacForm.availabilityConfirmedByProvider,
        availabilityStatus: newFacForm.availabilityConfirmedByProvider
          ? 'CONFIRMED_AVAILABLE'
          : 'UNKNOWN',
      };
      const created = await workerSupportService.createFacility(payload);
      feedback.success(`Added verified facility ${created.facilityCode} cleanly.`, 'Facility Registered');
      setCreateFacilityOpen(false);
      setNewFacForm((prev) => ({ ...prev, name: '', addressLine: '', priceRangeLabel: '', contactPhone: '' }));
      await Promise.all([fetchFacilities(false), refreshHome()]);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Unable to register facility.';
      feedback.error(msg);
    } finally {
      setSubmittingCreate(false);
    }
  };

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyTarget) return;
    setSubmittingVerify(true);
    try {
      const updated = await workerSupportService.verifyFacility(verifyTarget.id, {
        verificationStatus: verifyStatus,
        availabilityConfirmedByProvider: verifyConfirmed,
        availabilityStatus: verifyConfirmed ? verifyAvailStatus : 'UNKNOWN',
        operatingHours: verifyHours.trim() || undefined,
        priceRangeLabel: verifyPrice.trim() || undefined,
      });
      feedback.success(
        `${updated.name} verification set to ${updated.verificationStatus.replace(/_/g, ' ')}.`,
        'Facility Verification Updated'
      );
      setVerifyTarget(null);
      await Promise.all([fetchFacilities(false), refreshHome()]);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Unable to update facility verification.';
      feedback.error(msg);
    } finally {
      setSubmittingVerify(false);
    }
  };

  const resetAllFilters = () => {
    setSelectedCategory(initialCategory);
    setSearchTerm('');
    setOwnershipFilter('ALL');
    setVegetarianOnly(false);
    setVerifiedOnly(false);
    setMaxPriceInr('');
    setRadiusKm(5);
  };

  const facilities = response?.facilities ?? [];
  const visibleCategoryButtons = CATEGORY_OPTIONS.filter((c) => allowedCategories.includes(c.id));

  return (
    <div className="space-y-4">
      {/* Page Heading */}
      <div className="rounded-[24px] liquid-glass-panel p-5 border border-surface-border flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-ink-primary">{title}</h1>
          <p className="text-xs text-ink-secondary mt-0.5">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canCreateFacility && (
            <button
              type="button"
              onClick={() => setCreateFacilityOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#1F3FAC] hover:bg-[#19338D] text-white text-xs font-semibold shadow-sm min-h-[40px]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Facility</span>
            </button>
          )}

          <button
            type="button"
            disabled={syncingOsm || origin.lat == null}
            onClick={() => void fetchFacilities(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold shadow-sm min-h-[40px]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncingOsm ? 'animate-spin' : ''}`} />
            <span>{syncingOsm ? 'Syncing OSM...' : 'Refresh from OpenStreetMap'}</span>
          </button>

          <div
            role="group"
            aria-label="View layout switcher"
            className="inline-flex rounded-full bg-surface-card border border-surface-border p-1"
          >
            {(
              [
                { id: 'split', label: 'Split', icon: MapIcon },
                { id: 'list', label: 'List', icon: ListIcon },
                { id: 'map', label: 'Map', icon: MapPin },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setViewMode(opt.id)}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                    viewMode === opt.id
                      ? 'bg-[#1F3FAC] text-white'
                      : 'text-ink-secondary hover:text-ink-primary'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Shared Location Origin Controls */}
      <LocationSelectorBar compact />

      {/* Search & Multi-Criteria Filter Bar */}
      <section className="rounded-[24px] liquid-glass-panel p-4 border border-surface-border space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-ink-muted absolute left-3.5 top-3" />
            <input
              type="search"
              aria-label="Search facilities by name or street"
              placeholder="Search restaurant, hostel, clinic, water booth, school..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-surface-card border border-surface-border text-xs sm:text-sm text-ink-primary focus:outline-none focus:ring-2 focus:ring-[#1F3FAC] min-h-[42px]"
            />
          </div>

          {/* Distance Filters */}
          <div className="md:col-span-7 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-ink-muted mr-1">Distance:</span>
            {DISTANCE_PRESETS.map((km) => (
              <button
                key={km}
                type="button"
                onClick={() => {
                  setRadiusKm(km);
                  setCustomRadiusInput('');
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold min-h-[38px] transition-colors ${
                  radiusKm === km
                    ? 'bg-[#1F3FAC] text-white'
                    : 'bg-surface-card border border-surface-border text-ink-primary hover:bg-surface-hover'
                }`}
              >
                {km} km
              </button>
            ))}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const parsed = Number(customRadiusInput);
                if (!Number.isNaN(parsed) && parsed > 0) {
                  setRadiusKm(Math.min(50, Math.max(0.5, parsed)));
                }
              }}
              className="inline-flex items-center gap-1 ml-1"
            >
              <input
                type="number"
                step="0.5"
                min="0.5"
                max="50"
                aria-label="Custom distance in km"
                placeholder="Custom km"
                value={customRadiusInput}
                onChange={(e) => setCustomRadiusInput(e.target.value)}
                className="w-24 px-2.5 py-1.5 rounded-xl bg-surface-card border border-surface-border text-xs text-ink-primary"
              />
              <button
                type="submit"
                className="px-2.5 py-1.5 rounded-xl bg-surface-card border border-surface-border text-xs font-semibold text-ink-primary hover:bg-surface-hover"
              >
                Apply
              </button>
            </form>
          </div>
        </div>

        {/* Category & Attribute Filter Chips */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {visibleCategoryButtons.length > 1 && (
            <button
              type="button"
              onClick={() => setSelectedCategory('ALL')}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold ${
                selectedCategory === 'ALL'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'bg-surface-card border border-surface-border text-ink-secondary'
              }`}
            >
              All ({allowedCategories.length})
            </button>
          )}
          {visibleCategoryButtons.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                selectedCategory === cat.id
                  ? 'bg-[#1F3FAC] text-white'
                  : 'bg-surface-card border border-surface-border text-ink-secondary hover:text-ink-primary'
              }`}
            >
              {cat.label}
            </button>
          ))}

          {showOwnershipFilter && (
            <div className="w-44">
              <CustomSelect
                aria-label="Filter government or private facilities"
                value={ownershipFilter}
                onChange={(e) =>
                  setOwnershipFilter(e.target.value as FacilityOwnershipType | 'ALL')
                }
                className="w-full rounded-full px-3.5 py-1.5 text-xs font-semibold min-h-[36px]"
                options={[
                  { value: 'ALL', label: 'Govt & Private' },
                  { value: 'GOVERNMENT', label: 'Government Only' },
                  { value: 'PRIVATE', label: 'Private Only' },
                  { value: 'NGO', label: 'NGO / Charity' },
                ]}
              />
            </div>
          )}

          {showDietaryFilter && (
            <>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-card border border-surface-border text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={vegetarianOnly}
                  onChange={(e) => setVegetarianOnly(e.target.checked)}
                />
                <span>Veg Option</span>
              </label>
              <input
                type="number"
                min="0"
                aria-label="Maximum base price in INR"
                placeholder="Max ₹ min price"
                value={maxPriceInr}
                onChange={(e) => setMaxPriceInr(e.target.value)}
                className="w-32 px-3 py-1.5 rounded-full bg-surface-card border border-surface-border text-xs text-ink-primary"
              />
            </>
          )}

          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-card border border-surface-border text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={verifiedOnly}
              onChange={(e) => setVerifiedOnly(e.target.checked)}
            />
            <span>Verified Only</span>
          </label>
        </div>

        {/* Data Source Transparency Strip */}
        {response && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted pt-1 border-t border-surface-border">
            <span>
              Showing <strong>{facilities.length}</strong> places within <strong>{response.radiusKm} km</strong> · {response.osmSyncMessage}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-surface-card border border-surface-border font-semibold">
              {response.dataSourceStatus.replace(/_/g, ' ')}
            </span>
          </div>
        )}
      </section>

      {/* Main Responsive Split Map + Facility List Grid */}
      <div
        className={`grid gap-4 ${
          viewMode === 'split' ? 'grid-cols-1 lg:grid-cols-12' : 'grid-cols-1'
        }`}
      >
        {/* Interactive Map Column */}
        {viewMode !== 'list' && (
          <div className={viewMode === 'split' ? 'lg:col-span-6 space-y-3' : 'space-y-3'}>
            <WorkerSupportMap
              site={homeData?.selectedSite}
              originLat={response?.originLatitude ?? origin.lat}
              originLng={response?.originLongitude ?? origin.lng}
              originLabel={response?.originLabel ?? origin.label}
              originSource={response?.originSource ?? origin.mode}
              facilities={facilities}
              selectedFacilityId={selectedFacility?.id}
              directions={directions}
              onSelectFacility={(f) => {
                setSelectedFacility(f);
              }}
              onResetFilters={resetAllFilters}
              height={viewMode === 'map' ? '560px' : '460px'}
            />

            {/* Active Route / Directions Card */}
            {(directions || directionsLoading) && selectedFacility && (
              <div className="rounded-2xl liquid-glass-panel p-4 border border-[#1F3FAC]/35 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-bold uppercase text-[#1F3FAC] dark:text-blue-400">
                      Directions to Selected Place
                    </p>
                    <h3 className="text-sm font-bold text-ink-primary">{selectedFacility.name}</h3>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setTravelMode('WALKING');
                        void loadDirections(selectedFacility, 'WALKING');
                      }}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold ${
                        travelMode === 'WALKING'
                          ? 'bg-[#1F3FAC] text-white'
                          : 'bg-surface-card border border-surface-border text-ink-secondary'
                      }`}
                    >
                      <Footprints className="w-3.5 h-3.5" />
                      <span>Walk</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTravelMode('DRIVING');
                        void loadDirections(selectedFacility, 'DRIVING');
                      }}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold ${
                        travelMode === 'DRIVING'
                          ? 'bg-[#1F3FAC] text-white'
                          : 'bg-surface-card border border-surface-border text-ink-secondary'
                      }`}
                    >
                      <Car className="w-3.5 h-3.5" />
                      <span>Drive</span>
                    </button>
                    <button
                      type="button"
                      aria-label="Close directions panel"
                      onClick={() => setDirections(null)}
                      className="p-1.5 rounded-lg hover:bg-surface-hover text-ink-muted"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {directionsLoading ? (
                  <p className="text-xs text-ink-secondary">Calculating route via OpenStreetMap OSRM...</p>
                ) : directions ? (
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <span className="px-2.5 py-1 rounded-lg bg-blue-500/12 text-blue-700 dark:text-blue-300 font-bold">
                        {directions.distanceKm.toFixed(2)} km ({Math.round(directions.distanceMeters)} m)
                      </span>
                      {directions.durationSeconds != null ? (
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 font-bold inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          ~{Math.max(1, Math.round(directions.durationSeconds / 60))} min ({directions.travelMode.toLowerCase()})
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 font-semibold">
                          Straight-line fallback · Travel time unavailable
                        </span>
                      )}
                      {directions.alternativeRoutes.length > 0 && (
                        <span className="text-ink-muted">
                          +{directions.alternativeRoutes.length} alternative route shown
                        </span>
                      )}
                    </div>

                    {directions.fallbackNotice && (
                      <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-xl p-2.5">
                        {directions.fallbackNotice}
                      </p>
                    )}

                    <div className="flex flex-wrap gap-2">
                      <a
                        href={directions.osmDirectionsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1F3FAC] hover:bg-[#2563EB] text-white text-xs font-semibold min-h-[40px]"
                      >
                        <Navigation className="w-3.5 h-3.5" />
                        <span>Open in OpenStreetMap</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                      <a
                        href={directions.geoUri}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface-card border border-surface-border hover:bg-surface-hover text-ink-primary text-xs font-semibold min-h-[40px]"
                      >
                        <MapPin className="w-3.5 h-3.5" />
                        <span>Open Device Map App</span>
                      </a>
                    </div>
                  </div>
                ) : null}
              </div>
            )}
          </div>
        )}

        {/* Facility List Cards Column */}
        {viewMode !== 'map' && (
          <div className={viewMode === 'split' ? 'lg:col-span-6 space-y-3' : 'grid grid-cols-1 md:grid-cols-2 gap-3'}>
            {loading && facilities.length === 0 ? (
              <div className="rounded-2xl liquid-glass-panel p-6 text-xs text-ink-secondary">
                Loading essential facilities around {origin.label}...
              </div>
            ) : facilities.length === 0 ? (
              <div className="rounded-2xl liquid-glass-panel p-6 text-center space-y-2">
                <p className="text-sm font-bold text-ink-primary">No Matching Places Found</p>
                <p className="text-xs text-ink-secondary">
                  Try widening your distance filter to 10 km, clearing filters, or clicking Refresh from OpenStreetMap.
                </p>
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="px-4 py-2 rounded-xl bg-[#1F3FAC] text-white text-xs font-semibold"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              facilities.map((f) => {
                const isSelected = selectedFacility?.id === f.id;
                const isUnsafe = f.verificationStatus === 'FLAGGED_UNSAFE';
                const isVerified = f.verificationStatus === 'VERIFIED';

                return (
                  <article
                    key={f.id}
                    onClick={() => setSelectedFacility(f)}
                    className={`rounded-2xl liquid-glass-panel p-4 border transition-all cursor-pointer space-y-2.5 ${
                      isSelected
                        ? 'border-[#1F3FAC] ring-2 ring-[#1F3FAC]/20'
                        : isUnsafe
                        ? 'border-rose-500/45 bg-rose-500/5'
                        : 'border-surface-border hover:border-[#1F3FAC]/40'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 mb-1">
                          <span className="px-2 py-0.5 rounded-full bg-blue-500/12 text-blue-700 dark:text-blue-300 text-[10px] font-bold">
                            {CATEGORY_OPTIONS.find((c) => c.id === f.category)?.label || f.category}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              f.ownershipType === 'GOVERNMENT'
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : 'bg-surface-card border border-surface-border text-ink-secondary'
                            }`}
                          >
                            {f.ownershipType}
                          </span>
                          {f.category === 'DRINKING_WATER' ? (
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                isVerified
                                  ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                                  : isUnsafe
                                  ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                  : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                              }`}
                            >
                              {isVerified ? 'Verified Safe Source' : isUnsafe ? 'Flagged Unsafe' : 'Unverified Water Source'}
                            </span>
                          ) : (
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                isVerified
                                  ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                                  : isUnsafe
                                  ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                  : 'bg-amber-500/12 text-amber-700 dark:text-amber-300'
                              }`}
                            >
                              {isVerified ? (
                                <ShieldCheck className="w-3 h-3" />
                              ) : isUnsafe ? (
                                <ShieldAlert className="w-3 h-3" />
                              ) : (
                                <AlertTriangle className="w-3 h-3" />
                              )}
                              {f.verificationStatus.replace(/_/g, ' ')}
                            </span>
                          )}
                        </div>
                        <h3 className="text-sm font-bold text-ink-primary">{f.name}</h3>
                        <p className="text-xs text-ink-secondary mt-0.5">
                          {[f.addressLine, f.locality, f.district, f.pincode].filter(Boolean).join(', ') || 'Location details on OpenStreetMap'}
                        </p>
                      </div>

                      <div className="text-right shrink-0">
                        {f.distanceKm != null && (
                          <span className="inline-block px-2.5 py-1 rounded-xl bg-surface-card border border-surface-border text-xs font-bold text-ink-primary">
                            {f.distanceKm.toFixed(2)} km
                          </span>
                        )}
                        {f.providerRating != null && (
                          <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 flex items-center justify-end gap-0.5 mt-1">
                            <Star className="w-3 h-3 fill-current" />
                            {f.providerRating}
                            {f.providerReviewCount ? ` (${f.providerReviewCount})` : ''}
                          </p>
                        )}
                      </div>
                    </div>

                    {f.description && <p className="text-xs text-ink-secondary">{f.description}</p>}

                    {/* Explicit Facts & Honesty Badges */}
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-ink-secondary">
                      {f.priceRangeLabel && (
                        <span className="px-2 py-0.5 rounded-lg bg-surface-card border border-surface-border font-semibold text-ink-primary">
                          {f.priceRangeLabel}
                        </span>
                      )}
                      {f.vegetarianOption && (
                        <span className="px-2 py-0.5 rounded-lg bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 font-semibold">
                          Veg Available
                        </span>
                      )}
                      {f.nonVegetarianOption && (
                        <span className="px-2 py-0.5 rounded-lg bg-orange-500/12 text-orange-700 dark:text-orange-300 font-semibold">
                          Non-Veg Available
                        </span>
                      )}
                      {f.category === 'ACCOMMODATION' && (
                        <span className="px-2 py-0.5 rounded-lg bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 font-semibold">
                          {f.availabilityConfirmedByProvider
                            ? `Room Status: ${f.availabilityStatus.replace(/_/g, ' ')}`
                            : 'Availability Unconfirmed — Verify with provider'}
                        </span>
                      )}
                      {f.operatingHours && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {f.operatingHours}
                        </span>
                      )}
                      {f.emergencyPhone && (
                        <a
                          href={`tel:${f.emergencyPhone}`}
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 font-bold hover:underline"
                        >
                          <Phone className="w-3 h-3" />
                          Emergency: {f.emergencyPhone}
                        </a>
                      )}
                      {f.contactPhone && (
                        <a
                          href={`tel:${f.contactPhone}`}
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 text-[#1F3FAC] dark:text-blue-400 font-semibold hover:underline"
                        >
                          <Phone className="w-3 h-3" />
                          {f.contactPhone}
                        </a>
                      )}
                    </div>

                    {/* Footer Actions & Reliability Metadata */}
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="pt-2 border-t border-surface-border flex flex-wrap items-center justify-between gap-2"
                    >
                      <span className="text-[10.5px] text-ink-muted">
                        Source: {f.dataProvider.replace(/_/g, ' ')}
                        {f.openIssueCount > 0 ? ` · ${f.openIssueCount} open report(s)` : ''}
                      </span>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void loadDirections(f, travelMode)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#1F3FAC] hover:bg-[#2563EB] text-white text-xs font-semibold min-h-[36px]"
                        >
                          <Navigation className="w-3.5 h-3.5" />
                          <span>Directions</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleToggleSave(f)}
                          aria-pressed={f.savedByWorker}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold min-h-[36px] border ${
                            f.savedByWorker
                              ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-700 dark:text-emerald-300'
                              : 'bg-surface-card border-surface-border text-ink-primary hover:bg-surface-hover'
                          }`}
                        >
                          {f.savedByWorker ? (
                            <BookmarkCheck className="w-3.5 h-3.5" />
                          ) : (
                            <Bookmark className="w-3.5 h-3.5" />
                          )}
                          <span>{f.savedByWorker ? 'Saved' : 'Save'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setIssueFacility(f)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-surface-card border border-surface-border hover:border-rose-500/40 hover:text-rose-600 text-ink-secondary text-xs font-semibold min-h-[36px]"
                        >
                          <Flag className="w-3.5 h-3.5" />
                          <span>Report</span>
                        </button>

                        {canVerifyFacility && (
                          <button
                            type="button"
                            onClick={() => {
                              setVerifyTarget(f);
                              setVerifyStatus(
                                f.verificationStatus === 'VERIFIED' ? 'VERIFIED' : 'VERIFIED'
                              );
                              setVerifyAvailStatus(
                                f.availabilityConfirmedByProvider
                                  ? f.availabilityStatus
                                  : 'CONFIRMED_AVAILABLE'
                              );
                              setVerifyConfirmed(true);
                              setVerifyHours(f.operatingHours || '');
                              setVerifyPrice(f.priceRangeLabel || '');
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-500/12 border border-emerald-500/30 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-semibold min-h-[36px]"
                          >
                            <PencilLine className="w-3.5 h-3.5" />
                            <span>Verify</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Report Unsafe / Closed / Overpriced Facility Modal */}
      <Modal
        isOpen={Boolean(issueFacility)}
        onClose={() => setIssueFacility(null)}
        title="Report Facility Issue"
        subtitle={issueFacility ? `${issueFacility.name} (${issueFacility.facilityCode})` : undefined}
      >
        <form onSubmit={handleSubmitIssue} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-ink-primary mb-1">
                Issue Category
              </label>
              <CustomSelect
                aria-label="Issue Category"
                value={issueType}
                onChange={(e) => setIssueType(e.target.value as FacilityIssueType)}
                className="w-full rounded-xl px-3 py-2 text-xs min-h-[40px]"
                options={[
                  { value: 'UNSAFE_WATER', label: 'Unsafe / Contaminated Water' },
                  { value: 'NON_FUNCTIONAL', label: 'Non-Functional / Damaged' },
                  { value: 'CLOSED_PERMANENTLY', label: 'Permanently Closed' },
                  { value: 'WRONG_LOCATION', label: 'Wrong Map Coordinates' },
                  { value: 'OVERPRICED', label: 'Overpriced Beyond Listed Rate' },
                  { value: 'HYGIENE_CONCERN', label: 'Hygiene / Sanitation Hazard' },
                  { value: 'EMERGENCY_HAZARD', label: 'Emergency Safety Hazard' },
                  { value: 'OTHER', label: 'Other Concern' },
                ]}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink-primary mb-1">
                Severity
              </label>
              <CustomSelect
                aria-label="Issue Severity"
                value={issueSeverity}
                onChange={(e) => setIssueSeverity(e.target.value as FacilityIssueSeverity)}
                className="w-full rounded-xl px-3 py-2 text-xs min-h-[40px]"
                options={[
                  { value: 'LOW', label: 'Low' },
                  { value: 'MEDIUM', label: 'Medium' },
                  { value: 'HIGH', label: 'High' },
                  { value: 'CRITICAL', label: 'Critical (Immediate Safety)' },
                ]}
              />
            </div>
          </div>

          <div>
            <label htmlFor="ws-issue-desc" className="block text-xs font-semibold text-ink-primary mb-1">
              Details for Site Supervisors &amp; Safety Team
            </label>
            <textarea
              id="ws-issue-desc"
              required
              rows={3}
              placeholder="Describe what you observed (e.g., water tap broken, shop closed, unsafe condition)..."
              value={issueDesc}
              onChange={(e) => setIssueDesc(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-card border border-surface-border text-xs text-ink-primary"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIssueFacility(null)}
              className="px-4 py-2 rounded-full border border-surface-border text-xs font-semibold text-ink-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submittingIssue}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-semibold"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{submittingIssue ? 'Submitting...' : 'Submit Safety Report'}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Operator: Register Curated Facility Modal */}
      <Modal
        isOpen={createFacilityOpen}
        onClose={() => setCreateFacilityOpen(false)}
        title="Register Verified Essential Facility"
        subtitle={`Anchored to ${origin.label}`}
        maxWidth="lg"
      >
        <form onSubmit={handleCreateCuratedFacility} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-ink-primary mb-1">Facility Name</label>
            <input
              required
              value={newFacForm.name}
              onChange={(e) => setNewFacForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="e.g. Anna Nagar Metro RO Drinking Water Booth"
              className="w-full px-3 py-2 rounded-xl bg-surface-card border border-surface-border text-ink-primary"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-ink-primary mb-1">Category</label>
              <CustomSelect
                aria-label="New Facility Category"
                value={newFacForm.category}
                onChange={(e) =>
                  setNewFacForm((p) => ({ ...p, category: e.target.value as FacilityCategory }))
                }
                className="w-full rounded-xl px-3 py-2 text-xs min-h-[40px]"
                options={CATEGORY_OPTIONS.map((c) => ({ value: c.id, label: c.label }))}
              />
            </div>

            <div>
              <label className="block font-semibold text-ink-primary mb-1">Ownership Type</label>
              <CustomSelect
                aria-label="New Facility Ownership"
                value={newFacForm.ownershipType}
                onChange={(e) =>
                  setNewFacForm((p) => ({
                    ...p,
                    ownershipType: e.target.value as FacilityOwnershipType,
                  }))
                }
                className="w-full rounded-xl px-3 py-2 text-xs min-h-[40px]"
                options={[
                  { value: 'GOVERNMENT', label: 'Government' },
                  { value: 'PRIVATE', label: 'Private' },
                  { value: 'NGO', label: 'NGO / Charity' },
                  { value: 'COMMUNITY', label: 'Community' },
                ]}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-ink-primary mb-1">Street Address</label>
              <input
                value={newFacForm.addressLine}
                onChange={(e) => setNewFacForm((p) => ({ ...p, addressLine: e.target.value }))}
                placeholder="Street, junction, or landmark"
                className="w-full px-3 py-2 rounded-xl bg-surface-card border border-surface-border text-ink-primary"
              />
            </div>
            <div>
              <label className="block font-semibold text-ink-primary mb-1">PIN Code</label>
              <input
                value={newFacForm.pincode}
                onChange={(e) => setNewFacForm((p) => ({ ...p, pincode: e.target.value }))}
                placeholder={homeData?.selectedSite?.pincode || '600040'}
                className="w-full px-3 py-2 rounded-xl bg-surface-card border border-surface-border text-ink-primary"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-ink-primary mb-1">Price / Fee</label>
              <input
                value={newFacForm.priceRangeLabel}
                onChange={(e) =>
                  setNewFacForm((p) => ({ ...p, priceRangeLabel: e.target.value }))
                }
                placeholder="Free / INR 20"
                className="w-full px-3 py-2 rounded-xl bg-surface-card border border-surface-border text-ink-primary"
              />
            </div>
            <div>
              <label className="block font-semibold text-ink-primary mb-1">Operating Hours</label>
              <input
                value={newFacForm.operatingHours}
                onChange={(e) =>
                  setNewFacForm((p) => ({ ...p, operatingHours: e.target.value }))
                }
                className="w-full px-3 py-2 rounded-xl bg-surface-card border border-surface-border text-ink-primary"
              />
            </div>
            <div>
              <label className="block font-semibold text-ink-primary mb-1">Contact Phone</label>
              <input
                value={newFacForm.contactPhone}
                onChange={(e) => setNewFacForm((p) => ({ ...p, contactPhone: e.target.value }))}
                placeholder="+91 ..."
                className="w-full px-3 py-2 rounded-xl bg-surface-card border border-surface-border text-ink-primary"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 font-medium text-ink-primary cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={newFacForm.availabilityConfirmedByProvider}
              onChange={(e) =>
                setNewFacForm((p) => ({ ...p, availabilityConfirmedByProvider: e.target.checked }))
              }
            />
            <span>Confirmed active/available by site team</span>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateFacilityOpen(false)}
              className="px-4 py-2 rounded-full border border-surface-border text-ink-secondary font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submittingCreate}
              className="px-4 py-2 rounded-full bg-[#1F3FAC] text-white font-semibold disabled:opacity-60"
            >
              {submittingCreate ? 'Saving...' : 'Publish Verified Facility'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Operator: Verify / Update Facility Modal */}
      <Modal
        isOpen={Boolean(verifyTarget)}
        onClose={() => setVerifyTarget(null)}
        title="Verify Essential Facility"
        subtitle={verifyTarget ? `${verifyTarget.name} (${verifyTarget.facilityCode})` : undefined}
        maxWidth="md"
      >
        <form onSubmit={handleVerifySubmit} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-ink-primary mb-1">Verification Status</label>
            <CustomSelect
              aria-label="Facility Verification Status"
              value={verifyStatus}
              onChange={(e) => setVerifyStatus(e.target.value as FacilityVerificationStatus)}
              className="w-full rounded-xl px-3 py-2 text-xs min-h-[40px]"
              options={[
                { value: 'VERIFIED', label: 'VERIFIED (Safe & Active)' },
                { value: 'NEEDS_VERIFICATION', label: 'NEEDS VERIFICATION' },
                { value: 'FLAGGED_UNSAFE', label: 'FLAGGED UNSAFE' },
                { value: 'OUT_OF_SERVICE', label: 'OUT OF SERVICE' },
              ]}
            />
          </div>

          <div>
            <label className="block font-semibold text-ink-primary mb-1">Availability Status</label>
            <CustomSelect
              aria-label="Facility Availability Status"
              value={verifyAvailStatus}
              onChange={(e) => setVerifyAvailStatus(e.target.value as FacilityAvailabilityStatus)}
              className="w-full rounded-xl px-3 py-2 text-xs min-h-[40px]"
              options={[
                { value: 'CONFIRMED_AVAILABLE', label: 'Confirmed Available' },
                { value: 'LIMITED', label: 'Limited Capacity' },
                { value: 'UNAVAILABLE', label: 'Unavailable' },
                { value: 'UNKNOWN', label: 'Unknown' },
              ]}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-ink-primary mb-1">Hours</label>
              <input
                value={verifyHours}
                onChange={(e) => setVerifyHours(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-surface-card border border-surface-border text-ink-primary"
              />
            </div>
            <div>
              <label className="block font-semibold text-ink-primary mb-1">Price / Fee</label>
              <input
                value={verifyPrice}
                onChange={(e) => setVerifyPrice(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-surface-card border border-surface-border text-ink-primary"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 font-medium text-ink-primary cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={verifyConfirmed}
              onChange={(e) => setVerifyConfirmed(e.target.checked)}
            />
            <span>Provider availability confirmed</span>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setVerifyTarget(null)}
              className="px-4 py-2 rounded-full border border-surface-border text-ink-secondary font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submittingVerify}
              className="px-4 py-2 rounded-full bg-emerald-600 text-white font-semibold disabled:opacity-60"
            >
              {submittingVerify ? 'Updating...' : 'Save Verification'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
