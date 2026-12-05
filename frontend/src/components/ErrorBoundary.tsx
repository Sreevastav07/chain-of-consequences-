import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import type { FirestoreErrorInfo } from '../firebase/errors';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  firestoreInfo: FirestoreErrorInfo | null;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    message: '',
    firestoreInfo: null,
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let firestoreInfo: FirestoreErrorInfo | null = null;
    try {
      const parsed = JSON.parse(error.message) as FirestoreErrorInfo;
      if (parsed && typeof parsed.operationType === 'string' && 'authInfo' in parsed) {
        firestoreInfo = parsed;
      }
    } catch {
      firestoreInfo = null;
    }

    return {
      hasError: true,
      message: firestoreInfo ? firestoreInfo.error : error.message || 'An unexpected error occurred.',
      firestoreInfo,
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application ErrorBoundary caught error:', error, info);
  }

  public render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-white flex items-center justify-center p-6">
        <div className="w-full max-w-lg rounded-xl bg-white border border-red-200 shadow-xs p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-red-50 border border-red-200 text-red-700 shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-semibold text-slate-900">
                Something went wrong
              </h1>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                {this.state.message}
              </p>
            </div>
          </div>

          {this.state.firestoreInfo && (
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-mono text-slate-700 space-y-1">
              <div>Operation: {this.state.firestoreInfo.operationType}</div>
              <div>Path: {this.state.firestoreInfo.path ?? '(unknown)'}</div>
            </div>
          )}

          <button
            type="button"
            onClick={() => window.location.reload()}
            className="py-2 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Reload TrustChain</span>
          </button>
        </div>
      </div>
    );
  }
}
