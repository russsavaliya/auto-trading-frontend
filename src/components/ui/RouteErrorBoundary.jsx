import { Component } from 'react';
import { RefreshCw } from 'lucide-react';
import { Button } from './Button';

/**
 * Catches a screen that failed to load — in practice a lazily loaded page
 * (Report) whose file is gone because a new version was deployed after this
 * tab opened, or a dropped connection. Without it the error would unmount the
 * whole app and leave a blank screen. A reload fetches the current version.
 */
export class RouteErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="flex flex-col items-center gap-3 py-16 text-center">
        <p className="text-ink-soft max-w-xs text-[0.8125rem] leading-relaxed">
          This page could not load. The app may have been updated, or the connection dropped.
        </p>
        <Button size="md" variant="primary" onClick={() => window.location.reload()}>
          <RefreshCw className="size-3.5" aria-hidden="true" />
          Reload
        </Button>
      </div>
    );
  }
}

export default RouteErrorBoundary;
