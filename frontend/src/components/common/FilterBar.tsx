import React, { useId } from 'react';
import { LayoutGroup, motion } from 'framer-motion';
import { APPLE_SPRING } from './MotionPrimitives';

interface FilterOption {
  label: string;
  value: string;
  count?: number;
}

interface FilterBarProps {
  options: FilterOption[];
  selected: string;
  onSelect: (value: string) => void;
  className?: string;
}

export const FilterBar: React.FC<FilterBarProps> = ({
  options,
  selected,
  onSelect,
  className = '',
}) => {
  const groupId = useId();

  return (
    <LayoutGroup id={`filter-bar-${groupId}`}>
      <div className={`inline-flex max-w-full items-center gap-1 overflow-x-auto custom-scrollbar liquid-glass-capsule p-1 ${className}`}>
        {options.map((opt) => {
          const isSelected = selected === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onSelect(opt.value)}
              className={`relative px-3.5 py-1.5 text-xs font-semibold rounded-full transition-colors whitespace-nowrap flex items-center gap-1.5 ${
                isSelected
                  ? 'text-white'
                  : 'text-ink-secondary hover:text-ink-primary hover:bg-black/[0.04] dark:hover:bg-white/[0.08]'
              }`}
            >
              {isSelected && (
                <motion.span
                  layoutId="filter-active-pill"
                  transition={APPLE_SPRING}
                  className="absolute inset-0 rounded-full bg-[#2563EB] shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_4px_12px_rgba(37,99,235,0.28)] z-0"
                />
              )}
              <span className="relative z-10">{opt.label}</span>
              {opt.count !== undefined && (
                <span
                  className={`relative z-10 px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                    isSelected
                      ? 'bg-white/20 text-white'
                      : 'bg-black/[0.06] dark:bg-white/10 text-ink-secondary'
                  }`}
                >
                  {opt.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </LayoutGroup>
  );
};
