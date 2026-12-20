import React, { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

export type ToastTone = 'success' | 'error' | 'warning' | 'info';

export interface ToastItem {
  id: string;
  tone: ToastTone;
  title?: string;
  message: string;
  createdAt: number;
}

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
}

export interface PromptOptions {
  title: string;
  message: string;
  label?: string;
  placeholder?: string;
  defaultValue?: string;
  required?: boolean;
  confirmLabel?: string;
  cancelLabel?: string;
}

export interface FeedbackApi {
  notify: (tone: ToastTone, message: string, title?: string) => void;
  success: (message: string, title?: string) => void;
  error: (message: string, title?: string) => void;
  warning: (message: string, title?: string) => void;
  info: (message: string, title?: string) => void;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  prompt: (options: PromptOptions) => Promise<string | null>;
}

const noopHandler: FeedbackApi = {
  notify: () => {},
  success: () => {},
  error: () => {},
  warning: () => {},
  info: () => {},
  confirm: async () => false,
  prompt: async () => null,
};

let activeHandler: FeedbackApi = noopHandler;

export const feedback: FeedbackApi = {
  notify: (tone, message, title) => activeHandler.notify(tone, message, title),
  success: (message, title) => activeHandler.success(message, title),
  error: (message, title) => activeHandler.error(message, title),
  warning: (message, title) => activeHandler.warning(message, title),
  info: (message, title) => activeHandler.info(message, title),
  confirm: (options) => activeHandler.confirm(options),
  prompt: (options) => activeHandler.prompt(options),
};

const FeedbackContext = createContext<FeedbackApi>(feedback);

export const useFeedback = (): FeedbackApi => useContext(FeedbackContext);

interface ActiveConfirmState {
  options: ConfirmOptions;
  resolve: (value: boolean) => void;
}

interface ActivePromptState {
  options: PromptOptions;
  resolve: (value: string | null) => void;
}

const toneIcon = (tone: ToastTone) => {
  switch (tone) {
    case 'success':
      return <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" aria-hidden="true" />;
    case 'error':
      return <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" aria-hidden="true" />;
    case 'warning':
      return <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" aria-hidden="true" />;
    default:
      return <Info className="w-4 h-4 text-blue-500 shrink-0" aria-hidden="true" />;
  }
};

const toneStyles = (tone: ToastTone): string => {
  switch (tone) {
    case 'success':
      return 'border-emerald-500/35';
    case 'error':
      return 'border-rose-500/40';
    case 'warning':
      return 'border-amber-500/40';
    default:
      return 'border-blue-500/35';
  }
};

export const FeedbackProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmState, setConfirmState] = useState<ActiveConfirmState | null>(null);
  const [promptState, setPromptState] = useState<ActivePromptState | null>(null);
  const [promptValue, setPromptValue] = useState('');
  const [liveAnnouncement, setLiveAnnouncement] = useState('');
  const [pausedToastIds, setPausedToastIds] = useState<Record<string, boolean>>({});

  const confirmDialogRef = useRef<HTMLDialogElement>(null);
  const promptDialogRef = useRef<HTMLDialogElement>(null);
  const confirmTitleId = useId();
  const promptTitleId = useId();
  const promptInputId = useId();
  const promptHintId = useId();

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
    setPausedToastIds((prev) => {
      if (!prev[id]) return prev;
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });
  }, []);

  const notify = useCallback((tone: ToastTone, message: string, title?: string) => {
    const cleanMessage = message?.trim();
    if (!cleanMessage) return;

    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setToasts((prev) => [...prev.slice(-4), { id, tone, title, message: cleanMessage, createdAt: Date.now() }]);
    setLiveAnnouncement(title ? `${title}: ${cleanMessage}` : cleanMessage);
  }, []);

  useEffect(() => {
    if (toasts.length === 0) return;
    const timers = toasts
      .filter((t) => !pausedToastIds[t.id])
      .map((t) =>
        window.setTimeout(() => {
          dismissToast(t.id);
        }, t.tone === 'error' ? 7500 : 5000)
      );
    return () => {
      timers.forEach((timerId) => window.clearTimeout(timerId));
    };
  }, [toasts, pausedToastIds, dismissToast]);

  const openNativeModal = (dialog: HTMLDialogElement | null) => {
    if (!dialog) return;
    try {
      if (typeof dialog.showModal === 'function') {
        if (!dialog.open) dialog.showModal();
      } else {
        dialog.setAttribute('open', '');
      }
    } catch {
      dialog.setAttribute('open', '');
    }
  };

  const closeNativeModal = (dialog: HTMLDialogElement | null) => {
    if (!dialog) return;
    try {
      if (typeof dialog.close === 'function' && dialog.open) {
        dialog.returnValue = '';
        dialog.close();
      } else {
        dialog.removeAttribute('open');
      }
    } catch {
      dialog.removeAttribute('open');
    }
  };

  useEffect(() => {
    if (confirmState) {
      openNativeModal(confirmDialogRef.current);
    } else {
      closeNativeModal(confirmDialogRef.current);
    }
  }, [confirmState]);

  useEffect(() => {
    if (promptState) {
      setPromptValue(promptState.options.defaultValue || '');
      openNativeModal(promptDialogRef.current);
    } else {
      closeNativeModal(promptDialogRef.current);
    }
  }, [promptState]);

  const confirm = useCallback((options: ConfirmOptions): Promise<boolean> => {
    return new Promise((resolve) => {
      setConfirmState({ options, resolve });
    });
  }, []);

  const prompt = useCallback((options: PromptOptions): Promise<string | null> => {
    return new Promise((resolve) => {
      setPromptState({ options, resolve });
    });
  }, []);

  const api: FeedbackApi = {
    notify,
    success: (message, title) => notify('success', message, title),
    error: (message, title) => notify('error', message, title),
    warning: (message, title) => notify('warning', message, title),
    info: (message, title) => notify('info', message, title),
    confirm,
    prompt,
  };

  activeHandler = api;

  useEffect(() => {
    activeHandler = api;
    return () => {
      if (activeHandler === api) {
        activeHandler = noopHandler;
      }
    };
  });

  const handleConfirmDecision = (accepted: boolean) => {
    if (!confirmState) return;
    const { resolve } = confirmState;
    setConfirmState(null);
    resolve(accepted);
  };

  const handlePromptDecision = (submitted: boolean) => {
    if (!promptState) return;
    const { options, resolve } = promptState;
    if (submitted) {
      const trimmed = promptValue.trim();
      if (options.required && !trimmed) {
        notify('warning', 'Please enter a response before continuing.');
        return;
      }
      setPromptState(null);
      resolve(trimmed);
      return;
    }
    setPromptState(null);
    resolve(null);
  };

  const setToastPaused = (id: string, paused: boolean) => {
    setPausedToastIds((prev) => ({ ...prev, [id]: paused }));
  };

  return (
    <FeedbackContext.Provider value={api}>
      {children}

      {/* Centralized ARIA Live Region for non-modal screen-reader announcements */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      {/* Persistent Accessible Toast Notification Region */}
      {toasts.length > 0 && !confirmState && !promptState && (
        <div
          role="region"
          aria-label="Notifications"
          className="fixed bottom-5 right-5 z-[110] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2.5rem)] pointer-events-none"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              role={toast.tone === 'error' ? 'alert' : 'status'}
              onMouseEnter={() => setToastPaused(toast.id, true)}
              onMouseLeave={() => setToastPaused(toast.id, false)}
              onFocusCapture={() => setToastPaused(toast.id, true)}
              onBlurCapture={() => setToastPaused(toast.id, false)}
              className={`pointer-events-auto liquid-glass-panel rounded-2xl border ${toneStyles(
                toast.tone
              )} px-4 py-3 shadow-xl flex items-start gap-3 transition-all duration-200 motion-reduce:transition-none`}
            >
              <div className="mt-0.5">{toneIcon(toast.tone)}</div>
              <div className="flex-1 min-w-0">
                {toast.title && (
                  <p className="text-xs font-bold text-ink-primary">{toast.title}</p>
                )}
                <p className="text-xs text-ink-secondary break-words leading-relaxed">
                  {toast.message}
                </p>
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
                className="w-6 h-6 rounded-full flex items-center justify-center text-ink-muted hover:text-ink-primary hover:bg-surface-hover transition-colors shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Native <dialog> Confirmation Modal */}
      {confirmState && (
        <dialog
          ref={confirmDialogRef}
          aria-labelledby={confirmTitleId}
          onCancel={(e) => {
            e.preventDefault();
            handleConfirmDecision(false);
          }}
          className="fixed inset-0 m-auto w-full max-w-md rounded-[24px] liquid-glass-panel p-6 shadow-2xl border border-surface-border text-left backdrop:bg-slate-950/60 backdrop:backdrop-blur-sm"
        >
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <h1 id={confirmTitleId} className="text-base font-bold text-ink-primary">
                  {confirmState.options.title}
                </h1>
                <p className="text-xs text-ink-secondary leading-relaxed">
                  {confirmState.options.message}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                autoFocus
                onClick={() => handleConfirmDecision(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-surface-card border border-surface-border text-ink-primary hover:bg-surface-hover transition-colors"
              >
                {confirmState.options.cancelLabel || 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => handleConfirmDecision(true)}
                className={`px-4 py-2 rounded-xl text-xs font-semibold text-white transition-colors ${
                  confirmState.options.destructive
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-[#1F3FAC] hover:bg-[#19338F]'
                }`}
              >
                {confirmState.options.confirmLabel || 'Confirm'}
              </button>
            </div>
          </div>
        </dialog>
      )}

      {/* Native <dialog> Text Input Prompt Modal */}
      {promptState && (
        <dialog
          ref={promptDialogRef}
          aria-labelledby={promptTitleId}
          onCancel={(e) => {
            e.preventDefault();
            handlePromptDecision(false);
          }}
          className="fixed inset-0 m-auto w-full max-w-md rounded-[24px] liquid-glass-panel p-6 shadow-2xl border border-surface-border text-left backdrop:bg-slate-950/60 backdrop:backdrop-blur-sm"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handlePromptDecision(true);
            }}
            className="space-y-4"
          >
            <div className="space-y-1">
              <h1 id={promptTitleId} className="text-base font-bold text-ink-primary">
                {promptState.options.title}
              </h1>
              <p id={promptHintId} className="text-xs text-ink-secondary leading-relaxed">
                {promptState.options.message}
              </p>
            </div>
            <div className="space-y-1.5">
              <label htmlFor={promptInputId} className="block text-xs font-semibold text-ink-primary">
                {promptState.options.label || 'Notes'}
              </label>
              <textarea
                id={promptInputId}
                autoFocus
                rows={3}
                value={promptValue}
                onChange={(e) => setPromptValue(e.target.value)}
                aria-describedby={promptHintId}
                placeholder={promptState.options.placeholder || 'Enter details...'}
                required={promptState.options.required}
                className="w-full rounded-xl border border-surface-border bg-surface-card px-3 py-2 text-xs text-ink-primary placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              />
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => handlePromptDecision(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-surface-card border border-surface-border text-ink-primary hover:bg-surface-hover transition-colors"
              >
                {promptState.options.cancelLabel || 'Cancel'}
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#1F3FAC] hover:bg-[#19338F] text-white transition-colors"
              >
                {promptState.options.confirmLabel || 'Submit'}
              </button>
            </div>
          </form>
        </dialog>
      )}
    </FeedbackContext.Provider>
  );
};
