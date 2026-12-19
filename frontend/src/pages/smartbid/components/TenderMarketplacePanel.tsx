import React, { useState } from 'react';
import {
  Search,
  MapPin,
  Clock,
  Download,
  FileText,
  MessageSquare,
  Send,
  ShieldCheck,
  CheckCircle,
} from 'lucide-react';
import { smartbidService } from '../../../services/smartbidService';
import type { TenderDetailDto, TenderSummaryDto } from '../../../types/smartbid';
import { CustomSelect } from '../../../components/common/CustomSelect';
import { Modal } from '../../../components/common/Modal';
import { formatSmartBidCurrency, SmartBidBadge, triggerBlobDownload } from './SmartBidHelpers';

interface TenderMarketplacePanelProps {
  tenders: TenderSummaryDto[];
  selectedTenderId: string | null;
  isVendor: boolean;
  canPublish: boolean;
  canCreate: boolean;
  onSelectTender: (tenderId: string) => void;
  onRefreshTenders: () => void;
  onStartBid: (tender: TenderDetailDto) => void;
}

export const TenderMarketplacePanel: React.FC<TenderMarketplacePanelProps> = ({
  tenders,
  selectedTenderId,
  isVendor,
  canPublish,
  canCreate,
  onSelectTender,
  onRefreshTenders,
  onStartBid,
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [detailModalTender, setDetailModalTender] = useState<TenderDetailDto | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Clarification form
  const [clarQuestion, setClarQuestion] = useState('');
  const [clarCategory, setClarCategory] = useState('TECHNICAL_SPECIFICATION');
  const [clarAnswerDrafts, setClarAnswerDrafts] = useState<Record<string, string>>({});

  // Addendum form
  const [addendumTitle, setAddendumTitle] = useState('');
  const [addendumDesc, setAddendumDesc] = useState('');
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const openDetail = async (tenderId: string) => {
    setLoadingDetail(true);
    onSelectTender(tenderId);
    try {
      const detail = await smartbidService.getTenderDetail(tenderId);
      setDetailModalTender(detail);
    } finally {
      setLoadingDetail(false);
    }
  };

  const filtered = tenders.filter((t) => {
    if (categoryFilter !== 'ALL' && t.category !== categoryFilter) return false;
    if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        t.tenderNumber.toLowerCase().includes(q) ||
        t.title.toLowerCase().includes(q) ||
        t.location.toLowerCase().includes(q) ||
        t.pinCode.includes(q)
      );
    }
    return true;
  });

  const handlePublishDraft = async (tenderId: string) => {
    const updated = await smartbidService.publishTender(tenderId);
    setDetailModalTender(updated);
    setActionMsg(`Published ${updated.tenderNumber} cleanly.`);
    onRefreshTenders();
  };

  const handleAskClarification = async () => {
    if (!detailModalTender || !clarQuestion.trim()) return;
    await smartbidService.askClarification(detailModalTender.id, {
      category: clarCategory,
      question: clarQuestion.trim(),
    });
    setClarQuestion('');
    const refreshed = await smartbidService.getTenderDetail(detailModalTender.id);
    setDetailModalTender(refreshed);
  };

  const handleRespondClarification = async (clarId: string, visibility: 'PUBLIC' | 'PRIVATE') => {
    if (!detailModalTender) return;
    const text = clarAnswerDrafts[clarId] || '';
    if (!text.trim()) return;
    await smartbidService.respondClarification(clarId, {
      response: text.trim(),
      visibility,
      reject: false,
    });
    const refreshed = await smartbidService.getTenderDetail(detailModalTender.id);
    setDetailModalTender(refreshed);
  };

  const handlePublishAddendum = async () => {
    if (!detailModalTender || !addendumTitle.trim() || !addendumDesc.trim()) return;
    await smartbidService.publishAddendum(detailModalTender.id, {
      title: addendumTitle.trim(),
      description: addendumDesc.trim(),
      requiresAcknowledgement: true,
    });
    setAddendumTitle('');
    setAddendumDesc('');
    const refreshed = await smartbidService.getTenderDetail(detailModalTender.id);
    setDetailModalTender(refreshed);
  };

  const handleDownloadBoq = async (tender: TenderDetailDto) => {
    const blob = await smartbidService.downloadBoqCsv(tender.id);
    triggerBlobDownload(blob, `${tender.tenderNumber}-BOQ.csv`);
  };

  return (
    <div className="space-y-5">
      {/* Filter Bar */}
      <div className="bg-surface-card border border-surface-border rounded-xl shadow-card p-4 flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Tender ID, project title, corridor, or PIN code..."
            className="w-full pl-10 pr-4 py-2.5 rounded-[14px] bg-white/80 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 lg:w-96 min-w-0">
          <CustomSelect value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="w-full min-w-0 rounded-[14px]">
            <option value="ALL">All Categories</option>
            <option value="ROAD_RESURFACING">Road Resurfacing</option>
            <option value="ROAD_CONSTRUCTION">Road Construction</option>
            <option value="DRAINAGE_CONSTRUCTION">Drainage Construction</option>
            <option value="TRENCHING">Trenching</option>
            <option value="WATER_PIPELINE_INSTALLATION">Water Pipeline</option>
          </CustomSelect>
          <CustomSelect value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-full min-w-0 rounded-[14px]">
            <option value="ALL">All Statuses</option>
            <option value="OPEN_FOR_BIDDING">Open For Bidding</option>
            <option value="UNDER_EVALUATION">Under Evaluation</option>
            <option value="AWARDED">Awarded</option>
            {!isVendor && <option value="DRAFT">Draft</option>}
          </CustomSelect>
        </div>
      </div>

      {/* Cards Grid */}
      {filtered.length === 0 ? (
        <div className="bg-surface-card border border-surface-border rounded-xl shadow-card p-8 text-center text-sm text-slate-500">
          No tenders match the active filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filtered.map((t) => {
            const selected = selectedTenderId === t.id;
            return (
              <div
                key={t.id}
                className={`bg-surface-card rounded-xl shadow-card p-5 space-y-4 transition-all border ${
                  selected ? 'border-blue-500 ring-2 ring-blue-500/20' : 'border-transparent'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold text-blue-600 dark:text-blue-400">
                      {t.tenderNumber} {t.demo ? '• [DEMO]' : ''}
                    </span>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">{t.title}</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{t.departmentName}</p>
                  </div>
                  <SmartBidBadge label={t.status} />
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs text-slate-700 dark:text-slate-300">
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    <span className="truncate">{t.location} ({t.pinCode})</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                    <span>{t.expectedDurationDays} days • Deadline {new Date(t.submissionDeadline).toLocaleDateString()}</span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 p-3 rounded-[14px] bg-white/60 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-700/70 text-xs">
                  <div>
                    <span className="text-slate-500 block">Estimate</span>
                    <strong className="text-slate-900 dark:text-white">
                      {t.budgetPublic && t.estimatedBudget !== null ? formatSmartBidCurrency(t.estimatedBudget, t.currency) : 'Undisclosed'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">BOQ / Policy</span>
                    <strong className="text-slate-900 dark:text-white">{t.boqItemCount} items • {t.evaluationPolicyType}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Bids</span>
                    <strong className="text-slate-900 dark:text-white">{t.bidCount} submitted</strong>
                  </div>
                </div>

                {t.eligibilityPreviewStatus && (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-slate-500 flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> Eligibility Preview:
                    </span>
                    <SmartBidBadge label={t.eligibilityPreviewStatus} />
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void openDetail(t.id)}
                    className="px-3.5 py-2 rounded-[14px] bg-white/80 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 inline-flex items-center gap-1.5"
                  >
                    <FileText className="w-3.5 h-3.5" /> View Tender Details
                  </button>

                  {isVendor && (t.status === 'OPEN_FOR_BIDDING' || t.status === 'PUBLISHED') && (
                    <button
                      type="button"
                      onClick={async () => {
                        onSelectTender(t.id);
                        const detail = await smartbidService.getTenderDetail(t.id);
                        onStartBid(detail);
                      }}
                      className="px-4 py-2 rounded-[14px] bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm"
                    >
                      <Send className="w-3.5 h-3.5" /> Prepare / Submit Bid
                    </button>
                  )}

                  {canPublish && t.status === 'DRAFT' && (
                    <button
                      type="button"
                      onClick={() => void handlePublishDraft(t.id)}
                      className="px-4 py-2 rounded-[14px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <CheckCircle className="w-3.5 h-3.5" /> Publish Now
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Detailed Tender Drawer / Modal */}
      <Modal
        isOpen={Boolean(detailModalTender)}
        onClose={() => setDetailModalTender(null)}
        title={detailModalTender ? `${detailModalTender.tenderNumber} — ${detailModalTender.title}` : 'Tender Details'}
        maxWidth="xl"
      >
        {loadingDetail || !detailModalTender ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading tender details...</div>
        ) : (
          <div className="space-y-5 text-sm">
            {actionMsg && (
              <div className="p-3 rounded-[14px] bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs">{actionMsg}</div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <SmartBidBadge label={detailModalTender.status} />
                <span className="text-xs text-slate-500">Published Version v{detailModalTender.publishedVersion}</span>
                {detailModalTender.boqLocked && <SmartBidBadge label="BOQ_IMMUTABLE" />}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleDownloadBoq(detailModalTender)}
                  className="px-3 py-1.5 rounded-[14px] bg-slate-100 dark:bg-slate-800 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" /> Download BOQ CSV
                </button>
                {isVendor && detailModalTender.status === 'OPEN_FOR_BIDDING' && (
                  <button
                    type="button"
                    onClick={() => {
                      const d = detailModalTender;
                      setDetailModalTender(null);
                      onStartBid(d);
                    }}
                    className="px-3.5 py-1.5 rounded-[14px] bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" /> Submit Proposal
                  </button>
                )}
              </div>
            </div>

            {detailModalTender.contractorEligibility && (
              <div className="p-3.5 rounded-[14px] bg-slate-100/80 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs space-y-1.5">
                <div className="flex items-center justify-between font-bold">
                  <span>Contractor Eligibility Check</span>
                  <SmartBidBadge label={detailModalTender.contractorEligibility.status} />
                </div>
                {detailModalTender.contractorEligibility.passedChecks.map((p, i) => (
                  <p key={i} className="text-emerald-700 dark:text-emerald-300">+ {p}</p>
                ))}
                {detailModalTender.contractorEligibility.missingItems.map((m, i) => (
                  <p key={i} className="text-amber-700 dark:text-amber-300">! {m}</p>
                ))}
                {detailModalTender.contractorEligibility.disqualifyingReasons.map((d, i) => (
                  <p key={i} className="text-rose-700 dark:text-rose-300">x {d}</p>
                ))}
              </div>
            )}

            {/* BOQ Table */}
            <div>
              <h4 className="text-xs font-bold text-slate-600 dark:text-slate-300 mb-2">Bill of Quantities ({detailModalTender.boqItems.length})</h4>
              <div tabIndex={0} role="region" aria-label="Tender BOQ Items" className="overflow-x-auto border border-slate-200 dark:border-slate-700 rounded-[14px]">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-100 dark:bg-slate-800">
                    <tr>
                      <th className="p-2.5">#</th>
                      <th className="p-2.5">Description</th>
                      <th className="p-2.5">Unit</th>
                      <th className="p-2.5">Qty</th>
                      <th className="p-2.5">Est. Unit Price</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                    {detailModalTender.boqItems.map((b) => (
                      <tr key={b.id}>
                        <td className="p-2.5 font-semibold">{b.itemNumber}</td>
                        <td className="p-2.5">{b.description}</td>
                        <td className="p-2.5">{b.unit}</td>
                        <td className="p-2.5">{b.requiredQuantity}</td>
                        <td className="p-2.5">{formatSmartBidCurrency(b.estimatedUnitPrice, detailModalTender.currency)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Evaluation Criteria & Resource Floor */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-3 rounded-[14px] border border-slate-200 dark:border-slate-700 space-y-1.5">
                <h4 className="font-bold flex items-center gap-1.5"><ShieldCheck className="w-3.5 h-3.5 text-blue-600" /> Evaluation Methodology ({detailModalTender.evaluationPolicyType})</h4>
                {detailModalTender.evaluationCriteria.map((ec) => (
                  <div key={ec.id} className="flex justify-between">
                    <span>{ec.criterionName}</span>
                    <strong>{ec.weight}%</strong>
                  </div>
                ))}
              </div>
              <div className="p-3 rounded-[14px] border border-slate-200 dark:border-slate-700 space-y-1.5">
                <h4 className="font-bold">Mandatory Resource Floor</h4>
                {detailModalTender.resourceRequirements.map((rr) => (
                  <div key={rr.id} className="flex justify-between">
                    <span>{rr.resourceCategory}: {rr.resourceType}</span>
                    <strong>{rr.minimumQuantity} {rr.unit}</strong>
                  </div>
                ))}
              </div>
            </div>

            {/* Clarifications Q&A */}
            <div className="space-y-2.5">
              <h4 className="text-xs font-bold flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-teal-600" /> Tender Clarifications ({detailModalTender.clarifications.length})
              </h4>
              {detailModalTender.clarifications.map((c) => (
                <div key={c.id} className="p-3 rounded-[14px] border border-slate-200 dark:border-slate-700 text-xs space-y-1.5">
                  <div className="flex justify-between gap-2">
                    <strong>{c.category}: {c.question}</strong>
                    <SmartBidBadge label={c.status} />
                  </div>
                  {c.response && <p className="text-teal-700 dark:text-teal-300">Authority Response: {c.response}</p>}
                  {canCreate && c.status === 'SUBMITTED' && (
                    <div className="flex gap-2 pt-1">
                      <input
                        value={clarAnswerDrafts[c.id] || ''}
                        onChange={(e) => setClarAnswerDrafts((prev) => ({ ...prev, [c.id]: e.target.value }))}
                        placeholder="Write official clarification answer..."
                        className="flex-1 px-2.5 py-1.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                      />
                      <button
                        type="button"
                        onClick={() => void handleRespondClarification(c.id, 'PUBLIC')}
                        className="px-3 py-1.5 rounded bg-blue-600 text-white font-semibold"
                      >
                        Publish Public Reply
                      </button>
                    </div>
                  )}
                </div>
              ))}

              {detailModalTender.status === 'OPEN_FOR_BIDDING' && (
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    value={clarCategory}
                    onChange={(e) => setClarCategory(e.target.value)}
                    className="sm:w-44 px-3 py-2 rounded-[14px] border border-slate-200 dark:border-slate-700 text-xs bg-white dark:bg-slate-900"
                    placeholder="Category"
                  />
                  <input
                    value={clarQuestion}
                    onChange={(e) => setClarQuestion(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-[14px] border border-slate-200 dark:border-slate-700 text-xs bg-white dark:bg-slate-900"
                    placeholder="Ask a BOQ, specification, or timeline clarification..."
                  />
                  <button
                    type="button"
                    onClick={() => void handleAskClarification()}
                    className="px-4 py-2 rounded-[14px] bg-blue-600 text-white text-xs font-semibold"
                  >
                    Ask Question
                  </button>
                </div>
              )}
            </div>

            {/* Addenda */}
            {canPublish && detailModalTender.status !== 'DRAFT' && (
              <div className="p-3 rounded-[14px] border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
                <h4 className="font-bold">Issue Formal Tender Addendum (Current v{detailModalTender.publishedVersion})</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input value={addendumTitle} onChange={(e) => setAddendumTitle(e.target.value)} placeholder="Addendum title" className="px-3 py-2 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700" />
                  <input value={addendumDesc} onChange={(e) => setAddendumDesc(e.target.value)} placeholder="Clarified change description" className="px-3 py-2 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700" />
                </div>
                <button type="button" onClick={() => void handlePublishAddendum()} className="px-3 py-1.5 rounded bg-indigo-600 text-white font-semibold">
                  Publish Addendum
                </button>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
