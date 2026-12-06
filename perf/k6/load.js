// Plan 4 (Carga). Escenarios: -e SCENARIO=U-05 | U-10 | U-20 | U-50 (escalones de usuarios)
// o los originales CA-01 … CA-06.
// Cada usuario virtual simula una visita: abre el dashboard, recorre las vistas y,
// uno de cada tres, abre Predicciones. Mezcla filtros repetidos (≈ 60 %) y nuevos, con pausas de 1–3 s.
import http from "k6/http";
import { check, sleep } from "k6";
import { BASE_URL, PREDICT_URL, qs, uniqueFilters } from "./lib.js";

const SCENARIOS = {
   "CA-01": { executor: "constant-vus", vus: 10, duration: "5m" },
   "CA-02": { executor: "ramping-vus", startVUs: 0, stages: [{ duration: "5m", target: 50 }], gracefulRampDown: "30s" },
   "CA-03": { executor: "constant-vus", vus: 50, duration: "15m" },
   "CA-04": { executor: "ramping-vus", startVUs: 0, stages: [{ duration: "10s", target: 100 }, { duration: "1m", target: 100 }], gracefulRampDown: "30s" },
   // Primera ráfaga tras ≥ 15 min sin tráfico: 20 usuarios llegan a la vez y hacen una sola visita
   "CA-05": { executor: "per-vu-iterations", vus: 20, iterations: 1, maxDuration: "3m" },
   // Estrés informativo: sube por escalones hasta degradar (o hasta MAX_VUS)
   "CA-06": { executor: "ramping-vus", startVUs: 0, gracefulRampDown: "30s", stages: [
      { duration: "1m", target: 50 }, { duration: "2m", target: 100 }, { duration: "2m", target: 150 },
      { duration: "2m", target: Number(__ENV.MAX_VUS || 200) }, { duration: "1m", target: 0 }] },
};
// Escalones de usuarios concurrentes (5, 10, 20 y 50), cada uno con duración DURATION (por defecto 3 min)
for (const n of [5, 10, 20, 50]) {
   SCENARIOS[`U-${String(n).padStart(2, "0")}`] = { executor: "constant-vus", vus: n, duration: __ENV.DURATION || "3m" };
}
const ID = __ENV.SCENARIO || "CA-01";
const RUN = __ENV.RUN_ID || `${Date.now()}`;

export const options = {
   scenarios: { [ID]: SCENARIOS[ID] },
   thresholds: {
      "http_req_duration{api:descriptiva}": ["p(95)<3000"],
      "http_req_duration{api:predictiva}": ["p(95)<2000"],
      http_req_failed: ["rate<0.01"],
      "http_req_duration{api:descriptiva,first:si}": [],
      // Conteo por código de error (throttling, timeouts, errores de la Lambda)
      ...Object.fromEntries(["0", "429", "500", "502", "503", "504"].map((c) => [`http_reqs{status:${c}}`, []])),
   },
   summaryTrendStats: ["avg", "med", "p(90)", "p(95)", "max"],
};

// Filtros "populares" que comparten muchos usuarios (los aprovecha la caché)
const POPULAR = [
   {}, { date_from: "20250101", date_to: "20251130" }, { date_from: "20240101", date_to: "20241231" },
   { primary_types: "THEFT" }, { primary_types: "BATTERY,ASSAULT" },
];
let firstDone = false;

function call(api, path, params) {
   const base = api === "predictiva" ? PREDICT_URL : BASE_URL;
   const q = qs(params);
   const res = http.get(`${base}${path}${q ? `?${q}` : ""}`, {
      timeout: "35s",
      tags: { api, endpoint: path.replace(/\/series\/.*/, "/series/{tipo}"), first: firstDone ? "no" : "si" },
   });
   firstDone = true;
   check(res, { "status 200": (r) => r.status === 200 });
   return res;
}

const think = () => sleep(1 + Math.random() * 2);

export default function () {
   const n = (__VU * 1000) + __ITER;
   const f = Math.random() < 0.6 ? POPULAR[n % POPULAR.length] : { ...uniqueFilters(n), _run: RUN };

   call("descriptiva", "/analytics/filters", {});
   call("descriptiva", "/analytics/summary", f);
   think();
   call("descriptiva", "/analytics/crime-types", { ...f, top: 10 });
   think();
   call("descriptiva", "/analytics/timeseries", f);
   think();
   call("descriptiva", "/analytics/map/zones", f);
   think();
   call("descriptiva", "/analytics/heatmap", f);
   if (__VU % 3 === 0) {
      think();
      const t = call("predictiva", "/predict/trends", {});
      let tipo = "THEFT";
      try { tipo = t.json("table")[n % t.json("table").length].primary_type; } catch (_) { /* sin datos */ }
      call("predictiva", `/predict/series/${encodeURIComponent(tipo)}`, {});
      call("predictiva", "/predict/metrics", {});
   }
   think();
}

export function handleSummary(data) {
   const m = data.metrics;
   const pick = (k) => (m[k] ? m[k].values : null);
   const fmt = (v) => (v ? `prom ${v.avg.toFixed(0)} ms · med ${v.med.toFixed(0)} · p95 ${v["p(95)"].toFixed(0)} · máx ${v.max.toFixed(0)}` : "—");
   const codes = {};
   for (const [k, v] of Object.entries(m)) {
      const c = k.match(/^http_reqs\{status:(\d+)\}$/);
      if (c && v.values.count) codes[c[1] === "0" ? "timeout/red" : c[1]] = v.values.count;
   }
   const out = {
      scenario: ID, base_url: BASE_URL, date: new Date().toISOString(),
      requests: m.http_reqs.values.count, rps: +m.http_reqs.values.rate.toFixed(1),
      failed_rate: m.http_req_failed.values.rate,
      descriptiva: pick("http_req_duration{api:descriptiva}"),
      predictiva: pick("http_req_duration{api:predictiva}"),
      primera_solicitud: pick("http_req_duration{api:descriptiva,first:si}"),
      vus_max: m.vus_max ? m.vus_max.values.max : null,
      thresholds: Object.fromEntries(Object.entries(m).filter(([, v]) => v.thresholds)
         .map(([k, v]) => [k, Object.values(v.thresholds).every((t) => t.ok)])),
      codes,
   };
   const text = `\n== ${ID} (${BASE_URL}) ==\nsolicitudes ${out.requests} (${out.rps}/s) · fallidas ${(out.failed_rate * 100).toFixed(2)} % · VU máx ${out.vus_max}\n` +
      `descriptiva  ${fmt(out.descriptiva)}\npredictiva   ${fmt(out.predictiva)}\nprimera sol. ${fmt(out.primera_solicitud)}\n` +
      `errores: ${JSON.stringify(codes)}\n` +
      Object.entries(out.thresholds).filter(([k]) => !k.startsWith("http_reqs")).map(([k, ok]) => `${ok ? "OK   " : "FALLA"} ${k}`).join("\n") + "\n";
   return { stdout: text, [`/results/${ID}.json`]: JSON.stringify(out, null, 2) };
}
