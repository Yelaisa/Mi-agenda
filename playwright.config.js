const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir:  './tests/e2e',
  timeout:  30_000,
  retries:  1,

  use: {
    baseURL:    'http://localhost:3000',
    headless:   true,
    channel:    'chrome',   // usa el Google Chrome instalado en el sistema
    viewport:   { width: 1280, height: 800 },
    screenshot: 'only-on-failure',
    video:      'off',
  },

  webServer: {
    command:             'node server/server.js',
    port:                3000,
    reuseExistingServer: true,
    timeout:             10_000,
  },

  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
});
