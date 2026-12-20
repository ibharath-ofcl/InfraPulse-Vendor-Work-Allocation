import React, { useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  Upload,
  FileSpreadsheet,
  ShieldCheck,
  Send,
} from 'lucide-react';
import { smartbidService } from '../../../services/smartbidService';
import type { EvaluationPolicyType, InfrastructureCategory, TenderDetailDto } from '../../../types/smartbid';
import { CustomSelect } from '../../../components/common/CustomSelect';
import { formatSmartBidCurrency } from './SmartBidHelpers';

interface TenderCreationWizardPanelProps {
  canPublish: boolean;
  onTenderCreated: (tender: TenderDetailDto) => void;
}

interface BoqDraftRow {
  itemNumber: string;
  description: string;
  category: string;
  unit: string;
  requiredQuantity: number;
  estimatedUnitPrice: number;
  specificationReference: string;
  mandatory: boolean;
}

interface EvalDraftRow {
  criterionName: string;
  criterionCategory: string;
  weight: number;
  scoringMethod: string;
  minimumScore: number;
  mandatory: boolean;
}

interface ResourceDraftRow {
  resourceCategory: string;
  resourceType: string;
  minimumQuantity: number;
  unit: string;
  mandatory: boolean;
}

const CATEGORIES: InfrastructureCategory[] = [
  'ROAD_CONSTRUCTION',
  'ROAD_RESURFACING',
  'TRENCHING',
  'DRAINAGE_CONSTRUCTION',
  'WATER_PIPELINE_INSTALLATION',
  'BRIDGE_CONSTRUCTION',
  'PUBLIC_BUILDING_CONSTRUCTION',
  'ELECTRICAL_INFRASTRUCTURE',
  'UNDERGROUND_UTILITY_WORK',
  'OTHER',
];

const STEPS = [
  'Basic Info',
  'Specifications',
  'Bill of Quantities',
  'Eligibility',
  'Resources',
  'Evaluation Policy',
  'Review & Publish',
];

export const TenderCreationWizardPanel: React.FC<TenderCreationWizardPanelProps> = ({
  canPublish,
  onTenderCreated,
}) => {
  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aiExtractNote, setAiExtractNote] = useState<string | null>(null);

  // Step 1: Basic Info
  const [title, setTitle] = useState('');
  const [projectName, setProjectName] = useState('');
  const [description, setDescription] = useState('');
  const [departmentName, setDepartmentName] = useState('Directorate of Urban Infrastructure');
  const [category, setCategory] = useState<InfrastructureCategory>('ROAD_RESURFACING');
  const [location, setLocation] = useState('Central Arterial Corridor');
  const [state, setState] = useState('Karnataka');
  const [district, setDistrict] = useState('Bengaluru Urban');
  const [pinCode, setPinCode] = useState('560001');
  const [estimatedBudget, setEstimatedBudget] = useState('5000000');
  const [budgetPublic, setBudgetPublic] = useState(true);
  const [expectedDurationDays, setExpectedDurationDays] = useState('90');
  const [deadlineDaysOut, setDeadlineDaysOut] = useState('21');

  // Step 2: Specs & optional doc upload
  const [scopeOfWork, setScopeOfWork] = useState('End-to-end civil execution, QA evidence logging, and corridor commissioning.');
  const [engineeringSpecs, setEngineeringSpecs] = useState('MoRTH / IS standard civil and utility engineering specifications.');
  const [safetyRequirements, setSafetyRequirements] = useState('100% WorkerTrust Video KYC & reflective PPE mandatory prior to zone access.');
  const [qualityStandards, setQualityStandards] = useState('ISO 9001 QMS + InfraPulse photo evidence inspection.');
  const [specFile, setSpecFile] = useState<File | null>(null);

  // Step 3: BOQ
  const [boqItems, setBoqItems] = useState<BoqDraftRow[]>([
    { itemNumber: '1', description: 'Earth excavation & trench grading', category: 'EARTHWORK', unit: 'Cubic metre', requiredQuantity: 500, estimatedUnitPrice: 350, specificationReference: 'MoRTH 301', mandatory: true },
    { itemNumber: '2', description: 'Bituminous surface laying', category: 'PAVEMENT', unit: 'Square metre', requiredQuantity: 2000, estimatedUnitPrice: 1450, specificationReference: 'MoRTH 507', mandatory: true },
  ]);

  // Step 4: Eligibility
  const [minExperienceYears, setMinExperienceYears] = useState('5');
  const [minApprovedWorkersElig, setMinApprovedWorkersElig] = useState('15');

  // Step 5: Resources
  const [resources, setResources] = useState<ResourceDraftRow[]>([
    { resourceCategory: 'WORKFORCE', resourceType: 'Workers', minimumQuantity: 20, unit: 'workers', mandatory: true },
    { resourceCategory: 'ENGINEER', resourceType: 'Site Engineers', minimumQuantity: 2, unit: 'engineers', mandatory: true },
    { resourceCategory: 'EQUIPMENT', resourceType: 'Excavator', minimumQuantity: 3, unit: 'units', mandatory: true },
  ]);

  // Step 6: Evaluation Methodology
  const [policyType, setPolicyType] = useState<EvaluationPolicyType>('QCBS');
  const [minTechQualScore, setMinTechQualScore] = useState('65');
  const [evalCriteria, setEvalCriteria] = useState<EvalDraftRow[]>([
    { criterionName: 'Financial Competitiveness', criterionCategory: 'FINANCIAL_COMPETITIVENESS', weight: 40, scoringMethod: 'QCBS_LOWEST_RATIO', minimumScore: 0, mandatory: false },
    { criterionName: 'Resource Adequacy & Availability', criterionCategory: 'RESOURCE_ADEQUACY', weight: 25, scoringMethod: 'RESOURCE_REALITY_CHECK', minimumScore: 60, mandatory: true },
    { criterionName: 'Technical Compliance & Safety Plan', criterionCategory: 'TECHNICAL_COMPLIANCE', weight: 25, scoringMethod: 'PLAN_COMPLETENESS', minimumScore: 60, mandatory: true },
    { criterionName: 'Delivery Schedule & Experience', criterionCategory: 'DELIVERY_SCHEDULE', weight: 10, scoringMethod: 'DURATION_BAND', minimumScore: 50, mandatory: false },
  ]);

  const weightSum = evalCriteria.reduce((acc, c) => acc + Number(c.weight || 0), 0);
  const weightValid = policyType === 'L1_LOWEST_COST' || Math.abs(weightSum - 100) < 0.01;
  const boqTotalEstimate = boqItems.reduce((acc, i) => acc + Number(i.requiredQuantity || 0) * Number(i.estimatedUnitPrice || 0), 0);

  const handleAiBoqExtract = async (file: File) => {
    setAiExtractNote('Analyzing uploaded BOQ document with SmartBid AI parser...');
    try {
      const res = await smartbidService.extractBoqViaAi({ file });
      const rows = (res.extracted_boq_items as Array<Record<string, unknown>>) || [];
      if (rows.length > 0) {
        setBoqItems(
          rows.map((r, idx) => ({
            itemNumber: String(r.item_number || idx + 1),
            description: String(r.description || 'Extracted Item'),
            category: String(r.category || 'CIVIL'),
            unit: String(r.unit || 'Unit'),
            requiredQuantity: Number(r.quantity || 1),
            estimatedUnitPrice: Number(r.estimated_unit_price || 0),
            specificationReference: `Line ${r.source_line || idx + 1}`,
            mandatory: true,
          }))
        );
        setAiExtractNote(`Extracted ${rows.length} BOQ row(s) (${String(res.extraction_status)}). Verify before publishing.`);
      } else {
        setAiExtractNote(String((res.warnings as string[])?.[0] || res.limitations || 'Manual entry required for non-CSV file.'));
      }
    } catch {
      setAiExtractNote('AI extraction unavailable; you can add BOQ items directly or upload after creation.');
    }
  };

  const handleCreate = async (andPublish: boolean) => {
    setError(null);
    if (!title.trim() || !projectName.trim()) {
      setError('Tender Title and Project Name are required.');
      setStep(0);
      return;
    }
    if (!weightValid) {
      setError(`Evaluation weights must equal 100% (currently ${weightSum}%).`);
      setStep(5);
      return;
    }

    setSubmitting(true);
    try {
      const deadlineIso = new Date(Date.now() + Math.max(1, Number(deadlineDaysOut || 21)) * 86400_000).toISOString();
      const payload = {
        title: title.trim(),
        projectName: projectName.trim(),
        description,
        departmentName,
        category,
        location,
        state,
        district,
        pinCode,
        estimatedBudget: Number(estimatedBudget || boqTotalEstimate || 1000000),
        budgetPublic,
        currency: 'INR',
        expectedDurationDays: Number(expectedDurationDays || 90),
        submissionDeadline: deadlineIso,
        scopeOfWork,
        engineeringSpecifications: engineeringSpecs,
        qualityStandards,
        safetyRequirements,
        evaluationPolicyType: policyType,
        minTechnicalQualifyingScore: Number(minTechQualScore || 60),
        boqItems: boqItems.map((b, idx) => ({ ...b, estimateVisible: budgetPublic, sortOrder: idx + 1 })),
        eligibilityCriteria: [
          { criterionName: 'Minimum Relevant Experience', criterionType: 'EXPERIENCE', mandatory: true, validationRule: 'MIN_EXPERIENCE_YEARS', minimumRequirement: minExperienceYears },
          { criterionName: 'Verified WorkerTrust Crew', criterionType: 'WORKFORCE', mandatory: true, validationRule: 'MIN_APPROVED_WORKERS', minimumRequirement: minApprovedWorkersElig },
        ],
        resourceRequirements: resources,
        evaluationCriteria: evalCriteria,
      };

      let created = await smartbidService.createTender(payload);
      if (specFile) {
        await smartbidService.uploadTenderDocument(created.id, 'TENDER_SPECIFICATION', specFile);
      }
      if (andPublish && canPublish) {
        created = await smartbidService.publishTender(created.id);
      } else {
        created = await smartbidService.getTenderDetail(created.id);
      }
      onTenderCreated(created);
    } catch (e: unknown) {
      const msg = (e as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed to save tender.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-surface-card border border-surface-border rounded-xl shadow-card p-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">Create Infrastructure Tender</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Configure BOQ, WorkerTrust eligibility, resource minimums, and immutable evaluation weights before publication.
          </p>
        </div>
        <span className="text-xs font-semibold px-3 py-1 rounded-full bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/30 self-start">
          Step {step + 1} of {STEPS.length}: {STEPS[step]}
        </span>
      </div>

      {/* Horizontal Stepper */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2" role="tablist" aria-label="Tender creation steps">
        {STEPS.map((label, idx) => (
          <button
            key={label}
            type="button"
            onClick={() => setStep(idx)}
            className={`px-3 py-2 rounded-[14px] text-xs font-semibold shrink-0 transition-all border ${
              step === idx
                ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                : idx < step
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                  : 'bg-white/60 dark:bg-slate-900/50 text-slate-600 dark:text-slate-300 border-slate-200/70 dark:border-slate-700/70'
            }`}
          >
            {idx + 1}. {label}
          </button>
        ))}
      </div>

      {error && (
        <div role="alert" className="p-3.5 rounded-[14px] bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-sm">
          {error}
        </div>
      )}

      {/* Step Content */}
      {step === 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="space-y-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
            Tender Title *
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              placeholder="e.g., Outer Corridor Smart Road Resurfacing"
              className="w-full px-3.5 py-2.5 rounded-[14px] bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
            />
          </label>
          <label className="space-y-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
            Project Name *
            <input
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              required
              placeholder="e.g., Zone B Mobility Upgrade"
              className="w-full px-3.5 py-2.5 rounded-[14px] bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
            />
          </label>
          <label className="space-y-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
            Government Department / Authority
            <input
              value={departmentName}
              onChange={(e) => setDepartmentName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-[14px] bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
            />
          </label>
          <div className="space-y-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
            <span>Infrastructure Category</span>
            <CustomSelect value={category} onChange={(e) => setCategory(e.target.value as InfrastructureCategory)} className="w-full min-w-0 rounded-[14px]">
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c.replace(/_/g, ' ')}</option>
              ))}
            </CustomSelect>
          </div>
          <label className="space-y-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
            Corridor Location / Work Zone Summary
            <input value={location} onChange={(e) => setLocation(e.target.value)} className="w-full px-3.5 py-2.5 rounded-[14px] bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white" />
          </label>
          <div className="grid grid-cols-3 gap-2">
            <label className="space-y-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
              State
              <input value={state} onChange={(e) => setState(e.target.value)} className="w-full px-3 py-2.5 rounded-[14px] bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white" />
            </label>
            <label className="space-y-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
              District
              <input value={district} onChange={(e) => setDistrict(e.target.value)} className="w-full px-3 py-2.5 rounded-[14px] bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white" />
            </label>
            <label className="space-y-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
              PIN Code
              <input value={pinCode} onChange={(e) => setPinCode(e.target.value)} className="w-full px-3 py-2.5 rounded-[14px] bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white" />
            </label>
          </div>
          <label className="space-y-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
            Estimated Project Budget (INR)
            <input type="number" value={estimatedBudget} onChange={(e) => setEstimatedBudget(e.target.value)} className="w-full px-3.5 py-2.5 rounded-[14px] bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white" />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
              Duration (Days)
              <input type="number" value={expectedDurationDays} onChange={(e) => setExpectedDurationDays(e.target.value)} className="w-full px-3.5 py-2.5 rounded-[14px] bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white" />
            </label>
            <label className="space-y-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
              Bid Window (Days Open)
              <input type="number" value={deadlineDaysOut} onChange={(e) => setDeadlineDaysOut(e.target.value)} className="w-full px-3.5 py-2.5 rounded-[14px] bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white" />
            </label>
          </div>
          <label className="md:col-span-2 flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
            <input type="checkbox" checked={budgetPublic} onChange={(e) => setBudgetPublic(e.target.checked)} className="rounded" />
            Disclose estimated project budget publicly to registered contractors
          </label>
          <label className="md:col-span-2 space-y-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
            Project Description
            <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe public benefit, corridor boundaries, and key constraints..." className="w-full px-3.5 py-2.5 rounded-[14px] bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white" />
          </label>
        </div>
      )}

      {step === 1 && (
        <div className="space-y-4">
          <label className="block space-y-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
            Scope of Work
            <textarea rows={3} value={scopeOfWork} onChange={(e) => setScopeOfWork(e.target.value)} className="w-full px-3.5 py-2.5 rounded-[14px] bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white" />
          </label>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="space-y-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
              Engineering & Material Specifications
              <textarea rows={3} value={engineeringSpecs} onChange={(e) => setEngineeringSpecs(e.target.value)} className="w-full px-3.5 py-2.5 rounded-[14px] bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white" />
            </label>
            <label className="space-y-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
              Safety & WorkerTrust Requirements
              <textarea rows={3} value={safetyRequirements} onChange={(e) => setSafetyRequirements(e.target.value)} className="w-full px-3.5 py-2.5 rounded-[14px] bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white" />
            </label>
          </div>
          <label className="block space-y-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
            Quality Assurance & Inspection Standards
            <input value={qualityStandards} onChange={(e) => setQualityStandards(e.target.value)} className="w-full px-3.5 py-2.5 rounded-[14px] bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white" />
          </label>
          <div className="p-4 rounded-[14px] bg-white/60 dark:bg-slate-900/50 border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-between gap-3">
            <div className="text-xs text-slate-600 dark:text-slate-300">
              <p className="font-semibold flex items-center gap-1.5"><Upload className="w-4 h-4 text-blue-600" /> Attach Supporting Tender Document (PDF/CSV)</p>
              <p className="mt-0.5">{specFile ? `Selected: ${specFile.name}` : 'Optional tender specification document'}</p>
            </div>
            <input
              type="file"
              accept=".pdf,.csv,.txt,.png,.jpg"
              onChange={(e) => setSpecFile(e.target.files?.[0] || null)}
              className="text-xs"
            />
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Bill of Quantities (BOQ)</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Computed Estimated Total: <strong>{formatSmartBidCurrency(boqTotalEstimate)}</strong>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="px-3 py-2 rounded-[14px] bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30 text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5">
                <FileSpreadsheet className="w-3.5 h-3.5" /> Import CSV / AI Extract
                <input
                  type="file"
                  accept=".csv,.txt,.pdf"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleAiBoqExtract(f);
                  }}
                />
              </label>
              <button
                type="button"
                onClick={() =>
                  setBoqItems((prev) => [
                    ...prev,
                    { itemNumber: String(prev.length + 1), description: '', category: 'CIVIL', unit: 'Units', requiredQuantity: 1, estimatedUnitPrice: 1000, specificationReference: '', mandatory: true },
                  ])
                }
                className="px-3 py-2 rounded-[14px] bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add Item
              </button>
            </div>
          </div>

          {aiExtractNote && (
            <div className="p-3 rounded-[14px] bg-blue-500/10 border border-blue-500/30 text-xs text-blue-700 dark:text-blue-300">
              {aiExtractNote}
            </div>
          )}

          <div tabIndex={0} role="region" aria-label="Tender BOQ builder table" className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-2">#</th>
                  <th className="py-2 pr-2">Description</th>
                  <th className="py-2 pr-2">Unit</th>
                  <th className="py-2 pr-2">Qty</th>
                  <th className="py-2 pr-2">Est. Unit (INR)</th>
                  <th className="py-2 pr-2">Total</th>
                  <th className="py-2">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-700/70">
                {boqItems.map((item, idx) => (
                  <tr key={idx}>
                    <td className="py-2 pr-2 w-16">
                      <input
                        value={item.itemNumber}
                        onChange={(e) => setBoqItems((prev) => prev.map((r, i) => (i === idx ? { ...r, itemNumber: e.target.value } : r)))}
                        className="w-full px-2 py-1.5 rounded bg-white/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                      />
                    </td>
                    <td className="py-2 pr-2 min-w-[200px]">
                      <input
                        value={item.description}
                        onChange={(e) => setBoqItems((prev) => prev.map((r, i) => (i === idx ? { ...r, description: e.target.value } : r)))}
                        placeholder="Work package description"
                        className="w-full px-2 py-1.5 rounded bg-white/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                      />
                    </td>
                    <td className="py-2 pr-2 w-28">
                      <input
                        value={item.unit}
                        onChange={(e) => setBoqItems((prev) => prev.map((r, i) => (i === idx ? { ...r, unit: e.target.value } : r)))}
                        className="w-full px-2 py-1.5 rounded bg-white/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                      />
                    </td>
                    <td className="py-2 pr-2 w-24">
                      <input
                        type="number"
                        min="1"
                        value={item.requiredQuantity}
                        onChange={(e) => setBoqItems((prev) => prev.map((r, i) => (i === idx ? { ...r, requiredQuantity: Number(e.target.value) } : r)))}
                        className="w-full px-2 py-1.5 rounded bg-white/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                      />
                    </td>
                    <td className="py-2 pr-2 w-28">
                      <input
                        type="number"
                        min="0"
                        value={item.estimatedUnitPrice}
                        onChange={(e) => setBoqItems((prev) => prev.map((r, i) => (i === idx ? { ...r, estimatedUnitPrice: Number(e.target.value) } : r)))}
                        className="w-full px-2 py-1.5 rounded bg-white/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                      />
                    </td>
                    <td className="py-2 pr-2 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                      {formatSmartBidCurrency(item.requiredQuantity * item.estimatedUnitPrice)}
                    </td>
                    <td className="py-2">
                      <button
                        type="button"
                        aria-label="Delete BOQ item"
                        disabled={boqItems.length <= 1}
                        onClick={() => setBoqItems((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-1.5 text-rose-600 hover:bg-rose-500/10 rounded disabled:opacity-40"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="space-y-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
            Minimum Relevant Experience (Years)
            <input type="number" min="0" value={minExperienceYears} onChange={(e) => setMinExperienceYears(e.target.value)} className="w-full px-3.5 py-2.5 rounded-[14px] bg-white/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm" />
          </label>
          <label className="space-y-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
            Minimum WorkerTrust Approved Workforce Count
            <input type="number" min="0" value={minApprovedWorkersElig} onChange={(e) => setMinApprovedWorkersElig(e.target.value)} className="w-full px-3.5 py-2.5 rounded-[14px] bg-white/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm" />
          </label>
          <div className="md:col-span-2 p-4 rounded-[14px] bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-800 dark:text-emerald-200">
            Active contractor onboarding status (`VendorStatus.ACTIVE`) is automatically checked by SmartBid's Marketplace Eligibility Preview prior to bidding.
          </div>
        </div>
      )}

      {step === 4 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Mandatory Resource Floor (Verified by Resource Reality Checker)</h3>
            <button
              type="button"
              onClick={() =>
                setResources((prev) => [
                  ...prev,
                  { resourceCategory: 'EQUIPMENT', resourceType: 'Road Roller', minimumQuantity: 1, unit: 'units', mandatory: true },
                ])
              }
              className="px-3 py-1.5 rounded-[14px] bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Add Requirement
            </button>
          </div>
          {resources.map((r, idx) => (
            <div key={idx} className="grid grid-cols-1 sm:grid-cols-4 gap-2 p-3 rounded-[14px] bg-white/60 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-700/70">
              <input
                value={r.resourceCategory}
                onChange={(e) => setResources((prev) => prev.map((x, i) => (i === idx ? { ...x, resourceCategory: e.target.value } : x)))}
                placeholder="WORKFORCE / EQUIPMENT / ENGINEER"
                className="px-2.5 py-1.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
              />
              <input
                value={r.resourceType}
                onChange={(e) => setResources((prev) => prev.map((x, i) => (i === idx ? { ...x, resourceType: e.target.value } : x)))}
                placeholder="Resource type"
                className="px-2.5 py-1.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
              />
              <input
                type="number"
                value={r.minimumQuantity}
                onChange={(e) => setResources((prev) => prev.map((x, i) => (i === idx ? { ...x, minimumQuantity: Number(e.target.value) } : x)))}
                className="px-2.5 py-1.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
              />
              <div className="flex items-center gap-2">
                <input
                  value={r.unit}
                  onChange={(e) => setResources((prev) => prev.map((x, i) => (i === idx ? { ...x, unit: e.target.value } : x)))}
                  className="w-full px-2.5 py-1.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                />
                <button
                  type="button"
                  onClick={() => setResources((prev) => prev.filter((_, i) => i !== idx))}
                  className="p-1.5 text-rose-600 hover:bg-rose-500/10 rounded"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {step === 5 && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <span>Procurement Evaluation Method</span>
              <CustomSelect value={policyType} onChange={(e) => setPolicyType(e.target.value as EvaluationPolicyType)} className="w-full min-w-0 rounded-[14px]">
                <option value="QCBS">QCBS (Quality & Cost Based Selection)</option>
                <option value="TECHNICAL_THRESHOLD_L1">Technical Threshold + Lowest Cost (L1)</option>
                <option value="L1_LOWEST_COST">Strict L1 Lowest Evaluated Cost</option>
                <option value="CUSTOM_WEIGHTED">Custom Multi-Criteria Weighted</option>
              </CustomSelect>
            </div>
            <label className="space-y-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
              Minimum Technical Qualifying Score (0-100)
              <input type="number" min="0" max="100" value={minTechQualScore} onChange={(e) => setMinTechQualScore(e.target.value)} className="w-full px-3.5 py-2.5 rounded-[14px] bg-white/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm" />
            </label>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-800 dark:text-slate-200">Published Evaluation Weights</span>
              <span className={`font-bold ${weightValid ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                Weight Sum: {weightSum}% {policyType !== 'L1_LOWEST_COST' && '(Must equal 100%)'}
              </span>
            </div>
            {evalCriteria.map((c, idx) => (
              <div key={idx} className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-3 rounded-[14px] bg-white/60 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-700/70">
                <input
                  value={c.criterionName}
                  onChange={(e) => setEvalCriteria((prev) => prev.map((x, i) => (i === idx ? { ...x, criterionName: e.target.value } : x)))}
                  className="px-2.5 py-1.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                />
                <input
                  value={c.criterionCategory}
                  onChange={(e) => setEvalCriteria((prev) => prev.map((x, i) => (i === idx ? { ...x, criterionCategory: e.target.value } : x)))}
                  className="px-2.5 py-1.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                />
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={c.weight}
                  onChange={(e) => setEvalCriteria((prev) => prev.map((x, i) => (i === idx ? { ...x, weight: Number(e.target.value) } : x)))}
                  className="px-2.5 py-1.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {step === 6 && (
        <div className="p-5 rounded-[20px] bg-white/70 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-3 text-sm">
          <h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-blue-600" /> Tender Publication Readiness Review
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <p><span className="text-slate-500">Title:</span> <strong>{title || 'Untitled Tender'}</strong></p>
            <p><span className="text-slate-500">Project:</span> <strong>{projectName || 'N/A'}</strong></p>
            <p><span className="text-slate-500">Location:</span> <strong>{location}, {district} ({pinCode})</strong></p>
            <p><span className="text-slate-500">Estimated Budget:</span> <strong>{formatSmartBidCurrency(Number(estimatedBudget))}</strong></p>
            <p><span className="text-slate-500">BOQ Line Items:</span> <strong>{boqItems.length} items</strong></p>
            <p><span className="text-slate-500">Policy:</span> <strong>{policyType} (Weight Sum {weightSum}%)</strong></p>
          </div>
          {!canPublish && (
            <p className="text-xs text-amber-700 dark:text-amber-300">
              Note: As Project Manager, your tender saves as <strong>DRAFT</strong> so Platform Admin can authorize final public release.
            </p>
          )}
        </div>
      )}

      {/* Navigation Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200/70 dark:border-slate-700/70">
        <button
          type="button"
          onClick={() => setStep((s) => Math.max(0, s - 1))}
          disabled={step === 0}
          className="px-4 py-2 rounded-[14px] bg-white/70 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-40"
        >
          <ChevronLeft className="w-4 h-4" /> Previous
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {step < STEPS.length - 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}
              className="px-4 py-2 rounded-[14px] bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1"
            >
              Next <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleCreate(false)}
                className="px-4 py-2 rounded-[14px] bg-slate-800 dark:bg-slate-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" /> Save Draft Tender
              </button>
              {canPublish && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleCreate(true)}
                  className="px-4 py-2 rounded-[14px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Send className="w-4 h-4" /> Create &amp; Publish Tender
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
