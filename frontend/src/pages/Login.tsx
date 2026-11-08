import { useState, type FormEvent } from "react";
import Card from "../components/Card";
import { useAuth } from "../context/useAuth";

export default function Login() {
   const { login } = useAuth();
   const [email, setEmail] = useState("");
   const [password, setPassword] = useState("");
   const [error, setError] = useState<string | null>(null);
   const [submitting, setSubmitting] = useState(false);

   const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      setError(null);
      setSubmitting(true);

      const result = await login(email, password);
      if (!result.ok) {
         setError(result.error);
      }
      setSubmitting(false);
   };

   return (
      <div className="flex min-h-screen items-center justify-center px-4 py-10">
         <div className="w-full max-w-md">
            <div className="mb-6 text-center">
               <h1 className="text-2xl font-semibold tracking-tight text-text">Crímenes en Chicago</h1>
               <p className="mt-1 text-sm text-muted">Acceso al dashboard de análisis</p>
            </div>

            <Card>
               <form onSubmit={onSubmit} className="space-y-4">
                  <div>
                     <label htmlFor="login-email" className="mb-1.5 block text-sm font-medium text-text">
                        Correo electrónico
                     </label>
                     <input
                        id="login-email"
                        type="email"
                        autoComplete="username"
                        autoFocus
                        required
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        className="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm text-text outline-none transition-colors placeholder:text-muted focus:border-primary"
                        placeholder="usuario@dominio.com"
                     />
                  </div>

                  <div>
                     <label htmlFor="login-password" className="mb-1.5 block text-sm font-medium text-text">
                        Contraseña
                     </label>
                     <input
                        id="login-password"
                        type="password"
                        autoComplete="current-password"
                        required
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        className="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm text-text outline-none transition-colors placeholder:text-muted focus:border-primary"
                        placeholder="••••••••"
                     />
                  </div>

                  {error && (
                     <p role="alert" className="rounded-lg border border-bad/40 bg-bad/10 px-3 py-2 text-sm text-bad">
                        {error}
                     </p>
                  )}

                  <button
                     type="submit"
                     disabled={submitting}
                     className="w-full rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-bg transition-colors hover:bg-primary-soft disabled:cursor-not-allowed disabled:opacity-60"
                  >
                     {submitting ? "Validando acceso…" : "Iniciar sesión"}
                  </button>
               </form>
            </Card>

            <p className="mt-4 text-center text-xs text-muted">
               El acceso está limitado a las cuentas habilitadas por la administración.
            </p>
         </div>
      </div>
   );
}
