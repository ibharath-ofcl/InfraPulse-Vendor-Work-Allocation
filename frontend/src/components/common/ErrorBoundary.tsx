import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, Home, RefreshCw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
  variant?: 'app' | 'route' | 'widget';
  fallbackTitle?: string;
  fallbackDescription?: string;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    error: null,
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[InfraPulse ErrorBoundary]', error, info.componentStack);
    void import('../../services/clientTelemetryService')
      .then(({ reportClientError }) =>
        reportClientError({
          boundary: 'APP_SHELL',
          errorName: error?.name || 'Error',
          message: error?.message || 'Unhandled React rendering failure',
          route: typeof window !== 'undefined' ? window.location.pathname : '/',
          componentHint: info?.componentStack?.split('\n')[1]?.trim().slice(0, 64),
        })
      )
      .catch(() => {});
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null });
    this.props.onReset?.();
  };

  private handleReload = () => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  private handleGoHome = () => {
    if (typeof window !== 'undefined') {
      window.location.assign('/overview');
    }
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const variant = this.props.variant ?? 'route';
    const title =
      this.props.fallbackTitle ??
      (variant === 'widget' ? 'Visualization Temporarily Unavailable' : 'Something Went Wrong');
    const description =
      this.props.fallbackDescription ??
      this.state.error?.message ??
      'An unexpected rendering interruption occurred in this workspace.';

    if (variant === 'widget') {
      return (
        <div
          role="alert"
          className="rounded-[24px] liquid-glass-panel border border-rose-500/25 p-6 text-center space-y-3"
        >
          <div className="w-11 h-11 rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <h3 className="text-sm font-bold text-ink-primary">{title}</h3>
          <p className="text-xs text-ink-secondary max-w-md mx-auto">{description}</p>
          <button
            type="button"
            onClick={this.handleReset}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1F3FAC] hover:bg-[#19338F] text-white text-xs font-semibold transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry View</span>
          </button>
        </div>
      );
    }

    return (
      <div
        role="alert"
        className="min-h-[60vh] flex items-center justify-center p-6"
      >
        <div className="w-full max-w-lg rounded-[24px] liquid-glass-panel p-8 text-center space-y-5 shadow-xl border border-rose-500/20">
          <div className="w-14 h-14 rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-7 h-7" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-bold text-ink-primary">{title}</h1>
            <p className="text-sm text-ink-secondary leading-relaxed">{description}</p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1F3FAC] hover:bg-[#19338F] text-white text-xs font-semibold transition-colors shadow-sm"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Try Again</span>
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-surface-card hover:bg-surface-hover text-ink-primary border border-surface-border text-xs font-semibold transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reload Page</span>
            </button>
            {variant === 'route' && (
              <button
                type="button"
                onClick={this.handleGoHome}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-surface-card hover:bg-surface-hover text-ink-secondary border border-surface-border text-xs font-semibold transition-colors"
              >
                <Home className="w-3.5 h-3.5" />
                <span>Overview</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }
}
