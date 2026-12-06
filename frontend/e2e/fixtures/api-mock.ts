import type { Page, Request } from "@playwright/test";

/**
 * Simulación de las APIs descriptiva y predictiva.
 *
 * Imita el comportamiento real del backend (ver backend/app):
 *  - 422 si date_from > date_to, igual que get_filters().
 *  - Respuestas vacías cuando el filtro de tipos incluye EMPTY_TYPE (para HU-33).
 *  - 404 en /predict/series de un tipo excluido.
 * Registra cada solicitud para comprobar qué filtros envía el frontend.
 */
export const API = "http://api.e2e.test";
export const PREDICT = "http://predict.e2e.test";

/** Tipo de delito que hace que la API responda sin registros. */
export const EMPTY_TYPE = "HOMICIDE";

export const DATE_RANGE = { min: "20210101", max: "20251130" };

const crimeTypes = [
   ["THEFT", 500, 50, 50, 10],
   ["BATTERY", 300, 30, 60, 20],
   ["ROBBERY", 120, 12, 24, 20],
   ["ASSAULT", 80, 8, 16, 20],
].map(([primary_type, total, share_pct, arrests, arrest_rate_pct]) => ({
   primary_type, total, share_pct, arrests, arrest_rate_pct,
}));

const zones = Array.from({ length: 7 }, (_, i) => ({
   zone_id: [25, 8, 32, 28, 43, 29, 24][i],
   zone_label: ["AUSTIN", "NEAR NORTH SIDE", "LOOP", "NEAR WEST SIDE", "SOUTH SHORE", "NORTH LAWNDALE", "WEST TOWN"][i],
   total: 150 - i * 10,
   share_pct: 15 - i,
   zone_rank: i + 1,
}));

const rates = [
   { zone_id: 32, zone_label: "LOOP", population: 40000, total: 600, rate_period: 1500, rate_annualized: 1500 },
   { zone_id: 8, zone_label: "NEAR NORTH SIDE", population: 60000, total: 400, rate_period: 666.7, rate_annualized: 666.7 },
];

export const SUMMARY = {
   total: 1000,
   top_crime_type: crimeTypes[0],
   property_pct: 60,
   groups: [
      { crime_group: "VIOLENT", total: 500, share_pct: 50 },
      { crime_group: "NON_VIOLENT", total: 400, share_pct: 40 },
      { crime_group: "OTHER", total: 100, share_pct: 10 },
   ],
   variation: { current: 1000, previous: 800, pct: 25, previous_period: [20230101, 20231231] },
   daily_avg: 2.7,
   top_zone: zones[0],
   hotspots: zones.slice(0, 5),
   rate_per_100k: { city_annualized: 1000, by_area: rates },
   arrest: { overall_pct: 15, by_type: crimeTypes.filter((t) => ["THEFT", "ROBBERY", "ASSAULT"].includes(t.primary_type as string)) },
   weapons: [
      { category: "ROBBERY", total: 120, with_weapon: 40, weapon_pct: 33.3 },
      { category: "TOTAL", total: 500, with_weapon: 100, weapon_pct: 20 },
   ],
};

const EMPTY_SUMMARY = {
   ...SUMMARY,
   total: 0, top_crime_type: null, property_pct: null, groups: [], daily_avg: 0,
   variation: { ...SUMMARY.variation, current: 0, previous: 0, pct: null },
   top_zone: null, hotspots: [], rate_per_100k: { city_annualized: null, by_area: [] },
   arrest: { overall_pct: null, by_type: [] }, weapons: [],
};

const timeseries = [
   { year: 2024, month: 11, total: 80 },
   { year: 2024, month: 12, total: 90 },
   { year: 2025, month: 1, total: 70 },
];

const heatmap = Array.from({ length: 7 * 24 }, (_, i) => ({
   day_of_week: Math.floor(i / 24) + 1,
   day_name: "Day",
   hour_of_day: i % 24,
   total: i % 24 === 22 && Math.floor(i / 24) === 4 ? 90 : 5,
   avg_per_day: i % 24 === 22 && Math.floor(i / 24) === 4 ? 1.8 : 0.1,
}));

const months = (from: number, n: number) =>
   Array.from({ length: n }, (_, i) => {
      const d = new Date(Date.UTC(2024, from + i, 1));
      return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
   });

const series = (base: number) => ({
   history: months(11, 12).map((month, i) => ({ month, total: base + i * 10 })),
   forecast: months(23, 3).map((month) => ({ month, forecast: base, lo: base * 0.9, hi: base * 1.1 })),
});

export const TRENDS = {
   last_month: "2025-11",
   horizon: 3,
   stable_threshold_pct: 2,
   table: [
      { primary_type: "TOTAL", next_q: 60000, last_q: 62000, year_ago_q: 61000, variation_pct: -3.2, variation_lo_pct: -6, variation_hi_pct: -0.5, vs_year_ago_pct: -1.6, trend: "DOWN", clear: true, avg_monthly: 20000 },
      { primary_type: "THEFT", next_q: 3000, last_q: 2900, year_ago_q: 3100, variation_pct: 3.4, variation_lo_pct: -1, variation_hi_pct: 7.9, vs_year_ago_pct: -3.2, trend: "UP", clear: false, avg_monthly: 980 },
   ],
   excluded: ["PUBLIC INDECENCY", "OTHER NARCOTIC VIOLATION"],
};

const METRICS = {
   origins: 6,
   samples: 120,
   direction_acc_pct: { gbm: 72.5, seasonal_naive: 61 },
   variation_mae_pp: { gbm: 5.1, seasonal_naive: 7.4 },
   quarter_wape_pct: { gbm: 8.2, seasonal_naive: 10.5 },
   interval80_in_sample_coverage_pct: 81,
};

export interface ApiLog {
   requests: URL[];
   last(path: string): URLSearchParams | undefined;
}

export async function mockApis(page: Page): Promise<ApiLog> {
   const requests: URL[] = [];

   const json = (body: unknown, status = 200) => ({
      status,
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify(body),
   });

   await page.route(`${API}/**`, async (route) => {
      const url = new URL(route.request().url());
      requests.push(url);
      const q = url.searchParams;
      const from = q.get("date_from") ?? DATE_RANGE.min;
      const to = q.get("date_to") ?? DATE_RANGE.max;
      if (from > to) {
         return route.fulfill(json({ detail: "date_from no puede ser posterior a date_to" }, 422));
      }
      const empty = (q.get("primary_types") ?? "").split(",").includes(EMPTY_TYPE);
      const filters = {
         date_from: from, date_to: to,
         primary_types: q.get("primary_types") ?? "", community_areas: q.get("community_areas") ?? "",
      };

      switch (url.pathname) {
         case "/analytics/filters":
            return route.fulfill(json({
               primary_types: ["ASSAULT", "BATTERY", EMPTY_TYPE, "ROBBERY", "THEFT"],
               community_areas: [{ id: 8, name: "NEAR NORTH SIDE" }, { id: 25, name: "AUSTIN" }, { id: 32, name: "LOOP" }],
               date_range: DATE_RANGE,
            }));
         case "/analytics/summary":
            return route.fulfill(json({ filters, ...(empty ? EMPTY_SUMMARY : SUMMARY) }));
         case "/analytics/crime-types":
            return route.fulfill(json(empty ? [] : crimeTypes.slice(0, Number(q.get("top") ?? 10))));
         case "/analytics/timeseries":
            if (empty) return route.fulfill(json([]));
            return route.fulfill(json(q.get("granularity") === "year"
               ? [{ year: 2024, total: 170 }, { year: 2025, total: 70 }]
               : timeseries));
         case "/analytics/map/zones":
            return route.fulfill(json(empty ? [] : zones));
         case "/analytics/map/points":
            return route.fulfill(json(empty ? [] : [{ lat: 41.88, lon: -87.63, total: 5 }]));
         case "/analytics/heatmap":
            return route.fulfill(json(empty ? [] : heatmap));
         default:
            return route.fulfill(json({ detail: "Not Found" }, 404));
      }
   });

   await page.route(`${PREDICT}/**`, async (route) => {
      const url = new URL(route.request().url());
      requests.push(url);
      if (url.pathname === "/predict/trends") return route.fulfill(json(TRENDS));
      if (url.pathname === "/predict/metrics") return route.fulfill(json(METRICS));
      const m = url.pathname.match(/^\/predict\/series\/(.+)$/);
      if (m) {
         const type = decodeURIComponent(m[1]).toUpperCase();
         if (type === "TOTAL") return route.fulfill(json(series(20000)));
         if (type === "THEFT") return route.fulfill(json(series(1000)));
         return route.fulfill(json({ detail: `Tipo no disponible: ${type}` }, 404));
      }
      return route.fulfill(json({ detail: "Not Found" }, 404));
   });

   return {
      requests,
      last(path: string) {
         return [...requests].reverse().find((u) => u.pathname === path)?.searchParams;
      },
   };
}

export function isApi(req: Request, path: string) {
   return req.url().startsWith(API) && new URL(req.url()).pathname === path;
}
