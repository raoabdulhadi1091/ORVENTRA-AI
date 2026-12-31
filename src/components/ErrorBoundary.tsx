import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

export class ErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message || 'An unexpected UI error occurred.' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ORVENTRA ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      const isChunkErr =
        this.state.message.includes('Failed to fetch dynamically imported module') ||
        this.state.message.includes('Loading chunk') ||
        this.state.message.includes('Outdated Optimize Dep');
      return (
        <div className="min-h-screen bg-[#010104] text-[#F0EBEB] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl bg-[#030208] border border-[rgba(255,255,255,0.12)] p-8 text-center space-y-4 shadow-[0_28px_80px_-24px_rgba(0,0,0,0.94)]">
            <AlertTriangle className="w-8 h-8 text-[#E8B464] mx-auto" />
            <h1 className="font-display text-xl font-semibold text-[#F0EBEB]">
              {isChunkErr ? 'Application Updated' : 'Interface Recovery'}
            </h1>
            <p className="text-xs text-[#9E90A8] leading-relaxed break-words">
              {isChunkErr
                ? 'A module needed to refresh after a recent update. Reload to continue cleanly.'
                : this.state.message}
            </p>
            <button
              type="button"
              onClick={() => {
                try {
                  sessionStorage.removeItem('ov_lazy_reload_attempted');
                } catch {
                  // Ignore storage access errors
                }
                window.location.reload();
              }}
              className="h-10 px-5 rounded-xl ov-accent-btn text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
