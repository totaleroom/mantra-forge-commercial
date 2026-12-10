import babel from '@rolldown/plugin-babel';
import tailwindcss from '@tailwindcss/vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [tanstackStart(), tailwindcss(), react(), babel({ presets: [reactCompilerPreset()] })],
  resolve: {
    alias: {
      '@': import.meta.dirname,
    },
  },
  environments: {
    client: {
      build: {
        rolldownOptions: {
          output: {
            codeSplitting: {
              groups: [
                { name: 'vendor-codemirror', test: /node_modules[\\/]@?codemirror/ },
                { name: 'vendor-icons', test: /node_modules[\\/]lucide-react/ },
                { name: 'vendor-motion', test: /node_modules[\\/]motion/ },
                { name: 'vendor-react', test: /node_modules[\\/](react-dom|react)[\\/]/ },
              ],
            },
          },
        },
      },
    },
  },
  build: {
    sourcemap: false,
  },
  server: {
    hmr: process.env.DISABLE_HMR !== 'true',
    watch: process.env.DISABLE_HMR === 'true' ? null : {},
    proxy: {
      '/api': 'http://127.0.0.1:3000',
      '/rpc': 'http://127.0.0.1:3000',
      '/mcp': 'http://127.0.0.1:3000',
      '/p': 'http://127.0.0.1:3000',
    },
  },
});
