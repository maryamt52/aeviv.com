import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { cloudflare } from '@cloudflare/vite-plugin';

// Build/dev config only. Test configs live separately (vitest.config.ts for
// plain unit tests, vitest.workers.config.ts for D1-backed integration
// tests) because vitest v4's config validation conflicts with the Cloudflare
// Vite plugin's Worker environment when they share one config file.
export default defineConfig({
  plugins: [react(), cloudflare()],
  worker: { format: 'es' },
});
