import { defineConfig, devices } from "@playwright/test";

/**
 * Pruebas de caja negra (plan 1 de pruebas.md).
 *
 * Modo local (por defecto): levanta Vite y simula las APIs con datos fijos
 *   (e2e/fixtures/api-mock.ts), así las pruebas no dependen de AWS.
 *   npm run test:e2e
 *
 * Modo Staging: usa el sitio desplegado y las APIs reales, sin simulación.
 *   E2E_BASE_URL=https://xxxx.cloudfront.net npm run test:e2e -- --grep-invert @mock
 */
const remote = process.env.E2E_BASE_URL;
const PORT = 5174;

export default defineConfig({
   testDir: "./e2e",
   fullyParallel: true,
   forbidOnly: !!process.env.CI,
   retries: process.env.CI ? 1 : 0,
   reporter: [["list"], ["html", { open: "never" }]],
   use: {
      baseURL: remote ?? `http://localhost:${PORT}`,
      locale: "es-CO",
      timezoneId: "America/Chicago",
      trace: "retain-on-failure",
      screenshot: "only-on-failure",
      video: "retain-on-failure",
   },
   projects: [
      { name: "chromium", use: { ...devices["Desktop Chrome"] }, testIgnore: /perf\// },
      // Plan 3 (RE-08): solo se ejecuta pidiéndolo, con --project=perf y E2E_BASE_URL
      { name: "perf", use: { ...devices["Desktop Chrome"] }, testMatch: /perf\/.*\.perf\.ts/ },
   ],
   webServer: remote
      ? undefined
      : {
           command: `npx vite --port ${PORT} --strictPort`,
           port: PORT,
           reuseExistingServer: !process.env.CI,
           env: {
              VITE_API_URL: "http://api.e2e.test",
              VITE_PREDICT_API_URL: "http://predict.e2e.test",
           },
        },
});
