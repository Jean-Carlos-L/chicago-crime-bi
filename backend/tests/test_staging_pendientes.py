"""Pruebas de integración contra AWS (Staging) – PENDIENTES.

Casos IN-04, IN-05, IN-06, IN-07 e IN-16 del plan de integración (pruebas.md).
Necesitan la infraestructura desplegada y credenciales, por eso están comentadas.

Para activarlas:
  1. Desplegar Staging (`make deploy-all`) y cargar los datos (`make etl-load`).
  2. Completar el .env (AWS_PROFILE, S3_BUCKET, REDSHIFT_WORKGROUP, REDSHIFT_DATABASE)
     y exportar STAGING_API_URL con la salida de `make api-url`.
  3. Descomentar este archivo y ejecutar `uv run pytest -m staging`.

Las versiones con Redshift simulado de IN-06 e IN-07 ya corren en
test_redshift.py y test_descriptive_api.py.
"""

# import os
#
# import boto3
# import httpx
# import pandas as pd
# import pytest
#
# from backend.app.core import redshift
# from etl.config import AWS_PROFILE, AWS_REGION, S3_BUCKET, S3_PREFIX, SQL_DIR, UPLOAD_DIR
#
# pytestmark = pytest.mark.staging
#
# API = os.getenv("STAGING_API_URL", "").rstrip("/")
# TABLES = ["dim_date", "dim_time", "dim_location", "dim_crime_type",
#           "dim_location_description", "fact_crime", "ref_community_population"]
#
#
# @pytest.fixture(scope="module")
# def s3():
#     return boto3.Session(profile_name=AWS_PROFILE, region_name=AWS_REGION).client("s3")
#
#
# @pytest.fixture(scope="module")
# def http():
#     if not API:
#         pytest.skip("Falta STAGING_API_URL")
#     with httpx.Client(base_url=API, timeout=30) as c:
#         yield c
#
#
# # ---------------------------------------------------------------- IN-04
# @pytest.mark.parametrize("table", TABLES)
# def test_in04_parquet_en_s3_con_las_mismas_filas(s3, table):
#     """ETL -> S3: cada tabla existe en el bucket y tiene las filas del archivo local."""
#     key = f"{S3_PREFIX}/{table}.parquet"
#     s3.head_object(Bucket=S3_BUCKET, Key=key)
#     remoto = pd.read_parquet(f"s3://{S3_BUCKET}/{key}")
#     local = pd.read_parquet(UPLOAD_DIR / f"{table}.parquet")
#     assert len(remoto) == len(local)
#
#
# # ---------------------------------------------------------------- IN-05
# @pytest.mark.parametrize("table", TABLES)
# def test_in05_conteos_redshift_iguales_a_s3(table):
#     """S3 -> Redshift: mismo número de filas tras el COPY."""
#     filas = redshift._run_raw(f"SELECT COUNT(*) AS n FROM {table}")[0]["n"]
#     local = len(pd.read_parquet(UPLOAD_DIR / f"{table}.parquet"))
#     assert filas == local
#
#
# def test_in05_integridad_del_modelo():
#     """sql/validation/integrity.sql debe devolver 0 en todos los chequeos."""
#     sql = (SQL_DIR / "validation" / "integrity.sql").read_text()
#     malos = {r["check_name"]: r["bad_rows"] for r in redshift._run_raw(sql)}
#     assert all(v == 0 for v in malos.values()), malos
#
#
# # ---------------------------------------------------------------- IN-06
# def test_in06_conexion_y_rango_de_fechas(http):
#     """Redshift -> API: la API real consulta Redshift y devuelve un rango válido."""
#     r = http.get("/analytics/filters")
#     assert r.status_code == 200
#     rango = r.json()["date_range"]
#     assert rango["min"] <= rango["max"]
#     assert len(r.json()["community_areas"]) == 77
#
#
# # ---------------------------------------------------------------- IN-07
# FILTROS = {"date_from": "20240101", "date_to": "20240131", "primary_types": "THEFT"}
#
#
# def test_in07_summary_igual_al_sql(http):
#     """El total de /summary coincide con un COUNT directo en Redshift."""
#     api_total = http.get("/analytics/summary", params=FILTROS).json()["total"]
#     sql_total = redshift.run("summary", FILTROS)[0]["total"]
#     assert api_total == sql_total
#
#
# @pytest.mark.parametrize("path,query", [
#     ("/analytics/crime-types", "by_crime_type"),
#     ("/analytics/map/zones", "by_zone"),
#     ("/analytics/heatmap", "heatmap"),
#     ("/analytics/timeseries", "timeseries"),
# ])
# def test_in07_endpoints_iguales_al_sql(http, path, query):
#     api_rows = http.get(path, params=FILTROS).json()
#     sql_rows = redshift.run(query, FILTROS)
#     if path.endswith("crime-types"):
#         sql_rows = sql_rows[:10]
#     assert api_rows == sql_rows
#
#
# # ---------------------------------------------------------------- IN-16
# @pytest.mark.parametrize("path", [
#     "/analytics/filters", "/analytics/summary",
#     "/predict/trends", "/predict/metrics", "/predict/series/THEFT",
# ])
# def test_in16_api_gateway_enruta_a_cada_lambda(http, path):
#     assert http.get(path).status_code == 200
#
#
# def test_in16_rutas_no_definidas(http):
#     assert http.get("/otra/ruta").status_code == 404
#
#
# NOTA IN-05: `redshift._run_raw` no existe todavía. Para usar SQL libre hay que
# agregar en backend/app/core/redshift.py una función que ejecute un SQL sin
# leerlo de sql/queries/, o guardar estas consultas como archivos .sql.
