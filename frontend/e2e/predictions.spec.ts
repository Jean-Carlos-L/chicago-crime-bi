import { expect, loginAs, openTab, test } from "./fixtures/test";

test.describe("Predicciones (HU-24 a HU-30)", () => {
   test.beforeEach(async ({ page }) => {
      await loginAs(page, "analyst");
      await openTab(page, "Predicciones");
   });

   test("CN-28 · HU-24 · pronóstico de 3 meses con intervalo", async ({ page }) => {
      await expect(page.getByText(/pronóstico a 3 meses/)).toBeVisible();
      const chart = page.locator(".js-plotly-plot").first();
      await expect(chart).toBeVisible();
      await expect(chart.getByText("Pronóstico")).toBeVisible();
      await expect(chart.getByText("Intervalo 80 %")).toBeVisible();
   });

   test("CN-28 · HU-24 · cambiar el tipo de delito del pronóstico", async ({ page, api }) => {
      await page.getByRole("combobox", { name: "Tipo de delito" }).selectOption("THEFT");
      if (api) await expect.poll(() => api.requests.some((u) => u.pathname === "/predict/series/THEFT")).toBe(true);
      await expect(page.getByRole("alert")).toHaveCount(0);
   });

   test("CN-29 · HU-25 · elegir 6 o 12 meses de historia", async ({ page }) => {
      const seis = page.getByRole("button", { name: "Últimos 6 meses" });
      const doce = page.getByRole("button", { name: "Últimos 12 meses" });
      await expect(seis).toHaveClass(/bg-blue-600/);
      await doce.click();
      await expect(doce).toHaveClass(/bg-blue-600/);
      await expect(seis).not.toHaveClass(/bg-blue-600/);
   });

   test("CN-30 · HU-26 · tabla de variación prevista por tipo @mock", async ({ page }) => {
      const table = page.locator("table").filter({ hasText: "Próx. trim." });
      await expect(table.locator("tbody tr")).toHaveCount(2);
      await expect(table.getByRole("row", { name: /THEFT/ })).toBeVisible();
   });

   test("CN-30 · HU-26 · al hacer clic en una fila se grafica ese tipo", async ({ page }) => {
      const table = page.locator("table").filter({ hasText: "Próx. trim." });
      await table.locator("tbody tr").filter({ hasText: "THEFT" }).click();
      await expect(page.getByRole("combobox", { name: "Tipo de delito" })).toHaveValue("THEFT");
   });

   test("CN-32 · HU-28 · comparación con el mismo trimestre del año anterior", async ({ page }) => {
      await expect(page.getByText("Vs. mismo trim. año anterior")).toBeVisible();
   });

   test("CN-33 · HU-29 · métricas de validación del modelo @mock", async ({ page }) => {
      const card = page.locator("div").filter({ has: page.getByRole("heading", { name: "Validación del modelo" }) }).last();
      await expect(card).toContainText("6 orígenes mensuales");
      await expect(card).toContainText("72,5 %");
   });

   test("CN-34 · HU-30 · se informa cuántos tipos se excluyeron @mock", async ({ page }) => {
      await expect(page.getByText("Tipos excluidos por bajo volumen (<20/mes): 2.")).toBeVisible();
   });

   test("CN-34 · HU-30 · se informa cuáles tipos se excluyeron @mock", async ({ page }) => {
      // DEF-01: HU-30 pide saber "qué tipos de delito fueron excluidos", pero la vista
      // solo muestra cuántos. Quitar test.fail() cuando se muestre la lista.
      test.fail();
      await expect(page.getByText("PUBLIC INDECENCY")).toBeVisible({ timeout: 2000 });
   });
});
