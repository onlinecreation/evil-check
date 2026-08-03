/// <reference types="vitest/config" />
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

const dirname = path.dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(readFileSync(path.resolve(dirname, 'package.json'), 'utf-8')) as { version: string };

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [vue()],
  define: {
    // Single source of truth for the version shown in the UI and sent to the
    // Open Food Facts API to identify this client.
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  resolve: {
    alias: {
      '@': path.resolve(dirname, './src'),
    },
  },
  build: {
    // Every WebView Capacitor 8 supports (iOS 15+, Android 6+) speaks ES2020.
    target: 'es2020',
  },
  test: {
    globals: true,
    environment: 'jsdom',
    include: ['tests/unit/**/*.spec.ts'],
    setupFiles: ['tests/setup.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/services/**/*.ts', 'src/composables/**/*.ts', 'src/i18n/index.ts'],
    },
  },
});
