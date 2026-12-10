/// <reference types="vite/client" />
import { HeadContent, Outlet, Scripts, createRootRoute } from '@tanstack/react-router';
import { MotionConfig } from 'motion/react';
import React, { Component, useEffect, type ReactNode } from 'react';
import { AuthProvider } from '../context/AuthContext.js';
import { initClientLogger, reportClientError } from '../lib/clientLogger.js';
import appCss from '../index.css?url';

interface ErrorState {
  hasError: boolean;
  message: string;
}

class RootErrorBoundary extends Component<{ children: ReactNode }, ErrorState> {
  state: ErrorState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorState {
    return { hasError: true, message: error?.message || 'Unexpected rendering error.' };
  }

  componentDidCatch(error: Error) {
    void reportClientError({
      message: error?.message || 'RootErrorBoundary crash',
      stack: error?.stack,
    });
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="mx-auto max-w-lg px-6 py-16 text-center">
          <h1 className="text-xl font-bold text-[#1c1b1b]">Terjadi kendala antarmuka</h1>
          <p className="mt-2 text-sm text-[#444748]">{this.state.message}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 rounded-lg bg-[#FF4400] px-4 py-2 text-sm font-semibold text-white"
          >
            Muat ulang halaman
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1.0, viewport-fit=cover' },
      { title: 'Mantra Forge v3 — AI Context Architect & Preview Sandbox' },
      {
        name: 'description',
        content:
          'Susun SPEC.md, DESIGN.md, HANDOFF.md, skema Drizzle ORM, kontrak OpenAPI 3.1, aturan IDE, dan live preview 24 jam secara instan atau BYOK.',
      },
      { property: 'og:type', content: 'website' },
    ],
    links: [
      { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
      { rel: 'manifest', href: '/manifest.webmanifest' },
      { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
      { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossOrigin: 'anonymous' },
      {
        rel: 'stylesheet',
        href: 'https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap',
      },
      { rel: 'stylesheet', href: appCss },
    ],
  }),
  component: RootComponent,
});

function RootComponent() {
  useEffect(() => {
    initClientLogger();
  }, []);

  return (
    <RootDocument>
      <MotionConfig reducedMotion="user">
        <AuthProvider>
          <RootErrorBoundary>
            <Outlet />
          </RootErrorBoundary>
        </AuthProvider>
      </MotionConfig>
    </RootDocument>
  );
}

function RootDocument({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="id">
      <head>
        <HeadContent />
      </head>
      <body className="min-h-screen bg-[#fcf9f8] text-[#1c1b1b] antialiased selection:bg-[#1c1b1b] selection:text-[#fcf9f8]">
        {children}
        <Scripts />
      </body>
    </html>
  );
}
