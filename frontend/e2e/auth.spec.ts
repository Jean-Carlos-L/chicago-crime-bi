import { expect, loginAs, login, openTab, test, USERS, TABS_BY_ROLE, type RoleKey } from "./fixtures/test";

test.describe("Autenticación y sesión (HU-01, HU-07)", () => {
   test("CN-01 · el dashboard abre en el navegador y muestra el login", async ({ page }) => {
      await page.goto("/");
      await expect(page.getByRole("heading", { name: "Crímenes en Chicago" })).toBeVisible();
      await expect(page.getByLabel("Correo electrónico")).toBeVisible();
      await expect(page.getByRole("button", { name: "Iniciar sesión" })).toBeEnabled();
   });

   for (const role of Object.keys(USERS) as RoleKey[]) {
      test(`CN-10 · login como ${USERS[role].label} muestra solo sus secciones`, async ({ page }) => {
         await loginAs(page, role);
         await expect(page.getByText(USERS[role].label, { exact: true })).toBeVisible();
         await expect(page.getByRole("tab")).toHaveText([...TABS_BY_ROLE[role]]);
         await expect(page.getByRole("tab", { name: "Resumen" })).toHaveAttribute("aria-selected", "true");
      });
   }

   test("CN-11 · contraseña incorrecta", async ({ page }) => {
      await page.goto("/");
      await login(page, USERS.analyst.email, "incorrecta123");
      await expect(page.getByRole("alert")).toHaveText("Correo o contraseña incorrectos.");
      await expect(page.getByRole("tablist")).toHaveCount(0);
   });

   test("CN-11 · correo inexistente da el mismo mensaje (no revela si existe)", async ({ page }) => {
      await page.goto("/");
      await login(page, "nadie@demo.local", "cualquiera123");
      await expect(page.getByRole("alert")).toHaveText("Correo o contraseña incorrectos.");
   });

   test("CN-11 · el correo no distingue mayúsculas ni espacios", async ({ page }) => {
      await page.goto("/");
      await login(page, "  ANALISTA@Demo.Local ", USERS.analyst.password);
      await expect(page.getByRole("tablist")).toBeVisible();
   });

   test("CN-13 · cerrar sesión vuelve al login", async ({ page }) => {
      await loginAs(page, "analyst");
      await page.getByRole("button", { name: "Salir" }).click();
      await expect(page.getByLabel("Correo electrónico")).toBeVisible();
      await page.reload();
      await expect(page.getByLabel("Correo electrónico")).toBeVisible();
   });

   test("CN-13 · la sesión se mantiene al recargar la página", async ({ page }) => {
      await loginAs(page, "analyst");
      await page.reload();
      await expect(page.getByRole("tablist")).toBeVisible();
   });

   test("CN-13 · un token alterado invalida la sesión", async ({ page }) => {
      await loginAs(page, "citizen");
      await page.evaluate(() => {
         const key = "chicago-crime-bi.session";
         const token = sessionStorage.getItem(key) ?? "";
         const [payload, signature] = token.split(".");
         const data = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")));
         data.role = "admin"; // intento de escalar privilegios
         const forged = btoa(JSON.stringify(data)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
         sessionStorage.setItem(key, `${forged}.${signature}`);
      });
      await page.reload();
      await expect(page.getByLabel("Correo electrónico")).toBeVisible();
   });

   test("CN-13 · la sesión expira después de 1 hora", async ({ page }) => {
      await page.clock.install();
      await loginAs(page, "analyst");
      await page.clock.fastForward("01:00:30");
      await page.getByRole("tab", { name: "Tipos de delito" }).click(); // al navegar se revalida la sesión
      await expect(page.getByLabel("Correo electrónico")).toBeVisible();
   });

   test("CN-13 · antes de 1 hora la sesión sigue activa", async ({ page }) => {
      await page.clock.install();
      await loginAs(page, "analyst");
      await page.clock.fastForward("00:59:00");
      await openTab(page, "Tipos de delito");
      await expect(page.getByRole("tablist")).toBeVisible();
   });
});
