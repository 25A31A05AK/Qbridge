import React, { Component } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button, Card } from './Primitives';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="mx-auto max-w-lg px-4 py-16">
          <Card className="p-8 text-center space-y-4 border-rose-400/35">
            <AlertTriangle className="h-7 w-7 text-rose-400 mx-auto" aria-hidden="true" />
            <h1 className="text-2xl text-white">Something went wrong</h1>
            <p className="text-sm text-[#A1A1AA]">
              An unexpected UI error occurred. Reload the page to restore your session safely.
            </p>
            <Button
              variant="primary"
              onClick={() => {
                this.setState({ hasError: false });
                window.location.assign('/');
              }}
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Reload QBridge
            </Button>
          </Card>
        </div>
      );
    }
    return this.props.children;
  }
}
