/**
 * Lightweight browser speech helpers wrapping Web Speech API synthesis (TTS Read-Aloud)
 * and permission-gated SpeechRecognition input with deterministic safe fallbacks.
 */

const BCP47_MAP: Record<string, string> = {
  en: 'en-IN',
  ta: 'ta-IN',
  te: 'te-IN',
  hi: 'hi-IN',
  ml: 'ml-IN',
  kn: 'kn-IN',
};

export function resolveSpeechLocale(languageCode: string): string {
  const norm = (languageCode || 'en').trim().toLowerCase();
  return BCP47_MAP[norm] || 'en-IN';
}

export function isSpeechSynthesisSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance !== 'undefined'
  );
}

export function stopSpeaking(): void {
  if (!isSpeechSynthesisSupported()) {
    return;
  }
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore restricted speech engine errors
  }
}

export function speakPlainText(
  text: string,
  languageCode = 'en',
  onEnd?: () => void
): boolean {
  if (!isSpeechSynthesisSupported() || !text.trim()) {
    return false;
  }
  try {
    window.speechSynthesis.cancel();
    const utterance = new window.SpeechSynthesisUtterance(text.trim());
    utterance.lang = resolveSpeechLocale(languageCode);
    utterance.rate = 0.95;
    if (onEnd) {
      utterance.onend = onEnd;
      utterance.onerror = onEnd;
    }
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

interface SpeechRecognitionAlternativeLike {
  transcript?: string;
}

interface SpeechRecognitionResultLike {
  0?: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results?: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error?: string;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstanceLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') {
    return null;
  }
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function isVoiceRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

export async function startGatedVoiceCapture(options: {
  languageCode: string;
  onTranscript: (text: string) => void;
  onError: (reason: string) => void;
  onEnd: () => void;
}): Promise<(() => void) | null> {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    options.onError('Voice input is not supported in this browser; please type your question.');
    options.onEnd();
    return null;
  }

  try {
    if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
      const perm = await navigator.permissions.query({ name: 'microphone' as PermissionName });
      if (perm.state === 'denied') {
        options.onError(
          'Microphone permission is blocked or denied by browser/site policy. Type your question instead.'
        );
        options.onEnd();
        return null;
      }
    }
  } catch {
    // Permissions query optional on some browsers; fall through to SpeechRecognition
  }

  try {
    const recognition = new Ctor();
    recognition.lang = resolveSpeechLocale(options.languageCode);
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim();
      if (transcript) {
        options.onTranscript(transcript);
      }
    };
    recognition.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        options.onError('Microphone access was denied or restricted. Please type your question.');
      } else {
        options.onError('Could not capture clear audio. Please try speaking again or type.');
      }
    };
    recognition.onend = () => {
      options.onEnd();
    };
    recognition.start();
    return () => {
      try {
        recognition.stop();
      } catch {
        // Ignore already-stopped instance
      }
    };
  } catch {
    options.onError('Voice capture could not start on this device; type your question instead.');
    options.onEnd();
    return null;
  }
}
