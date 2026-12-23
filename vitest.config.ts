import { defineConfig } from 'vitest/config';

// The suites step the real simulation, so give slow machines room.
export default defineConfig({ test: { testTimeout: 60000, include: ['tests/**/*.test.ts'] } });
