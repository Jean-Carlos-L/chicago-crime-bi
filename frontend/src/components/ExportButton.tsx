import { P } from "../auth/permissions";
import { downloadCsv, type CsvValue } from "../utils/csv";
import PermissionGate from "./guards/PermissionGate";

interface Props {
   filename: string;
   columns: string[];
   rows: CsvValue[][];
}

export default function ExportButton({ filename, columns, rows }: Props) {
   return (
      <PermissionGate permission={P.exportResults}>
         <button
            type="button"
            onClick={() => downloadCsv(filename, columns, rows)}
            disabled={rows.length === 0}
            className="rounded-lg border border-border bg-surface-2 px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:border-primary/60 hover:text-text disabled:cursor-not-allowed disabled:opacity-40"
         >
            Exportar CSV
         </button>
      </PermissionGate>
   );
}
