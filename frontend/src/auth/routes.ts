import type { Permission, Role } from "../types/auth";
import { P, hasPermission } from "./permissions";

export const ROUTES = [
   { id: "resumen", label: "Resumen", permission: P.dashboardView },
   { id: "tipos", label: "Tipos de delito", permission: P.dashboardView },
   { id: "temporal", label: "Análisis temporal", permission: P.temporalView },
   { id: "geografico", label: "Geográfico", permission: P.geographicView },
   { id: "predicciones", label: "Predicciones", permission: P.forecastView },
   { id: "metodologia", label: "Metodología", permission: P.methodologyView },
   { id: "usuarios", label: "Usuarios", permission: P.usersManage },
   { id: "sistema", label: "Estado del sistema", permission: P.systemStatus },
   { id: "configuracion", label: "Configuración", permission: P.systemSettings },
] as const satisfies readonly { id: string; label: string; permission: Permission }[];

export type RouteId = (typeof ROUTES)[number]["id"];

export type RouteDefinition = (typeof ROUTES)[number];

export function isRouteId(value: string): value is RouteId {
   return ROUTES.some((route) => route.id === value);
}

export function getRoute(id: RouteId): RouteDefinition {
   return ROUTES.find((route) => route.id === id) ?? ROUTES[0];
}

export function getVisibleRoutes(role: Role): readonly RouteDefinition[] {
   return ROUTES.filter((route) => hasPermission(role, route.permission));
}

export function getDefaultRoute(role: Role): RouteId {
   return getVisibleRoutes(role)[0]?.id ?? "resumen";
}
