import type { Page } from "@playwright/test";
import { EMPTY_TYPE } from "./fixtures/api-mock";
import { expect, loginAs, mocked, test } from "./fixtures/test";

/** Abre un MultiSelect y marca opciones. */
async function pick(page: Page, label: string, options: string[]) {
   await page.getByLabel(label, { exact: true }).click();
   for (const o of options) await page.getByRole("checkbox", { name: o }).check();
   await page.getByLabel(label, { exact: true }).click(); // cierra el desplegable
}

test.describe("Filtros (HU-02 a HU-06)", () => {
   test("CN-02 · muestra el rango de fechas disponible @mock", async ({ page }) => {
      test.skip(!mocked);
      await loginAs(page, "analyst");
      await expect(page.getByText("01/01/2021 – 30/11/2025")).toBeVisible();
      await expect(page.getByLabel("Desde")).toHaveAttribute("min", "2021-01-01");
      await expect(page.getByLabel("Hasta")).toHaveAttribute("max", "2025-11-30");
   });

   test("CN-03 · filtrar por fecha inicial y final", async ({ page, api }) => {
      await loginAs(page, "analyst");
      await page.getByLabel("Desde").fill("2024-01-01");
      await page.getByLabel("Hasta").fill("2024-06-30");
      if (api) {
         await expect.poll(() => api.last("/analytics/summary")?.get("date_to")).toBe("20240630");
         expect(api.last("/analytics/summary")?.get("date_from")).toBe("20240101");
      }
      await expect(page.getByRole("button", { name: "Restablecer filtros" })).toBeVisible();
   });

   test("CN-04 · fecha inicial posterior a la final muestra un error y no datos falsos @mock", async ({ page }) => {
      test.skip(!mocked);
      await loginAs(page, "analyst");
      await page.getByLabel("Desde").fill("2025-06-01");
      await page.getByLabel("Hasta").fill("2024-01-01");
      await expect(page.getByRole("alert").first()).toContainText("date_from no puede ser posterior a date_to");
   });

   test("CN-06 · seleccionar uno y varios tipos de delito", async ({ page, api }) => {
      await loginAs(page, "analyst");
      await pick(page, "Tipo de delito", ["THEFT"]);
      if (api) await expect.poll(() => api.last("/analytics/summary")?.get("primary_types")).toBe("THEFT");
      await pick(page, "Tipo de delito", ["BATTERY"]);
      if (api) await expect.poll(() => api.last("/analytics/summary")?.get("primary_types")).toBe("THEFT,BATTERY");
      await expect(page.getByLabel("Tipo de delito", { exact: true })).toContainText("2 seleccionados");
      await expect(page.getByText("Filtros activos:")).toBeVisible();
   });

   test("CN-07 · seleccionar una y varias áreas comunitarias", async ({ page, api }) => {
      await loginAs(page, "analyst");
      await pick(page, "Community area", ["32 · LOOP", "8 · NEAR NORTH SIDE"]);
      if (api) await expect.poll(() => api.last("/analytics/summary")?.get("community_areas")).toBe("32,8");
      await expect(page.getByRole("button", { name: "Quitar filtro de área LOOP" })).toBeVisible();
   });

   test("CN-07 · el buscador del desplegable filtra las opciones", async ({ page }) => {
      await loginAs(page, "analyst");
      await page.getByLabel("Community area", { exact: true }).click();
      await page.getByLabel("Buscar en Community area").fill("loop");
      await expect(page.getByRole("checkbox")).toHaveCount(1);
      await page.getByLabel("Buscar en Community area").fill("zzz");
      await expect(page.getByText("Sin resultados.")).toBeVisible();
   });

   test("CN-08 · filtros combinados llegan juntos a todas las consultas", async ({ page, api }) => {
      test.skip(!api);
      await loginAs(page, "analyst");
      await page.getByLabel("Desde").fill("2024-01-01");
      await page.getByLabel("Hasta").fill("2024-12-31");
      await pick(page, "Tipo de delito", ["THEFT"]);
      await pick(page, "Community area", ["32 · LOOP"]);
      const expected = { date_from: "20240101", date_to: "20241231", primary_types: "THEFT", community_areas: "32" };

      for (const tab of ["Resumen", "Tipos de delito", "Análisis temporal", "Geográfico"]) {
         await page.getByRole("tab", { name: tab, exact: true }).click();
      }
      const paths = ["/analytics/summary", "/analytics/timeseries", "/analytics/crime-types",
         "/analytics/heatmap", "/analytics/map/zones"];
      for (const path of paths) {
         await expect.poll(() => Object.fromEntries(
            Object.keys(expected).map((k) => [k, api!.last(path)?.get(k)]))).toEqual(expected);
      }
   });

   test("CN-08 · quitar un filtro desde su etiqueta", async ({ page, api }) => {
      await loginAs(page, "analyst");
      await pick(page, "Tipo de delito", ["THEFT", "BATTERY"]);
      await page.getByRole("button", { name: "Quitar filtro de tipo THEFT" }).click();
      if (api) await expect.poll(() => api.last("/analytics/summary")?.get("primary_types")).toBe("BATTERY");
      await expect(page.getByRole("button", { name: "Quitar filtro de tipo THEFT" })).toHaveCount(0);
   });

   test("CN-09 · restablecer filtros vuelve a la vista general", async ({ page }) => {
      await loginAs(page, "analyst");
      await page.getByLabel("Desde").fill("2024-01-01");
      await pick(page, "Tipo de delito", ["THEFT"]);
      await page.getByRole("button", { name: "Restablecer filtros" }).click();
      await expect(page.getByLabel("Desde")).toHaveValue("");
      await expect(page.getByLabel("Tipo de delito", { exact: true })).toContainText("Todos");
      await expect(page.getByText("Filtros activos:")).toHaveCount(0);
      await expect(page.getByRole("button", { name: "Restablecer filtros" })).toHaveCount(0);
   });

   test("CN-37 · filtros sin resultados muestran un estado vacío claro @mock", async ({ page }) => {
      test.skip(!mocked);
      await loginAs(page, "analyst");
      await pick(page, "Tipo de delito", [EMPTY_TYPE]);
      await expect(page.getByText("Sin datos para los filtros.").first()).toBeVisible();
      await expect(page.getByRole("alert")).toHaveCount(0);

      for (const tab of ["Tipos de delito", "Análisis temporal", "Geográfico"]) {
         await page.getByRole("tab", { name: tab, exact: true }).click();
         await expect(page.getByText("Sin datos para los filtros.").first()).toBeVisible();
         await expect(page.getByRole("alert")).toHaveCount(0);
      }
   });

   test("CN-37 · sin resultados, el total del encabezado muestra 0 @mock", async ({ page }) => {
      test.skip(!mocked);
      await loginAs(page, "analyst");
      await pick(page, "Tipo de delito", [EMPTY_TYPE]);
      const header = page.locator("header");
      await expect(header.getByText("Total de delitos").locator("..")).toContainText("0");
   });
});
