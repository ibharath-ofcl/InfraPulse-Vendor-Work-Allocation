import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  Users,
  Truck,
  Plus,
} from 'lucide-react';
import { smartbidService } from '../../../services/smartbidService';
import type {
  ContractorBidDto,
  ResourceConflictDto,
  ResourceRealityReportDto,
} from '../../../types/smartbid';
import { CustomSelect } from '../../../components/common/CustomSelect';
import { SmartBidBadge } from './SmartBidHelpers';

interface ResourceRealityCheckerPanelProps {
  tenderId: string | null;
  bids: ContractorBidDto[];
  canRegisterEquipment: boolean;
}

export const ResourceRealityCheckerPanel: React.FC<ResourceRealityCheckerPanelProps> = ({
  tenderId,
  bids,
  canRegisterEquipment,
}) => {
  const [selectedBidId, setSelectedBidId] = useState<string>('');
  const [report, setReport] = useState<ResourceRealityReportDto | null>(null);
  const [tenderConflicts, setTenderConflicts] = useState<ResourceConflictDto[]>([]);
  const [loading, setLoading] = useState(false);

  // Add equipment form
  const [eqName, setEqName] = useState('');
  const [eqCategory, setEqCategory] = useState('EXCAVATOR');
  const [eqOwnership, setEqOwnership] = useState<'OWNED' | 'LEASED'>('OWNED');
  const [eqReg, setEqReg] = useState('');

  useEffect(() => {
    const valid = bids.find((b) => b.status !== 'DRAFT');
    if (valid && !bids.some((b) => b.id === selectedBidId)) {
      setSelectedBidId(valid.id);
    } else if (!valid && bids.length > 0 && !selectedBidId) {
      setSelectedBidId(bids[0].id);
    }
  }, [bids, selectedBidId]);

  useEffect(() => {
    if (!selectedBidId) return;
    setLoading(true);
    Promise.all([
      smartbidService.analyzeBidResources(selectedBidId).catch(() => null),
      tenderId ? smartbidService.listTenderResourceConflicts(tenderId).catch(() => []) : Promise.resolve([]),
    ])
      .then(([r, c]) => {
        setReport(r);
        setTenderConflicts(c);
      })
      .finally(() => setLoading(false));
  }, [selectedBidId, tenderId]);

  const handleRegisterEquipment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eqName.trim() || !report) return;
    await smartbidService.registerEquipment({
      vendorId: report.contractorId,
      equipmentName: eqName.trim(),
      equipmentCategory: eqCategory,
      registrationOrSerial: eqReg || undefined,
      ownershipType: eqOwnership,
    });
    setEqName('');
    setEqReg('');
    const updated = await smartbidService.analyzeBidResources(selectedBidId);
    setReport(updated);
  };

  return (
    <div className="space-y-5">
      <div className="liquid-glass-panel rounded-[24px] p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-teal-600 dark:text-teal-400" />
            Resource Reality Checker (WorkerTrust + Machinery Overlap Engine)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Cross-checks proposed bid manpower against verified WorkerTrust pools and machinery rosters across competing tenders &amp; active projects.
          </p>
        </div>

        {bids.length > 0 && (
          <div className="w-full md:w-72">
            <CustomSelect value={selectedBidId} onChange={(e) => setSelectedBidId(e.target.value)}>
              {bids.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.contractorName} ({b.bidNumber})
                </option>
              ))}
            </CustomSelect>
          </div>
        )}
      </div>

      {loading ? (
        <div className="liquid-glass-panel rounded-[24px] p-8 text-center text-sm text-slate-500">Running live Resource Reality analysis...</div>
      ) : !report ? (
        <div className="liquid-glass-panel rounded-[24px] p-8 text-center text-sm text-slate-500">
          Select a tender with bid proposals to verify contractor workforce &amp; equipment readiness.
        </div>
      ) : (
        <div className="space-y-5">
          {/* Privacy-safe WorkerTrust + Equipment Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="liquid-glass-panel rounded-[24px] p-4">
              <span className="text-xs text-slate-500 flex items-center gap-1"><Users className="w-3.5 h-3.5 text-blue-600" /> Verified WorkerTrust Pool</span>
              <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{report.verifiedApprovedWorkersCount}</p>
              <span className="text-xs text-slate-500">{report.assignedWorkersOverlapCount} on overlapping projects</span>
            </div>
            <div className="liquid-glass-panel rounded-[24px] p-4">
              <span className="text-xs text-slate-500">Unallocated Available Crew</span>
              <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">{report.availableVerifiedWorkersCount}</p>
              <span className="text-xs text-slate-500">Free for this corridor schedule</span>
            </div>
            <div className="liquid-glass-panel rounded-[24px] p-4">
              <span className="text-xs text-slate-500 flex items-center gap-1"><Truck className="w-3.5 h-3.5 text-amber-600" /> Verified Machinery Assets</span>
              <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{report.verifiedOwnedOrLeasedEquipmentCount}</p>
              <span className="text-xs text-slate-500">{report.equipmentAssets.length} total registered assets</span>
            </div>
            <div className="liquid-glass-panel rounded-[24px] p-4 flex flex-col justify-between">
              <span className="text-xs text-slate-500">Reality Verdict</span>
              <div className="mt-2"><SmartBidBadge label={report.overallStatus} /></div>
              <span className="text-[11px] text-slate-500 mt-1">{report.conflicts.length} active conflict(s)</span>
            </div>
          </div>

          <div className="p-3 rounded-[14px] bg-blue-500/10 border border-blue-500/25 text-xs text-blue-800 dark:text-blue-200">
            {report.privacyNotice}
          </div>

          {/* Adequacy Breakdown */}
          <div className="liquid-glass-panel rounded-[24px] p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Resource Adequacy vs Tender Requirements</h3>
            <div className="space-y-2.5">
              {report.adequacyBreakdown.map((item, i) => {
                const ratio = item.requiredMinimum > 0 ? Math.min(100, Math.round((item.proposedQuantity / item.requiredMinimum) * 100)) : 100;
                const satisfied = item.adequacyStatus !== 'NOT_SATISFIED';
                return (
                  <div key={i} className="p-3.5 rounded-[14px] bg-white/60 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <strong>{item.resourceCategory}: {item.resourceType}</strong>
                      <SmartBidBadge label={item.adequacyStatus} />
                    </div>
                    <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div className={`h-full rounded-full ${satisfied ? 'bg-emerald-500' : 'bg-rose-500'}`} style={{ width: `${ratio}%` }} />
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{item.explanation}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Conflict Matrix */}
          <div className="liquid-glass-panel rounded-[24px] p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600" /> Cross-Project &amp; Competing Tender Conflicts ({tenderConflicts.length})
            </h3>
            {tenderConflicts.length === 0 ? (
              <p className="text-xs text-emerald-700 dark:text-emerald-300">No overlapping machinery or crew double-commitments detected across this tender.</p>
            ) : (
              <div className="space-y-2.5">
                {tenderConflicts.map((c) => (
                  <div key={c.id} className="p-3.5 rounded-[14px] bg-rose-500/10 border border-rose-500/25 text-xs space-y-1">
                    <div className="flex items-center justify-between font-bold">
                      <span>{c.contractorName} ({c.bidNumber}) — {c.resourceReference}</span>
                      <SmartBidBadge label={c.severity} />
                    </div>
                    <p>{c.explanation}</p>
                    <p className="text-[11px] text-slate-500">Conflict Ref: {c.conflictingReferenceLabel} | Window: {c.conflictStart} to {c.conflictEnd}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Equipment Roster & Registration */}
          <div className="liquid-glass-panel rounded-[24px] p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Registered Equipment Inventory ({report.equipmentAssets.length})</h3>
            <div tabIndex={0} role="region" aria-label="Registered Contractor Machinery" className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500">
                    <th className="py-2 pr-3">Code</th>
                    <th className="py-2 pr-3">Equipment</th>
                    <th className="py-2 pr-3">Ownership</th>
                    <th className="py-2 pr-3">Proof Verified</th>
                    <th className="py-2">Availability</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-700/70">
                  {report.equipmentAssets.map((eq) => (
                    <tr key={eq.id}>
                      <td className="py-2 pr-3 font-mono font-semibold">{eq.equipmentCode}</td>
                      <td className="py-2 pr-3">{eq.equipmentName} ({eq.equipmentCategory})</td>
                      <td className="py-2 pr-3">{eq.ownershipType}</td>
                      <td className="py-2 pr-3"><SmartBidBadge label={eq.ownershipVerified ? 'PASS' : 'WARNING'} /></td>
                      <td className="py-2"><SmartBidBadge label={eq.availabilityStatus} /> {eq.currentProjectName ? `(${eq.currentProjectName})` : ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {canRegisterEquipment && (
              <form onSubmit={handleRegisterEquipment} className="pt-3 border-t border-slate-200 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
                <input value={eqName} onChange={(e) => setEqName(e.target.value)} required placeholder="Equipment model name" className="px-3 py-2 rounded-[14px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700" />
                <input value={eqCategory} onChange={(e) => setEqCategory(e.target.value)} placeholder="EXCAVATOR / ROAD_ROLLER" className="px-3 py-2 rounded-[14px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700" />
                <input value={eqReg} onChange={(e) => setEqReg(e.target.value)} placeholder="Serial / RC number" className="px-3 py-2 rounded-[14px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700" />
                <div className="flex gap-2">
                  <select value={eqOwnership} onChange={(e) => setEqOwnership(e.target.value as 'OWNED' | 'LEASED')} className="px-2 py-2 rounded-[14px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                    <option value="OWNED">Owned</option>
                    <option value="LEASED">Leased</option>
                  </select>
                  <button type="submit" className="px-3 py-2 rounded-[14px] bg-blue-600 text-white font-semibold inline-flex items-center gap-1">
                    <Plus className="w-3.5 h-3.5" /> Add
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
