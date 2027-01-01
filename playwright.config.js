import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests',
  timeout: 45000,
  use: {
    baseURL: 'http://localhost:8787',
    viewport: { width: 375, height: 667 },
    launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined },
  },
  webServer: { command: 'npm run dev', url: 'http://localhost:8787', reuseExistingServer: !process.env.CI, timeout: 60000 },
});
