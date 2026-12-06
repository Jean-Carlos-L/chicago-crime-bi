// RE-04: API descriptiva con caché caliente (mismos filtros repetidos).
// Primero se hace una solicitud por endpoint para poblar la caché y luego se repite 50 veces.
// Se mide desde el navegador del usuario, así que incluye la caché de CloudFront (5 min)
// además de la caché en memoria de la Lambda (300 s).
import { BASE_URL, ITERATIONS, get, summary } from "./lib.js";

const PATHS = ["/analytics/summary", "/analytics/timeseries", "/analytics/crime-types",
   "/analytics/map/zones", "/analytics/map/points", "/analytics/heatmap"];
const FILTERS = { date_from: "20240101", date_to: "20241231" };

export const options = {
   scenarios: { caliente: { executor: "per-vu-iterations", vus: 1, iterations: ITERATIONS, maxDuration: "15m" } },
   thresholds: {
      "http_req_duration{case:RE-04}": ["p(95)<1500"],
      ...Object.fromEntries(PATHS.map((p) => [`http_req_duration{endpoint:${p}}`, []])),
   },
};

export function setup() {
   for (const p of PATHS) get(BASE_URL, p, FILTERS, "warmup", { bust: false });
}

export default function () {
   for (const p of PATHS) get(BASE_URL, p, FILTERS, "RE-04", { bust: false });
}

export const handleSummary = summary("descriptiva_cache_caliente");
