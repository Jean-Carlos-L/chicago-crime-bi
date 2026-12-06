import { readFile } from "node:fs/promises";
import { expect, loginAs, openTab, test } from "./fixtures/test";

/** CN-38 · HU-34: exportar los resultados visibles a CSV. */
test.describe("Exportar CSV", () => {
   test("CN-38 · el Analista descarga el top de tipos con las filas que devolvió la API @mock", async ({ page }) => {
      await loginAs(page, "analyst");
      await openTab(page, "Tipos de delito");
      await expect(page.getByRole("heading", { name: "Top 10 tipos de delito" })).toBeVisible();
      // El primer botón de la pestaña pertenece al gráfico "Top 10 tipos de delito"
      const button = page.getByRole("button", { name: "Exportar CSV" }).first();

      const [download] = await Promise.all([
         page.waitForEvent("download"),
         button.click(),
      ]);
      expect(download.suggestedFilename()).toMatch(/\.csv$/);

      const text = (await readFile(await download.path(), "utf8")).replace(/^\uFEFF/, "");
      const lines = text.split("\r\n");
      expect(lines[0]).toBe("Tipo,Total,Participación (%),Arrestos,Tasa de arresto (%)");
      expect(lines).toHaveLength(1 + 4);              // encabezado + 4 tipos de la API simulada
      expect(lines[1]).toBe("THEFT,500,50,50,10");
   });

   test("CN-38 · el Administrador también puede exportar", async ({ page }) => {
      await loginAs(page, "admin");
      await expect(page.getByRole("button", { name: "Exportar CSV" }).first()).toBeEnabled();
   });

   test("CN-38 · sin resultados el botón queda deshabilitado @mock", async ({ page }) => {
      await loginAs(page, "analyst");
      await page.getByLabel("Tipo de delito", { exact: true }).click();
      await page.getByRole("checkbox", { name: "HOMICIDE" }).check();
      await expect(page.getByText("Sin datos para los filtros.").first()).toBeVisible();
      for (const b of await page.getByRole("button", { name: "Exportar CSV" }).all()) {
         await expect(b).toBeDisabled();
      }
   });
});
