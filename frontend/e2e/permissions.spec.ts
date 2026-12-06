import { expect, loginAs, openTab, test } from "./fixtures/test";

/** CN-42 y tabla de permisos esperados (frontend/src/auth/permissions.ts). */
test.describe("Permisos por rol", () => {
   const denied: [string, string, string][] = [
      ["citizen", "predicciones", "Predicciones"],
      ["citizen", "usuarios", "Usuarios"],
      ["citizen", "sistema", "Estado del sistema"],
      ["citizen", "configuracion", "Configuración"],
      ["analyst", "usuarios", "Usuarios"],
      ["analyst", "sistema", "Estado del sistema"],
      ["analyst", "configuracion", "Configuración"],
   ];

   for (const [role, hash, label] of denied) {
      test(`CN-42 · ${role} no puede entrar por URL a "${label}"`, async ({ page }) => {
         await loginAs(page, role as "citizen" | "analyst", hash);
         await expect(page.getByText("Acceso denegado")).toBeVisible();
         await expect(page.getByText(`La sección "${label}" requiere un rol con permisos adicionales.`)).toBeVisible();
         await page.getByRole("link", { name: "Ir al resumen" }).click();
         await expect(page.getByRole("tab", { name: "Resumen" })).toHaveAttribute("aria-selected", "true");
      });
   }

   test("CN-42 · el administrador entra por URL a todas las secciones", async ({ page }) => {
      await loginAs(page, "admin", "usuarios");
      await expect(page.getByRole("heading", { name: "Gestión de usuarios" })).toBeVisible();
      await expect(page.getByText("Acceso denegado")).toHaveCount(0);
   });

   test("CN-42 · cambiar el hash a mano también se bloquea", async ({ page }) => {
      await loginAs(page, "citizen");
      await page.evaluate(() => (window.location.hash = "#usuarios"));
      await expect(page.getByText("Acceso denegado")).toBeVisible();
   });

   test("CN-24 · Ciudadano no ve tasas por 100.000 habitantes", async ({ page }) => {
      await loginAs(page, "citizen");
      await openTab(page, "Geográfico");
      await expect(page.getByText("Conteo anualizado por zona")).toBeVisible();
      await expect(page.getByRole("heading", { name: "10 áreas con mayor tasa anualizada" })).toHaveCount(0);
      await expect(page.getByText("Tasa por 100.000 hab.")).toHaveCount(0);
   });

   test("CN-24 · Analista ve tasas por 100.000 habitantes", async ({ page }) => {
      await loginAs(page, "analyst");
      await openTab(page, "Geográfico");
      await expect(page.getByText("Conteo y tasa anualizada por zona")).toBeVisible();
      await expect(page.getByRole("heading", { name: "10 áreas con mayor tasa anualizada" })).toBeVisible();
      const rates = page.locator("table").filter({ hasText: "Población" });
      await expect(rates.getByRole("row", { name: /LOOP/ })).toContainText("1.500");
   });

   test("CN-26 · arrestos por tipo: oculto para Ciudadano, visible para Analista", async ({ page }) => {
      await loginAs(page, "citizen");
      await openTab(page, "Tipos de delito");
      await expect(page.getByText("Top 10 tipos de delito")).toBeVisible();
      await expect(page.getByText("Arrestos por tipo")).toHaveCount(0);
      await page.getByRole("button", { name: "Salir" }).click();

      await loginAs(page, "analyst");
      await openTab(page, "Tipos de delito");
      await expect(page.getByText("Arrestos por tipo")).toBeVisible();
   });

   test("CN-38 · Ciudadano no ve el botón de exportar", async ({ page }) => {
      await loginAs(page, "citizen");
      await expect(page.getByText("Evolución mensual de delitos")).toBeVisible();
      await expect(page.getByRole("button", { name: "Exportar CSV" })).toHaveCount(0);
   });

   test("CN-35 · Metodología visible para el Ciudadano", async ({ page }) => {
      await loginAs(page, "citizen");
      await openTab(page, "Metodología");
      for (const h of ["Fuente de datos", "Definiciones", "Limitaciones", "Uso ético"]) {
         await expect(page.getByRole("heading", { name: h })).toBeVisible();
      }
   });
});
