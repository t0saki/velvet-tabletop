import React from 'react';

/** Keeps one broken screen from turning the phone blank in the middle of a match. */
export class ErrorBoundary extends React.Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error('View crashed:', error);
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
