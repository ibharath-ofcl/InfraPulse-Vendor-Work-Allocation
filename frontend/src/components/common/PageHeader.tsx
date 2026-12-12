import React, { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { APPLE_EASE, APPLE_SPRING } from './MotionPrimitives';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  badge?: ReactNode;
  actions?: ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  subtitle,
  badge,
  actions,
}) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: APPLE_EASE }}
      className="liquid-glass-header-band flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6"
    >
      <div className="min-w-0">
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="text-2xl font-bold text-ink-primary">
            {title}
          </h1>
          {badge && (
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={APPLE_SPRING}
            >
              {badge}
            </motion.div>
          )}
        </div>
        {subtitle && (
          <p className="text-sm text-ink-secondary mt-1 max-w-3xl">
            {subtitle}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex items-center gap-2.5 flex-wrap shrink-0">
          {actions}
        </div>
      )}
    </motion.div>
  );
};
