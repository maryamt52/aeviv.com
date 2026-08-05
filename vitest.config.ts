import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Plain unit tests: frontend movement-engine tests + server auth/validation
// unit tests. No Cloudflare Worker environment here — see
// vitest.workers.config.ts for D1-backed integration tests.
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'server/**/*.test.ts'],
    exclude: ['**/node_modules/**', '**/*.integration.test.ts'],
  },
});
