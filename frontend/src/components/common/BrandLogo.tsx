import React from 'react';
import { motion } from 'framer-motion';

interface BrandLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
  showTagline?: boolean;
  theme?: 'dark' | 'light';
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'md',
  showText = true,
  showTagline = false,
  theme = 'dark',
  className = '',
}) => {
  const iconDimensions = {
    xs: 'w-6 h-6',
    sm: 'w-8 h-8',
    md: 'w-8 h-8 sm:w-10 sm:h-10',
    lg: 'w-12 h-12',
    xl: 'w-16 h-16',
  }[size];

  const titleSizes = {
    xs: 'text-xs',
    sm: 'text-sm',
    md: 'text-sm sm:text-base',
    lg: 'text-xl',
    xl: 'text-2xl',
  }[size];

  const isDark = theme === 'dark';

  return (
    <div className={`inline-flex items-center gap-2 sm:gap-3 ${className}`}>
      {/* Infrastructure Vector Shield & Pulse Emblem inside Concentric Optical Lens Badge */}
      <div className={`${iconDimensions} liquid-glass-lens-badge relative shrink-0 flex items-center justify-center`}>
        <svg
          viewBox="0 0 48 48"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full drop-shadow-sm transition-transform duration-200 hover:scale-105"
        >
          {/* Outer Work-Zone Hexagonal Shield Perimeter */}
          <polygon
            points="24,3 43,13.5 43,34.5 24,45 5,34.5 5,13.5"
            fill={isDark ? '#10243A' : '#FFFFFF'}
            stroke={isDark ? '#24445F' : '#DCE3E8'}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />

          {/* Blueprint Engineering Grid Watermark */}
          <line x1="5" y1="24" x2="43" y2="24" stroke={isDark ? '#24445F' : '#E2E8F0'} strokeWidth="1" strokeDasharray="2 2" />
          <line x1="24" y1="3" x2="24" y2="45" stroke={isDark ? '#24445F' : '#E2E8F0'} strokeWidth="1" strokeDasharray="2 2" />

          {/* Underground Utility & Road Arterial Network */}
          <path
            d="M12 30 L24 24 L36 30"
            stroke="#2563EB"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M24 10 L24 24"
            stroke="#F5A623"
            strokeWidth="3"
            strokeLinecap="round"
          />

          {/* Connected Work-Zone Waypoint Nodes */}
          <circle cx="12" cy="30" r="3" fill="#2563EB" />
          <circle cx="36" cy="30" r="3" fill="#2563EB" />
          <circle cx="24" cy="10" r="2.5" fill="#F5A623" />

          {/* Central AI Pulse Beacon (Construction Amber Center with Living Orbit Ring) */}
          <motion.circle
            cx="24"
            cy="24"
            r="5.5"
            fill="#F5A623"
            animate={{ scale: [1, 1.09, 1] }}
            transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
            style={{ transformOrigin: '24px 24px' }}
          />
          <circle cx="24" cy="24" r="2.5" fill="#FFFFFF" />
          <motion.circle
            cx="24"
            cy="24"
            r="7.5"
            stroke="#2563EB"
            strokeWidth="1.5"
            strokeDasharray="3 2"
            animate={{ rotate: 360 }}
            transition={{ duration: 16, repeat: Infinity, ease: 'linear' }}
            style={{ transformOrigin: '24px 24px' }}
          />
        </svg>
      </div>

      {/* Typography Brand Treatment */}
      {showText && (
        <div className="flex flex-col justify-center leading-tight">
          <div className="flex items-center gap-1.5">
            <span
              className={`font-extrabold ${titleSizes} ${
                isDark ? 'text-white' : 'text-[#10243A]'
              }`}
            >
              InfraPulse
            </span>
            <span
              className={`font-bold text-[11px] px-1.5 py-0.5 rounded border ${
                isDark
                  ? 'bg-blue-950 text-blue-300 border-blue-700'
                  : 'bg-blue-50 text-[#2563EB] border-blue-200'
              }`}
            >
              AI
            </span>
          </div>
          {showTagline && (
            <span
              className={`hidden sm:block text-[11px] font-medium mt-0.5 ${
                isDark ? 'text-slate-300' : 'text-slate-700'
              }`}
            >
              Infrastructure Operations
            </span>
          )}
        </div>
      )}
    </div>
  );
};
