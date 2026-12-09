import React, { useEffect, useState } from 'react';
import { 
  MapPin, 
  ShieldCheck, 
  Cpu, 
  Database, 
  CheckCircle2, 
  Clock
} from 'lucide-react';
import { healthService } from '../services/api';
import { HealthStatus } from '../types';
import { BrandLogo } from '../components/common/BrandLogo';

export const LandingPage: React.FC = () => {
  const [backendHealth, setBackendHealth] = useState<HealthStatus>({ status: 'PENDING' });
  const [aiHealth, setAiHealth] = useState<HealthStatus>({ status: 'PENDING' });
  const [lastChecked, setLastChecked] = useState<Date>(new Date());

  const fetchHealth = async () => {
    const [bRes, aRes] = await Promise.all([
      healthService.checkBackendHealth(),
      healthService.checkAiServiceHealth(),
    ]);
    setBackendHealth(bRes);
    setAiHealth(aRes);
    setLastChecked(new Date());
  };

  useEffect(() => {
    fetchHealth();
    const interval = setInterval(fetchHealth, 15000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col selection:bg-brand-500 selection:text-white">
      {/* Top Navigation */}
      <header className="border-b border-slate-800 bg-slate-950">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <BrandLogo size="sm" showText={true} showTagline={false} theme="dark" />
          <span className="text-xs font-medium text-slate-400">
            Infrastructure Platform Status
          </span>
        </div>
      </header>

      {/* Main Overview */}
      <main className="flex-1 max-w-6xl mx-auto w-full px-6 py-16 space-y-14">
        <div className="max-w-3xl space-y-4">
          <h1 className="text-4xl md:text-5xl font-bold text-slate-100 leading-[1.15]">
            InfraPulse Platform &amp; Service Diagnostics
          </h1>
          <p className="text-base text-slate-400 leading-relaxed max-w-2xl">
            Multi-vendor infrastructure coordination connecting PIN-code work allocation,
            sequential dependency validation, and computer vision quality inspection.
          </p>
        </div>

        {/* Service Health Table */}
        <section className="rounded-xl bg-slate-900/70 border border-slate-800 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-200">Core Service Availability</h2>
            <span className="text-xs text-slate-400">Updated {lastChecked.toLocaleTimeString()}</span>
          </div>
          <div className="divide-y divide-slate-800">
            <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Database className="w-4 h-4 text-emerald-400 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-slate-100">Spring Boot Backend</p>
                  <p className="text-xs text-slate-400">Java 21 API Server — Port 8080</p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <code className="text-xs text-slate-300 bg-slate-950 px-2 py-1 rounded">GET /api/health</code>
                {backendHealth.status === 'UP' ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Online</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-amber-500/10 text-amber-400 border border-amber-500/20">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{backendHealth.status}</span>
                  </span>
                )}
              </div>
            </div>

            <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Cpu className="w-4 h-4 text-sky-400 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-slate-100">AI Vision Service</p>
                  <p className="text-xs text-slate-400">Python 3.11 Inspection Worker — Port 8000</p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <code className="text-xs text-slate-300 bg-slate-950 px-2 py-1 rounded">GET /health</code>
                {aiHealth.status === 'UP' ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Online</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-amber-500/10 text-amber-400 border border-amber-500/20">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{aiHealth.status}</span>
                  </span>
                )}
              </div>
            </div>

            <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <MapPin className="w-4 h-4 text-indigo-400 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-slate-100">PostGIS Database</p>
                  <p className="text-xs text-slate-400">PostgreSQL 16 with Flyway Migrations</p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <code className="text-xs text-slate-300 bg-slate-950 px-2 py-1 rounded">infrapulse_db</code>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Configured</span>
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Core Architecture Overview */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-5 rounded-xl bg-slate-900/50 border border-slate-800 space-y-2">
            <div className="flex items-center gap-2 text-sky-400 text-sm font-semibold">
              <MapPin className="w-4 h-4" />
              <span>PIN-Code Work Allocation</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Spatial partitioning that coordinates vendor execution across municipal sectors without overlapping road disruptions.
            </p>
          </div>

          <div className="p-5 rounded-xl bg-slate-900/50 border border-slate-800 space-y-2">
            <div className="flex items-center gap-2 text-emerald-400 text-sm font-semibold">
              <ShieldCheck className="w-4 h-4" />
              <span>Sequential Dependency &amp; QA Control</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Blocks road resurfacing until preceding trenching packages pass visual evidence checks and engineering approval.
            </p>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-900 py-6 text-center text-xs text-slate-500">
        <p>InfraPulse System Diagnostics — Checked at {lastChecked.toLocaleTimeString()}</p>
      </footer>
    </div>
  );
};
