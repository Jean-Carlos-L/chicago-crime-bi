import type { ReactNode } from "react";
import { useCan } from "../../auth/useCan";
import type { Permission } from "../../types/auth";

interface Props {
   permission: Permission;
   fallback?: ReactNode;
   children: ReactNode;
}

export default function PermissionGate({ permission, fallback = null, children }: Props) {
   return useCan(permission) ? <>{children}</> : <>{fallback}</>;
}
