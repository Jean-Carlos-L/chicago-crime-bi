import type { Page } from "@playwright/test";
import { expect, login, loginAs, test, USERS } from "./fixtures/test";

/** CN-12 y CN-39 a CN-41 · HU-35: gestión de usuarios por el Administrador. */

async function openForm(page: Page) {
   await page.getByRole("button", { name: "Nuevo usuario" }).click();
}

async function fillForm(page: Page, data: { name?: string; email?: string; role?: string; password?: string }) {
   if (data.name !== undefined) await page.getByLabel("Nombre").fill(data.name);
   if (data.email !== undefined) await page.getByLabel("Correo").fill(data.email);
   if (data.role) await page.getByLabel("Rol").selectOption({ label: data.role });
   if (data.password !== undefined) await page.getByLabel(/^(Contraseña|Nueva contraseña)/).fill(data.password);
}

const submit = (page: Page) => page.locator("form").getByRole("button", { name: /Crear|Guardar/ }).click();
const row = (page: Page, email: string) => page.getByRole("row").filter({ hasText: email });

async function createUser(page: Page, email: string, role = "Analista", password = "Prueba123!") {
   await openForm(page);
   await fillForm(page, { name: "Usuario Prueba", email, role, password });
   await submit(page);
   await expect(row(page, email)).toBeVisible();
}

test.describe("Gestión de usuarios", () => {
   test.beforeEach(async ({ page }) => loginAs(page, "admin", "usuarios"));

   test("CN-39 · crear un usuario analista y entrar con él", async ({ page }) => {
      await createUser(page, "nuevo.analista@demo.local");
      await expect(row(page, "nuevo.analista@demo.local")).toContainText("Analista");
      await expect(row(page, "nuevo.analista@demo.local")).toContainText("Activo");

      await page.getByRole("button", { name: "Salir" }).click();
      await login(page, "nuevo.analista@demo.local", "Prueba123!");
      await expect(page.getByRole("tab", { name: "Predicciones" })).toBeVisible();
      await expect(page.getByRole("tab", { name: "Usuarios" })).toHaveCount(0);
   });

   test("CN-39 · editar el rol de un usuario", async ({ page }) => {
      await createUser(page, "cambio.rol@demo.local", "Ciudadano");
      await row(page, "cambio.rol@demo.local").getByRole("button", { name: "Editar" }).click();
      await fillForm(page, { role: "Analista" });
      await submit(page);
      await expect(row(page, "cambio.rol@demo.local")).toContainText("Analista");
   });

   test("CN-12 · un usuario desactivado no puede iniciar sesión", async ({ page }) => {
      await createUser(page, "inactivo@demo.local");
      await row(page, "inactivo@demo.local").getByRole("button", { name: "Desactivar" }).click();
      await expect(row(page, "inactivo@demo.local")).toContainText("Inactivo");

      await page.getByRole("button", { name: "Salir" }).click();
      await login(page, "inactivo@demo.local", "Prueba123!");
      await expect(page.getByRole("alert")).toHaveText("La cuenta está inactiva.");
   });

   test("CN-39 · buscar usuarios por nombre o correo", async ({ page }) => {
      await page.getByPlaceholder("Buscar por nombre o correo…").fill("analista@");
      await expect(page.locator("tbody tr")).toHaveCount(1);
      await page.getByPlaceholder("Buscar por nombre o correo…").fill("no-existe");
      await expect(page.getByText("No hay usuarios que coincidan con la búsqueda.")).toBeVisible();
   });

   const invalid: [string, Parameters<typeof fillForm>[1], string][] = [
      ["nombre vacío", { name: "   ", email: "a@demo.local", password: "Prueba123!" }, "El nombre es obligatorio."],
      ["correo duplicado", { name: "X", email: USERS.analyst.email, password: "Prueba123!" }, "Ya existe un usuario con ese correo."],
      ["contraseña corta", { name: "X", email: "corta@demo.local", password: "1234567" }, "La contraseña debe tener al menos 8 caracteres."],
   ];
   for (const [caso, data, message] of invalid) {
      test(`CN-40 · validación: ${caso}`, async ({ page }) => {
         await openForm(page);
         await fillForm(page, data);
         await submit(page);
         await expect(page.getByText(message)).toBeVisible();
      });
   }

   test("CN-40 · validación: correo con formato inválido", async ({ page }) => {
      await openForm(page);
      await fillForm(page, { name: "X", email: "sin-arroba", password: "Prueba123!" });
      await submit(page);
      // El navegador bloquea el envío por type="email"; el usuario no se crea
      await expect(row(page, "sin-arroba")).toHaveCount(0);
      expect(await page.getByLabel("Correo").evaluate((el: HTMLInputElement) => el.validity.valid)).toBe(false);
   });

   test("CN-41 · los usuarios semilla son de solo lectura", async ({ page }) => {
      for (const u of Object.values(USERS)) {
         await expect(row(page, u.email)).toContainText("Solo lectura");
         await expect(row(page, u.email).getByRole("button")).toHaveCount(0);
      }
   });

   test("CN-41 · un administrador no puede desactivar su propia cuenta", async ({ page }) => {
      await createUser(page, "admin2@demo.local", "Administrador");
      await page.getByRole("button", { name: "Salir" }).click();
      await login(page, "admin2@demo.local", "Prueba123!");
      await page.getByRole("tab", { name: "Usuarios" }).click();
      await expect(row(page, "admin2@demo.local").getByRole("button", { name: "Desactivar" })).toBeDisabled();
   });

   test("CN-39 · los usuarios creados persisten al recargar", async ({ page }) => {
      await createUser(page, "persistente@demo.local");
      await page.reload();
      await expect(row(page, "persistente@demo.local")).toBeVisible();
   });
});

test("CN-35 · Estado del sistema muestra la sesión actual (Administrador)", async ({ page }) => {
   await loginAs(page, "admin", "sistema");
   await expect(page.getByRole("heading", { name: "Estado del sistema" })).toBeVisible();
   await expect(page.getByRole("heading", { name: "Sesión actual" })).toBeVisible();
});
