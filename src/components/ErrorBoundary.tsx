import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected application error occurred.',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('Medical Store Demo Boundary:', error.message);
  }

  handleRecover = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
          <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex items-center gap-3 text-red-700">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-red-50 border border-red-200">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h1 className="font-display text-base font-bold text-slate-900">
                  Workspace Recovery Mode
                </h1>
                <p className="text-xs text-slate-500">
                  Your demo workspace state remains safely stored in browser storage.
                </p>
              </div>
            </div>

            <div className="rounded-md border border-red-200 bg-red-50 p-3 font-mono text-xs text-red-800 break-words">
              {this.state.errorMessage}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={this.handleRecover}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-md bg-[#0B1F3B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#132f57]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Recover Workspace
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="rounded-md border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Reload App
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
