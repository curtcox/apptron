const { defineConfig } = require('@playwright/test');
const browsers = ['chromium', 'firefox', 'webkit'];
module.exports = defineConfig({
 testDir: './tests/browser', timeout: 30000, expect: { timeout: 10000 }, fullyParallel: false, workers: process.env.CI ? 2 : 1,
 reporter: 'list', use: { baseURL: 'http://127.0.0.1:4173/apptron/', trace: 'retain-on-failure' },
 webServer: [
  { command: 'node scripts/serve.mjs', url: 'http://127.0.0.1:4173/apptron/', reuseExistingServer: !process.env.CI },
  { command: 'node scripts/serve.mjs', url: 'http://127.0.0.1:4175/apptron/auth.html', reuseExistingServer: !process.env.CI, env: { PORT: '4175', SITE_DIR: process.env.APPTRON_AUTH_SITE_DIR || '.', APPTRON_ROLE: 'auth', APPTRON_EDITOR_ORIGIN: 'http://127.0.0.1:4173', APPTRON_VM_URL: 'http://127.0.0.1:4174/apptron/vm.html', APPTRON_AUTH_URL: 'http://127.0.0.1:4175/apptron/auth.html', APPTRON_HASHBIN_CLIENT_ID: 'test-client', NO_ISOLATION_HEADERS: '' } },
 ],
 projects: browsers.flatMap(browserName => [false, true].map(mobile => ({ name: browserName + (mobile ? '-phone' : ''), use: { browserName, viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 }, launchOptions: process.env[`PLAYWRIGHT_${browserName.toUpperCase()}_EXECUTABLE`] ? { executablePath: process.env[`PLAYWRIGHT_${browserName.toUpperCase()}_EXECUTABLE`] } : {} } })))
});
