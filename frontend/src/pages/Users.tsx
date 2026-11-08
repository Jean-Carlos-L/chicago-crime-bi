import { useCallback, useEffect, useMemo, useState } from "react";
import Card from "../components/Card";
import UserForm, { type UserFormValues } from "../components/admin/UserForm";
import UserTable from "../components/admin/UserTable";
import { useAuth } from "../context/useAuth";
import {
   createUser,
   listUsers,
   setStatus,
   updateUser,
} from "../services/usersRepository";
import type { PublicUser } from "../types/auth";
import { errorMessage } from "../utils/errors";

export default function Users() {
   const { user, revalidate } = useAuth();
   const [users, setUsers] = useState<PublicUser[]>([]);
   const [query, setQuery] = useState("");
   const [loading, setLoading] = useState(true);
   const [error, setError] = useState<string | null>(null);
   const [notice, setNotice] = useState<string | null>(null);
   const [creating, setCreating] = useState(false);
   const [editing, setEditing] = useState<PublicUser | null>(null);
   const [busyId, setBusyId] = useState<string | null>(null);

   const load = useCallback(async () => {
      try {
         setUsers(await listUsers());
         setError(null);
      } catch (loadError) {
         setError(errorMessage(loadError, "No se pudo cargar la lista de usuarios."));
      } finally {
         setLoading(false);
      }
   }, []);

   useEffect(() => {
      let cancelled = false;
      listUsers()
         .then((result) => {
            if (cancelled) return;
            setUsers(result);
            setError(null);
         })
         .catch((loadError: unknown) => {
            if (cancelled) return;
            setError(errorMessage(loadError, "No se pudo cargar la lista de usuarios."));
         })
         .finally(() => {
            if (!cancelled) setLoading(false);
         });

      return () => {
         cancelled = true;
      };
   }, []);

   const filtered = useMemo(() => {
      const term = query.trim().toLowerCase();
      if (!term) return users;
      return users.filter((item) =>
         `${item.name} ${item.email}`.toLowerCase().includes(term)
      );
   }, [query, users]);

   const openCreate = () => {
      setCreating(true);
      setEditing(null);
      setError(null);
      setNotice(null);
   };

   const openEdit = (target: PublicUser) => {
      setEditing(target);
      setCreating(false);
      setError(null);
      setNotice(null);
   };

   const closeForm = () => {
      setCreating(false);
      setEditing(null);
   };

   const handleCreate = async (values: UserFormValues) => {
      await createUser(values);
      await load();
      setCreating(false);
      setNotice("Usuario creado correctamente.");
   };

   const handleUpdate = async (values: UserFormValues) => {
      if (!editing) return;
      await updateUser(editing.id, {
         name: values.name,
         email: values.email,
         role: values.role,
         password: values.password || undefined,
      });
      await load();
      if (user?.id === editing.id) {
         await revalidate();
      }
      setEditing(null);
      setNotice("Usuario actualizado correctamente.");
   };

   const handleToggleStatus = async (target: PublicUser) => {
      if (!user) return;
      if (target.id === user.id && target.status === "active") {
         setError("No puedes desactivar tu propia cuenta.");
         return;
      }

      setBusyId(target.id);
      setError(null);
      setNotice(null);
      try {
         await setStatus(target.id, target.status === "active" ? "inactive" : "active");
         await load();
         if (target.id === user.id) {
            await revalidate();
         }
         setNotice(
            target.status === "active"
               ? "Usuario desactivado correctamente."
               : "Usuario activado correctamente."
         );
      } catch (statusError) {
         setError(errorMessage(statusError, "No se pudo cambiar el estado del usuario."));
      } finally {
         setBusyId(null);
      }
   };

   const formTitle = creating ? "Nuevo usuario" : "Editar usuario";

   return (
      <div className="space-y-6">
         <Card>
            <div className="flex flex-wrap items-start justify-between gap-3">
               <div>
                  <h2 className="text-base font-semibold text-text">Gestión de usuarios</h2>
                  <p className="mt-0.5 text-xs text-muted">
                     Los usuarios semilla son de solo lectura. Los usuarios nuevos se guardan en este navegador.
                  </p>
               </div>
               <button
                  type="button"
                  onClick={openCreate}
                  className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-bg transition-colors hover:bg-primary-soft"
               >
                  Nuevo usuario
               </button>
            </div>

            <div className="mt-4">
               <label htmlFor="user-search" className="sr-only">
                  Buscar usuarios
               </label>
               <input
                  id="user-search"
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Buscar por nombre o correo…"
                  className="w-full max-w-sm rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm text-text outline-none placeholder:text-muted focus:border-primary"
               />
            </div>

            {error && (
               <p role="alert" className="mt-4 rounded-lg border border-bad/40 bg-bad/10 px-3 py-2 text-sm text-bad">
                  {error}
               </p>
            )}
            {notice && (
               <p role="status" className="mt-4 rounded-lg border border-good/40 bg-good/10 px-3 py-2 text-sm text-good">
                  {notice}
               </p>
            )}

            <div className="mt-4">
               {loading ? (
                  <p className="py-6 text-center text-sm text-muted">Cargando usuarios…</p>
               ) : (
                  <UserTable
                     users={filtered}
                     currentUserId={user?.id ?? ""}
                     busyId={busyId}
                     onEdit={openEdit}
                     onToggleStatus={(target) => void handleToggleStatus(target)}
                  />
               )}
            </div>
         </Card>

         {(creating || editing) && (
            <Card>
               <h2 className="mb-4 text-base font-semibold text-text">{formTitle}</h2>
               <UserForm
                  key={editing?.id ?? "new"}
                  mode={editing ? "edit" : "create"}
                  initial={editing ?? undefined}
                  onSubmit={editing ? handleUpdate : handleCreate}
                  onCancel={closeForm}
               />
            </Card>
         )}
      </div>
   );
}
