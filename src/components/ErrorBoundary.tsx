import React from 'react';
import {AlertTriangle, RefreshCw} from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{children: React.ReactNode}, State> {
  constructor(props: {children: React.ReactNode}) {
    super(props);
    this.state = {hasError: false, message: ''};
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected application error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('AMA_G AI ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#050507] text-zinc-100 flex items-center justify-center p-6">
          <div className="glass-obsidian rounded-2xl max-w-lg w-full p-8 space-y-5">
            <div className="flex items-center gap-3 text-zinc-100">
              <AlertTriangle className="w-6 h-6 text-amber-400 shrink-0" />
              <h2 className="text-xl font-bold tracking-tight">Workspace Recovery</h2>
            </div>
            <p className="text-sm text-zinc-400 leading-relaxed">
              AMA_G AI encountered a runtime or permission error while syncing your data. Your offline edits remain protected locally.
            </p>
            <div className="rounded-xl bg-black/50 border border-zinc-800 p-3 text-xs font-mono-tabular text-zinc-400 break-words max-h-32 overflow-y-auto">
              {this.state.message}
            </div>
            <button
              onClick={() => window.location.reload()}
              className="silver-cta inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Reload AMA_G AI
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
