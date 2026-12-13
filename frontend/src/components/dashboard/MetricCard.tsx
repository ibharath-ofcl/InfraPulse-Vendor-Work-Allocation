import React from 'react';
import { LucideIcon, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { motion } from 'framer-motion';
import {
  APPLE_EASE,
  APPLE_SPRING,
  AnimatedNumber,
  LiquidSpotlightCard,
} from '../common/MotionPrimitives';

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
    <LiquidSpotlightCard
      onClick={onClick}
      className={`bg-white rounded-xl p-5 border border-surface-border shadow-card flex flex-col justify-between h-full group ${
        onClick ? 'cursor-pointer hover:border-blue-400' : ''
      }`}
    >
      <div className="flex flex-col justify-between h-full">
        <div>
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-semibold text-ink-secondary truncate flex-1" title={title}>
              {title}
            </p>
            <motion.span
              whileHover={{ rotate: -6, scale: 1.15 }}
              transition={APPLE_SPRING}
              className="shrink-0"
            >
              <Icon className={`w-5 h-5 ${iconColorMap}`} />
            </motion.span>
          </div>

          <div className="flex items-baseline gap-2.5 mt-3">
            <h2 className="text-2xl sm:text-3xl font-bold text-ink-primary">
              {typeof value === 'number' ? (
                <AnimatedNumber value={value} />
              ) : (
                <motion.span
                  key={String(value)}
                  initial={{ opacity: 0.65, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.24, ease: APPLE_EASE }}
                  className="inline-block"
                >
                  {value}
                </motion.span>
              )}
            </h2>
            {alertBadge && (
              <motion.span
                initial={{ scale: 0.85, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={APPLE_SPRING}
                className="px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200"
              >
                {alertBadge}
              </motion.span>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-ink-secondary mt-3">
          <span className="truncate font-medium">{subtitle}</span>
          {trend && (
            <span
              className={`inline-flex items-center font-semibold shrink-0 ml-2 ${
                trend.isPositive ? 'text-emerald-600' : 'text-rose-600'
              }`}
            >
              {trend.isPositive ? (
                <ArrowUpRight className="w-3.5 h-3.5 mr-0.5" />
              ) : (
                <ArrowDownRight className="w-3.5 h-3.5 mr-0.5" />
              )}
              {trend.value}
            </span>
          )}
        </div>
      </div>
    </LiquidSpotlightCard>
  );
};
