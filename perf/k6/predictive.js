// RE-05: API predictiva (1 VU, 50 iteraciones). Lee artefactos JSON, no consulta Redshift.
import http from "k6/http";
import { ITERATIONS, PREDICT_URL, get, summary, warmUp } from "./lib.js";

const LIMIT = Number(__ENV.LIMIT_MS || 1000);

export const options = {
   scenarios: { predictiva: { executor: "per-vu-iterations", vus: 1, iterations: ITERATIONS, maxDuration: "15m" } },
   thresholds: {
      "http_req_duration{case:RE-05}": [`p(95)<${LIMIT}`],
      "http_req_duration{endpoint:/predict/trends}": [],
      "http_req_duration{endpoint:/predict/series/{tipo}}": [],
      "http_req_duration{endpoint:/predict/metrics}": [],
      "http_req_failed{case:RE-05}": ["rate<0.01"],
   },
};

export function setup() {
   warmUp(PREDICT_URL, ["/predict/trends", "/predict/metrics"]);
   const r = http.get(`${PREDICT_URL}/predict/trends`);
   let types = [];
   try { types = (r.json("table") || []).map((t) => t.primary_type); } catch (_) { /* respuesta no JSON */ }
   return { types: types.length ? types : ["THEFT"] };
}

export default function (data) {
   const tipo = data.types[__ITER % data.types.length];
   get(PREDICT_URL, "/predict/trends", {}, "RE-05");
   get(PREDICT_URL, `/predict/series/${encodeURIComponent(tipo)}`, {}, "RE-05");
   get(PREDICT_URL, "/predict/metrics", {}, "RE-05");
}

export const handleSummary = summary("predictiva");
