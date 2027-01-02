import { defineConfig } from 'vite';
export default defineConfig({ base: './', build: { target: 'es2022', chunkSizeWarningLimit: 1500 }, server: { hmr: process.env.NO_HMR ? false : undefined, host: true }, worker: { format: 'es' } });
