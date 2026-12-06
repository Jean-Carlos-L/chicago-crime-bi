// Utilidades compartidas por los scripts k6 del plan de rendimiento (RE-01 a RE-05).
import http from "k6/http";
import { check } from "k6";

export const BASE_URL = (__ENV.BASE_URL || "https://d2n4kygwbzab9x.cloudfront.net").replace(/\/$/, "");
export const PREDICT_URL = (__ENV.PREDICT_URL || BASE_URL).replace(/\/$/, "");
export const ITERATIONS = Number(__ENV.ITERATIONS || 50);

// Identificador de corrida: CloudFront usa todo el query string como llave de caché,
// así que con él ninguna solicitud de "caché fría" se sirve desde CloudFront.
const RUN = __ENV.RUN_ID || `${Date.now()}`;

const TYPES = ["THEFT", "BATTERY", "CRIMINAL DAMAGE", "ASSAULT", "DECEPTIVE PRACTICE",
   "MOTOR VEHICLE THEFT", "OTHER OFFENSE", "BURGLARY", "ROBBERY", "NARCOTICS"];

const pad = (n) => String(n).padStart(2, "0");
const lastDay = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();

/** Filtros distintos para cada iteración (rango de fechas, tipos y áreas varían). */
export function uniqueFilters(i) {
   const startYear = 2021 + (i % 4);
   const startMonth = 1 + ((i * 5) % 12);
   const months = 1 + ((i * 7) % 12);                   // ventanas de 1 a 12 meses
   const end = new Date(Date.UTC(startYear, startMonth - 1 + months - 1, 1));
   const ey = Math.min(end.getUTCFullYear(), 2025);
   const em = end.getUTCFullYear() > 2025 ? 11 : end.getUTCMonth() + 1;
   const f = {
      date_from: `${startYear}${pad(startMonth)}01`,
      date_to: `${ey}${pad(em)}${pad(lastDay(ey, em))}`,
   };
   if (i % 3 !== 0) f.primary_types = TYPES.slice(i % TYPES.length, (i % TYPES.length) + 1 + (i % 3)).join(",");
   if (i % 4 === 1) f.community_areas = [1 + (i % 77), 1 + ((i * 13) % 77)].join(",");
   return f;
}

export function qs(params) {
   return Object.entries(params)
      .filter(([, v]) => v !== undefined && v !== "")
      .map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&");
}

/** GET etiquetado con el caso (RE-xx) y el endpoint, para separar las métricas. */
export function get(base, path, params, caseId, { bust = true } = {}) {
   const p = bust ? { ...params, _run: RUN } : params;
   const q = qs(p);
   const res = http.get(`${base}${path}${q ? `?${q}` : ""}`, {
      tags: { case: caseId, endpoint: path.replace(/\/series\/.*/, "/series/{tipo}") },
      timeout: "60s",
   });
   check(res, { [`${caseId} ${path} 200`]: (r) => r.status === 200 });
   return res;
}

/** Calienta la Lambda y Redshift sin contaminar las métricas. */
export function warmUp(base, paths) {
   for (const path of paths) {
      for (let k = 0; k < 2; k++) {
         http.get(`${base}${path}?_warm=${RUN}-${k}`, { tags: { case: "warmup" }, timeout: "60s" });
      }
   }
}

/** Resumen en consola + JSON con promedio, mediana y p95 por caso y endpoint. */
export function summary(name) {
   return (data) => {
      const rows = [];
      for (const [key, m] of Object.entries(data.metrics)) {
         const match = key.match(/^http_req_duration\{(.+)\}$/);
         if (!match || match[1].startsWith("expected_response") || !m.values || m.values.avg === undefined) continue;
         rows.push({ series: match[1], avg_ms: +m.values.avg.toFixed(0), med_ms: +m.values.med.toFixed(0),
            p95_ms: +m.values["p(95)"].toFixed(0), max_ms: +m.values.max.toFixed(0),
            ok: m.thresholds ? Object.values(m.thresholds).every((t) => t.ok) : null });
      }
      rows.sort((a, b) => a.series.localeCompare(b.series));
      const lines = rows.map((r) =>
         `${r.ok === false ? "FALLA" : r.ok ? "OK   " : "     "} ${r.series.padEnd(48)} prom ${String(r.avg_ms).padStart(6)} ms  med ${String(r.med_ms).padStart(6)} ms  p95 ${String(r.p95_ms).padStart(6)} ms`);
      const failed = data.metrics.http_req_failed ? data.metrics.http_req_failed.values.rate : 0;
      const text = `\n== ${name} (${BASE_URL}) ==\n${lines.join("\n")}\nsolicitudes fallidas: ${(failed * 100).toFixed(1)} %\n`;
      return {
         stdout: text,
         [`/results/${name}.json`]: JSON.stringify({ name, base_url: BASE_URL, date: new Date().toISOString(), failed_rate: failed, rows }, null, 2),
      };
   };
}
