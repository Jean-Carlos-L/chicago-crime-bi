import { useAuth } from "../context/useAuth";
import type { Permission } from "../types/auth";

export function useCan(permission: Permission): boolean {
   return useAuth().hasPermission(permission);
}
