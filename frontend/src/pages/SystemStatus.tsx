import { useEffect, useState } from "react";
import { ROLE_LABELS } from "../auth/roles";
import Card from "../components/Card";
import { useAuth } from "../context/useAuth";
import { listUsers } from "../services/usersRepository";
import type { PublicUser } from "../types/auth";
import { errorMessage } from "../utils/errors";

const APP_VERSION = "0.0.0";

const dateTimeFormatter = new Intl.DateTimeFormat("es", {
   dateStyle: "medium",
   timeStyle: "short",
});

function storageAvailable(kind: "localStorage" | "sessionStorage"): boolean {
   try {
      const storage = window[kind];
      const key = "__storage_check__";
      storage.setItem(key, "1");
      storage.removeItem(key);
      return true;
   } catch {
      return false;
   }
}

export default function SystemStatus() {
   const { user, session } = useAuth();
   const [users, setUsers] = useState<PublicUser[]>([]);
   const [error, setError] = useState<string | null>(null);

   useEffect(() => {
      listUsers()
         .then((result) => {
            setUsers(result);
            setError(null);
         })
         .catch((loadError: unknown) => {
            setError(errorMessage(loadError, "No se pudieron cargar las métricas de usuarios."));
         });
   }, []);

   const activeUsers = users.filter((item) => item.status === "active");
   const admins = activeUsers.filter((item) => item.role === "admin");
   const analysts = activeUsers.filter((item) => item.role === "analyst");
   const citizens = activeUsers.filter((item) => item.role === "citizen");

   const metrics = [
      { label: "Usuarios totales", value: users.length },
      { label: "Usuarios activos", value: activeUsers.length },
      { label: "Administradores", value: admins.length },
      { label: "Analistas", value: analysts.length },
      { label: "Ciudadanos", value: citizens.length },
   ];

   return (
      <div className="space-y-6">
         <Card>
            <div className="flex flex-wrap items-center justify-between gap-3">
               <div>
                  <h2 className="text-base font-semibold text-text">Estado del sistema</h2>
                  <p className="mt-0.5 text-xs text-muted">
                     Información local del navegador y de la sesión actual.
                  </p>
               </div>
               <span className="inline-flex items-center gap-2 rounded-full border border-good/40 bg-good/10 px-3 py-1 text-xs font-medium text-good">
                  <span className="size-2 rounded-full bg-good" aria-hidden="true" />
                  Operativo
               </span>
            </div>

            {error && (
               <p role="alert" className="mt-4 rounded-lg border border-bad/40 bg-bad/10 px-3 py-2 text-sm text-bad">
                  {error}
               </p>
            )}

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
               {metrics.map((metric) => (
                  <div key={metric.label} className="rounded-lg border border-border bg-surface-2 p-3">
                     <p className="text-[10px] font-medium uppercase tracking-wide text-muted">{metric.label}</p>
                     <p className="mt-1 text-xl font-semibold tabular-nums text-text">{metric.value}</p>
                  </div>
               ))}
            </div>
         </Card>

         <div className="grid gap-6 lg:grid-cols-2">
            <Card>
               <h3 className="text-sm font-semibold text-text">Sesión actual</h3>
               <dl className="mt-3 space-y-2 text-sm">
                  <div className="flex justify-between gap-4">
                     <dt className="text-muted">Usuario</dt>
                     <dd className="text-right font-medium text-text">{user?.name ?? "—"}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                     <dt className="text-muted">Rol</dt>
                     <dd className="text-right font-medium text-text">
                        {user ? ROLE_LABELS[user.role] : "—"}
                     </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                     <dt className="text-muted">Emitida</dt>
                     <dd className="text-right text-text">
                        {session ? dateTimeFormatter.format(new Date(session.iat)) : "—"}
                     </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                     <dt className="text-muted">Expira</dt>
                     <dd className="text-right text-text">
                        {session ? dateTimeFormatter.format(new Date(session.exp)) : "—"}
                     </dd>
                  </div>
               </dl>
            </Card>

            <Card>
               <h3 className="text-sm font-semibold text-text">Entorno</h3>
               <dl className="mt-3 space-y-2 text-sm">
                  <div className="flex justify-between gap-4">
                     <dt className="text-muted">Versión de la app</dt>
                     <dd className="text-right font-medium text-text">{APP_VERSION}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                     <dt className="text-muted">localStorage</dt>
                     <dd className="text-right font-medium text-text">
                        {storageAvailable("localStorage") ? "Disponible" : "No disponible"}
                     </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                     <dt className="text-muted">sessionStorage</dt>
                     <dd className="text-right font-medium text-text">
                        {storageAvailable("sessionStorage") ? "Disponible" : "No disponible"}
                     </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                     <dt className="text-muted">Fuente de usuarios</dt>
                     <dd className="text-right text-text">Semilla + almacenamiento local</dd>
                  </div>
               </dl>
            </Card>
         </div>
      </div>
   );
}
