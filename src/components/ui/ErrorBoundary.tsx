import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Button } from './primitives';

interface ErrorBoundaryProps {
  children: ReactNode;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ErrorBoundary]', error, info.componentStack);
  }

  private handleReset = () => {
    this.setState({ hasError: false, message: '' });
    this.props.onReset?.();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="panel-card rounded-2xl p-8 max-w-lg mx-auto my-10 text-center space-y-4"
        >
          <div className="w-11 h-11 rounded-full bg-[var(--status-error-bg)] border border-[var(--status-error-border)] text-[var(--status-error)] mx-auto flex items-center justify-center">
            <AlertTriangle className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h2 className="font-display text-2xl text-[var(--text-primary)]">
              Something went wrong in this view
            </h2>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed break-words">
              {this.state.message}
            </p>
          </div>
          <div className="pt-1 flex justify-center">
            <Button variant="primary" size="sm" onClick={this.handleReset}>
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Recover View</span>
            </Button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
