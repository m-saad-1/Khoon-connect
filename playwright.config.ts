import { defineConfig } from '@playwright/test';
export default defineConfig({ testDir: 'tests/e2e', use: { baseURL: 'http://127.0.0.1:43177' }, webServer: { command: 'npm run preview -- --host 127.0.0.1 --port 43177 --strictPort', port: 43177, reuseExistingServer: false } });
