import { ROLE_LABELS, STATUS_LABELS } from "../../auth/roles";
import type { PublicUser, Role } from "../../types/auth";

interface Props {
   users: PublicUser[];
   currentUserId: string;
   busyId: string | null;
   onEdit: (user: PublicUser) => void;
   onToggleStatus: (user: PublicUser) => void;
}

const ROLE_BADGE: Record<Role, string> = {
   admin: "border-primary/40 bg-primary/10 text-primary-soft",
   analyst: "border-good/40 bg-good/10 text-good",
   citizen: "border-border bg-surface-2 text-muted",
};

export default function UserTable({ users, currentUserId, busyId, onEdit, onToggleStatus }: Props) {
   if (users.length === 0) {
      return <p className="py-6 text-center text-sm text-muted">No hay usuarios que coincidan con la búsqueda.</p>;
   }

   return (
      <div className="overflow-x-auto">
         <table className="w-full min-w-[760px] border-collapse text-left text-sm">
            <thead>
               <tr className="border-b border-border text-[10px] uppercase tracking-wide text-muted">
                  <th className="px-3 py-2 font-semibold">Nombre</th>
                  <th className="px-3 py-2 font-semibold">Correo</th>
                  <th className="px-3 py-2 font-semibold">Rol</th>
                  <th className="px-3 py-2 font-semibold">Estado</th>
                  <th className="px-3 py-2 font-semibold">Origen</th>
                  <th className="px-3 py-2 text-right font-semibold">Acciones</th>
               </tr>
            </thead>
            <tbody>
               {users.map((user) => {
                  const isSeed = user.source === "seed";
                  const isSelf = user.id === currentUserId;
                  const busy = busyId === user.id;

                  return (
                     <tr key={user.id} className="border-b border-border/70 last:border-b-0">
                        <td className="px-3 py-2.5 font-medium text-text">
                           {user.name}
                           {isSelf && <span className="ml-2 text-[10px] uppercase text-primary-soft">Tú</span>}
                        </td>
                        <td className="px-3 py-2.5 text-muted">{user.email}</td>
                        <td className="px-3 py-2.5">
                           <span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${ROLE_BADGE[user.role]}`}>
                              {ROLE_LABELS[user.role]}
                           </span>
                        </td>
                        <td className="px-3 py-2.5">
                           <span
                              className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                                 user.status === "active"
                                    ? "border-good/40 bg-good/10 text-good"
                                    : "border-bad/40 bg-bad/10 text-bad"
                              }`}
                           >
                              {STATUS_LABELS[user.status]}
                           </span>
                        </td>
                        <td className="px-3 py-2.5 text-xs text-muted">
                           {isSeed ? "Semilla" : "Local"}
                        </td>
                        <td className="px-3 py-2.5">
                           {isSeed ? (
                              <p className="text-right text-xs text-muted">Solo lectura</p>
                           ) : (
                              <div className="flex justify-end gap-2">
                                 <button
                                    type="button"
                                    onClick={() => onEdit(user)}
                                    disabled={busy}
                                    className="rounded-md border border-border px-2.5 py-1 text-xs text-muted transition-colors hover:border-primary/60 hover:text-text disabled:opacity-40"
                                 >
                                    Editar
                                 </button>
                                 <button
                                    type="button"
                                    onClick={() => onToggleStatus(user)}
                                    disabled={busy || isSelf}
                                    title={isSelf ? "No puedes desactivar tu propia cuenta" : undefined}
                                    className="rounded-md border border-border px-2.5 py-1 text-xs text-muted transition-colors hover:border-bad/60 hover:text-bad disabled:cursor-not-allowed disabled:opacity-40"
                                 >
                                    {busy ? "…" : user.status === "active" ? "Desactivar" : "Activar"}
                                 </button>
                              </div>
                           )}
                        </td>
                     </tr>
                  );
               })}
            </tbody>
         </table>
      </div>
   );
}
