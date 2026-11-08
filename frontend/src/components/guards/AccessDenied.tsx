import Card from "../Card";

interface Props {
   routeLabel?: string;
}

export default function AccessDenied({ routeLabel }: Props) {
   return (
      <Card className="mx-auto max-w-xl text-center">
         <p className="text-xs font-semibold uppercase tracking-wide text-bad">Acceso denegado</p>
         <h2 className="mt-2 text-xl font-semibold text-text">
            No tienes permisos para ver esta sección
         </h2>
         <p className="mt-2 text-sm text-muted">
            {routeLabel
               ? `La sección "${routeLabel}" requiere un rol con permisos adicionales.`
               : "Esta sección requiere un rol con permisos adicionales."}
         </p>
         <a
            href="#resumen"
            className="mt-5 inline-flex rounded-lg border border-primary bg-primary px-4 py-2 text-sm font-semibold text-bg transition-colors hover:bg-primary-soft"
         >
            Ir al resumen
         </a>
      </Card>
   );
}
