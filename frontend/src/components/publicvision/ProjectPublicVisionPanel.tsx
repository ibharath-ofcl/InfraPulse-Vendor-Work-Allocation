import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  ExternalLink,
  Eye,
  FileText,
  ImagePlus,
  RefreshCw,
  Upload,
} from 'lucide-react';
import { publicVisionService } from '../../services/publicVisionService';
import {
  PublicMediaType,
  PublicPublicationConfig,
  PublicPublicationStatus,
  PublicTimelineEventType,
} from '../../types/publicVision';
import {
  MediaProvenanceBadge,
  PublicationWorkflowBadge,
  formatSafeDate,
} from './PublicVisionBadges';
import { CustomSelect } from '../common/CustomSelect';

interface ProjectPublicVisionPanelProps {
  projectId: string;
  canManage: boolean;
  externalConfig?: PublicPublicationConfig | null;
  onConfigUpdated?: (config: PublicPublicationConfig) => void;
}

export const ProjectPublicVisionPanel: React.FC<ProjectPublicVisionPanelProps> = ({
  projectId,
  canManage,
  externalConfig,
  onConfigUpdated,
}) => {
  const [config, setConfig] = useState<PublicPublicationConfig | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Form states
  const [publicTitle, setPublicTitle] = useState('');
  const [publicSummary, setPublicSummary] = useState('');
  const [publicAuthority, setPublicAuthority] = useState('');
  const [cityLocality, setCityLocality] = useState('');
  const [publicCategory, setPublicCategory] = useState('INFRASTRUCTURE');
  const [featured, setFeatured] = useState(false);
  const [featuredRank, setFeaturedRank] = useState<string>('');
  const [showBudget, setShowBudget] = useState(false);
  const [progressNote, setProgressNote] = useState('');
  const [transitionReason, setTransitionReason] = useState('');

  // Timeline event draft
  const [timelineType, setTimelineType] = useState<PublicTimelineEventType>('PUBLIC_UPDATE');
  const [timelineTitle, setTimelineTitle] = useState('');
  const [timelineDesc, setTimelineDesc] = useState('');

  // Media upload draft
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [uploadType, setUploadType] = useState<PublicMediaType>('APPROVED_ENGINEERING_RENDER');
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadCaption, setUploadCaption] = useState('');

  const syncForm = (data: PublicPublicationConfig) => {
    setPublicTitle(data.publicTitle || '');
    setPublicSummary(data.publicSummary || '');
    setPublicAuthority(data.publicAuthority || '');
    setCityLocality(data.cityLocality || '');
    setPublicCategory(data.publicCategory || 'INFRASTRUCTURE');
    setFeatured(Boolean(data.featured));
    setFeaturedRank(data.featuredRank !== null && data.featuredRank !== undefined ? String(data.featuredRank) : '');
    setShowBudget(Boolean(data.showBudget));
    setProgressNote(data.progressDisclosureNote || '');
  };

  const loadConfig = useCallback(async () => {
    if (!canManage) return;
    try {
      setLoading(true);
      setError(null);
      const data = await publicVisionService.getPublicationConfig(projectId);
      setConfig(data);
      syncForm(data);
      onConfigUpdated?.(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Public Vision publication settings.');
    } finally {
      setLoading(false);
    }
  }, [projectId, canManage, onConfigUpdated]);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  useEffect(() => {
    if (externalConfig && externalConfig.projectId === projectId) {
      setConfig(externalConfig);
      syncForm(externalConfig);
    }
  }, [externalConfig, projectId]);

  if (!canManage) {
    return null;
  }

  const handleSaveDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setError(null);
      setNotice(null);
      const updated = await publicVisionService.upsertPublicationProfile(projectId, {
        publicTitle,
        publicSummary,
        publicAuthority,
        cityLocality,
        publicCategory,
        featured,
        featuredRank: featuredRank ? Number(featuredRank) : null,
        showBudget,
        progressDisclosureNote: progressNote,
      });
      setConfig(updated);
      syncForm(updated);
      onConfigUpdated?.(updated);
      setNotice('Public Vision metadata saved cleanly.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save Public Vision metadata.');
    } finally {
      setSaving(false);
    }
  };

  const handleTransition = async (target: PublicPublicationStatus) => {
    try {
      setSaving(true);
      setError(null);
      setNotice(null);
      const updated = await publicVisionService.transitionPublicationStatus(
        projectId,
        target,
        transitionReason || undefined
      );
      setConfig(updated);
      syncForm(updated);
      onConfigUpdated?.(updated);
      setTransitionReason('');
      setNotice(`Publication state updated to ${updated.publicationStatus}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update publication status.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleMilestone = async (milestoneId: string, currentlyPublished: boolean) => {
    try {
      setSaving(true);
      setError(null);
      const updated = await publicVisionService.curateMilestone(projectId, milestoneId, {
        published: !currentlyPublished,
      });
      setConfig(updated);
      setNotice(`Updated public visibility for milestone.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update milestone visibility.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddTimelineEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!timelineTitle.trim()) return;
    try {
      setSaving(true);
      setError(null);
      const updated = await publicVisionService.addTimelineEvent(projectId, {
        eventType: timelineType,
        title: timelineTitle,
        description: timelineDesc,
        published: true,
      });
      setConfig(updated);
      setTimelineTitle('');
      setTimelineDesc('');
      setNotice('Added public project timeline update.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add timeline event.');
    } finally {
      setSaving(false);
    }
  };

  const handlePromoteEvidence = async (evidenceId: string) => {
    try {
      setSaving(true);
      setError(null);
      const updated = await publicVisionService.promoteEvidenceMedia(projectId, evidenceId);
      setConfig(updated);
      setNotice('Site photo queued in Public Media review list.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to promote evidence photo.');
    } finally {
      setSaving(false);
    }
  };

  const handleUploadMedia = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mediaFile || !uploadTitle.trim()) return;
    try {
      setSaving(true);
      setError(null);
      const updated = await publicVisionService.uploadPublicMedia(
        projectId,
        mediaFile,
        uploadType,
        uploadTitle,
        uploadCaption
      );
      setConfig(updated);
      setMediaFile(null);
      setUploadTitle('');
      setUploadCaption('');
      setNotice('Uploaded visual for approval review.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload visual.');
    } finally {
      setSaving(false);
    }
  };

  const handleMediaTransition = async (
    mediaId: string,
    target: 'APPROVED' | 'PUBLISHED' | 'REJECTED'
  ) => {
    try {
      setSaving(true);
      setError(null);
      const reason = target === 'REJECTED' ? 'Excluded from public release by reviewer' : undefined;
      const updated = await publicVisionService.transitionMediaStatus(mediaId, target, reason);
      setConfig(updated);
      onConfigUpdated?.(updated);
      setNotice(`Updated visual status to ${target}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to moderate media visual.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      data-testid="public-vision-publication-panel"
      className="bg-white rounded-xl p-5 border border-surface-border shadow-card space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-surface-border pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <Eye className="w-4 h-4 text-blue-600" />
            <h2 className="text-sm font-bold text-ink-primary">
              Public Vision Curation & Publication Workflow
            </h2>
            {config && <PublicationWorkflowBadge status={config.publicationStatus} />}
          </div>
          <p className="text-xs text-ink-muted">
            Control which project descriptions, verified milestones, site photos, and timeline updates appear on InfraPulse Public Vision.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {config?.publicCode && config.publicationStatus === 'PUBLISHED' && (
            <Link
              to={`/public/projects/${config.publicCode}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
            >
              <span>View Public Page</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          )}
          <button
            type="button"
            onClick={loadConfig}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-surface-border text-xs font-semibold text-ink-secondary hover:text-ink-primary"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Sync</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-700 text-xs text-rose-800 dark:text-rose-200">
          {error}
        </div>
      )}
      {notice && (
        <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {loading && !config ? (
        <p className="text-xs text-ink-muted py-4">Loading Public Vision curation panel...</p>
      ) : config ? (
        <div className="space-y-6">
          {/* 1. Metadata & Workflow State */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <form onSubmit={handleSaveDraft} className="lg:col-span-8 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-ink-primary mb-1">Public Title</label>
                  <input
                    type="text"
                    value={publicTitle}
                    onChange={(e) => setPublicTitle(e.target.value)}
                    required
                    className="w-full px-3 py-2 border border-surface-border rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-ink-primary mb-1">City / Locality</label>
                  <input
                    type="text"
                    value={cityLocality}
                    onChange={(e) => setCityLocality(e.target.value)}
                    required
                    className="w-full px-3 py-2 border border-surface-border rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-ink-primary mb-1">Public Authority</label>
                  <input
                    type="text"
                    value={publicAuthority}
                    onChange={(e) => setPublicAuthority(e.target.value)}
                    className="w-full px-3 py-2 border border-surface-border rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-ink-primary mb-1">Infrastructure Category</label>
                  <input
                    type="text"
                    value={publicCategory}
                    onChange={(e) => setPublicCategory(e.target.value)}
                    required
                    className="w-full px-3 py-2 border border-surface-border rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-ink-primary mb-1">Citizen-Safe Summary</label>
                <textarea
                  rows={2}
                  value={publicSummary}
                  onChange={(e) => setPublicSummary(e.target.value)}
                  required
                  className="w-full px-3 py-2 border border-surface-border rounded-lg"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
                <label className="flex items-center gap-2 font-medium text-ink-primary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={featured}
                    onChange={(e) => setFeatured(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span>Featured on portal home</span>
                </label>
                <div>
                  <input
                    type="number"
                    min="1"
                    max="99"
                    value={featuredRank}
                    onChange={(e) => setFeaturedRank(e.target.value)}
                    placeholder="Featured rank (optional)"
                    className="w-full px-3 py-1.5 border border-surface-border rounded-lg"
                  />
                </div>
                <label className="flex items-center gap-2 font-medium text-ink-primary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showBudget}
                    onChange={(e) => setShowBudget(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span>Disclose public budget</span>
                </label>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-[#2563EB] text-white font-semibold hover:bg-[#1D4ED8] disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Save Public Draft'}
                </button>
              </div>
            </form>

            {/* Publication Workflow Transitions */}
            <div className="lg:col-span-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-surface-border space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-ink-primary">Release Governance</span>
                {config.publicCode && (
                  <span className="font-mono text-[11px] text-blue-700 dark:text-blue-400">
                    {config.publicCode}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-ink-muted">
                Published: {config.publishedAt ? formatSafeDate(config.publishedAt) : 'Not published yet'}
              </p>
              <input
                type="text"
                value={transitionReason}
                onChange={(e) => setTransitionReason(e.target.value)}
                placeholder="Audit note / reason (optional)"
                className="w-full px-3 py-1.5 border border-surface-border rounded-lg"
              />
              <div className="grid grid-cols-1 gap-2">
                {config.profileId && config.publicationStatus === 'DRAFT' && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleTransition('PENDING_REVIEW')}
                    className="w-full py-2 px-3 rounded-lg bg-amber-600 text-white font-semibold hover:bg-amber-700"
                  >
                    Submit for Approval Review
                  </button>
                )}
                {config.profileId && config.publicationStatus === 'PENDING_REVIEW' && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleTransition('APPROVED')}
                    className="w-full py-2 px-3 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700"
                  >
                    Approve Public Disclosure
                  </button>
                )}
                {config.profileId &&
                  (config.publicationStatus === 'APPROVED' ||
                    config.publicationStatus === 'PENDING_REVIEW' ||
                    config.publicationStatus === 'UNPUBLISHED') && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleTransition('PUBLISHED')}
                      className="w-full py-2 px-3 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700"
                    >
                      Publish to Public Vision
                    </button>
                  )}
                {config.profileId && config.publicationStatus === 'PUBLISHED' && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleTransition('UNPUBLISHED')}
                    className="w-full py-2 px-3 rounded-lg bg-orange-600 text-white font-semibold hover:bg-orange-700"
                  >
                    Unpublish from Public Portal
                  </button>
                )}
                {config.profileId && config.publicationStatus !== 'ARCHIVED' && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleTransition('ARCHIVED')}
                    className="w-full py-1.5 px-3 rounded-lg border border-surface-border text-ink-secondary font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Archive Disclosure
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* 2. Milestone Curation & Timeline Updates */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-3 border-t border-surface-border">
            <div className="space-y-3">
              <h3 className="text-xs font-bold text-ink-primary flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-blue-600" />
                <span>Milestone Public Disclosure ({config.milestones.length})</span>
              </h3>
              {config.milestones.length === 0 ? (
                <p className="text-xs text-ink-muted">No milestones exist on this project yet.</p>
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {config.milestones.map((m) => (
                    <div
                      key={m.milestoneId}
                      className="p-3 rounded-lg border border-surface-border bg-slate-50/70 dark:bg-slate-900/50 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-ink-primary truncate">{m.internalTitle}</p>
                        <p className="text-[11px] text-ink-muted">
                          {m.milestoneCode} Status: {m.internalStatus}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleToggleMilestone(m.milestoneId, m.disclosedPublicly)}
                        className={`px-3 py-1 rounded-md font-semibold shrink-0 ${
                          m.disclosedPublicly
                            ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                            : 'bg-slate-200 dark:bg-slate-800 text-ink-primary hover:bg-slate-300'
                        }`}
                      >
                        {m.disclosedPublicly ? 'Published' : 'Hidden'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-bold text-ink-primary">
                Add Public Timeline Update ({config.timelineEvents.length})
              </h3>
              <form onSubmit={handleAddTimelineEvent} className="space-y-2 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <CustomSelect
                    value={timelineType}
                    onChange={(e) => setTimelineType(e.target.value as PublicTimelineEventType)}
                    className="px-2.5 py-1.5 border border-surface-border rounded-lg"
                  >
                    <option value="PUBLIC_UPDATE">Public Update</option>
                    <option value="ANNOUNCEMENT">Announcement</option>
                    <option value="PLANNING">Planning</option>
                    <option value="ALLOCATION">Allocation</option>
                    <option value="COMMENCEMENT">Commencement</option>
                    <option value="MILESTONE">Milestone</option>
                    <option value="INSPECTION">Inspection</option>
                    <option value="COMPLETION">Completion</option>
                  </CustomSelect>
                  <input
                    type="text"
                    value={timelineTitle}
                    onChange={(e) => setTimelineTitle(e.target.value)}
                    placeholder="Event title"
                    required
                    className="sm:col-span-2 px-3 py-1.5 border border-surface-border rounded-lg"
                  />
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={timelineDesc}
                    onChange={(e) => setTimelineDesc(e.target.value)}
                    placeholder="Short public update summary"
                    className="flex-1 px-3 py-1.5 border border-surface-border rounded-lg"
                  />
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-3.5 py-1.5 rounded-lg bg-[#2563EB] text-white font-semibold hover:bg-[#1D4ED8]"
                  >
                    Post
                  </button>
                </div>
              </form>
            </div>
          </div>

          {/* 3. Public Media Approval & Upload */}
          <div className="pt-3 border-t border-surface-border space-y-3">
            <h3 className="text-xs font-bold text-ink-primary flex items-center gap-1.5">
              <ImagePlus className="w-4 h-4 text-blue-600" />
              <span>Public Media Provenance & Approval ({config.mediaAssets.length})</span>
            </h3>

            <form
              onSubmit={handleUploadMedia}
              className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-surface-border grid grid-cols-1 sm:grid-cols-5 gap-2 items-center text-xs"
            >
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => setMediaFile(e.target.files?.[0] || null)}
                className="sm:col-span-2 text-[11px]"
              />
              <CustomSelect
                value={uploadType}
                onChange={(e) => setUploadType(e.target.value as PublicMediaType)}
                className="px-2.5 py-1.5 border border-surface-border rounded-lg"
              >
                <option value="APPROVED_ENGINEERING_RENDER">Engineering Render</option>
                <option value="ILLUSTRATIVE_DIAGRAM">Illustrative Diagram</option>
                <option value="ACTUAL_SITE_PHOTO">Site Photo</option>
              </CustomSelect>
              <input
                type="text"
                value={uploadTitle}
                onChange={(e) => setUploadTitle(e.target.value)}
                placeholder="Visual title"
                className="px-3 py-1.5 border border-surface-border rounded-lg"
              />
              <button
                type="submit"
                disabled={saving || !mediaFile || !uploadTitle.trim()}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2563EB] text-white font-semibold disabled:opacity-40"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Visual</span>
              </button>
            </form>

            {config.evidenceCandidates.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-ink-secondary">Promote Site Evidence:</span>
                {config.evidenceCandidates.slice(0, 4).map((cand) => (
                  <button
                    key={cand.evidenceId}
                    type="button"
                    disabled={saving}
                    onClick={() => handlePromoteEvidence(cand.evidenceId)}
                    className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-200 font-medium hover:bg-blue-100"
                  >
                    Promote {cand.evidenceCode}
                  </button>
                ))}
              </div>
            )}

            {config.mediaAssets.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {config.mediaAssets.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-xl border border-surface-border bg-white dark:bg-slate-900 flex flex-col justify-between gap-2 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-semibold text-blue-700 dark:text-blue-400">
                          {item.publicMediaCode}
                        </span>
                        <span className="font-semibold text-[11px]">{item.approvalStatus}</span>
                      </div>
                      <p className="font-semibold text-ink-primary">{item.title}</p>
                      <MediaProvenanceBadge
                        mediaType={item.mediaType}
                        demonstration={item.demonstration}
                      />
                    </div>
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-surface-border">
                      {item.approvalStatus !== 'APPROVED' && item.approvalStatus !== 'PUBLISHED' && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleMediaTransition(item.id, 'APPROVED')}
                          className="px-2.5 py-1 rounded bg-blue-600 text-white font-semibold"
                        >
                          Approve
                        </button>
                      )}
                      {item.approvalStatus !== 'PUBLISHED' && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleMediaTransition(item.id, 'PUBLISHED')}
                          className="px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold"
                        >
                          Publish Visual
                        </button>
                      )}
                      {item.approvalStatus !== 'REJECTED' && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleMediaTransition(item.id, 'REJECTED')}
                          className="px-2.5 py-1 rounded border border-rose-300 text-rose-700 font-semibold"
                        >
                          Reject
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </section>
  );
};
