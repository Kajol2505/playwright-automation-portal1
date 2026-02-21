const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  reporter: [
    ['html'],
    ['json', { outputFile: 'data/results.json' }]
  ],
  use: {
    headless: true,
    screenshot: 'on',
    trace: 'on'
  }
});