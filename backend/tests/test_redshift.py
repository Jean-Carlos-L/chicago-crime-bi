"""IN-06: capa de acceso a Redshift (backend/app/core/redshift.py) con un cliente falso."""
import pytest

from backend.app.core import redshift


class FakeDataApi:
    """Imita el cliente boto3 'redshift-data'."""

    def __init__(self, status="FINISHED", records=None):
        self.status = status
        self.records = records or []
        self.executed = None
        self.describe_calls = 0

    def execute_statement(self, **kwargs):
        self.executed = kwargs
        return {"Id": "stmt-1"}

    def describe_statement(self, Id):
        self.describe_calls += 1
        status = "STARTED" if self.describe_calls == 1 else self.status
        return {"Status": status, "Error": "boom" if status == "FAILED" else None}

    def get_paginator(self, _name):
        recs = self.records

        class P:
            def paginate(self, Id):
                yield {"ColumnMetadata": [{"name": "primary_type"}, {"name": "total"}],
                       "Records": recs}
        return P()


@pytest.fixture
def data_api(monkeypatch):
    monkeypatch.setenv("REDSHIFT_WORKGROUP", "wg-test")
    monkeypatch.setenv("REDSHIFT_DATABASE", "db-test")
    monkeypatch.setattr(redshift.time, "sleep", lambda _s: None)

    def install(**kw):
        fake = FakeDataApi(**kw)
        monkeypatch.setattr(redshift, "_client", fake)
        return fake
    return install


def test_convierte_registros_en_diccionarios(data_api):
    data_api(records=[
        [{"stringValue": "THEFT"}, {"longValue": 10}],
        [{"stringValue": "BATTERY"}, {"isNull": True}],
    ])
    rows = redshift.run("by_crime_type", {"date_from": "20240101"})
    assert rows == [{"primary_type": "THEFT", "total": 10}, {"primary_type": "BATTERY", "total": None}]


def test_envia_solo_parametros_usados_y_vacios_como_ALL(data_api):
    fake = data_api()
    redshift.run("summary", {"date_from": "20240101", "date_to": "20240131",
                             "primary_types": "", "community_areas": "8"})
    params = {p["name"]: p["value"] for p in fake.executed["Parameters"]}
    assert params == {"date_from": "20240101", "date_to": "20240131",
                      "primary_types": "ALL", "community_areas": "8"}
    assert fake.executed["WorkgroupName"] == "wg-test"
    assert fake.executed["Database"] == "db-test"


def test_consulta_sin_parametros(data_api):
    fake = data_api()
    redshift.run("filters")
    assert "Parameters" not in fake.executed


def test_consulta_fallida_lanza_error(data_api):
    data_api(status="FAILED")
    with pytest.raises(RuntimeError, match="FAILED"):
        redshift.run("summary")


@pytest.mark.parametrize("zone,expr", [
    ("community_area", "community_area_name"),
    ("district", "'DISTRICT ' || CAST(district AS VARCHAR)"),
    ("beat", "beat"),
])
def test_zona_de_lista_blanca(zone, expr):
    sql = redshift._load_sql("by_zone", zone)
    assert expr in sql
    assert "{zone_id}" not in sql and "{base}" not in sql


def test_zona_fuera_de_lista_blanca():
    with pytest.raises(ValueError):
        redshift._load_sql("by_zone", "1=1; DROP TABLE fact_crime")


def test_todas_las_consultas_existen_y_se_arman():
    nombres = ["filters", "summary", "variation", "by_crime_type", "by_crime_group", "by_zone",
               "rate_per_100k", "weapons", "timeseries", "heatmap", "geo_grid"]
    for n in nombres:
        sql = redshift._load_sql(n, None)
        assert "{" not in sql, f"{n}.sql tiene marcadores sin reemplazar"
