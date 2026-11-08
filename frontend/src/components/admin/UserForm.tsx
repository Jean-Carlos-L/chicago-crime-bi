import { useState, type FormEvent } from "react";
import { ROLE_LABELS } from "../../auth/roles";
import type { PublicUser, Role } from "../../types/auth";
import { errorMessage } from "../../utils/errors";

export interface UserFormValues {
   name: string;
   email: string;
   password: string;
   role: Role;
}

interface Props {
   mode: "create" | "edit";
   initial?: PublicUser;
   onSubmit: (values: UserFormValues) => Promise<void>;
   onCancel: () => void;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const inputClass =
   "w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm text-text outline-none transition-colors placeholder:text-muted focus:border-primary";

export default function UserForm({ mode, initial, onSubmit, onCancel }: Props) {
   const [name, setName] = useState(initial?.name ?? "");
   const [email, setEmail] = useState(initial?.email ?? "");
   const [password, setPassword] = useState("");
   const [role, setRole] = useState<Role>(initial?.role ?? "citizen");
   const [error, setError] = useState<string | null>(null);
   const [submitting, setSubmitting] = useState(false);

   const submit = async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      setError(null);

      const trimmedName = name.trim();
      const trimmedEmail = email.trim();
      if (!trimmedName) {
         setError("El nombre es obligatorio.");
         return;
      }
      if (!EMAIL_PATTERN.test(trimmedEmail)) {
         setError("El correo no es válido.");
         return;
      }
      if (mode === "create" && password.length < 8) {
         setError("La contraseña debe tener al menos 8 caracteres.");
         return;
      }
      if (mode === "edit" && password.length > 0 && password.length < 8) {
         setError("La nueva contraseña debe tener al menos 8 caracteres.");
         return;
      }

      setSubmitting(true);
      try {
         await onSubmit({ name: trimmedName, email: trimmedEmail, password, role });
      } catch (submitError) {
         setError(errorMessage(submitError, "No se pudo guardar el usuario."));
      } finally {
         setSubmitting(false);
      }
   };

   return (
      <form onSubmit={submit} className="space-y-4">
         <div className="grid gap-4 sm:grid-cols-2">
            <div>
               <label htmlFor="user-name" className="mb-1.5 block text-sm font-medium text-text">
                  Nombre
               </label>
               <input
                  id="user-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  className={inputClass}
                  autoComplete="name"
                  required
               />
            </div>

            <div>
               <label htmlFor="user-email" className="mb-1.5 block text-sm font-medium text-text">
                  Correo
               </label>
               <input
                  id="user-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className={inputClass}
                  autoComplete="email"
                  required
               />
            </div>

            <div>
               <label htmlFor="user-role" className="mb-1.5 block text-sm font-medium text-text">
                  Rol
               </label>
               <select
                  id="user-role"
                  value={role}
                  onChange={(event) => setRole(event.target.value as Role)}
                  className={inputClass}
               >
                  {(Object.keys(ROLE_LABELS) as Role[]).map((value) => (
                     <option key={value} value={value}>
                        {ROLE_LABELS[value]}
                     </option>
                  ))}
               </select>
            </div>

            <div>
               <label htmlFor="user-password" className="mb-1.5 block text-sm font-medium text-text">
                  {mode === "create" ? "Contraseña" : "Nueva contraseña (opcional)"}
               </label>
               <input
                  id="user-password"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className={inputClass}
                  autoComplete="new-password"
                  required={mode === "create"}
               />
            </div>
         </div>

         {error && (
            <p role="alert" className="rounded-lg border border-bad/40 bg-bad/10 px-3 py-2 text-sm text-bad">
               {error}
            </p>
         )}

         <div className="flex flex-wrap gap-2">
            <button
               type="submit"
               disabled={submitting}
               className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-bg transition-colors hover:bg-primary-soft disabled:cursor-not-allowed disabled:opacity-60"
            >
               {submitting ? "Guardando…" : mode === "create" ? "Crear usuario" : "Guardar cambios"}
            </button>
            <button
               type="button"
               onClick={onCancel}
               disabled={submitting}
               className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-muted transition-colors hover:border-border hover:text-text disabled:opacity-40"
            >
               Cancelar
            </button>
         </div>
      </form>
   );
}
