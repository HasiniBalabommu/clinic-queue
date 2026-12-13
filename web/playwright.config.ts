import { defineConfig } from '@playwright/test';
// Uses the Edge or Chrome already on this PC, so no extra browser is downloaded. Run "npm run build" first.
export default defineConfig({
  testDir: 'tests/e2e', fullyParallel: false, workers: 1, timeout: 90_000, reporter: 'list', expect: { timeout: 15_000 },
  use: { baseURL: 'http://localhost:3100', channel: process.env.BROWSER_CHANNEL || (process.platform === 'win32' ? 'msedge' : 'chrome'), trace: 'retain-on-failure', geolocation: { latitude: 28.70, longitude: 77.10 }, permissions: ['geolocation'] },
  webServer: { command: 'node tests/e2e/server.mjs', url: 'http://localhost:3199/ready', timeout: 120_000, reuseExistingServer: false, stdout: 'pipe' }
});
