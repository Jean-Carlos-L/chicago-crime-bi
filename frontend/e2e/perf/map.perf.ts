import { writeFileSync, mkdirSync } from "node:fs";
import { expect, login, test, USERS } from "../fixtures/test";

/**
 * RE-08 · Interactividad del mapa (plan 3 de pruebas.md).
 * Solo corre contra el sitio desplegado:
 *   E2E_BASE_URL=https://xxxx.cloudfront.net npx playwright test --project=perf
 *
 * Mide, sin caché del navegador, desde que se pide la página hasta que:
 *   1. el mapa coroplético está dibujado (lienzo de MapLibre visible y sin "Cargando mapa…"), y
 *   2. el mapa responde a un zoom con la rueda (Plotly emite plotly_relayout).
 * Repite RUNS veces y compara la mediana con el umbral de 3 s.
 */
const RUNS = Number(process.env.PERF_RUNS ?? 3);
const LIMIT_MS = 3000;

test.skip(!process.env.E2E_BASE_URL, "RE-08 se mide contra el sitio desplegado (E2E_BASE_URL)");

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

test("RE-08 · el mapa carga y responde en menos de 3 s", async ({ browser }) => {
   test.setTimeout(RUNS * 90_000);
   const runs: { listo_ms: number; interactivo_ms: number }[] = [];

   for (let i = 0; i < RUNS; i++) {
      const context = await browser.newContext({ locale: "es-CO" });
      const page = await context.newPage();
      await page.goto("/");
      await login(page, USERS.analyst.email, USERS.analyst.password);
      await expect(page.getByRole("tablist", { name: "Secciones del dashboard" })).toBeVisible();

      // Recarga en frío: sin caché HTTP del navegador (la sesión sigue en sessionStorage)
      const cdp = await context.newCDPSession(page);
      await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
      await page.evaluate(() => { location.hash = "geografico"; });
      const t0 = Date.now();
      await page.reload();

      const map = page.locator(".js-plotly-plot").filter({ has: page.locator(".maplibregl-canvas") }).first();
      await expect(map.locator(".maplibregl-canvas")).toBeVisible({ timeout: 60_000 });
      await expect(page.getByText("Cargando mapa…")).toHaveCount(0, { timeout: 60_000 });
      const listo = Date.now() - t0;

      // Interactividad: un zoom con la rueda debe producir un relayout del mapa
      const relayout = map.evaluate((el) => new Promise<void>((resolve) => {
         (el as unknown as { once: (ev: string, cb: () => void) => void }).once("plotly_relayout", () => resolve());
      }));
      const box = (await map.locator(".maplibregl-canvas").boundingBox())!;
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.wheel(0, -400);
      await relayout;
      const interactivo = Date.now() - t0;

      runs.push({ listo_ms: listo, interactivo_ms: interactivo });
      console.log(`RE-08 corrida ${i + 1}: mapa dibujado ${listo} ms · responde al zoom ${interactivo} ms`);
      await context.close();
   }

   const result = {
      base_url: process.env.E2E_BASE_URL,
      date: new Date().toISOString(),
      runs,
      mediana_listo_ms: median(runs.map((r) => r.listo_ms)),
      mediana_interactivo_ms: median(runs.map((r) => r.interactivo_ms)),
      umbral_ms: LIMIT_MS,
   };
   mkdirSync("../perf/results", { recursive: true });
   writeFileSync("../perf/results/re08_mapa.json", JSON.stringify(result, null, 2));
   console.log(`RE-08 mediana: dibujado ${result.mediana_listo_ms} ms · interactivo ${result.mediana_interactivo_ms} ms`);
   expect(result.mediana_interactivo_ms).toBeLessThan(LIMIT_MS);
});
