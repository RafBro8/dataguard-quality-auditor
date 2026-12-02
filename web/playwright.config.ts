import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests against the built site, with the real Python engine
 * running in the browser through Pyodide.
 *
 * The unit tests (npm test) mock the engine, which is exactly why a bug in
 * how JavaScript hands values to Python (a null that should have been
 * nothing) once broke every upload while all of them passed. These run the
 * real thing: Pyodide from its CDN, openpyxl from PyPI for workbooks, and the
 * engine files the build copies in.
 */
const PORT = 4176;

export default defineConfig({
  testDir: "./e2e",
  // Starting Python takes a few seconds; fetching Excel support takes a few more.
  timeout: 120_000,
  expect: { timeout: 60_000 },
  fullyParallel: true,
  // Each test runs a whole Python in its browser; a few at a time is plenty.
  workers: process.env.CI ? 2 : 3,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // Built, not dev: the same files Vercel serves.
    command: `npm run build && npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
