import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bot,
  Building2,
  ExternalLink,
  FileBadge2,
  MapPin,
  Mic,
  MicOff,
  Phone,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { useFeedback } from '../../context/FeedbackContext';
import { useI18n } from '../../i18n/DomTranslationObserver';
import { CustomSelect } from '../../components/common/CustomSelect';
import { ReadAloudButton } from '../../components/workersupport/ReadAloudButton';
import { workerSupportService } from '../../services/workerSupportService';
import { startGatedVoiceCapture, isVoiceRecognitionSupported } from '../../utils/workerSpeech';
import { getWorkerSupportCopy, normalizeWorkerSupportLang } from './workerSupportCopy';
import {
  AssistantGroundingMode,
  AssistantSuggestedAction,
  FacilityItem,
  GovernmentSchemeItem,
  WelfareAssistantLogItem,
  WelfareAssistantQueryResponse,
} from '../../types/workerSupport';
import { useWorkerSupport } from './WorkerSupportContext';

interface ConversationEntry {
  id: string;
  queryText: string;
  answerText: string;
  detectedIntent: string;
  groundingMode: AssistantGroundingMode;
  languageCode: string;
  citedFacilities: FacilityItem[];
  citedSchemes: GovernmentSchemeItem[];
  suggestedActions: AssistantSuggestedAction[];
  followUpPrompts: string[];
  groundingDisclaimer: string;
  createdAt: string;
}

const PRESET_QUERIES: Record<string, string[]> = {
  en: [
    'Affordable food and Amma canteens near site',
    'Nearest government hospital and emergency number',
    'Which welfare schemes likely match my profile?',
    'Free drinking water kiosks and sanitation blocks',
  ],
  ta: [
    'வேலை இடத்தின் அருகில் மலிவு உணவகம் எங்கே?',
    'அருகிலுள்ள அரசு மருத்துவமனை மற்றும் 108 உதவி',
    'எனக்குப் பொருந்தும் அரசு நலத்திட்டங்கள் எவை?',
    'பாதுகாப்பான குடிநீர் மற்றும் கழிப்பறை வசதி',
  ],
  hi: [
    'साइट के पास सस्ता खाना और कैंटीन कहां है?',
    'नज़दीकी सरकारी अस्पताल और आपातकालीन मदद',
    'मेरी प्रोफ़ाइल के अनुसार कौन सी योजनाएं मिल सकती हैं?',
    'पीने के पानी और शौचालय की सुविधा दिखाएं',
  ],
};

function isStrictHttps(target: string): boolean {
  try {
    return new URL(target).protocol === 'https:';
  } catch {
    return false;
  }
}

function fromLogItem(item: WelfareAssistantLogItem): ConversationEntry {
  return {
    id: item.id,
    queryText: item.queryText,
    answerText: item.answerText,
    detectedIntent: item.detectedIntent,
    groundingMode: item.groundingMode,
    languageCode: item.languageCode,
    citedFacilities: [],
    citedSchemes: [],
    suggestedActions: [],
    followUpPrompts: [],
    groundingDisclaimer: 'Persisted grounded response from InfraPulse Worker Support ledger.',
    createdAt: item.createdAt,
  };
}

function fromQueryResponse(res: WelfareAssistantQueryResponse): ConversationEntry {
  return {
    id: res.logId,
    queryText: res.queryText,
    answerText: res.answerText,
    detectedIntent: res.detectedIntent,
    groundingMode: res.groundingMode,
    languageCode: res.languageCode,
    citedFacilities: res.citedFacilities,
    citedSchemes: res.citedSchemes,
    suggestedActions: res.suggestedActions,
    followUpPrompts: res.followUpPrompts,
    groundingDisclaimer: res.groundingDisclaimer,
    createdAt: res.createdAt,
  };
}

export const WelfareAssistantChatWidget: React.FC<{
  compact?: boolean;
  onClose?: () => void;
}> = ({ compact = false, onClose }) => {
  const { language } = useI18n();
  const { homeData, origin, radiusKm, isWorkerSession, selectedOperatorWorkerId } =
    useWorkerSupport();
  const feedback = useFeedback();
  const feedbackRef = useRef(feedback);
  feedbackRef.current = feedback;

  const workerIdParam = isWorkerSession ? undefined : selectedOperatorWorkerId;

  const [languageCode, setLanguageCode] = useState<string>(() =>
    normalizeWorkerSupportLang(language === 'en' ? homeData?.worker?.preferredLanguage : language)
  );
  const [queryInput, setQueryInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [listeningVoice, setListeningVoice] = useState(false);
  const [voiceStatusNote, setVoiceStatusNote] = useState<string | null>(null);
  const stopVoiceRef = useRef<(() => void) | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [entries, setEntries] = useState<ConversationEntry[]>([]);

  useEffect(() => {
    setLanguageCode(normalizeWorkerSupportLang(language));
  }, [language]);

  useEffect(() => {
    return () => {
      stopVoiceRef.current?.();
    };
  }, []);

  const copy = getWorkerSupportCopy(languageCode);

  const loadHistory = useCallback(async () => {
    if (!isWorkerSession && !workerIdParam) {
      return;
    }
    setLoadingHistory(true);
    try {
      const history = await workerSupportService.getAssistantHistory(workerIdParam);
      setEntries([...history].reverse().slice(-10).map(fromLogItem));
    } catch {
      // History stays empty cleanly
    } finally {
      setLoadingHistory(false);
    }
  }, [isWorkerSession, workerIdParam]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const sendQuery = async (overrideText?: string) => {
    const text = (overrideText ?? queryInput).trim();
    if (!text || submitting) {
      return;
    }
    setSubmitting(true);
    try {
      const response = await workerSupportService.queryAssistant(
        {
          queryText: text,
          languageCode,
          lat: origin.lat ?? undefined,
          lng: origin.lng ?? undefined,
          radiusKm,
        },
        workerIdParam
      );
      setEntries((prev) => [...prev, fromQueryResponse(response)]);
      if (!overrideText) {
        setQueryInput('');
      }
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Unable to reach Worker Support Assistant right now.';
      feedbackRef.current.error(msg, 'Assistant Error');
    } finally {
      setSubmitting(false);
    }
  };

  const quickPrompts = PRESET_QUERIES[languageCode] ?? PRESET_QUERIES.en;

  return (
    <div className="flex flex-col h-full space-y-3">
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-surface-border">
        <div className="flex items-center gap-2">
          <span className="p-2 rounded-xl bg-[#1F3FAC]/15 text-[#1F3FAC] dark:text-blue-400">
            <Bot className="w-4 h-4" />
          </span>
          <div>
            <p className="text-xs font-bold text-ink-primary">Grounded Welfare Assistant</p>
            <p className="text-[11px] text-ink-muted">
              Answers strictly from verified site facilities &amp; government scheme records
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="w-36">
            <CustomSelect
              aria-label="Assistant language"
              value={languageCode}
              onChange={(e) => setLanguageCode(e.target.value)}
              className="w-full rounded-full px-3.5 py-1.5 text-xs font-semibold min-h-[38px]"
              options={[
                { value: 'en', label: 'English' },
                { value: 'ta', label: 'தமிழ் (TA)' },
                { value: 'hi', label: 'हिन्दी (HI)' },
                { value: 'te', label: 'తెలుగు (TE)' },
                { value: 'kn', label: 'ಕನ್ನಡ (KN)' },
                { value: 'ml', label: 'മലയാളം (ML)' },
              ]}
            />
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Welfare Assistant drawer"
              className="p-2 rounded-xl border border-surface-border bg-surface-card text-ink-primary min-h-[38px] min-w-[38px] inline-flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Quick Prompts */}
      <div className="flex flex-wrap gap-1.5">
        {quickPrompts.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={submitting}
            onClick={() => void sendQuery(prompt)}
            className="px-2.5 py-1.5 rounded-full bg-surface-card border border-surface-border hover:border-[#1F3FAC]/50 text-[11px] font-semibold text-ink-secondary hover:text-ink-primary transition-colors text-left"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Conversation Timeline */}
      <div
        className={`flex-1 overflow-y-auto space-y-3 pr-1 ${
          compact ? 'max-h-[420px]' : 'min-h-[320px] max-h-[560px]'
        }`}
      >
        {loadingHistory && entries.length === 0 ? (
          <p className="text-xs text-ink-muted py-4 text-center">Loading conversation history...</p>
        ) : entries.length === 0 ? (
          <div className="rounded-2xl bg-surface-card/75 border border-surface-border p-4 text-xs text-ink-secondary space-y-2">
            <p className="font-semibold text-ink-primary flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
              <span>Ready to help with verified site support &amp; government benefits</span>
            </p>
            <p>
              Ask about affordable canteens, municipal shelters, govt hospitals, drinking water points, e-Sevai centres, or Central &amp; State welfare schemes.
            </p>
          </div>
        ) : (
          entries.map((entry) => (
            <div key={entry.id} className="space-y-2">
              {/* Worker Question Bubble */}
              <div className="flex justify-end">
                <div className="max-w-[88%] rounded-2xl rounded-br-sm bg-[#1F3FAC] text-white px-3.5 py-2.5 text-xs font-medium shadow-sm">
                  {entry.queryText}
                </div>
              </div>

              {/* Grounded Assistant Response Bubble */}
              <div className="rounded-2xl rounded-tl-sm bg-surface-card border border-surface-border p-3.5 text-xs space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-bold text-ink-primary">
                    <Sparkles className="w-3.5 h-3.5 text-[#1F3FAC] dark:text-blue-400" />
                    <span>{entry.detectedIntent.replace(/_/g, ' ')}</span>
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      entry.groundingMode === 'AI_SERVICE_GROUNDED'
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'bg-blue-500/15 text-blue-700 dark:text-blue-300'
                    }`}
                  >
                    {entry.groundingMode === 'AI_SERVICE_GROUNDED'
                      ? 'AI Service Grounded'
                      : 'Deterministic Fallback'}
                  </span>
                </div>

                <div
                  data-i18n-skip="true"
                  className="whitespace-pre-line text-ink-secondary leading-relaxed"
                >
                  {entry.answerText}
                </div>

                <div>
                  <ReadAloudButton
                    compact
                    text={entry.answerText}
                    languageCode={entry.languageCode || languageCode}
                    readLabel={copy.listenLabel}
                    stopLabel={copy.stopLabel}
                  />
                </div>

                {/* Cited Verified Facilities */}
                {entry.citedFacilities.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <p className="text-[11px] font-bold text-ink-primary">Cited Verified Facilities</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {entry.citedFacilities.map((fac) => (
                        <div
                          key={fac.id}
                          className="rounded-xl bg-surface-hover/55 border border-surface-border p-2.5 text-[11px] space-y-0.5"
                        >
                          <p className="font-bold text-ink-primary flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-emerald-600 shrink-0" />
                            <span className="truncate">{fac.name}</span>
                          </p>
                          <p className="text-ink-muted">
                            {fac.distanceKm != null ? `${fac.distanceKm.toFixed(2)} km · ` : ''}
                            {fac.ownershipType} · {fac.verificationStatus}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Cited Verified Schemes */}
                {entry.citedSchemes.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <p className="text-[11px] font-bold text-ink-primary">Cited Government Schemes</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {entry.citedSchemes.map((sch) => (
                        <div
                          key={sch.id}
                          className="rounded-xl bg-surface-hover/55 border border-surface-border p-2.5 text-[11px] space-y-1"
                        >
                          <p className="font-bold text-ink-primary flex items-center gap-1">
                            <FileBadge2 className="w-3 h-3 text-[#1F3FAC] dark:text-blue-400 shrink-0" />
                            <span className="truncate">{sch.schemeName}</span>
                          </p>
                          <p className="text-ink-muted flex items-center gap-1">
                            <Building2 className="w-3 h-3 shrink-0" />
                            <span className="truncate">{sch.schemeCode}</span>
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Suggested Verified Actions */}
                {entry.suggestedActions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {entry.suggestedActions.map((act, idx) => {
                      if (act.actionType === 'INTERNAL_ROUTE') {
                        return (
                          <Link
                            key={idx}
                            to={act.target}
                            onClick={onClose}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1F3FAC]/10 text-[#1F3FAC] dark:text-blue-300 font-semibold text-[11px] hover:bg-[#1F3FAC]/20"
                          >
                            <span>{act.label}</span>
                          </Link>
                        );
                      }
                      if (act.actionType === 'OFFICIAL_HTTPS_URL' && isStrictHttps(act.target)) {
                        return (
                          <a
                            key={idx}
                            href={act.target}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold text-[11px]"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>{act.label}</span>
                          </a>
                        );
                      }
                      if (act.actionType === 'PHONE_CALL' && act.target.startsWith('tel:')) {
                        return (
                          <a
                            key={idx}
                            href={act.target}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-700 dark:text-rose-300 font-semibold text-[11px]"
                          >
                            <Phone className="w-3 h-3" />
                            <span>{act.label}</span>
                          </a>
                        );
                      }
                      return null;
                    })}
                  </div>
                )}

                <p className="text-[10px] text-ink-muted pt-1 border-t border-surface-border">
                  {entry.groundingDisclaimer}
                </p>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Gated Voice Status Notice */}
      {voiceStatusNote && (
        <p role="status" className="text-[11px] text-amber-700 dark:text-amber-300 px-1">
          {voiceStatusNote}
        </p>
      )}

      {/* Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendQuery();
        }}
        className="flex items-center gap-2 pt-2 border-t border-surface-border"
      >
        <input
          type="text"
          value={queryInput}
          onChange={(e) => setQueryInput(e.target.value)}
          placeholder="Ask about food, clinics, water, or government schemes..."
          aria-label="Ask Worker Welfare Assistant"
          className="flex-1 rounded-xl bg-surface-card border border-surface-border px-3.5 py-2.5 text-sm text-ink-primary min-h-[44px]"
        />
        <button
          type="button"
          onClick={() => {
            if (listeningVoice) {
              stopVoiceRef.current?.();
              setListeningVoice(false);
              return;
            }
            setVoiceStatusNote(null);
            setListeningVoice(true);
            void startGatedVoiceCapture({
              languageCode,
              onTranscript: (transcript) => {
                setQueryInput(transcript);
                setVoiceStatusNote(null);
              },
              onError: (reason) => {
                setVoiceStatusNote(reason);
              },
              onEnd: () => {
                setListeningVoice(false);
              },
            }).then((stopFn) => {
              stopVoiceRef.current = stopFn;
            });
          }}
          aria-label={copy.voiceButtonLabel}
          title={
            isVoiceRecognitionSupported()
              ? copy.voiceButtonLabel
              : 'Voice recognition unsupported on this browser'
          }
          className={`p-2.5 rounded-xl border min-h-[44px] min-w-[44px] inline-flex items-center justify-center transition-colors ${
            listeningVoice
              ? 'bg-rose-600 text-white border-rose-600'
              : 'bg-surface-card border-surface-border text-ink-primary hover:bg-surface-hover'
          }`}
        >
          {listeningVoice ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
        </button>
        <button
          type="submit"
          disabled={submitting || !queryInput.trim()}
          aria-label="Send assistant question"
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#1F3FAC] hover:bg-[#19338D] text-white text-xs font-semibold min-h-[44px] disabled:opacity-55"
        >
          <Send className="w-4 h-4" />
          <span>{submitting ? 'Sending...' : 'Ask'}</span>
        </button>
      </form>
    </div>
  );
};
