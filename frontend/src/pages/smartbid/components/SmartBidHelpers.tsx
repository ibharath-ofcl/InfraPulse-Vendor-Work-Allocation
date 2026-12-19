import React from 'react';

export const formatSmartBidCurrency = (amount?: number | null, currency = 'INR'): string => {
  if (amount === null || amount === undefined) return 'Sealed';
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: currency || 'INR',
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString()}`;
  }
};

export const triggerBlobDownload = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

export const getStatusPillClasses = (status: string): string => {
  const s = (status || '').toUpperCase();
  if (
    s.includes('AWARDED') ||
    s.includes('APPROVED') ||
    s.includes('ELIGIBLE') && !s.includes('NOT') && !s.includes('POTENTIALLY') ||
    s === 'PASS' ||
    s.includes('QUALIFIED') && !s.includes('NON') ||
    s.includes('ADEQUATE') ||
    s === 'SATISFIED' ||
    s === 'SHORTLISTED' ||
    s === 'RESOLVED' ||
    s === 'CLOSED'
  ) {
    return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30';
  }
  if (
    s.includes('OPEN') ||
    s.includes('PUBLISHED') ||
    s.includes('SUBMITTED') ||
    s.includes('EXPLAINED') ||
    s.includes('UNDER_EVALUATION') ||
    s.includes('UNDER_TECHNICAL') ||
    s.includes('FINANCIAL_EVALUATION') ||
    s.includes('RECOMMENDED')
  ) {
    return 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/30';
  }
  if (
    s.includes('WARNING') ||
    s.includes('POTENTIALLY') ||
    s.includes('CLARIFICATION') ||
    s.includes('REQUIRES_REVIEW') ||
    s.includes('DETECTED') ||
    s.includes('UNDER_REVIEW') ||
    s.includes('UNDER_INVESTIGATION') ||
    s === 'DRAFT' ||
    s === 'SUSPENDED'
  ) {
    return 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30';
  }
  if (
    s.includes('FAIL') ||
    s.includes('CONFLICT') ||
    s.includes('SHORTAGE') ||
    s.includes('NOT_SATISFIED') ||
    s.includes('NOT_ELIGIBLE') ||
    s.includes('NON_QUALIFIED') ||
    s.includes('REJECTED') ||
    s.includes('CANCELLED') ||
    s.includes('HIGH') ||
    s.includes('CRITICAL')
  ) {
    return 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30';
  }
  return 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border border-slate-500/30';
};

export const SmartBidBadge: React.FC<{ label: string; className?: string }> = ({ label, className = '' }) => (
  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${getStatusPillClasses(label)} ${className}`}>
    {label.replace(/_/g, ' ')}
  </span>
);
