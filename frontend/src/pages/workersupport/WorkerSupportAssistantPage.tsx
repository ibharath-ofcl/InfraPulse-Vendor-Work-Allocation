import React from 'react';
import { Bot, ShieldCheck } from 'lucide-react';
import { WelfareAssistantChatWidget } from './WelfareAssistantChatWidget';
import { LocationSelectorBar } from './LocationSelectorBar';

export const WorkerSupportAssistantPage: React.FC = () => {
  return (
    <div className="space-y-5">
      <div className="rounded-[24px] liquid-glass-panel p-5 border border-surface-border flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold">
            <ShieldCheck className="w-3.5 h-3.5" />
            Grounded Responses · Voice &amp; Read-Aloud Ready
          </span>
          <h1 className="text-lg sm:text-xl font-bold text-ink-primary mt-1.5 flex items-center gap-2">
            <Bot className="w-5 h-5 text-[#1F3FAC] dark:text-blue-400" />
            <span>Multilingual Welfare &amp; Facility Assistant</span>
          </h1>
          <p className="text-xs text-ink-secondary mt-0.5">
            Ask in English, Tamil, Hindi, Telugu, Kannada, or Malayalam for verified nearby amenities, emergency numbers, and government benefit eligibility.
          </p>
        </div>
      </div>

      <LocationSelectorBar compact />

      <section className="rounded-[24px] liquid-glass-panel p-5 sm:p-6 border border-surface-border">
        <WelfareAssistantChatWidget />
      </section>
    </div>
  );
};
