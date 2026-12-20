import * as React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/Button';

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error): void {
    console.error(`ErrorBoundary caught error: ${error.name}`);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[60vh] flex-col items-center justify-center bg-[var(--bg)] p-6 text-center text-[var(--ink)]">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-[12px] bg-[var(--danger-soft)] text-[var(--danger)]">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h2 className="font-display text-2xl font-semibold">Something went wrong</h2>
          <p className="mt-2 max-w-md text-sm text-[var(--ink-secondary)]">
            An unexpected rendering error occurred. Your saved data is safe on the server.
          </p>
          <Button
            className="mt-5"
            onClick={() => {
              this.setState({ hasError: false });
              window.location.reload();
            }}
          >
            <RefreshCw className="h-4 w-4" /> Reload Workspace
          </Button>
        </div>
      );
    }
    return this.props.children;
  }
}
