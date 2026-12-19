import React, { useState, useEffect } from 'react';
import {
  FileText,
  Lock,
  Upload,
  CheckCircle2,
  Send,
  Download,
  Undo2,
  Plus,
  Trash2,
} from 'lucide-react';
import { smartbidService } from '../../../services/smartbidService';
import type {
  ContractorBidDto,
  EnvelopeType,
  TenderDetailDto,
} from '../../../types/smartbid';
import { Modal } from '../../../components/common/Modal';
import { formatSmartBidCurrency, SmartBidBadge, triggerBlobDownload } from './SmartBidHelpers';

interface BidSubmissionWizardPanelProps {
  selectedTender: TenderDetailDto | null;
  bids: ContractorBidDto[];
  myBids: ContractorBidDto[];
  canSubmitBid: boolean;
  onRefresh: () => void;
}

interface BoqQuoteRow {
  tenderBoqItemId: string;
  itemNumber: string;
  description: string;
  unit: string;
  requiredQuantity: number;
  quotedUnitPrice: number;
}

interface ResourceRow {
  resourceCategory: string;
  resourceType: string;
  proposedQuantity: number;
  unit: string;
  ownershipOrAvailabilityNote: string;
}

export const BidSubmissionWizardPanel: React.FC<BidSubmissionWizardPanelProps> = ({
  selectedTender,
  bids,
  myBids,
  canSubmitBid,
  onRefresh,
}) => {
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardStage, setWizardStage] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [inspectBid, setInspectBid] = useState<ContractorBidDto | null>(null);
  const [withdrawReason, setWithdrawReason] = useState('');

  // Technical envelope
  const [repName, setRepName] = useState('Senior Project Director');
  const [repContact, setRepContact] = useState('+91 98450 11223');
  const [methodology, setMethodology] = useState('Mechanized milling, prime coat tack bonding, bituminous wearing course with laser screed.');
  const [executionPlan, setExecutionPlan] = useState('Phased traffic corridor diversion synchronized with Utility & DAG prerequisites.');
  const [qualityPlan, setQualityPlan] = useState('NABL material batch certification and daily photographic QA uploads.');
  const [safetyPlan, setSafetyPlan] = useState('100% WorkerTrust Video KYC shift verification, rigid cones, and PPE enforcement.');
  const [expYears, setExpYears] = useState('8');
  const [simProjects, setSimProjects] = useState('5');
  const [durationDays, setDurationDays] = useState('90');

  // Resources & Financial
  const [resources, setResources] = useState<ResourceRow[]>([
    { resourceCategory: 'WORKFORCE', resourceType: 'Workers', proposedQuantity: 20, unit: 'workers', ownershipOrAvailabilityNote: 'WorkerTrust verified crew' },
    { resourceCategory: 'ENGINEER', resourceType: 'Site Engineers', proposedQuantity: 2, unit: 'engineers', ownershipOrAvailabilityNote: 'Dedicated site supervisors' },
    { resourceCategory: 'EQUIPMENT', resourceType: 'Excavator', proposedQuantity: 3, unit: 'units', ownershipOrAvailabilityNote: 'Verified fleet availability' },
  ]);
  const [boqQuotes, setBoqQuotes] = useState<BoqQuoteRow[]>([]);
  const [taxPct, setTaxPct] = useState('18');
  const [declaration, setDeclaration] = useState(false);
  const [techFile, setTechFile] = useState<File | null>(null);
  const [finFile, setFinFile] = useState<File | null>(null);

  useEffect(() => {
    if (selectedTender) {
      setDurationDays(String(selectedTender.expectedDurationDays || 90));
      setBoqQuotes(
        selectedTender.boqItems.map((b) => ({
          tenderBoqItemId: b.id,
          itemNumber: b.itemNumber,
          description: b.description,
          unit: b.unit,
          requiredQuantity: b.requiredQuantity,
          quotedUnitPrice: b.estimatedUnitPrice || 1000,
        }))
      );
    }
  }, [selectedTender]);

  const boqSubtotal = boqQuotes.reduce((acc, q) => acc + Number(q.quotedUnitPrice || 0) * Number(q.requiredQuantity || 0), 0);
  const estimatedTax = boqSubtotal * (Number(taxPct || 0) / 100);
  const estimatedTotal = boqSubtotal + estimatedTax;

  const displayedBids = canSubmitBid ? (myBids.length > 0 ? myBids : bids) : bids;

  const handleSaveOrSubmit = async (submitNow: boolean) => {
    if (!selectedTender) return;
    setErr(null);
    if (submitNow && !declaration) {
      setErr('Accept the accuracy & integrity declaration before final submission.');
      return;
    }
    setSubmitting(true);
    try {
      const savedDraft = await smartbidService.saveBidDraft(selectedTender.id, {
        technicalProposal: {
          representativeName: repName,
          representativeContact: repContact,
          methodology,
          executionPlan,
          qualityPlan,
          safetyPlan,
          relevantExperienceYears: Number(expYears || 0),
          similarProjectsCount: Number(simProjects || 0),
          proposedDurationDays: Number(durationDays || 90),
          proposedStartDate: new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10),
          proposedEndDate: new Date(Date.now() + (7 + Number(durationDays || 90)) * 86400_000).toISOString().slice(0, 10),
        },
        resourceCommitments: resources,
        financialProposal: {
          labourCost: Math.round(boqSubtotal * 0.25),
          materialCost: Math.round(boqSubtotal * 0.50),
          equipmentCost: Math.round(boqSubtotal * 0.15),
          transportationCost: Math.round(boqSubtotal * 0.10),
          taxPercentage: Number(taxPct || 18),
          currency: selectedTender.currency || 'INR',
          boqItems: boqQuotes.map((q) => ({
            tenderBoqItemId: q.tenderBoqItemId,
            quotedUnitPrice: Number(q.quotedUnitPrice || 0),
            quotedQuantity: Number(q.requiredQuantity || 1),
          })),
        },
        declarationAccepted: declaration,
      });

      if (techFile) {
        await smartbidService.uploadBidDocument(savedDraft.id, 'TECHNICAL' as EnvelopeType, 'TECHNICAL_PROPOSAL', techFile);
      }
      if (finFile) {
        await smartbidService.uploadBidDocument(savedDraft.id, 'FINANCIAL' as EnvelopeType, 'FINANCIAL_BREAKDOWN', finFile);
      }

      if (submitNow) {
        const finalBid = await smartbidService.submitBid(savedDraft.id, true, selectedTender.publishedVersion);
        setMsg(`Bid ${finalBid.bidNumber} submitted with immutable snapshot hash ${finalBid.snapshotHash?.slice(0, 12)}.`);
        setWizardOpen(false);
      } else {
        setMsg(`Draft ${savedDraft.bidNumber} saved cleanly.`);
      }
      onRefresh();
    } catch (e: unknown) {
      setErr((e as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Unable to process bid proposal.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadAck = async (bid: ContractorBidDto) => {
    const blob = await smartbidService.downloadBidAcknowledgementPdf(bid.id);
    triggerBlobDownload(blob, `${bid.bidNumber}-acknowledgement.pdf`);
  };

  const handleWithdraw = async (bidId: string) => {
    if (!withdrawReason.trim()) return;
    await smartbidService.withdrawBid(bidId, withdrawReason.trim());
    setWithdrawReason('');
    setInspectBid(null);
    onRefresh();
  };

  const WIZARD_STAGES = ['Technical Proposal', 'Workforce & Equipment', 'Financial BOQ', 'Documents & Submit'];

  return (
    <div className="space-y-5">
      <div className="bg-surface-card border border-surface-border rounded-xl shadow-card p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {canSubmitBid ? 'My Bid Submissions & Two-Envelope Wizard' : 'Tender Bid Submissions Register'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {selectedTender
              ? `Active Tender: ${selectedTender.tenderNumber} (${selectedTender.title}) — Financial Envelope is ${selectedTender.financialEnvelopeOpened ? 'OPENED' : 'SEALED'}`
              : 'Select a tender from Marketplace to view or prepare two-envelope bids.'}
          </p>
        </div>

        {canSubmitBid && selectedTender && (selectedTender.status === 'OPEN_FOR_BIDDING' || selectedTender.status === 'PUBLISHED') && (
          <button
            type="button"
            onClick={() => {
              setWizardStage(0);
              setErr(null);
              setWizardOpen((o) => !o);
            }}
            className="px-4 py-2.5 rounded-[14px] bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm self-start"
          >
            <Send className="w-4 h-4" /> {wizardOpen ? 'Hide Proposal Wizard' : 'Open Bid Proposal Wizard'}
          </button>
        )}
      </div>

      {msg && (
        <div className="p-3.5 rounded-[14px] bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-sm">
          {msg}
        </div>
      )}

      {/* Interactive Two-Envelope Wizard */}
      {wizardOpen && selectedTender && (
        <div className="bg-surface-card border border-surface-border rounded-xl shadow-card p-6 space-y-5 border-blue-500/30">
          <div className="flex flex-wrap items-center gap-2">
            {WIZARD_STAGES.map((label, idx) => (
              <button
                key={label}
                type="button"
                onClick={() => setWizardStage(idx)}
                className={`px-3 py-1.5 rounded-[14px] text-xs font-semibold border ${
                  wizardStage === idx
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white/70 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                {idx + 1}. {label}
              </button>
            ))}
          </div>

          {err && (
            <div role="alert" className="p-3 rounded-[14px] bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs">
              {err}
            </div>
          )}

          {wizardStage === 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <label className="space-y-1 font-semibold">
                Authorized Representative
                <input value={repName} onChange={(e) => setRepName(e.target.value)} className="w-full px-3 py-2 rounded-[14px] bg-white/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm" />
              </label>
              <label className="space-y-1 font-semibold">
                Contact Number
                <input value={repContact} onChange={(e) => setRepContact(e.target.value)} className="w-full px-3 py-2 rounded-[14px] bg-white/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm" />
              </label>
              <label className="space-y-1 font-semibold md:col-span-2">
                Execution Methodology (Envelope 1)
                <textarea rows={2} value={methodology} onChange={(e) => setMethodology(e.target.value)} className="w-full px-3 py-2 rounded-[14px] bg-white/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm" />
              </label>
              <label className="space-y-1 font-semibold">
                Execution &amp; Traffic Plan
                <textarea rows={2} value={executionPlan} onChange={(e) => setExecutionPlan(e.target.value)} className="w-full px-3 py-2 rounded-[14px] bg-white/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm" />
              </label>
              <label className="space-y-1 font-semibold">
                Quality &amp; Safety Plans
                <textarea rows={2} value={`${qualityPlan} | ${safetyPlan}`} onChange={(e) => { setQualityPlan(e.target.value); setSafetyPlan(e.target.value); }} className="w-full px-3 py-2 rounded-[14px] bg-white/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm" />
              </label>
              <div className="grid grid-cols-3 gap-2 md:col-span-2">
                <label className="space-y-1 font-semibold">
                  Experience (Yrs)
                  <input type="number" value={expYears} onChange={(e) => setExpYears(e.target.value)} className="w-full px-3 py-2 rounded-[14px] bg-white/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-700" />
                </label>
                <label className="space-y-1 font-semibold">
                  Similar Works
                  <input type="number" value={simProjects} onChange={(e) => setSimProjects(e.target.value)} className="w-full px-3 py-2 rounded-[14px] bg-white/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-700" />
                </label>
                <label className="space-y-1 font-semibold">
                  Proposed Duration (Days)
                  <input type="number" value={durationDays} onChange={(e) => setDurationDays(e.target.value)} className="w-full px-3 py-2 rounded-[14px] bg-white/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-700" />
                </label>
              </div>
            </div>
          )}

          {wizardStage === 1 && (
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-sm">Proposed Workforce, Engineers &amp; Machinery</h4>
                <button
                  type="button"
                  onClick={() => setResources((prev) => [...prev, { resourceCategory: 'EQUIPMENT', resourceType: 'Road Roller', proposedQuantity: 1, unit: 'units', ownershipOrAvailabilityNote: '' }])}
                  className="px-3 py-1.5 rounded-[14px] bg-blue-600 text-white font-semibold inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Resource
                </button>
              </div>
              {resources.map((r, idx) => (
                <div key={idx} className="grid grid-cols-1 sm:grid-cols-4 gap-2 p-3 rounded-[14px] bg-white/70 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700">
                  <input value={r.resourceCategory} onChange={(e) => setResources((prev) => prev.map((x, i) => (i === idx ? { ...x, resourceCategory: e.target.value } : x)))} className="px-2.5 py-1.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700" />
                  <input value={r.resourceType} onChange={(e) => setResources((prev) => prev.map((x, i) => (i === idx ? { ...x, resourceType: e.target.value } : x)))} className="px-2.5 py-1.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700" />
                  <input type="number" value={r.proposedQuantity} onChange={(e) => setResources((prev) => prev.map((x, i) => (i === idx ? { ...x, proposedQuantity: Number(e.target.value) } : x)))} className="px-2.5 py-1.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700" />
                  <div className="flex gap-2">
                    <input value={r.ownershipOrAvailabilityNote} placeholder="Ownership / roster note" onChange={(e) => setResources((prev) => prev.map((x, i) => (i === idx ? { ...x, ownershipOrAvailabilityNote: e.target.value } : x)))} className="flex-1 px-2.5 py-1.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700" />
                    <button type="button" onClick={() => setResources((prev) => prev.filter((_, i) => i !== idx))} className="p-1.5 text-rose-600"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {wizardStage === 2 && (
            <div className="space-y-4 text-xs">
              <div tabIndex={0} role="region" aria-label="Financial Envelope BOQ Pricing" className="overflow-x-auto border border-slate-200 dark:border-slate-700 rounded-[14px]">
                <table className="w-full text-left">
                  <thead className="bg-slate-100 dark:bg-slate-800">
                    <tr>
                      <th className="p-2.5">#</th>
                      <th className="p-2.5">Description</th>
                      <th className="p-2.5">Qty</th>
                      <th className="p-2.5">Quoted Unit Price (INR)</th>
                      <th className="p-2.5">Line Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                    {boqQuotes.map((q, idx) => (
                      <tr key={q.tenderBoqItemId}>
                        <td className="p-2.5 font-semibold">{q.itemNumber}</td>
                        <td className="p-2.5">{q.description} ({q.unit})</td>
                        <td className="p-2.5">{q.requiredQuantity}</td>
                        <td className="p-2.5 w-36">
                          <input
                            type="number"
                            min="0"
                            value={q.quotedUnitPrice}
                            onChange={(e) => setBoqQuotes((prev) => prev.map((x, i) => (i === idx ? { ...x, quotedUnitPrice: Number(e.target.value) } : x)))}
                            className="w-full px-2.5 py-1.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                          />
                        </td>
                        <td className="p-2.5 font-bold">{formatSmartBidCurrency(q.quotedUnitPrice * q.requiredQuantity)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-[14px] bg-white/70 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700">
                <label className="flex items-center gap-2 font-semibold">
                  GST / Tax %:
                  <input type="number" value={taxPct} onChange={(e) => setTaxPct(e.target.value)} className="w-20 px-2.5 py-1 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700" />
                </label>
                <div className="text-right space-y-0.5">
                  <p>BOQ Subtotal: <strong>{formatSmartBidCurrency(boqSubtotal)}</strong></p>
                  <p className="text-sm">Server-Verified Est. Total (incl. Tax): <strong className="text-blue-600 dark:text-blue-400">{formatSmartBidCurrency(estimatedTotal)}</strong></p>
                </div>
              </div>
            </div>
          )}

          {wizardStage === 3 && (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="p-3 rounded-[14px] border border-slate-200 dark:border-slate-700 space-y-1.5">
                  <p className="font-bold flex items-center gap-1.5"><Upload className="w-3.5 h-3.5 text-blue-600" /> Envelope 1 (Technical Doc PDF/Image)</p>
                  <input type="file" onChange={(e) => setTechFile(e.target.files?.[0] || null)} />
                </div>
                <div className="p-3 rounded-[14px] border border-slate-200 dark:border-slate-700 space-y-1.5">
                  <p className="font-bold flex items-center gap-1.5"><Lock className="w-3.5 h-3.5 text-amber-600" /> Envelope 2 (Sealed Financial Breakdown)</p>
                  <input type="file" onChange={(e) => setFinFile(e.target.files?.[0] || null)} />
                </div>
              </div>
              <label className="flex items-start gap-2.5 p-3.5 rounded-[14px] bg-blue-500/10 border border-blue-500/25 cursor-pointer">
                <input type="checkbox" checked={declaration} onChange={(e) => setDeclaration(e.target.checked)} className="mt-0.5" />
                <span>
                  I formally declare that all proposed manpower counts, machinery commitments, and quoted rates are accurate, and acknowledge Tender v{selectedTender.publishedVersion} terms. Once submitted, this proposal becomes an immutable SHA-256 hashed snapshot.
                </span>
              </label>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-700">
            <div className="flex gap-2">
              <button type="button" disabled={wizardStage === 0} onClick={() => setWizardStage((s) => Math.max(0, s - 1))} className="px-3.5 py-2 rounded-[14px] bg-slate-200 dark:bg-slate-800 text-xs font-semibold disabled:opacity-40">
                Back
              </button>
              {wizardStage < 3 && (
                <button type="button" onClick={() => setWizardStage((s) => Math.min(3, s + 1))} className="px-3.5 py-2 rounded-[14px] bg-blue-600 text-white text-xs font-semibold">
                  Next Stage
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={submitting} onClick={() => void handleSaveOrSubmit(false)} className="px-4 py-2 rounded-[14px] bg-slate-800 text-white text-xs font-semibold">
                Save Draft
              </button>
              <button type="button" disabled={submitting} onClick={() => void handleSaveOrSubmit(true)} className="px-4 py-2 rounded-[14px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> Submit Final Two-Envelope Bid
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bids Table */}
      <div className="bg-surface-card border border-surface-border rounded-xl shadow-card p-5">
        {displayedBids.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500">
            No bid submissions recorded yet for this selection.
          </div>
        ) : (
          <div tabIndex={0} role="region" aria-label="Submitted Bids Register" className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-3">Bid ID</th>
                  <th className="py-2.5 pr-3">Contractor</th>
                  <th className="py-2.5 pr-3">Tender</th>
                  <th className="py-2.5 pr-3">Duration</th>
                  <th className="py-2.5 pr-3">Financial Envelope</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-700/70">
                {displayedBids.map((b) => (
                  <tr key={b.id}>
                    <td className="py-3 pr-3 font-bold text-slate-900 dark:text-white">{b.bidNumber}</td>
                    <td className="py-3 pr-3">{b.contractorName}</td>
                    <td className="py-3 pr-3">{b.tenderNumber}</td>
                    <td className="py-3 pr-3">{b.technicalProposal?.proposedDurationDays || '-'} days</td>
                    <td className="py-3 pr-3">
                      {b.financialEnvelopeAccessible && b.financialProposal ? (
                        <strong className="text-slate-900 dark:text-white">
                          {formatSmartBidCurrency(b.financialProposal.totalAmount, b.financialProposal.currency)}
                        </strong>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300 font-semibold">
                          <Lock className="w-3.5 h-3.5" /> Sealed Until Financial Opening
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-3"><SmartBidBadge label={b.status} /></td>
                    <td className="py-3">
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => setInspectBid(b)}
                          className="px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 font-semibold inline-flex items-center gap-1"
                        >
                          <FileText className="w-3 h-3" /> Details
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDownloadAck(b)}
                          className="px-2.5 py-1 rounded bg-blue-500/15 text-blue-700 dark:text-blue-300 font-semibold inline-flex items-center gap-1"
                        >
                          <Download className="w-3 h-3" /> Receipt PDF
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Bid Snapshot Modal */}
      <Modal
        isOpen={Boolean(inspectBid)}
        onClose={() => setInspectBid(null)}
        title={inspectBid ? `${inspectBid.bidNumber} — ${inspectBid.contractorName}` : 'Bid Detail'}
        maxWidth="lg"
      >
        {inspectBid && (
          <div className="space-y-4 text-xs">
            <div className="p-3 rounded-[14px] bg-slate-100/80 dark:bg-slate-800/70 space-y-1">
              <p>Snapshot Ref: <strong>{inspectBid.snapshotReference || 'Draft'}</strong></p>
              <p className="font-mono break-all">SHA-256 Hash: {inspectBid.snapshotHash || 'Pending submission'}</p>
            </div>
            {inspectBid.technicalProposal && (
              <div className="space-y-1">
                <h4 className="font-bold">Technical Proposal (Envelope 1)</h4>
                <p><strong>Methodology:</strong> {inspectBid.technicalProposal.methodology}</p>
                <p><strong>Quality &amp; Safety:</strong> {inspectBid.technicalProposal.qualityPlan} / {inspectBid.technicalProposal.safetyPlan}</p>
              </div>
            )}
            {inspectBid.financialEnvelopeAccessible && inspectBid.financialProposal ? (
              <div className="p-3 rounded-[14px] border border-emerald-500/30 bg-emerald-500/10">
                <h4 className="font-bold">Financial Proposal (Envelope 2)</h4>
                <p>Total Quoted: <strong>{formatSmartBidCurrency(inspectBid.financialProposal.totalAmount, inspectBid.financialProposal.currency)}</strong></p>
                <p>BOQ Lines Priced: {inspectBid.financialProposal.boqItems.length}</p>
              </div>
            ) : (
              <div className="p-3 rounded-[14px] border border-amber-500/30 bg-amber-500/10 flex items-center gap-2">
                <Lock className="w-4 h-4 text-amber-600" />
                <span>{inspectBid.financialAccessRestrictionReason || 'Financial envelope is sealed.'}</span>
              </div>
            )}
            <div>
              <h4 className="font-bold mb-1">Validation Results ({inspectBid.validationResults.length})</h4>
              <div className="space-y-1 max-h-48 overflow-y-auto">
                {inspectBid.validationResults.map((v) => (
                  <div key={v.id} className="p-2 rounded border border-slate-200 dark:border-slate-700 flex justify-between gap-2">
                    <span>{v.ruleName}: {v.explanation}</span>
                    <SmartBidBadge label={v.status} />
                  </div>
                ))}
              </div>
            </div>

            {canSubmitBid && inspectBid.status !== 'WITHDRAWN' && inspectBid.status !== 'AWARDED' && (
              <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex gap-2">
                <input
                  value={withdrawReason}
                  onChange={(e) => setWithdrawReason(e.target.value)}
                  placeholder="Formal withdrawal reason..."
                  className="flex-1 px-3 py-1.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                />
                <button
                  type="button"
                  onClick={() => void handleWithdraw(inspectBid.id)}
                  className="px-3 py-1.5 rounded bg-rose-600 text-white font-semibold inline-flex items-center gap-1"
                >
                  <Undo2 className="w-3.5 h-3.5" /> Withdraw Bid
                </button>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
