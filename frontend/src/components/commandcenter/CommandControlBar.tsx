import React from 'react';
import { Search, SlidersHorizontal, RotateCcw } from 'lucide-react';
import { DashboardFilterParams } from '../../types/dashboard';

interface OptionItem {
  id: string;
  code: string;
  name: string;
}

interface Props {
  filters: DashboardFilterParams;
  projects: OptionItem[];
  zones: OptionItem[];
  vendors: OptionItem[];
  onChange: (next: DashboardFilterParams) => void;
  onReset: () => void;
}

export const CommandControlBar: React.FC<Props> = ({
  filters,
  projects,
  zones,
  vendors,
  onChange,
  onReset,
}) => {
  const updateField = (key: keyof DashboardFilterParams, raw: string) => {
    const val = raw === '' || raw === 'ALL' ? undefined : raw;
    onChange({ ...filters, [key]: val });
  };

  const hasActive = Object.values(filters).some((v) => v !== undefined && v !== '' && v !== 'ALL');

  return (
    <section
      aria-label="Command Telemetry Filters"
      className="bg-white rounded-2xl border border-slate-200/90 p-3 shadow-xs space-y-2.5"
    >
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-700 font-semibold shrink-0">
          <SlidersHorizontal className="w-3.5 h-3.5 text-[#2563EB]" />
          Command Scope
        </span>

        {/* Search Input */}
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={filters.search || ''}
            onChange={(e) => updateField('search', e.target.value)}
            placeholder="Filter alerts, projects, zones, or vendors..."
            className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50/70 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
          />
        </div>

        {/* Project Select */}
        <select
          aria-label="Filter Command Center by Project"
          value={filters.projectId || 'ALL'}
          onChange={(e) => updateField('projectId', e.target.value)}
          className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 font-medium max-w-[180px] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
        >
          <option value="ALL">All Projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.code} — {p.name}
            </option>
          ))}
        </select>

        {/* Work Zone Select */}
        <select
          aria-label="Filter Command Center by Work Zone"
          value={filters.workZoneId || 'ALL'}
          onChange={(e) => updateField('workZoneId', e.target.value)}
          className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 font-medium max-w-[170px] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
        >
          <option value="ALL">All Work Zones</option>
          {zones.map((z) => (
            <option key={z.id} value={z.id}>
              {z.code} — {z.name}
            </option>
          ))}
        </select>

        {/* Vendor Select */}
        <select
          aria-label="Filter Command Center by Contractor"
          value={filters.vendorId || 'ALL'}
          onChange={(e) => updateField('vendorId', e.target.value)}
          className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 font-medium max-w-[170px] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
        >
          <option value="ALL">All Contractors</option>
          {vendors.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </select>

        {/* PIN Input */}
        <input
          type="text"
          maxLength={6}
          value={filters.pincode || ''}
          onChange={(e) => updateField('pincode', e.target.value)}
          placeholder="PIN code"
          aria-label="Filter Command Center by PIN code"
          className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
        />

        {/* Work Type */}
        <select
          aria-label="Filter Command Center by Work Type"
          value={filters.workType || 'ALL'}
          onChange={(e) => updateField('workType', e.target.value)}
          className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
        >
          <option value="ALL">All Work Types</option>
          <option value="TRENCHING">Trenching</option>
          <option value="UNDERGROUND_CABLE_INSTALLATION">Underground Cable</option>
          <option value="BACKFILLING">Backfilling</option>
          <option value="ROAD_RESURFACING">Road Resurfacing</option>
          <option value="FINAL_INSPECTION">Final Inspection</option>
        </select>

        {/* Status */}
        <select
          aria-label="Filter Command Center by Execution Status"
          value={filters.status || 'ALL'}
          onChange={(e) => updateField('status', e.target.value)}
          className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
        >
          <option value="ALL">All Statuses</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="SUBMITTED_FOR_REVIEW">Awaiting QA</option>
          <option value="COMPLETED">Completed</option>
          <option value="ASSIGNED">Assigned</option>
          <option value="REJECTED">Rejected</option>
        </select>

        {/* Date Window */}
        <div className="flex items-center gap-1.5">
          <input
            type="date"
            aria-label="Filter Command Center from date"
            value={filters.startDate || ''}
            onChange={(e) => updateField('startDate', e.target.value)}
            className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
          />
          <span className="text-slate-400">to</span>
          <input
            type="date"
            aria-label="Filter Command Center to date"
            value={filters.endDate || ''}
            onChange={(e) => updateField('endDate', e.target.value)}
            className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
          />
        </div>

        {hasActive && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Clear
          </button>
        )}
      </div>
    </section>
  );
};
