import base from './e2e/playwright.config';

export default {
  ...base,
  testDir: './e2e/tests',
  timeout: 15_000,
  retries: 0,
  use: {
    ...base.use,
    launchOptions: { executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' },
  },
  webServer: {
    command: 'npm run dev',
    env: {
      SESSION_SECRET: 'test-only-session-secret-with-more-than-32-characters',
      NEXT_PUBLIC_API_URL: 'http://127.0.0.1:8003',
      BACKEND_URL: 'http://127.0.0.1:8003',
    },
    port: 3000,
    timeout: 60_000,
    reuseExistingServer: true,
  },
};
