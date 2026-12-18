import { defineConfig,devices } from '@playwright/test';
export default defineConfig({ testDir:'./e2e', testMatch:'**/*.spec.js', fullyParallel:false,
 forbidOnly:Boolean(process.env.CI), retries:0, workers:1, timeout:30000,
 reporter:[['list'],['html',{open:'never'}],['junit',{outputFile:'reports/playwright.xml'}]],
 use:{baseURL:'http://127.0.0.1:4177',trace:'retain-on-failure',screenshot:'only-on-failure',video:'retain-on-failure'},
 projects:[{name:'chromium',use:{...devices['Desktop Chrome']}}],
 webServer:{command:'node e2e/start.mjs',url:'http://127.0.0.1:4178/qa-health',timeout:120000,reuseExistingServer:false,
  ...(process.platform==='win32'?{}:{gracefulShutdown:{signal:'SIGTERM',timeout:10000}})},
});
