import React from 'react';
import { reportClientError } from './lib/clientLogger.js';

/**
 * ErrorBoundary — catches React rendering errors and displays
 * a fallback UI instead of a blank white screen.
 */
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    this.setState({ errorInfo });
    console.error('[ErrorBoundary] Caught render error:', error, errorInfo);
    void reportClientError({
      message: error?.message || String(error),
      stack: error?.stack,
      path: typeof window !== 'undefined' ? window.location.pathname : undefined,
      metadata: {
        type: 'react.errorboundary',
        componentStack: errorInfo?.componentStack,
      },
    });
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#fcf9f8',
          fontFamily: "'Inter', sans-serif",
          padding: 32
        }}>
          <div style={{
            maxWidth: 560,
            background: '#fff',
            border: '1px solid #eae7e7',
            borderRadius: 16,
            padding: 40,
            boxShadow: '0 4px 24px rgba(0,0,0,0.06)',
            textAlign: 'center'
          }}>
            <div style={{
              fontSize: 48,
              marginBottom: 16
            }}>⚠️</div>
            <h1 style={{
              fontSize: 24,
              fontWeight: 600,
              color: '#1c1b1b',
              margin: '0 0 8px'
            }}>Something went wrong</h1>
            <p style={{
              fontSize: 14,
              color: '#444748',
              marginBottom: 24,
              lineHeight: 1.6
            }}>
              The application encountered an unexpected error. Check the browser console for details.
            </p>
            <details style={{
              textAlign: 'left',
              background: '#f6f3f2',
              borderRadius: 8,
              padding: 16,
              marginBottom: 24,
              fontSize: 12,
              color: '#444748',
              overflow: 'auto',
              maxHeight: 200
            }}>
              <summary style={{ cursor: 'pointer', fontWeight: 600, marginBottom: 8 }}>
                Error Details
              </summary>
              <pre style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', margin: 0 }}>
                {this.state.error?.toString()}
                {'\n\n'}
                {this.state.errorInfo?.componentStack}
              </pre>
            </details>
            <button
              onClick={() => window.location.reload()}
              style={{
                background: '#FF4400',
                color: '#fff',
                border: 'none',
                borderRadius: 8,
                padding: '12px 32px',
                fontSize: 14,
                fontWeight: 600,
                cursor: 'pointer',
                fontFamily: "'JetBrains Mono', monospace",
                letterSpacing: '0.05em'
              }}
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
