const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  reporter: [
    ['html'],
    ['json', { outputFile: 'data/results.json' }]
  ],
  use: {
    headless: false,
    screenshot: 'on',
    trace: 'on'
  }
});
