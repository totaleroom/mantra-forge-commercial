import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function seoVerificationMeta(): import('vite').Plugin {
  const google = process.env.VITE_GOOGLE_SITE_VERIFICATION?.trim();
  const bing = process.env.VITE_BING_SITE_VERIFICATION?.trim();
  if (!google && !bing) return { name: 'seo-verification-meta', transformIndexHtml: (html) => html };

  const tags = [
    google ? `<meta name="google-site-verification" content="${google}" />` : '',
    bing ? `<meta name="msvalidate.01" content="${bing}" />` : '',
  ]
    .filter(Boolean)
    .join('\n    ');

  return {
    name: 'seo-verification-meta',
    transformIndexHtml(html) {
      return html.replace('</head>', `    ${tags}\n  </head>`);
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), seoVerificationMeta()],
  optimizeDeps: {
    entries: ['index.html', 'src/**/*.{ts,tsx,js,jsx}']
  },
  envPrefix: 'VITE_',
  server: {
    watch: {
      ignored: ['**/.agents/**', '**/server/**', '**/prisma/**'],
    },
    proxy: {
      // Proxy API requests to Hono backend during development (PORT from .env, default 3001)
      '/api': {
        target: process.env.VITE_DEV_API_URL || 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
  build: {
    sourcemap: false,
  },
})
