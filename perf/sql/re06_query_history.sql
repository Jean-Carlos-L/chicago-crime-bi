-- RE-06: duración de las consultas agregadas del dashboard en Redshift Serverless.
-- Cómo usar: correr primero `make perf-api` (o navegar el dashboard) y luego ejecutar
-- esta consulta en el Query Editor v2 con un usuario que pueda ver SYS_QUERY_HISTORY.
-- Umbral: execution_time < 2 s para cada consulta (columna "cumple").
WITH q AS (
    SELECT query_id,
           start_time,
           execution_time / 1000000.0                 AS exec_s,   -- microsegundos → s
           elapsed_time   / 1000000.0                 AS elapsed_s,
           queue_time     / 1000000.0                 AS queue_s,
           result_cache_hit,
           CASE
               WHEN query_text LIKE '%AS n_days%' AND query_text LIKE '%property_total%' THEN 'summary'
               WHEN query_text LIKE '%AS n_days%' AND query_text LIKE '%population%'     THEN 'rate_per_100k'
               WHEN query_text LIKE '%weekday_counts%'                                   THEN 'heatmap'
               WHEN query_text LIKE '%ROUND(latitude, 3)%'                               THEN 'geo_grid'
               WHEN query_text LIKE '%AS zone_label%'                                    THEN 'by_zone'
               WHEN query_text LIKE '%SELECT d.year, d.month%'                           THEN 'timeseries'
           END AS consulta
    FROM sys_query_history
    WHERE query_type = 'SELECT'
      AND status = 'success'
      AND start_time > DATEADD(hour, -6, GETDATE())
)
SELECT consulta,
       COUNT(*)                                          AS ejecuciones,
       SUM(CASE WHEN result_cache_hit THEN 1 ELSE 0 END) AS desde_cache,
       ROUND(AVG(exec_s), 3)                             AS prom_s,
       ROUND(PERCENTILE_CONT(0.5)  WITHIN GROUP (ORDER BY exec_s), 3) AS mediana_s,
       ROUND(PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY exec_s), 3) AS p95_s,
       ROUND(MAX(exec_s), 3)                             AS max_s,
       ROUND(AVG(queue_s), 3)                            AS cola_prom_s,
       CASE WHEN PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY exec_s) < 2 THEN 'SI' ELSE 'NO' END AS cumple
FROM q
WHERE consulta IS NOT NULL
  AND NOT result_cache_hit          -- solo ejecuciones reales, no la caché de resultados
GROUP BY consulta
ORDER BY p95_s DESC;
