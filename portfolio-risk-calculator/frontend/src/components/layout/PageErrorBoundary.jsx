import { Component } from 'react';

import { Button, EmptyState } from '../ui/primitives.jsx';

/**
 * Catches a section that fails to load or render (for example, a chunk that
 * no longer exists after a new deployment) and offers a reload, instead of
 * leaving a blank screen.
 */
export default class PageErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidUpdate(prev) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null });
  }

  render() {
    if (!this.state.error) return this.props.children;
    const chunk = /dynamically imported module|Failed to fetch|Importing a module script failed/i.test(String(this.state.error?.message));
    return (
      <EmptyState title={chunk ? 'This section couldn’t be loaded' : 'Something went wrong on this page'} actions={<Button variant="primary" onClick={() => window.location.reload()}>Reload Meridian</Button>}>
        {chunk ? 'Meridian may have been updated since you opened it. Reloading fetches the latest version.' : 'Your data is safe. Reloading usually fixes this.'}
      </EmptyState>
    );
  }
}