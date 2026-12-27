import React, { useEffect, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import {
  isSpeechSynthesisSupported,
  speakPlainText,
  stopSpeaking,
} from '../../utils/workerSpeech';

interface ReadAloudButtonProps {
  text: string;
  languageCode: string;
  readLabel?: string;
  stopLabel?: string;
  compact?: boolean;
}

export const ReadAloudButton: React.FC<ReadAloudButtonProps> = ({
  text,
  languageCode,
  readLabel = 'Listen',
  stopLabel = 'Stop',
  compact = false,
}) => {
  const [speaking, setSpeaking] = useState(false);
  const supported = isSpeechSynthesisSupported();

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const handleToggle = () => {
    if (!supported) {
      return;
    }
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    const started = speakPlainText(text, languageCode, () => setSpeaking(false));
    setSpeaking(started);
  };

  if (!supported) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-pressed={speaking}
      aria-label={speaking ? `${stopLabel} reading aloud` : `${readLabel} aloud`}
      className={`inline-flex items-center gap-1.5 rounded-xl border text-xs font-semibold transition-colors ${
        compact ? 'px-2.5 py-1.5 min-h-[36px]' : 'px-3 py-2 min-h-[40px]'
      } ${
        speaking
          ? 'bg-amber-500/20 border-amber-500/40 text-amber-800 dark:text-amber-300'
          : 'bg-surface-card border-surface-border text-ink-primary hover:bg-surface-hover'
      }`}
    >
      {speaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
      <span>{speaking ? stopLabel : readLabel}</span>
    </button>
  );
};
