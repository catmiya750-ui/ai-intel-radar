import { Component } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected rendering error.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="rounded-xl bg-zinc-900/80 border border-rose-500/30 p-6 space-y-3 text-center max-w-lg mx-auto my-8">
          <AlertTriangle className="h-7 w-7 text-rose-400 mx-auto" />
          <h2 className="text-sm font-semibold text-zinc-100">
            This section encountered a display error
          </h2>
          <p className="text-xs text-zinc-400 break-words">
            {this.state.errorMessage}
          </p>
          <button
            type="button"
            onClick={() => {
              this.props.onReset?.();
              this.setState({ hasError: false, errorMessage: '' });
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 px-3.5 py-2 text-xs font-medium text-zinc-200 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Section &amp; Retry
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
