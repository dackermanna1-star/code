import { defineConfig } from 'vite';

// Relative base so the build can be hosted from any folder.
export default defineConfig({
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 5000, assetsInlineLimit: 0 },
  server: { host: true },
});
