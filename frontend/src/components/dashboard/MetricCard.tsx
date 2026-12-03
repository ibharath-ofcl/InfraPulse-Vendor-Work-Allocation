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
  const tileColorMap = {
    teal: 'bg-[#0EA5E9] text-white shadow-[0_2px_8px_rgba(14,165,233,0.28)]',
    emerald: 'bg-[#10B981] text-white shadow-[0_2px_8px_rgba(16,185,129,0.28)]',
    amber: 'bg-[#F59E0B] text-white shadow-[0_2px_8px_rgba(245,158,11,0.28)]',
    rose: 'bg-[#EF4444] text-white shadow-[0_2px_8px_rgba(239,68,68,0.28)]',
    blue: 'bg-[#2563EB] text-white shadow-[0_2px_8px_rgba(37,99,235,0.28)]',
    purple: 'bg-[#7C3AED] text-white shadow-[0_2px_8px_rgba(124,58,237,0.28)]',
    navy: 'bg-[#4F46E5] text-white shadow-[0_2px_8px_rgba(79,70,229,0.28)]',
  }[accentColor];

  return (
    <div 
      onClick={onClick}
      className={`bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90 shadow-[0_2px_10px_rgba(15,23,42,0.03)] hover:shadow-[0_6px_18px_rgba(37,99,235,0.08)] transition-all flex flex-col justify-between h-full group ${
        onClick ? 'cursor-pointer hover:border-blue-300/90 hover:-translate-y-0.5 active:translate-y-0' : ''
      }`}
    >
      <div>
        <div className="flex items-center justify-between gap-3">
          <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate flex-1" title={title}>
            {title}
          </p>
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105 ${tileColorMap}`}>
            <Icon className="w-4 h-4" />
          </div>
        </div>

        <div className="flex items-baseline gap-2 mt-3">
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            {value}
          </h2>
          {alertBadge && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-rose-50 text-rose-600 border border-rose-200">
              {alertBadge}
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-slate-500 mt-4 pt-3 border-t border-slate-100">
        <span className="truncate text-[11px] font-medium">{subtitle}</span>
        {trend && (
          <span className={`inline-flex items-center text-[11px] font-bold shrink-0 ml-2 ${trend.isPositive ? 'text-emerald-600' : 'text-rose-600'}`}>
            {trend.isPositive ? <ArrowUpRight className="w-3.5 h-3.5 mr-0.5" /> : <ArrowDownRight className="w-3.5 h-3.5 mr-0.5" />}
            {trend.value}
          </span>
        )}
      </div>
    </div>
  );
};
