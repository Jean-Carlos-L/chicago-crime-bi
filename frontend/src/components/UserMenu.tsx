import { ROLE_LABELS } from "../auth/roles";
import { useAuth } from "../context/useAuth";

export default function UserMenu() {
   const { user, logout } = useAuth();
   if (!user) return null;

   return (
      <div className="flex items-center gap-3">
         <div className="min-w-0 text-right">
            <div className="truncate text-sm font-semibold text-text">{user.name}</div>
            <div className="text-[10px] font-medium uppercase tracking-wide text-muted">
               {ROLE_LABELS[user.role]}
            </div>
         </div>
         <button
            type="button"
            onClick={logout}
            className="rounded-lg border border-border bg-surface-2 px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:border-bad/60 hover:text-bad"
         >
            Salir
         </button>
      </div>
   );
}
