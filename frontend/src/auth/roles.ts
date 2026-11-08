import type { Role, UserStatus } from "../types/auth";

export const ROLE_LABELS: Record<Role, string> = {
   citizen: "Ciudadano",
   analyst: "Analista",
   admin: "Administrador",
};

export const STATUS_LABELS: Record<UserStatus, string> = {
   active: "Activo",
   inactive: "Inactivo",
};
