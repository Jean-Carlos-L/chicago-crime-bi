// RE-01, RE-02, RE-03: API descriptiva con caché fría (1 VU, filtros distintos en cada iteración).
import { BASE_URL, ITERATIONS, get, summary, uniqueFilters, warmUp } from "./lib.js";

const LIMIT = Number(__ENV.LIMIT_MS || 1500);

export const options = {
   scenarios: { frio: { executor: "per-vu-iterations", vus: 1, iterations: ITERATIONS, maxDuration: "30m" } },
   thresholds: {
      "http_req_duration{case:RE-01}": [`p(95)<${LIMIT}`],
      "http_req_duration{case:RE-02}": [`p(95)<${LIMIT}`],
      "http_req_duration{case:RE-03}": [`p(95)<${LIMIT}`],
      // Series por endpoint, solo para el reporte
      "http_req_duration{endpoint:/analytics/summary}": [],
      "http_req_duration{endpoint:/analytics/timeseries}": [],
      "http_req_duration{endpoint:/analytics/crime-types}": [],
      "http_req_duration{endpoint:/analytics/map/zones}": [],
      "http_req_duration{endpoint:/analytics/map/points}": [],
      "http_req_duration{endpoint:/analytics/heatmap}": [],
      "http_req_failed{case:RE-01}": ["rate<0.01"],
      "http_req_failed{case:RE-02}": ["rate<0.01"],
      "http_req_failed{case:RE-03}": ["rate<0.01"],
   },
};

export function setup() {
   warmUp(BASE_URL, ["/analytics/filters", "/analytics/summary"]);
}

export default function () {
   const i = __ITER;
   const f = uniqueFilters(i);
   get(BASE_URL, "/analytics/summary", f, "RE-01");
   get(BASE_URL, "/analytics/timeseries", { ...f, granularity: i % 2 ? "month" : "year" }, "RE-02");
   get(BASE_URL, "/analytics/crime-types", { ...f, top: 10 }, "RE-02");
   get(BASE_URL, "/analytics/map/zones", { ...f, zone: ["community_area", "district", "beat"][i % 3] }, "RE-03");
   get(BASE_URL, "/analytics/map/points", f, "RE-03");
   get(BASE_URL, "/analytics/heatmap", f, "RE-03");
}

export const handleSummary = summary("descriptiva_cache_fria");
