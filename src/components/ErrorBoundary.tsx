"use client";

import React from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="twiggy-card p-8 text-center space-y-3 my-6">
          <AlertTriangle className="mx-auto h-8 w-8 text-terracotta" />
          <h2 className="text-lg font-bold text-charcoal">Oops! Something stumbled.</h2>
          <p className="text-xs text-muted">
            Please refresh this section — your cart and orders are safely saved.
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false })}
            className="inline-flex items-center gap-1.5 rounded-xl bg-burgundy px-4 py-2 text-xs font-bold text-white"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Try Again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
