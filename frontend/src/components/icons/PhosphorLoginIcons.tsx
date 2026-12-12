import React from 'react';

interface IconProps {
  className?: string;
}

/** Minimal geometric Phosphor-style line icons (256x256 grid, 16px stroke). */
const Svg: React.FC<{ className?: string; children: React.ReactNode }> = ({
  className = 'w-4 h-4',
  children,
}) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 256 256"
    fill="none"
    stroke="currentColor"
    strokeWidth={16}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    {children}
  </svg>
);

export const PhEnvelope: React.FC<IconProps> = ({ className }) => (
  <Svg className={className}>
    <rect x="32" y="56" width="192" height="144" rx="8" />
    <polyline points="224,56 128,144 32,56" />
  </Svg>
);

export const PhLock: React.FC<IconProps> = ({ className }) => (
  <Svg className={className}>
    <rect x="40" y="88" width="176" height="128" rx="8" />
    <path d="M88,88V56a40,40,0,0,1,80,0V88" />
    <circle cx="128" cy="152" r="12" />
  </Svg>
);

export const PhEye: React.FC<IconProps> = ({ className }) => (
  <Svg className={className}>
    <path d="M128,56C48,56,16,128,16,128s32,72,112,72,112-72,112-72S208,56,128,56Z" />
    <circle cx="128" cy="128" r="32" />
  </Svg>
);

export const PhEyeSlash: React.FC<IconProps> = ({ className }) => (
  <Svg className={className}>
    <line x1="48" y1="40" x2="208" y2="216" />
    <path d="M154.91,157.6a32,32,0,0,1-43.31-46.31" />
    <path d="M74,68.6C40.76,84.42,16,128,16,128s32,72,112,72a117.7,117.7,0,0,0,54.17-12.71" />
    <path d="M208.61,169.1C228.59,149.14,240,128,240,128S208,56,128,56a126,126,0,0,0-20.68,1.68" />
  </Svg>
);

export const PhWarningCircle: React.FC<IconProps> = ({ className }) => (
  <Svg className={className}>
    <circle cx="128" cy="128" r="96" />
    <line x1="128" y1="80" x2="128" y2="136" />
    <circle cx="128" cy="172" r="4" fill="currentColor" />
  </Svg>
);

export const PhInfo: React.FC<IconProps> = ({ className }) => (
  <Svg className={className}>
    <circle cx="128" cy="128" r="96" />
    <polyline points="120,120 128,120 128,176 136,176" />
    <circle cx="128" cy="84" r="4" fill="currentColor" />
  </Svg>
);

export const PhMapPinLine: React.FC<IconProps> = ({ className }) => (
  <Svg className={className}>
    <line x1="56" y1="224" x2="200" y2="224" />
    <path d="M200,104c0,60-72,96-72,96S56,164,56,104a72,72,0,0,1,144,0Z" />
    <circle cx="128" cy="104" r="24" />
  </Svg>
);

export const PhGitBranch: React.FC<IconProps> = ({ className }) => (
  <Svg className={className}>
    <circle cx="68" cy="188" r="28" />
    <circle cx="68" cy="68" r="28" />
    <circle cx="188" cy="68" r="28" />
    <line x1="68" y1="96" x2="68" y2="160" />
    <path d="M188,96c0,44-120,20-120,64" />
  </Svg>
);

export const PhShieldCheck: React.FC<IconProps> = ({ className }) => (
  <Svg className={className}>
    <path d="M40,114.7V56a8,8,0,0,1,8-8H208a8,8,0,0,1,8,8v58.7c0,84.1-71.3,111.8-85.5,116.5a7.8,7.8,0,0,1-5,0C111.3,226.5,40,198.8,40,114.7Z" />
    <polyline points="92,132 118,158 168,108" />
  </Svg>
);

export const PhBuildings: React.FC<IconProps> = ({ className }) => (
  <Svg className={className}>
    <line x1="16" y1="216" x2="240" y2="216" />
    <path d="M144,216V40a8,8,0,0,0-8-8H40a8,8,0,0,0-8,8V216" />
    <path d="M224,216V96a8,8,0,0,0-8-8H144" />
    <line x1="64" y1="72" x2="96" y2="72" />
    <line x1="80" y1="128" x2="112" y2="128" />
    <line x1="64" y1="176" x2="96" y2="176" />
    <line x1="176" y1="136" x2="192" y2="136" />
    <line x1="176" y1="176" x2="192" y2="176" />
  </Svg>
);

export const PhBank: React.FC<IconProps> = ({ className }) => (
  <Svg className={className}>
    <polygon points="24,96 232,96 128,32 24,96" />
    <line x1="56" y1="96" x2="56" y2="176" />
    <line x1="104" y1="96" x2="104" y2="176" />
    <line x1="152" y1="96" x2="152" y2="176" />
    <line x1="200" y1="96" x2="200" y2="176" />
    <line x1="32" y1="176" x2="224" y2="176" />
    <line x1="16" y1="208" x2="240" y2="208" />
  </Svg>
);

export const PhCamera: React.FC<IconProps> = ({ className }) => (
  <Svg className={className}>
    <path d="M208,208H48a16,16,0,0,1-16-16V80A16,16,0,0,1,48,64H80L96,40h64l16,24h32a16,16,0,0,1,16,16V192A16,16,0,0,1,208,208Z" />
    <circle cx="128" cy="132" r="36" />
  </Svg>
);

export const PhHardHat: React.FC<IconProps> = ({ className }) => (
  <Svg className={className}>
    <rect x="24" y="168" width="208" height="32" rx="8" />
    <path d="M104,168V40a8,8,0,0,1,8-8h32a8,8,0,0,1,8,8V168" />
    <path d="M40,168V136a88,88,0,0,1,64-84.6" />
    <path d="M152,51.4A88,88,0,0,1,216,136v32" />
  </Svg>
);

export const PhCheck: React.FC<IconProps> = ({ className }) => (
  <Svg className={className}>
    <polyline points="40,144 96,200 224,72" />
  </Svg>
);
