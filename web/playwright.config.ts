import { defineConfig, devices } from "@playwright/test";

// Local and CI only: a throwaway database and a fake login the API refuses in production.
export const E2E_SECRET = process.env.PP_TEST_AUTH_SECRET ?? "e2e-local-secret";
const DATABASE_URL = process.env.E2E_DATABASE_URL ?? "postgresql://postgres@127.0.0.1:5433/paisapulse";

// Runs the demo path against the real API and the built web app.
// CI: `npm run build` first, then `npm run e2e`.
export default defineConfig({
  testDir: "e2e",
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: "http://localhost:3000", trace: "off" },
  projects: [
    { name: "phone", use: { ...devices["Pixel 7"], viewport: { width: 375, height: 812 } } },
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
  ],
  webServer: [
    {
      command: "python -m uvicorn api.main:app --port 8000",
      cwd: "..",
      env: { DATABASE_URL, PP_TEST_AUTH_SECRET: E2E_SECRET, ALLOWED_ORIGINS: "http://localhost:3000" },
      url: "http://localhost:8000/health",
      reuseExistingServer: !process.env.CI,
    },
    {
      // Built here with the test-login button switched on; Vercel builds never set it.
      command: "npm run build && npm run start -- --port 3000",
      timeout: 180_000,
      env: {
        NEXT_PUBLIC_AUTH_TEST_LOGIN: "1",
        AUTH_SECRET: "e2e-only-not-a-real-secret-0123456789",
        AUTH_TRUST_HOST: "true",
        AUTH_GOOGLE_ID: "e2e.apps.googleusercontent.com",
        AUTH_GOOGLE_SECRET: "e2e",
        AUTH_TEST_LOGIN: "1",
        PP_TEST_AUTH_SECRET: E2E_SECRET,
      },
      url: "http://localhost:3000",
      reuseExistingServer: !process.env.CI,
    },
  ],
});
