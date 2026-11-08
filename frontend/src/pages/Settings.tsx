import { useState } from "react";
import Card from "../components/Card";
import { useAuth } from "../context/useAuth";
import { resetUsers } from "../services/usersRepository";
import { errorMessage } from "../utils/errors";

export default function Settings() {
   const { revalidate } = useAuth();
   const [busy, setBusy] = useState(false);
   const [error, setError] = useState<string | null>(null);
   const [notice, setNotice] = useState<string | null>(null);

   const handleReset = async () => {
      if (!window.confirm("Se eliminarán los usuarios creados o editados en este navegador. ¿Continuar?")) {
         return;
      }

      setBusy(true);
      setError(null);
      setNotice(null);
      try {
         await resetUsers();
         await revalidate();
         setNotice("Los usuarios locales se eliminaron y se restauró la semilla.");
      } catch (resetError) {
         setError(errorMessage(resetError, "No se pudieron restablecer los usuarios."));
      } finally {
         setBusy(false);
      }
   };

   return (
      <div className="space-y-6">
         <Card>
            <h2 className="text-base font-semibold text-text">Configuración</h2>
            <p className="mt-0.5 text-xs text-muted">
               Administración de los datos de usuarios almacenados en este navegador.
            </p>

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

            <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border bg-surface-2 p-4">
               <div>
                  <h3 className="text-sm font-semibold text-text">Reiniciar usuarios</h3>
                  <p className="mt-0.5 text-xs text-muted">
                     Elimina los usuarios locales y deja únicamente las cuentas semilla.
                  </p>
               </div>
               <button
                  type="button"
                  onClick={() => void handleReset()}
                  disabled={busy}
                  className="rounded-lg border border-bad/50 bg-bad/10 px-4 py-2 text-sm font-semibold text-bad transition-colors hover:bg-bad/20 disabled:cursor-not-allowed disabled:opacity-50"
               >
                  {busy ? "Restableciendo…" : "Reiniciar usuarios"}
               </button>
            </div>
         </Card>
      </div>
   );
}
