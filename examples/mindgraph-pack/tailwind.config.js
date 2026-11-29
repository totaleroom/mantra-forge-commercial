// tailwind.config.js — MindGraph design system
// Calm, low-noise, ADHD-friendly. Consumes tokens from src/styles/globals.css.
// See .agent/design-system/tokens.md for the human-readable spec.

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{ts,tsx,js,jsx}',
  ],
  theme: {
    extend: {
      colors: {
        // Surface tokens (light mode defaults; dark mode overridden via CSS vars)
        bg: 'var(--bg)',
        surface: {
          DEFAULT: 'var(--surface)',
          low: 'var(--surface-low)',
          high: 'var(--surface-high)',
          glass: 'var(--surface-glass)',
        },
        // Text tokens
        'on-bg': 'var(--on-bg)',
        'on-surf': {
          DEFAULT: 'var(--on-surf)',
          variant: 'var(--on-surf-variant)',
        },
        outline: {
          DEFAULT: 'var(--outline)',
          variant: 'var(--outline-variant)',
        },
        // Primary accent — single calm indigo
        primary: {
          DEFAULT: 'var(--primary)',
          container: 'var(--primary-container)',
          'on': 'var(--on-primary)',
          'on-container': 'var(--on-primary-container)',
        },
        // Semantic
        success: {
          DEFAULT: 'var(--success)',
          container: 'var(--success-container)',
        },
        warning: {
          DEFAULT: 'var(--warning)',
          container: 'var(--warning-container)',
        },
        error: {
          DEFAULT: 'var(--error)',
          container: 'var(--error-container)',
        },
        // Graph viz palette (calm desaturated)
        graph: {
          1: 'var(--graph-1)',
          2: 'var(--graph-2)',
          3: 'var(--graph-3)',
          4: 'var(--graph-4)',
          5: 'var(--graph-5)',
          6: 'var(--graph-6)',
        },
      },
      fontFamily: {
        display: ['Outfit', 'system-ui', 'sans-serif'],
        body: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      fontSize: {
        xs: ['11px', { lineHeight: '1.4' }],
        sm: ['13px', { lineHeight: '1.5' }],
        base: ['15px', { lineHeight: '1.5' }],
        lg: ['18px', { lineHeight: '1.4' }],
        xl: ['24px', { lineHeight: '1.3' }],
        '2xl': ['32px', { lineHeight: '1.2' }],
        '3xl': ['44px', { lineHeight: '1.15' }],
        '4xl': ['60px', { lineHeight: '1.1' }],
      },
      spacing: {
        1: '4px',
        2: '8px',
        3: '12px',
        4: '16px',
        5: '24px',
        6: '32px',
        7: '48px',
        8: '64px',
        9: '96px',
      },
      borderRadius: {
        sm: '8px',
        md: '12px',
        lg: '18px',
        xl: '28px',
      },
      maxWidth: {
        page: '720px',
        app: '1080px',
      },
      backdropBlur: {
        glass: '12px',
      },
      // ADHD UX rule: spring-based motion only, no flashing
      transitionTimingFunction: {
        spring: 'cubic-bezier(0.16, 1, 0.3, 1)', // approximates Framer Motion spring
      },
      animation: {
        'fade-up': 'fadeUp 0.35s cubic-bezier(0.16, 1, 0.3, 1) both',
        'scroll-reveal': 'scrollReveal 0.6s cubic-bezier(0.16, 1, 0.3, 1) both',
        // No flashing, no infinite pulse, no steps()
      },
      keyframes: {
        fadeUp: {
          from: { opacity: '0', transform: 'translateY(8px)' },
          to:   { opacity: '1', transform: 'translateY(0)' },
        },
        scrollReveal: {
          from: { opacity: '0', transform: 'scale(0.98)' },
          to:   { opacity: '1', transform: 'scale(1)' },
        },
      },
    },
  },
  plugins: [],
};
