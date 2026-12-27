import React from 'react';
import { WelfareAssistantChatWidget } from './WelfareAssistantChatWidget';
import { LocationSelectorBar } from './LocationSelectorBar';

export const WorkerSupportAssistantPage: React.FC = () => {
  return (
    <div className="space-y-5">
      <LocationSelectorBar />
      <section className="rounded-3xl liquid-glass-panel p-5 sm:p-6 border border-surface-border">
        <WelfareAssistantChatWidget />
      </section>
    </div>
  );
};
