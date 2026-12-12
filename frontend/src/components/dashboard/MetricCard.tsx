import React from 'react';
import { LucideIcon, ArrowUpRight, ArrowDownRight } from 'lucide-react';

interface MetricCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  trend?: {
    value: string;
    isPositive: boolean;
  };
  accentColor?: 'teal' | 'emerald' | 'amber' | 'rose' | 'blue' | 'navy' | 'purple';
  alertBadge?: string;
  onClick?: () => void;
}

export const MetricCard: React.FC<MetricCardProps> = ({
  title,
  value,
  subtitle,
  icon: Icon,
  trend,
  accentColor = 'blue',
  alertBadge,
  onClick,
}) => {
  const iconColorMap = {
    teal: 'text-sky-600',
    emerald: 'text-emerald-600',
    amber: 'text-amber-600',
    rose: 'text-rose-600',
    blue: 'text-blue-600',
    purple: 'text-violet-600',
    navy: 'text-indigo-600',
  }[accentColor];

  return (
    <div
      onClick={onClick}
      className={`bg-white rounded-xl p-5 border border-surface-border shadow-card transition-all flex flex-col justify-between h-full group ${
        onClick ? 'cursor-pointer hover:border-blue-400' : ''
      }`}
    >
      <div>
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs font-semibold text-ink-secondary truncate flex-1" title={title}>
            {title}
          </p>
          <Icon className={`w-5 h-5 shrink-0 ${iconColorMap}`} />
        </div>

        <div className="flex items-baseline gap-2.5 mt-3">
          <h2 className="text-2xl sm:text-3xl font-bold text-ink-primary">
            {value}
          </h2>
          {alertBadge && (
            <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
              {alertBadge}
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-ink-secondary mt-3">
        <span className="truncate font-medium">{subtitle}</span>
        {trend && (
          <span className={`inline-flex items-center font-semibold shrink-0 ml-2 ${trend.isPositive ? 'text-emerald-600' : 'text-rose-600'}`}>
            {trend.isPositive ? <ArrowUpRight className="w-3.5 h-3.5 mr-0.5" /> : <ArrowDownRight className="w-3.5 h-3.5 mr-0.5" />}
            {trend.value}
          </span>
        )}
      </div>
    </div>
  );
};
