import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, HeartHandshake, Phone, QrCode, ShieldCheck, UserCheck } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { BrandLogo } from '../../components/common/BrandLogo';
import { ThemeSwitcher } from '../../components/common/ThemeSwitcher';
import { workerSupportService } from '../../services/workerSupportService';
import liquidBackdrop from '../../assets/infrapulse-liquid-backdrop.webp';

export const WorkerSupportLoginPage: React.FC = () => {
  const { resolvedTheme, siteSettings } = useTheme();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'phone' | 'qr'>('phone');
  const [workerCode, setWorkerCode] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [qrPayload, setQrPayload] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmitPhone = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await workerSupportService.createSession(workerCode, mobileNumber);
      navigate('/worker-support', { replace: true });
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Unable to verify WorkerTrust credentials. Confirm your Worker Code and registered mobile number.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitQr = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await workerSupportService.createQrSession(qrPayload);
      navigate('/worker-support', { replace: true });
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'WorkerTrust QR badge is invalid or expired.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen relative flex flex-col items-center justify-center p-4 sm:p-6 text-ink-primary overflow-x-hidden">
      <div
        aria-hidden="true"
        className={`fixed inset-0 -z-20 pointer-events-none select-none overflow-hidden ${
          siteSettings.showBackgroundWallpaper ? '' : 'bg-[#F1F5F9] dark:bg-[#090E1A]'
        }`}
      >
        {siteSettings.showBackgroundWallpaper && (
          <>
            <img
              src={liquidBackdrop}
              alt=""
              className="w-full h-full object-cover opacity-70 dark:opacity-55"
            />
            <div className="absolute inset-0 liquid-glass-backdrop-glaze" />
          </>
        )}
      </div>

      <div className="w-full max-w-lg rounded-3xl liquid-glass-panel p-6 sm:p-8 shadow-2xl space-y-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <BrandLogo size="sm" showText={false} theme={resolvedTheme === 'dark' ? 'dark' : 'light'} />
            <div>
              <h1 className="text-lg font-bold text-ink-primary">InfraPulse Worker Support</h1>
              <p className="text-xs text-ink-secondary">Essential Services. Government Benefits. Better Lives.</p>
            </div>
          </div>
          <ThemeSwitcher compact />
        </div>

        <div className="rounded-2xl bg-blue-500/10 border border-blue-500/25 p-3.5 flex items-start gap-2.5 text-xs text-ink-secondary">
          <HeartHandshake className="w-4 h-4 text-[#1F3FAC] dark:text-blue-400 shrink-0 mt-0.5" />
          <p>
            Self-service worker access via WorkerTrust. Find nearby affordable meals, safe drinking water,
            hospitals, and verified Central &amp; State welfare schemes.
          </p>
        </div>

        <div role="tablist" aria-label="Worker sign-in method" className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-surface-hover/80 border border-surface-border">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'phone'}
            onClick={() => {
              setMode('phone');
              setError(null);
            }}
            className={`py-2.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors min-h-[44px] ${
              mode === 'phone' ? 'bg-[#1F3FAC] text-white shadow-sm' : 'text-ink-secondary hover:text-ink-primary'
            }`}
          >
            <Phone className="w-3.5 h-3.5" />
            <span>Code &amp; Mobile</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'qr'}
            onClick={() => {
              setMode('qr');
              setError(null);
            }}
            className={`py-2.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors min-h-[44px] ${
              mode === 'qr' ? 'bg-[#1F3FAC] text-white shadow-sm' : 'text-ink-secondary hover:text-ink-primary'
            }`}
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>WorkerTrust QR Pass</span>
          </button>
        </div>

        {error && (
          <div role="alert" className="rounded-2xl bg-rose-500/12 border border-rose-500/35 p-3 flex items-start gap-2 text-xs text-rose-700 dark:text-rose-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {mode === 'phone' ? (
          <form onSubmit={handleSubmitPhone} className="space-y-4">
            <div>
              <label htmlFor="ws-worker-code" className="block text-xs font-semibold text-ink-primary mb-1.5">
                WorkerTrust Worker Code
              </label>
              <input
                id="ws-worker-code"
                type="text"
                required
                autoComplete="username"
                placeholder="e.g. INF-WRK-2026-000001"
                value={workerCode}
                onChange={(e) => setWorkerCode(e.target.value)}
                className="w-full px-4 py-3 rounded-2xl bg-surface-card border border-surface-border text-sm text-ink-primary focus:outline-none focus:ring-2 focus:ring-[#1F3FAC] min-h-[48px]"
              />
            </div>

            <div>
              <label htmlFor="ws-mobile" className="block text-xs font-semibold text-ink-primary mb-1.5">
                Registered Mobile Number
              </label>
              <input
                id="ws-mobile"
                type="tel"
                required
                autoComplete="tel"
                placeholder="e.g. 9845122334"
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
                className="w-full px-4 py-3 rounded-2xl bg-surface-card border border-surface-border text-sm text-ink-primary focus:outline-none focus:ring-2 focus:ring-[#1F3FAC] min-h-[48px]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-5 rounded-2xl bg-[#1F3FAC] hover:bg-[#2563EB] disabled:opacity-60 text-white text-sm font-semibold shadow-md transition-colors min-h-[48px] flex items-center justify-center gap-2"
            >
              <UserCheck className="w-4 h-4" />
              <span>{submitting ? 'Verifying WorkerTrust...' : 'Access Worker Support'}</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleSubmitQr} className="space-y-4">
            <div>
              <label htmlFor="ws-qr-payload" className="block text-xs font-semibold text-ink-primary mb-1.5">
                WorkerTrust Digital Badge QR String
              </label>
              <textarea
                id="ws-qr-payload"
                required
                rows={3}
                placeholder="Paste INFRAPULSE:WRK:... QR badge payload from your site pass"
                value={qrPayload}
                onChange={(e) => setQrPayload(e.target.value)}
                className="w-full px-4 py-3 rounded-2xl bg-surface-card border border-surface-border text-xs font-mono text-ink-primary focus:outline-none focus:ring-2 focus:ring-[#1F3FAC]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-5 rounded-2xl bg-[#1F3FAC] hover:bg-[#2563EB] disabled:opacity-60 text-white text-sm font-semibold shadow-md transition-colors min-h-[48px] flex items-center justify-center gap-2"
            >
              <QrCode className="w-4 h-4" />
              <span>{submitting ? 'Validating QR Badge...' : 'Verify QR & Open Support'}</span>
            </button>
          </form>
        )}

        <div className="pt-3 border-t border-surface-border flex flex-wrap items-center justify-between gap-2 text-xs text-ink-secondary">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
            Scoped self-service · Location always optional
          </span>
          <Link to="/login" className="inline-flex items-center gap-1 font-semibold text-[#1F3FAC] dark:text-blue-400 hover:underline">
            <ArrowLeft className="w-3.5 h-3.5" />
            Operator Portal Sign-In
          </Link>
        </div>
      </div>
    </div>
  );
};
