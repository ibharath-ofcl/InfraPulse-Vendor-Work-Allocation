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
      <div className={`flex items-center gap-1.5 overflow-x-auto pb-1 ${className}`}>
        {options.map((opt) => {
          const isSelected = selected === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onSelect(opt.value)}
              className={`relative px-3 py-1.5 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap flex items-center gap-1.5 border ${
                isSelected
                  ? 'text-white border-transparent'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-blue-50/50 hover:border-blue-200 hover:text-slate-900'
              }`}
            >
              {isSelected && (
                <motion.span
                  layoutId="filter-active-pill"
                  transition={APPLE_SPRING}
                  className="absolute inset-0 rounded-xl bg-[#2563EB] shadow-[0_2px_8px_rgba(37,99,235,0.22)] z-0"
                />
              )}
              <span className="relative z-10">{opt.label}</span>
              {opt.count !== undefined && (
                <span
                  className={`relative z-10 px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                    isSelected
                      ? 'bg-blue-700 text-white'
                      : 'bg-slate-100 text-slate-600'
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
