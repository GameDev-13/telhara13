import React, { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected error occurred.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error:', error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.href = '/dashboard';
  };

  public render() {
    if (this.state.hasError) {
      let friendly = this.state.errorMessage;
      if (friendly.startsWith('{')) {
        try {
          const parsed = JSON.parse(friendly) as { error?: string };
          friendly = parsed.error || 'Permission or connection issue detected.';
        } catch {
          // keep original
        }
      }
      return (
        <div className="min-h-screen royale-bg flex items-center justify-center p-6">
          <div className="glass-panel rounded-2xl max-w-md w-full p-8 text-center">
            <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-rose-500/15 border border-rose-400/30 flex items-center justify-center">
              <AlertTriangle className="w-7 h-7 text-rose-400" />
            </div>
            <h1 className="text-xl font-bold text-white mb-2">Something interrupted the table</h1>
            <p className="text-sm text-slate-300 mb-6 break-words">{friendly}</p>
            <button
              onClick={this.handleReset}
              className="btn-3d-blue inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Return to Dashboard
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
