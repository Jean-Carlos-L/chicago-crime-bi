import type { Permission, Role } from "../types/auth";

export const P = {
   dashboardView: "dashboard.view",
   filtersBasic: "filters.basic",
   indicatorsView: "indicators.view",
   temporalView: "analytics.temporal",
   geographicView: "analytics.geographic",
   methodologyView: "methodology.view",
   forecastView: "forecast.view",
   ratesView: "rates.view",
   arrestsView: "arrests.view",
   exportResults: "export.results",
   usersManage: "users.manage",
   systemStatus: "system.status",
   systemSettings: "system.settings",
} as const satisfies Record<string, Permission>;

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
   citizen: [
      P.dashboardView,
      P.filtersBasic,
      P.indicatorsView,
      P.temporalView,
      P.geographicView,
      P.methodologyView,
   ],
   analyst: [
      P.dashboardView,
      P.filtersBasic,
      P.indicatorsView,
      P.temporalView,
      P.geographicView,
      P.methodologyView,
      P.forecastView,
      P.ratesView,
      P.arrestsView,
      P.exportResults,
   ],
   admin: [
      P.dashboardView,
      P.filtersBasic,
      P.indicatorsView,
      P.temporalView,
      P.geographicView,
      P.methodologyView,
      P.forecastView,
      P.ratesView,
      P.arrestsView,
      P.exportResults,
      P.usersManage,
      P.systemStatus,
      P.systemSettings,
   ],
};

export function hasPermission(role: Role, permission: Permission): boolean {
   return ROLE_PERMISSIONS[role].includes(permission);
}
