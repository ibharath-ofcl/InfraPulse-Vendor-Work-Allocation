import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { LayoutGroup, motion } from 'framer-motion';
import { RefreshCw, RotateCcw, Search } from 'lucide-react';
import { publicVisionService, PublicDirectoryQuery } from '../../services/publicVisionService';
import { PublicDirectoryPage as PublicDirectoryPageDto, PublicProjectStatus } from '../../types/publicVision';
import { PublicProjectCard, formatPublicCategory } from '../../components/publicvision/PublicVisionBadges';
import { CustomSelect } from '../../components/common/CustomSelect';
import {
  APPLE_SPRING,
  LiquidSpotlightCard,
  MotionRevealSection,
  MotionStaggerCard,
  MotionStaggerGrid,
} from '../../components/common/MotionPrimitives';

const STATUS_OPTIONS: Array<{ value: '' | PublicProjectStatus; label: string }> = [
  { value: '', label: 'All statuses' },
  { value: 'IN_PROGRESS', label: 'In progress' },
  { value: 'PLANNED', label: 'Planned' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'ON_HOLD', label: 'On hold' },
  { value: 'DELAYED', label: 'Delayed' },
];

const SORT_OPTIONS: Array<{ value: NonNullable<PublicDirectoryQuery['sort']>; label: string }> = [
  { value: 'updated_desc', label: 'Recently verified' },
  { value: 'started_desc', label: 'Recently started' },
  { value: 'completion_asc', label: 'Target completion' },
  { value: 'name_asc', label: 'Project name (A-Z)' },
];

export const PublicDirectoryPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = useState(() => searchParams.get('search') || '');
  const [city, setCity] = useState(() => searchParams.get('city') || '');
  const [pincode, setPincode] = useState(() => searchParams.get('pincode') || '');
  const [category, setCategory] = useState(() => searchParams.get('category') || '');
  const [status, setStatus] = useState<'' | PublicProjectStatus>(
    () => (searchParams.get('status') as PublicProjectStatus) || ''
  );
  const [phase, setPhase] = useState<'ONGOING' | 'COMPLETED' | ''>(
    () => (searchParams.get('phase') as 'ONGOING' | 'COMPLETED') || ''
  );
  const [sort, setSort] = useState<NonNullable<PublicDirectoryQuery['sort']>>(
    () => (searchParams.get('sort') as NonNullable<PublicDirectoryQuery['sort']>) || 'updated_desc'
  );
  const [page, setPage] = useState(0);

  const [availableCategories, setAvailableCategories] = useState<string[]>([]);
  const [availableCities, setAvailableCities] = useState<string[]>([]);
  const [directoryData, setDirectoryData] = useState<PublicDirectoryPageDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load filter taxonomy once from overview
  useEffect(() => {
    publicVisionService
      .getOverview()
      .then((res) => {
        setAvailableCategories(res.availableCategories || []);
        setAvailableCities(res.availableCities || []);
      })
      .catch(() => {});
  }, []);

  const fetchDirectory = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await publicVisionService.listProjects({
        search,
        city,
        pincode,
        category,
        status,
        phase,
        sort,
        page,
        size: 9,
      });
      setDirectoryData(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load public project directory.');
    } finally {
      setLoading(false);
    }
  }, [search, city, pincode, category, status, phase, sort, page]);

  useEffect(() => {
    fetchDirectory();
  }, [fetchDirectory]);

  const handleResetFilters = () => {
    setSearch('');
    setCity('');
    setPincode('');
    setCategory('');
    setStatus('');
    setPhase('');
    setSort('updated_desc');
    setPage(0);
    setSearchParams({});
  };

  return (
    <div className="space-y-6">
      <LiquidSpotlightCard
        hoverEffect="glow-only"
        spotlightTone="adaptive"
        spotlightSize={540}
        className="rounded-3xl liquid-glass-panel"
        contentClassName="relative z-10 p-6 space-y-5"
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white">
              Public Infrastructure Project Directory
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Search and filter published infrastructure corridors across cities, PIN codes, and completion stages
            </p>
          </div>
          {directoryData && (
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 px-3 py-1.5 rounded-xl bg-white/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10">
              {directoryData.totalElements} published project{directoryData.totalElements === 1 ? '' : 's'}
            </span>
          )}
        </div>

        {/* Phase Quick Tabs with Optical Segmented Capsule */}
        <LayoutGroup id="public-directory-phase-tabs">
          <div className="liquid-glass-capsule rounded-full p-1.5 inline-flex flex-wrap items-center gap-1 max-w-full">
            {([
              { id: '', label: 'All published' },
              { id: 'ONGOING', label: 'Ongoing works' },
              { id: 'COMPLETED', label: 'Completed works' },
            ] as const).map((tab) => {
              const active = phase === tab.id;
              return (
                <motion.button
                  key={tab.id || 'all'}
                  type="button"
                  onClick={() => {
                    setPhase(tab.id);
                    setPage(0);
                  }}
                  whileHover={active ? undefined : { y: -1.5 }}
                  whileTap={{ scale: 0.97 }}
                  transition={APPLE_SPRING}
                  className={`relative px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'text-white'
                      : 'text-ink-secondary hover:text-ink-primary hover:bg-white/60 dark:hover:bg-white/10'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="public-dir-phase-pill"
                      transition={APPLE_SPRING}
                      className="absolute inset-0 rounded-full bg-[#1F3FAC] shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_2px_10px_rgba(31,63,172,0.3)] z-0"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </motion.button>
              );
            })}
          </div>
        </LayoutGroup>

        {/* Search & Filters Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="sm:col-span-2 relative">
            <Search className="w-4 h-4 text-ink-muted absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none z-10" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              placeholder="Search title, public ID, locality, or PIN..."
              className="liquid-glass-pill-input w-full pl-11 pr-4 py-2.5 text-sm rounded-full text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1F3FAC]"
            />
          </div>

          <div>
            <CustomSelect
              value={city}
              onChange={(e) => {
                setCity(e.target.value);
                setPage(0);
              }}
              aria-label="Filter by city or locality"
              className="w-full px-3 py-2.5 text-sm rounded-xl bg-white/90 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
            >
              <option value="">All cities</option>
              {availableCities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </CustomSelect>
          </div>

          <div>
            <input
              type="text"
              value={pincode}
              maxLength={10}
              onChange={(e) => {
                setPincode(e.target.value);
                setPage(0);
              }}
              placeholder="PIN code"
              aria-label="Filter by PIN code"
              className="w-full px-3 py-2.5 text-sm rounded-xl bg-white/90 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1F3FAC]"
            />
          </div>

          <div>
            <CustomSelect
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(0);
              }}
              aria-label="Filter by category"
              className="w-full px-3 py-2.5 text-sm rounded-xl bg-white/90 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
            >
              <option value="">All categories</option>
              {availableCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {formatPublicCategory(cat)}
                </option>
              ))}
            </CustomSelect>
          </div>

          <div>
            <CustomSelect
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as '' | PublicProjectStatus);
                setPage(0);
              }}
              aria-label="Filter by status"
              className="w-full px-3 py-2.5 text-sm rounded-xl bg-white/90 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value || 'all'} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </CustomSelect>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-slate-200/70 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Sort by</span>
            <CustomSelect
              value={sort}
              onChange={(e) => {
                setSort(e.target.value as NonNullable<PublicDirectoryQuery['sort']>);
                setPage(0);
              }}
              aria-label="Sort public projects"
              className="px-3 py-1.5 text-xs rounded-xl bg-white/90 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </CustomSelect>
          </div>

          <button
            type="button"
            onClick={handleResetFilters}
            className="group inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-white/80 dark:hover:bg-white/10 hover:-translate-y-0.5 transition-all"
          >
            <RotateCcw className="w-3.5 h-3.5 transition-transform duration-300 group-hover:-rotate-90" />
            <span>Reset filters</span>
          </button>
        </div>
      </LiquidSpotlightCard>

      {/* Results State */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-pulse">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-80 rounded-2xl bg-white/60 dark:bg-slate-900/60" />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-2xl liquid-glass-panel p-8 text-center space-y-4">
          <p className="text-sm font-semibold text-rose-700 dark:text-rose-400">{error}</p>
          <button
            type="button"
            onClick={fetchDirectory}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1F3FAC] text-white text-xs font-semibold"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      ) : !directoryData || directoryData.content.length === 0 ? (
        <div className="rounded-2xl liquid-glass-panel p-10 text-center space-y-3">
          <p className="text-base font-semibold text-slate-900 dark:text-white">
            No matching public projects found
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-300 max-w-md mx-auto">
            Try clearing your PIN code or city filter, or check back after internal project teams approve additional corridors for public disclosure.
          </p>
          <button
            type="button"
            onClick={handleResetFilters}
            className="px-4 py-2 rounded-xl bg-[#1F3FAC] text-white text-xs font-semibold hover:bg-[#2563EB] transition-colors"
          >
            Show all published projects
          </button>
        </div>
      ) : (
        <>
          <MotionStaggerGrid
            key={`${phase}-${status}-${sort}-${page}-${search}-${city}-${pincode}-${category}`}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
          >
            {directoryData.content.map((project) => (
              <MotionStaggerCard key={project.publicId} interactive={false}>
                <PublicProjectCard project={project} />
              </MotionStaggerCard>
            ))}
          </MotionStaggerGrid>

          {directoryData.totalPages > 1 && (
            <MotionRevealSection>
              <div className="flex items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  disabled={page === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  className="px-4 py-2 rounded-xl bg-white/85 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-white dark:hover:bg-slate-700 hover:-translate-y-0.5 hover:shadow-sm transition-all disabled:opacity-40 disabled:hover:translate-y-0"
                >
                  Previous
                </button>
                <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                  Page {directoryData.number + 1} of {directoryData.totalPages}
                </span>
                <button
                  type="button"
                  disabled={directoryData.number + 1 >= directoryData.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="px-4 py-2 rounded-xl bg-white/85 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-white dark:hover:bg-slate-700 hover:-translate-y-0.5 hover:shadow-sm transition-all disabled:opacity-40 disabled:hover:translate-y-0"
                >
                  Next
                </button>
              </div>
            </MotionRevealSection>
          )}
        </>
      )}
    </div>
  );
};
