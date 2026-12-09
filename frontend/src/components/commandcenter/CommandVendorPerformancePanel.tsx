import React from 'react';
import { HardHat } from 'lucide-react';
import { CommandVendorMetric } from '../../types/commandCenter';

interface Props {
  vendors: CommandVendorMetric[];
  onOpenVendor: (vendorId: string) => void;
}

export const CommandVendorPerformancePanel: React.FC<Props> = ({
  vendors,
  onOpenVendor,
}) => {
  return (
    <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <HardHat className="w-4 h-4 text-[#2563EB]" />
            Contractor Operational &amp; Quality Ledger
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Factual counts across assigned packages, on-time completions, QA verdicts, repeated defects, and rework actions
          </p>
        </div>
        <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
          {vendors.length} Contractors
        </span>
      </div>

      {vendors.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-500">
          No contractor metrics match the current scope.
        </div>
      ) : (
        <div className="overflow-x-auto overflow-y-auto max-h-[440px] custom-scrollbar">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 z-10 bg-slate-50">
              <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                <th className="py-2.5 px-4">Vendor</th>
                <th className="py-2.5 px-3 text-right">Assigned</th>
                <th className="py-2.5 px-3 text-right">Completed</th>
                <th className="py-2.5 px-3 text-right">On-Time</th>
                <th className="py-2.5 px-3 text-right">QA Pass / Fail</th>
                <th className="py-2.5 px-3 text-right">Repeated Defects</th>
                <th className="py-2.5 px-3 text-right">CA Open / Closed</th>
                <th className="py-2.5 px-3 text-right">Pending</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {vendors.map((v) => (
                <tr key={v.vendorId} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => onOpenVendor(v.vendorId)}
                      className="font-bold text-slate-900 hover:text-[#2563EB] text-left block"
                    >
                      {v.companyName}
                    </button>
                    <span className="text-[11px] font-mono text-slate-500">
                      {v.vendorCode} — {v.activeWorkZones} active zones
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right font-semibold text-slate-800">{v.assignedWork}</td>
                  <td className="py-3 px-3 text-right font-semibold text-emerald-700">{v.completedWork}</td>
                  <td className="py-3 px-3 text-right font-semibold text-blue-700">{v.onTimeCompleted}</td>
                  <td className="py-3 px-3 text-right font-semibold">
                    <span className="text-emerald-700">{v.passedInspections}</span>
                    <span className="text-slate-400 mx-1">/</span>
                    <span className="text-rose-700">{v.failedInspections}</span>
                  </td>
                  <td className="py-3 px-3 text-right font-semibold text-amber-700">{v.repeatedDefects}</td>
                  <td className="py-3 px-3 text-right font-semibold">
                    <span className="text-amber-700">{v.openCorrectiveActions}</span>
                    <span className="text-slate-400 mx-1">/</span>
                    <span className="text-slate-600">{v.closedCorrectiveActions}</span>
                  </td>
                  <td className="py-3 px-3 text-right font-semibold text-slate-700">{v.pendingWork}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
