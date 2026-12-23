import { Component, type ReactNode } from 'react';
import styles from './Trouble.module.css';

/** The last resort: if drawing a page throws, say so instead of leaving the screen blank. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    // A plain link, not the router's: a full load starts clean.
    return (
      <main className={styles.page}>
        <h1 className={styles.title}>This page didn’t load.</h1>
        <p className={styles.text}>Check your connection, then try again.</p>
        <div className={styles.actions}>
          <button type="button" className={styles.button} onClick={() => window.location.reload()}>
            Try again
          </button>
          <a className={styles.link} href="/">
            Current season
          </a>
        </div>
      </main>
    );
  }
}
