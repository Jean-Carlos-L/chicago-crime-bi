import type { Page } from "@playwright/test";
import { expect, loginAs, openTab, test } from "./fixtures/test";

/**
 * Indicadores (HU-08 a HU-23). Los valores esperados salen de SUMMARY en
 * fixtures/api-mock.ts; contra Staging solo se valida que los indicadores
 * se muestren (por eso los valores exactos llevan @mock).
 */
/** Tarjeta KPI (KpiCard) por su título exacto. */
const kpi = (page: Page, title: string) =>
   page.locator("div[aria-busy]").filter({ has: page.getByText(title, { exact: true }) });

test.describe("Indicadores del Resumen", () => {
   test.beforeEach(async ({ page }) => loginAs(page, "analyst"));

   const cases: [string, string, string, string, string][] = [
      ["CN-14", "HU-08", "Resumen", "Total de delitos", "1.000"],
      ["CN-15", "HU-09", "Resumen", "Tipo más frecuente", "THEFT"],
      ["CN-16", "HU-10", "Tipos de delito", "Contra la propiedad", "60,0 %"],
      ["CN-17", "HU-11", "Tipos de delito", "Violentos", "50,0 %"],
      ["CN-18", "HU-12", "Resumen", "Variación vs. año anterior", "+25,0 %"],
      ["CN-19", "HU-13", "Resumen", "Promedio diario", "2,7"],
   ];
   for (const [id, hu, tab, title, value] of cases) {
      test(`${id} · ${hu} · "${title}" muestra ${value} @mock`, async ({ page }) => {
         await openTab(page, tab);
         await expect(kpi(page, title)).toContainText(value);
      });
   }

   test("CN-18 · la variación muestra los dos periodos comparados @mock", async ({ page }) => {
      await expect(kpi(page, "Variación vs. año anterior")).toContainText("1.000 vs 800");
   });

   test("CN-17 · la tarjeta de violentos detalla no violentos y otros @mock", async ({ page }) => {
      await openTab(page, "Tipos de delito");
      await expect(kpi(page, "Violentos")).toContainText("No violentos 40,0 %");
      await expect(kpi(page, "Violentos")).toContainText("Otros 10,0 %");
   });

   test("CN-20 · HU-14 · gráfico de los 10 tipos más frecuentes", async ({ page }) => {
      await expect(page.getByText("Top 10 tipos de delito")).toBeVisible();
   });

   test("CN-21 · HU-15 · evolución mensual en el resumen", async ({ page }) => {
      await expect(page.getByText("Evolución mensual de delitos")).toBeVisible();
   });
});

test.describe("Análisis temporal y geográfico", () => {
   test("CN-21 · HU-15 · cambiar la serie entre mensual y anual", async ({ page, api }) => {
      await loginAs(page, "analyst");
      await openTab(page, "Análisis temporal");
      const group = page.getByRole("group", { name: "Granularidad de la serie" });
      await expect(page.getByText("Serie mensual")).toBeVisible();
      await group.getByRole("button").last().click();
      await expect(page.getByText("Serie anual agregada")).toBeVisible();
      if (api) await expect.poll(() => api.last("/analytics/timeseries")?.get("granularity")).toBe("year");
   });

   test("CN-22 · HU-16 · mapa de calor por día y hora", async ({ page }) => {
      await loginAs(page, "analyst");
      await openTab(page, "Análisis temporal");
      await expect(page.getByText("Delitos por día de la semana y hora")).toBeVisible();
      await expect(page.locator(".js-plotly-plot").last()).toBeVisible();
   });

   test("CN-23 · HU-17/18 · zona con más delitos y top 5 @mock", async ({ page }) => {
      await loginAs(page, "citizen");
      await openTab(page, "Geográfico");
      await expect(kpi(page, "Zona con más delitos")).toContainText("AUSTIN");
      const table = page.locator("table").filter({ hasText: "Registros" }).first();
      await expect(page.getByRole("heading", { name: "Top 5 zonas (hotspots)" })).toBeVisible();
      await expect(table.locator("tbody tr")).toHaveCount(5);
      await expect(table.locator("tbody tr").first()).toContainText("AUSTIN");
   });

   test("CN-24 · HU-19 · tasa de la ciudad por 100.000 hab. @mock", async ({ page }) => {
      await loginAs(page, "analyst");
      await openTab(page, "Geográfico");
      await expect(kpi(page, "Tasa por 100.000 hab.")).toContainText("1.000");
   });

   test("CN-25 · HU-21 · mapa coroplético", async ({ page }) => {
      await loginAs(page, "analyst");
      await openTab(page, "Geográfico");
      await expect(page.getByRole("heading", { name: "Mapa de delitos por community area" })).toBeVisible();
      await expect(page.locator(".js-plotly-plot").first()).toBeVisible();
   });

   test("CN-26/27 · HU-22/23 · arrestos y armas", async ({ page }) => {
      await loginAs(page, "analyst");
      await openTab(page, "Tipos de delito");
      await expect(page.getByText("Arrestos por tipo")).toBeVisible();
      await expect(page.getByText("Armas por categoría")).toBeVisible();
   });
});
