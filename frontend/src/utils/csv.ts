export type CsvValue = string | number | boolean | null | undefined;

function escapeValue(value: CsvValue): string {
   if (value == null) return "";
   const text = String(value);
   if (/[",\r\n]/.test(text)) {
      return `"${text.replace(/"/g, '""')}"`;
   }
   return text;
}

export function serializeCsv(columns: string[], rows: CsvValue[][]): string {
   const lines = [columns, ...rows].map((row) => row.map(escapeValue).join(","));
   return lines.join("\r\n");
}

export function downloadCsv(filename: string, columns: string[], rows: CsvValue[][]) {
   const csv = serializeCsv(columns, rows);
   const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8;" });
   const url = URL.createObjectURL(blob);
   const link = document.createElement("a");
   link.href = url;
   link.download = filename.endsWith(".csv") ? filename : `${filename}.csv`;
   document.body.appendChild(link);
   link.click();
   link.remove();
   URL.revokeObjectURL(url);
}
