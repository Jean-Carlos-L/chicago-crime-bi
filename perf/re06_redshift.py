"""RE-06: mide en Redshift Serverless la duración de las consultas agregadas del dashboard.

Usa el mismo armado de SQL y parámetros que la API (backend/app/core/redshift.py) y toma
la duración que reporta la Data API (`describe_statement.Duration`) para cada ejecución.
Desactiva la caché de resultados de Redshift en la sesión para no medir respuestas cacheadas.

Requiere AWS_PROFILE, AWS_REGION, REDSHIFT_WORKGROUP y REDSHIFT_DATABASE (el .env de la raíz).
Uso: make perf-redshift   (o: uv run python -m perf.re06_redshift --runs 3)
"""
import argparse
import json
import os
import re
import statistics
import time
from pathlib import Path

from backend.app.core import redshift

QUERIES = ["summary", "timeseries", "by_zone", "heatmap", "geo_grid", "rate_per_100k"]
FILTERS = [
    {"date_from": "20210101", "date_to": "20251130"},                       # todo el periodo
    {"date_from": "20240101", "date_to": "20241231", "primary_types": "THEFT,BATTERY"},
    {"date_from": "20230601", "date_to": "20230831", "community_areas": "8,32"},
]
LIMIT_S = 2.0
OUT = Path(__file__).resolve().parent / "results" / "re06_redshift.json"


def measure(name: str, params: dict) -> float:
    sql = redshift._load_sql(name, None)
    merged = {**redshift.DEFAULTS, **params}
    used = set(re.findall(r"(?<!:):([a-z_]+)", sql))
    c = redshift._redshift()
    stmt = c.batch_execute_statement(
        WorkgroupName=os.environ["REDSHIFT_WORKGROUP"], Database=os.environ["REDSHIFT_DATABASE"],
        Sqls=["SET enable_result_cache_for_session TO off",
              _inline(sql, {k: v for k, v in merged.items() if k in used})])
    while True:
        d = c.describe_statement(Id=stmt["Id"])
        if d["Status"] in ("FINISHED", "FAILED", "ABORTED"):
            break
        time.sleep(0.2)
    if d["Status"] != "FINISHED":
        raise RuntimeError(f"{name}: {d['Status']} {d.get('Error')}")
    return d["SubStatements"][1]["Duration"] / 1e9       # nanosegundos → segundos


def _inline(sql: str, params: dict) -> str:
    """batch_execute_statement no acepta parámetros: se insertan como literales.
    Los valores salen de FILTERS (constantes de este script), no de usuarios."""
    for k, v in params.items():
        sql = re.sub(rf"(?<!:):{k}\b", "'" + str(v).replace("'", "''") + "'", sql)
    return sql


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--runs", type=int, default=3)
    args = ap.parse_args()

    rows = []
    for name in QUERIES:
        times = [measure(name, f) for f in FILTERS for _ in range(args.runs)]
        p95 = sorted(times)[max(0, round(0.95 * len(times)) - 1)]
        rows.append({"consulta": name, "n": len(times), "prom_s": round(statistics.mean(times), 3),
                     "mediana_s": round(statistics.median(times), 3), "p95_s": round(p95, 3),
                     "max_s": round(max(times), 3), "cumple": p95 < LIMIT_S})
        print(f"{'OK   ' if p95 < LIMIT_S else 'FALLA'} {name:<15} prom {rows[-1]['prom_s']:.3f} s  "
              f"med {rows[-1]['mediana_s']:.3f} s  p95 {p95:.3f} s")
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(json.dumps(rows, indent=2))
    if not all(r["cumple"] for r in rows):
        raise SystemExit(1)


if __name__ == "__main__":
    main()
