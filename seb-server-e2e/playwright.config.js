// @ts-check
const { defineConfig, devices } = require('@playwright/test');

const suiteName = process.env.PW_SUITE || 'default';
const htmlOutputFolder = `reports/${suiteName}/html`;
const jsonOutputFile = `reports/${suiteName}/results.json`;

module.exports = defineConfig({
  testDir: './tests',
  outputDir: `reports/${suiteName}/artifacts`,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: [
    ['html', { outputFolder: htmlOutputFolder, open: 'never' }],
    ['json', { outputFile: jsonOutputFile }],
    ['list'],
  ],
  use: {
    baseURL: process.env.BASE_URL || 'http://localhost',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
    },
    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] },
    },
  ],
});
