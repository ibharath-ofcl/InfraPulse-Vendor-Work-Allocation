import React, { useEffect, useMemo, useState } from 'react';
import {
  Image as ImageIcon,
  Layers,
  Sliders,
  Upload,
  Download,
  Copy,
  Check,
  KeyRound,
  Cpu,
  CheckCircle2,
  Eye,
  Building2,
  MapPin,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';
import { PageContainer } from '../components/layout/PageContainer';
import { PageHeader } from '../components/common/PageHeader';
import { CustomSelect } from '../components/common/CustomSelect';
import { Modal } from '../components/common/Modal';
import { projectService } from '../services/projectService';
import { ProjectResponse } from '../types/project';
import { FALLBACK_PROJECTS } from '../data/fallbackProjects';
import {
  CURATED_NANO_ASSETS,
  CuratedNanoAsset,
  NanoStudioGenerateResult,
  NanoStudioStatusResponse,
  nanoStudioService,
  resolveAssetByPresetKey,
} from '../services/nanoStudioService';
import trenchBeforeImg from '../assets/nano/trench-before.webp';
import trenchCompliantImg from '../assets/nano/trench-compliant.webp';
import roadCompliantImg from '../assets/nano/road-compliant.webp';
import corridorBlueprintImg from '../assets/nano/corridor-blueprint.webp';

type StudioTab = 'remediation' | 'blueprint' | 'vault';

interface CalloutMarker {
  id: string;
  label: string;
  spec: string;
  xPercent: number;
  yPercent: number;
  layer: 'surface' | 'fiber' | 'power' | 'telemetry';
}

const TRENCH_CALLOUTS: CalloutMarker[] = [
  { id: 'mesh', label: 'Perimeter Safety Mesh', spec: '1.2m High-Visibility Barrier', xPercent: 18, yPercent: 32, layer: 'telemetry' },
  { id: 'tape', label: 'Caution Warning Ribbon', spec: '+300mm Above Optical Ducts', xPercent: 50, yPercent: 72, layer: 'fiber' },
  { id: 'sand', label: 'Screened River Sand Cushion', spec: '100mm Uniform Bedding', xPercent: 46, yPercent: 54, layer: 'fiber' },
  { id: 'cones', label: 'Reflective Work Cones', spec: '3.0m Longitudinal Spacing', xPercent: 77, yPercent: 36, layer: 'surface' },
];

const BLUEPRINT_CALLOUTS: CalloutMarker[] = [
  { id: 'pavement', label: 'Dense Bituminous Wearing Course', spec: '50mm Compaction (±3mm IRC:SP:84)', xPercent: 40, yPercent: 22, layer: 'surface' },
  { id: 'manhole', label: 'Precast Inspection Chamber', spec: 'Standard 1200mm Access Rungs', xPercent: 26, yPercent: 52, layer: 'surface' },
  { id: 'hdpe', label: 'Multi-Duct Optical Fiber Bank', spec: '1.20m Datum in Spacer Racks', xPercent: 62, yPercent: 48, layer: 'fiber' },
  { id: 'hv', label: 'High-Voltage Utility Conduits', spec: 'Concrete Encased Lower Tier', xPercent: 66, yPercent: 72, layer: 'power' },
  { id: 'gps', label: 'Geospatial Elevation Anchor', spec: 'RTK-Verified Survey Pin', xPercent: 74, yPercent: 21, layer: 'telemetry' },
];

const WORK_TYPES = [
  { value: 'TRENCHING', label: 'Trenching & Excavation', description: '1.20m depth excavation with shoring and safety mesh' },
  { value: 'CABLE_LAYING', label: 'Optical Conduit & Duct Laying', description: 'Color-coded HDPE ducts with sand bedding and caution ribbon' },
  { value: 'BACKFILLING', label: 'Layered Backfilling & Compaction', description: '150mm lift compaction at >=95% Modified Proctor density' },
  { value: 'ROAD_RESURFACING', label: 'Carriageway Reinstatement Patch', description: 'DBM wearing course flush with arterial pavement grade' },
  { value: 'MANHOLE_CONSTRUCTION', label: 'Inspection Manhole & Jointing Pit', description: 'Reinforced concrete access chamber with step irons' },
];

export const NanoStudioPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<StudioTab>('remediation');

  // Backend status & session API key
  const [studioStatus, setStudioStatus] = useState<NanoStudioStatusResponse | null>(null);
  const [sessionApiKey, setSessionApiKey] = useState('');
  const [selectedModel, setSelectedModel] = useState('gemini-2.5-flash-image');
  const [aspectRatio, setAspectRatio] = useState('16:9');

  // Tab 1: Remediation Diff Slider state
  const [scenarioId, setScenarioId] = useState<'trench' | 'road'>('trench');
  const [sliderPos, setSliderPos] = useState(55);
  const [showCallouts, setShowCallouts] = useState(true);
  const [uploadedPhotoUrl, setUploadedPhotoUrl] = useState<string | null>(null);
  const [uploadedPhotoBase64, setUploadedPhotoBase64] = useState<string | null>(null);
  const [uploadedMimeType, setUploadedMimeType] = useState<string>('image/jpeg');
  const [remediationPrompt, setRemediationPrompt] = useState(
    'Transform unbarricaded utility trench into a compliant municipal site with bright orange perimeter safety mesh, screened river sand cushion beneath HDPE conduits, and retroreflective warning tape stretched at +300mm.'
  );

  // Tab 2: Corridor Blueprint Generator state
  const [projects, setProjects] = useState<ProjectResponse[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [selectedWorkType, setSelectedWorkType] = useState('TRENCHING');
  const [blueprintPrompt, setBlueprintPrompt] = useState(
    'Generate a clean isometric utility corridor cutaway aligned with IRC and CPWD underground optical duct specifications, showing multi-layer compacted lifts and drainage clearances.'
  );
  const [visibleLayers, setVisibleLayers] = useState<Record<'surface' | 'fiber' | 'power' | 'telemetry', boolean>>({
    surface: true,
    fiber: true,
    power: true,
    telemetry: true,
  });

  // Shared generation result & modal state
  const [generating, setGenerating] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<NanoStudioGenerateResult | null>(null);
  const [lastResultMode, setLastResultMode] = useState<'REMEDIATION' | 'BLUEPRINT' | null>(null);
  const [copiedSpec, setCopiedSpec] = useState(false);
  const [previewAsset, setPreviewAsset] = useState<CuratedNanoAsset | null>(null);

  useEffect(() => {
    const loadInitialData = async () => {
      try {
        const [statusRes, projectsPage] = await Promise.allSettled([
          nanoStudioService.getStatus(),
          projectService.getProjects({ size: 20 }),
        ]);

        if (statusRes.status === 'fulfilled') {
          setStudioStatus(statusRes.value);
          if (statusRes.value.defaultModel) {
            setSelectedModel(statusRes.value.defaultModel);
          }
        }

        const loadedProjects =
          projectsPage.status === 'fulfilled' && projectsPage.value.content?.length > 0
            ? projectsPage.value.content
            : FALLBACK_PROJECTS;

        setProjects(loadedProjects);
        if (loadedProjects.length > 0) {
          setSelectedProjectId(loadedProjects[0].id);
        }
      } catch {
        setProjects(FALLBACK_PROJECTS);
        if (FALLBACK_PROJECTS.length > 0) {
          setSelectedProjectId(FALLBACK_PROJECTS[0].id);
        }
      }
    };

    loadInitialData();
  }, []);

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) || projects[0] || null,
    [projects, selectedProjectId]
  );

  const remediationBeforeSrc = uploadedPhotoUrl || trenchBeforeImg;
  const remediationAfterSrc = useMemo(() => {
    if (lastResult && lastResultMode === 'REMEDIATION') {
      if (lastResult.imageDataUrl) return lastResult.imageDataUrl;
      return resolveAssetByPresetKey(lastResult.presetKey);
    }
    return scenarioId === 'road' ? roadCompliantImg : trenchCompliantImg;
  }, [lastResult, lastResultMode, scenarioId]);

  const blueprintImageSrc = useMemo(() => {
    if (lastResult && lastResultMode === 'BLUEPRINT') {
      if (lastResult.imageDataUrl) return lastResult.imageDataUrl;
      return resolveAssetByPresetKey(lastResult.presetKey);
    }
    return corridorBlueprintImg;
  }, [lastResult, lastResultMode]);

  const handlePhotoUpload = (file: File | null) => {
    if (!file) return;
    setUploadedMimeType(file.type || 'image/jpeg');
    const reader = new FileReader();
    reader.onload = () => {
      const resultStr = String(reader.result || '');
      setUploadedPhotoUrl(resultStr);
      setUploadedPhotoBase64(resultStr);
    };
    reader.readAsDataURL(file);
  };

  const handleGenerate = async (mode: 'REMEDIATION' | 'BLUEPRINT') => {
    setGenerating(true);
    setGenerationError(null);
    try {
      const promptToUse = mode === 'REMEDIATION' ? remediationPrompt : blueprintPrompt;
      const result = await nanoStudioService.generateVisual({
        prompt: promptToUse,
        model: selectedModel,
        aspectRatio,
        studioMode: mode,
        projectCode: selectedProject?.projectCode,
        workType: mode === 'BLUEPRINT' ? selectedWorkType : scenarioId === 'road' ? 'ROAD_RESURFACING' : 'TRENCHING',
        sourceImageBase64: mode === 'REMEDIATION' && uploadedPhotoBase64 ? uploadedPhotoBase64 : undefined,
        sourceMimeType: mode === 'REMEDIATION' && uploadedPhotoBase64 ? uploadedMimeType : undefined,
        apiKeyOverride: sessionApiKey.trim() || undefined,
      });
      setLastResult(result);
      setLastResultMode(mode);
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Unable to reach Nano Studio backend endpoint.';
      setGenerationError(msg);
    } finally {
      setGenerating(false);
    }
  };

  const handleDownloadImage = (src: string, filename: string) => {
    const link = document.createElement('a');
    link.href = src;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCopySpec = () => {
    const summaryText = [
      `InfraPulse Nano Studio Specification`,
      `Project: ${selectedProject?.projectName || 'Corridor Baseline'} (${selectedProject?.projectCode || 'GLOBAL'})`,
      `PIN Code: ${selectedProject?.primaryPincode || '560001'}`,
      `Work Category: ${selectedWorkType.replace(/_/g, ' ')}`,
      `Model: ${selectedModel}`,
      `Prompt: ${activeTab === 'remediation' ? remediationPrompt : blueprintPrompt}`,
    ].join('\n');
    navigator.clipboard.writeText(summaryText);
    setCopiedSpec(true);
    setTimeout(() => setCopiedSpec(false), 2000);
  };

  const liveKeyActive = Boolean(studioStatus?.liveGeminiKeyConfigured || sessionApiKey.trim().length > 0);

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="InfraPulse Nano Studio"
        subtitle="Google Gemini Nano Banana visual workbench for site remediation previews, multi-layer corridor blueprints, and inspection visual references."
        badge={
          <span
            className={`px-2.5 py-1 text-xs font-semibold rounded-md border ${
              liveKeyActive
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-blue-50 text-blue-700 border-blue-200'
            }`}
          >
            {liveKeyActive ? 'Live Nano Banana Key Ready' : 'Curated Nano Studio Active'}
          </span>
        }
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopySpec}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-surface-border bg-white text-ink-primary hover:bg-slate-50 transition-colors"
            >
              {copiedSpec ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-blue-600" />}
              <span>{copiedSpec ? 'Copied Spec' : 'Copy Spec'}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('vault')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white transition-colors"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>Gemini Key &amp; Assets</span>
            </button>
          </div>
        }
      />

      {/* Mode Switcher Tabs */}
      <div className="bg-white border border-surface-border rounded-xl p-1.5 flex flex-wrap gap-1.5 shadow-card">
        {[
          { id: 'remediation', label: 'Site Remediation Diff Slider', icon: Sliders },
          { id: 'blueprint', label: 'Corridor Blueprint & Layers', icon: Layers },
          { id: 'vault', label: 'Nano Banana Asset Vault & API', icon: ImageIcon },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as StudioTab)}
              className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors ${
                isActive
                  ? 'bg-[#2563EB] text-white'
                  : 'text-ink-secondary hover:text-ink-primary hover:bg-slate-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {generationError && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Synthesis Notice</p>
            <p className="mt-0.5">{generationError}</p>
          </div>
        </div>
      )}

      {lastResult && (
        <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 text-xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <CheckCircle2 className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="font-semibold text-ink-primary">
                {lastResult.liveGenerated ? 'Live Gemini Nano Banana Synthesis' : 'Curated Nano Studio Render Applied'} ({lastResult.modelUsed})
              </p>
              <p className="text-ink-secondary mt-0.5 break-words">{lastResult.summary}</p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-md bg-white border border-blue-200 font-mono text-[11px] font-semibold text-blue-700 shrink-0">
            {lastResult.mode}
          </span>
        </div>
      )}

      {/* TAB 1: SITE REMEDIATION DIFF SLIDER */}
      {activeTab === 'remediation' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Controls */}
          <div className="lg:col-span-4 bg-white rounded-xl border border-surface-border p-5 shadow-card space-y-4">
            <div>
              <h2 className="text-sm font-bold text-ink-primary">Remediation Controls</h2>
              <p className="text-xs text-ink-secondary mt-0.5">
                Compare field defect baselines against compliant engineering standards or upload a custom site photo.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-ink-primary">Comparison Baseline</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setScenarioId('trench');
                    setUploadedPhotoUrl(null);
                    setUploadedPhotoBase64(null);
                    setLastResult(null);
                    setRemediationPrompt(
                      'Transform unbarricaded utility trench into a compliant municipal site with bright orange perimeter safety mesh, screened river sand cushion beneath HDPE conduits, and retroreflective warning tape stretched at +300mm.'
                    );
                  }}
                  className={`p-2.5 rounded-lg border text-left text-xs font-semibold transition-colors ${
                    scenarioId === 'trench'
                      ? 'bg-blue-50 border-[#2563EB] text-[#1D4ED8]'
                      : 'bg-slate-50 border-surface-border text-ink-secondary hover:text-ink-primary'
                  }`}
                >
                  Optical Trenching
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setScenarioId('road');
                    setUploadedPhotoUrl(null);
                    setUploadedPhotoBase64(null);
                    setLastResult(null);
                    setRemediationPrompt(
                      'Render compliant arterial road dense bituminous macadam trench cut reinstatement patch flush within 3mm tolerance with sealed edges, fresh edge striping, and traffic safety cones.'
                    );
                  }}
                  className={`p-2.5 rounded-lg border text-left text-xs font-semibold transition-colors ${
                    scenarioId === 'road'
                      ? 'bg-blue-50 border-[#2563EB] text-[#1D4ED8]'
                      : 'bg-slate-50 border-surface-border text-ink-secondary hover:text-ink-primary'
                  }`}
                >
                  Road Resurfacing
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-ink-primary">
                Upload Site Photo for Localized Remediation (Optional)
              </label>
              <label className="flex items-center justify-center gap-2 p-3 rounded-lg border border-dashed border-slate-300 bg-slate-50 hover:border-blue-500 cursor-pointer text-xs font-medium text-ink-secondary transition-colors">
                <Upload className="w-4 h-4 text-blue-600" />
                <span>{uploadedPhotoUrl ? 'Replace uploaded site photo' : 'Upload field photo (JPG / PNG)'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handlePhotoUpload(e.target.files?.[0] || null)}
                />
              </label>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-ink-primary">Nano Banana Prompt Instruction</label>
              <textarea
                rows={4}
                value={remediationPrompt}
                onChange={(e) => setRemediationPrompt(e.target.value)}
                className="w-full p-3 text-xs bg-slate-50 border border-surface-border rounded-lg text-ink-primary focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-[#2563EB]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-ink-primary">Model Tier</label>
              <CustomSelect
                value={selectedModel}
                onChange={(e) => setSelectedModel(e.target.value)}
                options={[
                  { value: 'gemini-2.5-flash-image', label: 'Nano Banana (gemini-2.5-flash-image)', description: 'Fast low-latency visual synthesis & remediation edits' },
                  { value: 'gemini-3-pro-image-preview', label: 'Nano Banana Pro (gemini-3-pro-image-preview)', description: 'High-resolution architectural composition & callouts' },
                ]}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-surface-border rounded-lg text-ink-primary"
              />
            </div>

            <div className="flex items-center justify-between pt-1">
              <label className="flex items-center gap-2 text-xs font-medium text-ink-primary cursor-pointer">
                <input
                  type="checkbox"
                  checked={showCallouts}
                  onChange={(e) => setShowCallouts(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600"
                />
                <span>Show inspection spec callouts</span>
              </label>
              <span className="text-xs font-mono text-ink-secondary">{sliderPos}% Split</span>
            </div>

            <button
              type="button"
              disabled={generating}
              onClick={() => handleGenerate('REMEDIATION')}
              className="w-full py-2.5 px-4 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
            >
              <Cpu className={`w-4 h-4 ${generating ? 'animate-spin' : ''}`} />
              <span>{generating ? 'Synthesizing Visual...' : 'Synthesize Remediation Preview'}</span>
            </button>
          </div>

          {/* Right Split Comparison Viewport */}
          <div className="lg:col-span-8 bg-white rounded-xl border border-surface-border p-5 shadow-card space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-ink-primary">
                  Interactive Before vs. Compliant After Verification
                </h3>
                <p className="text-xs text-ink-secondary">
                  Drag the slider control below to compare field baseline conditions against target civil compliance.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleDownloadImage(remediationAfterSrc, `infrapulse-${scenarioId}-compliant.jpg`)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-surface-border bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-ink-primary transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-blue-600" />
                <span>Export Compliant Visual</span>
              </button>
            </div>

            {/* Split Visual Stage */}
            <div className="relative w-full aspect-[4/3] rounded-xl overflow-hidden border border-surface-border bg-slate-950 select-none">
              {/* Compliant After Layer (Base) */}
              <img
                src={remediationAfterSrc}
                alt="Compliant infrastructure remediation standard"
                className="w-full h-full object-cover block"
              />

              {/* Before Defect Layer (Clipped from right) */}
              <div
                className="absolute inset-0 overflow-hidden"
                style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}
              >
                <img
                  src={remediationBeforeSrc}
                  alt="Site defect baseline before remediation"
                  className="w-full h-full object-cover block"
                />
              </div>

              {/* Vertical Divider Handle */}
              <div
                className="absolute inset-y-0 w-0.5 bg-white shadow-md pointer-events-none"
                style={{ left: `${sliderPos}%` }}
              >
                <div className="w-8 h-8 rounded-full bg-white text-slate-900 shadow-lg border border-slate-300 flex items-center justify-center text-[10px] font-bold absolute top-1/2 -translate-y-1/2 -translate-x-1/2">
                  ⇄
                </div>
              </div>

              {/* Overlay Labels */}
              <span className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-rose-700/90 text-white text-xs font-semibold shadow-sm">
                Before: Non-Compliant Site
              </span>
              <span className="absolute top-3 right-3 px-2.5 py-1 rounded-md bg-emerald-700/90 text-white text-xs font-semibold shadow-sm">
                After: Compliant Engineering Target
              </span>

              {/* Spec Callout Annotations (only on right/after portion) */}
              {showCallouts && scenarioId === 'trench' &&
                TRENCH_CALLOUTS.filter((c) => c.xPercent >= sliderPos - 5).map((c) => (
                  <div
                    key={c.id}
                    style={{ left: `${c.xPercent}%`, top: `${c.yPercent}%` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 z-10 pointer-events-none"
                  >
                    <div className="px-2 py-1 rounded-md bg-slate-950/85 border border-blue-400/50 text-white text-[11px] shadow-md whitespace-nowrap">
                      <p className="font-semibold text-blue-300">{c.label}</p>
                      <p className="text-[10px] text-slate-200">{c.spec}</p>
                    </div>
                  </div>
                ))}
            </div>

            {/* Range Control */}
            <div className="flex items-center gap-4 pt-1">
              <span className="text-xs font-semibold text-rose-600 shrink-0">0% Before</span>
              <input
                type="range"
                min={0}
                max={100}
                value={sliderPos}
                onChange={(e) => setSliderPos(Number(e.target.value))}
                aria-label="Comparison split slider percentage"
                className="flex-1 cursor-pointer accent-[#2563EB]"
              />
              <span className="text-xs font-semibold text-emerald-600 shrink-0">100% Compliant</span>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: CORRIDOR BLUEPRINT & LAYER STUDIO */}
      {activeTab === 'blueprint' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 bg-white rounded-xl border border-surface-border p-5 shadow-card space-y-4">
            <div>
              <h2 className="text-sm font-bold text-ink-primary">Corridor Blueprint Synthesizer</h2>
              <p className="text-xs text-ink-secondary mt-0.5">
                Bind Nano Banana blueprints directly to persisted municipal projects and toggle subsurface inspection layers.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-ink-primary">Project Corridor</label>
              <CustomSelect
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                options={projects.map((p) => ({
                  value: p.id,
                  label: `${p.projectCode} — ${p.projectName}`,
                  description: `${p.district}, ${p.state} (PIN ${p.primaryPincode})`,
                }))}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-surface-border rounded-lg text-ink-primary"
              />
            </div>

            {selectedProject && (
              <div className="p-3 rounded-lg bg-slate-50 border border-surface-border text-xs space-y-1">
                <div className="flex items-center justify-between font-semibold text-ink-primary">
                  <span className="flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-blue-600" />
                    {selectedProject.projectCode}
                  </span>
                  <span className="flex items-center gap-1 font-mono text-blue-700">
                    <MapPin className="w-3 h-3" />
                    {selectedProject.primaryPincode}
                  </span>
                </div>
                <p className="text-ink-secondary">{selectedProject.district}, {selectedProject.state}</p>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-ink-primary">Work Package Activity</label>
              <CustomSelect
                value={selectedWorkType}
                onChange={(e) => setSelectedWorkType(e.target.value)}
                options={WORK_TYPES}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-surface-border rounded-lg text-ink-primary"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-ink-primary">Aspect Ratio</label>
              <div className="grid grid-cols-3 gap-2">
                {['16:9', '4:3', '1:1'].map((ar) => (
                  <button
                    key={ar}
                    type="button"
                    onClick={() => setAspectRatio(ar)}
                    className={`py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                      aspectRatio === ar
                        ? 'bg-blue-50 border-[#2563EB] text-[#1D4ED8]'
                        : 'bg-slate-50 border-surface-border text-ink-secondary'
                    }`}
                  >
                    {ar}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-ink-primary">Architectural Prompt</label>
              <textarea
                rows={3}
                value={blueprintPrompt}
                onChange={(e) => setBlueprintPrompt(e.target.value)}
                className="w-full p-3 text-xs bg-slate-50 border border-surface-border rounded-lg text-ink-primary focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-[#2563EB]"
              />
            </div>

            <button
              type="button"
              disabled={generating}
              onClick={() => handleGenerate('BLUEPRINT')}
              className="w-full py-2.5 px-4 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${generating ? 'animate-spin' : ''}`} />
              <span>{generating ? 'Generating Blueprint...' : 'Generate Corridor Blueprint'}</span>
            </button>
          </div>

          <div className="lg:col-span-8 bg-white rounded-xl border border-surface-border p-5 shadow-card space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-ink-primary">
                  Subsurface Utility Cutaway &amp; Layer Callouts
                </h3>
                <p className="text-xs text-ink-secondary">
                  Toggle individual engineering inspection layers over the Nano Banana schematic.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleDownloadImage(blueprintImageSrc, `corridor-blueprint-${selectedProject?.projectCode || 'spec'}.webp`)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-surface-border bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-ink-primary transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-blue-600" />
                <span>Download Blueprint</span>
              </button>
            </div>

            {/* Interactive Layer Toggle Pills */}
            <div className="flex flex-wrap gap-2">
              {([
                { key: 'surface', label: 'Carriageway & Manholes' },
                { key: 'fiber', label: 'Optical Fiber Bank' },
                { key: 'power', label: 'HV Power Conduits' },
                { key: 'telemetry', label: 'Geospatial Pins' },
              ] as const).map((layer) => (
                <button
                  key={layer.key}
                  type="button"
                  onClick={() => setVisibleLayers((prev) => ({ ...prev, [layer.key]: !prev[layer.key] }))}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                    visibleLayers[layer.key]
                      ? 'bg-[#2563EB] border-[#2563EB] text-white'
                      : 'bg-slate-50 border-surface-border text-ink-secondary'
                  }`}
                >
                  {layer.label}
                </button>
              ))}
            </div>

            {/* Cutaway Schematic Canvas */}
            <div className="relative w-full aspect-video rounded-xl overflow-hidden border border-surface-border bg-[#0F172A]">
              <img
                src={blueprintImageSrc}
                alt="Isometric municipal infrastructure cutaway blueprint"
                className="w-full h-full object-cover block"
              />

              {BLUEPRINT_CALLOUTS.filter((c) => visibleLayers[c.layer]).map((c) => (
                <div
                  key={c.id}
                  style={{ left: `${c.xPercent}%`, top: `${c.yPercent}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 z-10 pointer-events-none"
                >
                  <div className="px-2.5 py-1 rounded-md bg-slate-950/90 border border-sky-400/50 text-white text-[11px] shadow-md whitespace-nowrap">
                    <p className="font-semibold text-sky-300">{c.label}</p>
                    <p className="text-[10px] text-slate-300">{c.spec}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: ASSET VAULT & LIVE GEMINI CONFIG */}
      {activeTab === 'vault' && (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-surface-border p-5 shadow-card grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
            <div className="lg:col-span-7 space-y-1.5">
              <h2 className="text-sm font-bold text-ink-primary flex items-center gap-2">
                <Cpu className="w-4 h-4 text-[#2563EB]" />
                <span>Google Gemini Nano Banana API Connector</span>
              </h2>
              <p className="text-xs text-ink-secondary leading-relaxed">
                Backend synthesis checks for <code className="font-mono px-1 py-0.5 rounded bg-slate-100">GEMINI_API_KEY</code> first. When unconfigured, InfraPulse serves deterministic curated Nano Banana engineering assets. Paste a key below to test live multimodal synthesis for this browser session only.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                <span className="font-medium text-ink-primary">
                  Server Key Status:{' '}
                  <strong className={studioStatus?.liveGeminiKeyConfigured ? 'text-emerald-600' : 'text-amber-600'}>
                    {studioStatus?.liveGeminiKeyConfigured ? 'Configured on Backend' : 'Not Configured (Curated Fallback)'}
                  </strong>
                </span>
                <span className="text-ink-muted">|</span>
                <span className="text-ink-secondary font-mono">Model: {selectedModel}</span>
              </div>
            </div>

            <div className="lg:col-span-5 space-y-2">
              <label className="block text-xs font-semibold text-ink-primary">
                Optional Session Gemini API Key (Memory Only)
              </label>
              <input
                type="password"
                value={sessionApiKey}
                onChange={(e) => setSessionApiKey(e.target.value)}
                placeholder="AIza... (never saved to localStorage or git)"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-surface-border rounded-lg text-ink-primary focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-[#2563EB]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {CURATED_NANO_ASSETS.map((asset) => (
              <div
                key={asset.key}
                className="bg-white rounded-xl border border-surface-border overflow-hidden shadow-card flex flex-col justify-between"
              >
                <div>
                  <div className="aspect-[4/3] bg-slate-950 overflow-hidden relative">
                    <img
                      src={asset.imageUrl}
                      alt={asset.title}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-slate-950/85 text-white text-[10px] font-semibold border border-white/15">
                      {asset.category}
                    </span>
                  </div>
                  <div className="p-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-blue-700">{asset.specCode}</span>
                      <span className="text-[11px] text-ink-muted">{asset.aspect}</span>
                    </div>
                    <h3 className="text-sm font-bold text-ink-primary">{asset.title}</h3>
                    <p className="text-xs text-ink-secondary leading-relaxed">{asset.description}</p>
                  </div>
                </div>

                <div className="p-4 pt-0 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewAsset(asset)}
                    className="flex-1 py-2 px-3 rounded-lg border border-surface-border bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-ink-primary flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Eye className="w-3.5 h-3.5 text-blue-600" />
                    <span>Inspect</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadImage(asset.imageUrl, `${asset.key.toLowerCase()}.jpg`)}
                    className="py-2 px-3 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Save</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Fullscreen Asset Inspector Modal */}
      {previewAsset && (
        <Modal
          isOpen={!!previewAsset}
          onClose={() => setPreviewAsset(null)}
          title={previewAsset.title}
          subtitle={`${previewAsset.category} (${previewAsset.specCode})`}
          maxWidth="lg"
        >
          <div className="space-y-4">
            <div className="rounded-xl overflow-hidden border border-surface-border bg-slate-950">
              <img
                src={previewAsset.imageUrl}
                alt={previewAsset.title}
                className="w-full max-h-[60vh] object-contain mx-auto"
              />
            </div>
            <p className="text-xs text-ink-secondary leading-relaxed">{previewAsset.description}</p>
          </div>
        </Modal>
      )}
    </PageContainer>
  );
};
