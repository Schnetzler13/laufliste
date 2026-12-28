const { defineConfig, devices } = require('@playwright/test');
module.exports = defineConfig({
  testDir: 'tests',
  forbidOnly: !!process.env.CI,
  use: {
    ...devices['Pixel 7'], baseURL: 'http://127.0.0.1:4173', locale: 'de-DE', timezoneId: 'Europe/Berlin', serviceWorkers: 'block',
    launchOptions: process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}
  },
  webServer: { command: 'python3 -m http.server 4173 --bind 127.0.0.1', url: 'http://127.0.0.1:4173', reuseExistingServer: !process.env.CI }
});
