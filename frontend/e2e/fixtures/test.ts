import { test as base, expect, type Page } from "@playwright/test";
import { mockApis, type ApiLog } from "./api-mock";

/** Cuentas semilla de frontend/public/users.json. Se pueden cambiar por variables de entorno. */
export const USERS = {
   citizen: {
      email: "ciudadano@demo.local",
      password: process.env.E2E_CITIZEN_PASSWORD ?? "Ciudadano123!",
      label: "Ciudadano",
   },
   analyst: {
      email: "analista@demo.local",
      password: process.env.E2E_ANALYST_PASSWORD ?? "Analista123!",
      label: "Analista",
   },
   admin: {
      email: "admin@demo.local",
      password: process.env.E2E_ADMIN_PASSWORD ?? "Admin123!",
      label: "Administrador",
   },
} as const;

export type RoleKey = keyof typeof USERS;

/** Todas las pestañas en el orden de frontend/src/auth/routes.ts. */
export const ALL_TABS = [
   "Resumen", "Tipos de delito", "Análisis temporal", "Geográfico", "Predicciones",
   "Metodología", "Usuarios", "Estado del sistema", "Configuración",
] as const;

export const TABS_BY_ROLE: Record<RoleKey, readonly string[]> = {
   citizen: ["Resumen", "Tipos de delito", "Análisis temporal", "Geográfico", "Metodología"],
   analyst: ["Resumen", "Tipos de delito", "Análisis temporal", "Geográfico", "Predicciones", "Metodología"],
   admin: ALL_TABS,
};

export async function login(page: Page, email: string, password: string) {
   await page.getByLabel("Correo electrónico").fill(email);
   await page.getByLabel("Contraseña").fill(password);
   await page.getByRole("button", { name: "Iniciar sesión" }).click();
}

export async function loginAs(page: Page, role: RoleKey, hash = "") {
   await page.goto(`/${hash ? `#${hash}` : ""}`);
   await login(page, USERS[role].email, USERS[role].password);
   await expect(page.getByRole("tablist", { name: "Secciones del dashboard" })).toBeVisible();
}

export async function openTab(page: Page, name: string) {
   await page.getByRole("tab", { name, exact: true }).click();
   await expect(page.getByRole("tab", { name, exact: true })).toHaveAttribute("aria-selected", "true");
}

/** Sin E2E_BASE_URL se simulan las APIs; con él se usan las reales. */
export const mocked = !process.env.E2E_BASE_URL;

export const test = base.extend<{ api: ApiLog | null }>({
   api: [
      async ({ page }, use) => {
         await use(mocked ? await mockApis(page) : null);
      },
      { auto: true },
   ],
});

export { expect };
