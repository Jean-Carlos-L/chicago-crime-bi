"""IN-07, IN-08 e IN-09: API descriptiva con Redshift simulado."""
import pytest

ENDPOINTS = [
    "/analytics/filters", "/analytics/summary", "/analytics/crime-types",
    "/analytics/timeseries", "/analytics/map/zones", "/analytics/map/points",
    "/analytics/heatmap", "/health",
]


@pytest.mark.parametrize("path", ENDPOINTS)
def test_todos_los_endpoints_responden(api, path):
    assert api.get(path).status_code == 200


def test_filters_arma_las_opciones(api):
    body = api.get("/analytics/filters").json()
    assert body["primary_types"] == ["BATTERY", "THEFT"]
    assert body["community_areas"] == [{"id": 8, "name": "NEAR NORTH SIDE"}, {"id": 32, "name": "LOOP"}]
    assert body["date_range"] == {"min": "20210101", "max": "20251130"}


def test_summary_arma_los_kpis(api):
    s = api.get("/analytics/summary").json()
    assert s["total"] == 1000
    assert s["top_crime_type"]["primary_type"] == "THEFT"
    assert s["property_pct"] == 60.0
    assert s["variation"] == {"current": 1000, "previous": 800, "pct": 25.0,
                              "previous_period": [20230101, 20231231]}
    assert s["daily_avg"] == 2.7
    assert s["top_zone"]["zone_rank"] == 1
    assert len(s["hotspots"]) == 5
    # (600 + 400) / 100000 * 100000 * 365 / 365
    assert s["rate_per_100k"]["city_annualized"] == 1000.0
    assert s["arrest"]["overall_pct"] == 15.0
    assert {t["primary_type"] for t in s["arrest"]["by_type"]} == {"THEFT", "ROBBERY"}


def test_summary_sin_anio_previo_no_inventa_variacion(api, fake_redshift):
    fake_redshift.rows["variation"][0]["prev_available"] = False
    assert api.get("/analytics/summary").json()["variation"]["pct"] is None


def test_summary_sin_resultados(api, fake_redshift):
    """HU-33: filtros sin registros devuelven valores vacíos, no un error."""
    fake_redshift.rows.update(by_crime_type=[], by_zone=[], rate_per_100k=[], by_crime_group=[])
    fake_redshift.rows["summary"][0].update(total=0, property_pct=None, daily_avg=0.0)
    r = api.get("/analytics/summary?primary_types=INEXISTENTE")
    assert r.status_code == 200
    s = r.json()
    assert s["total"] == 0
    assert s["top_crime_type"] is None and s["top_zone"] is None
    assert s["hotspots"] == []
    assert s["rate_per_100k"]["city_annualized"] is None


def test_filtros_se_envian_normalizados(api, fake_redshift):
    api.get("/analytics/summary", params={
        "date_from": "20240101", "date_to": "20240630",
        "primary_types": "theft,battery ", "community_areas": "8,32"})
    _, params, _ = next(c for c in fake_redshift.calls if c[0] == "summary")
    assert params == {"date_from": "20240101", "date_to": "20240630",
                      "primary_types": "THEFT,BATTERY", "community_areas": "8,32"}


def test_fechas_fuera_de_rango_se_recortan(api, fake_redshift):
    api.get("/analytics/summary", params={"date_from": "20000101", "date_to": "20990101"})
    _, params, _ = next(c for c in fake_redshift.calls if c[0] == "summary")
    assert (params["date_from"], params["date_to"]) == ("20210101", "20251130")


@pytest.mark.parametrize("query", [
    "date_from=20250101&date_to=20240101",   # inicial posterior a la final
    "date_from=2024-01-01",                  # formato incorrecto
    "community_areas=8;DROP",                # caracteres no permitidos
    "primary_types=THEFT'--",
    "zone=ciudad",                           # zona fuera de la lista
])
def test_parametros_invalidos_devuelven_422(api, query):
    assert api.get(f"/analytics/summary?{query}").status_code == 422


@pytest.mark.parametrize("top,status", [(1, 200), (50, 200), (0, 422), (51, 422)])
def test_limites_de_top(api, top, status):
    assert api.get(f"/analytics/crime-types?top={top}").status_code == status


def test_crime_types_respeta_top(api):
    assert len(api.get("/analytics/crime-types?top=2").json()) == 2


def test_timeseries_mensual_y_anual(api):
    assert len(api.get("/analytics/timeseries").json()) == 3
    assert api.get("/analytics/timeseries?granularity=year").json() == [
        {"year": 2024, "total": 170}, {"year": 2025, "total": 70}]
    assert api.get("/analytics/timeseries?granularity=week").status_code == 422


@pytest.mark.parametrize("zone", ["community_area", "district", "beat"])
def test_map_zones_pasa_el_nivel_geografico(api, fake_redshift, zone):
    api.get(f"/analytics/map/zones?zone={zone}")
    assert ("by_zone", zone) in [(n, z) for n, _, z in fake_redshift.calls]


def test_cache_evita_consultas_repetidas(api, fake_redshift):
    api.get("/analytics/heatmap?primary_types=THEFT")
    api.get("/analytics/heatmap?primary_types=THEFT")
    assert fake_redshift.count("heatmap") == 1
    api.get("/analytics/heatmap?primary_types=BATTERY")
    assert fake_redshift.count("heatmap") == 2


def test_cache_expira(api, fake_redshift, monkeypatch):
    from backend.app.core import cache
    api.get("/analytics/heatmap")
    monkeypatch.setattr(cache, "TTL_SECONDS", -1)
    api.get("/analytics/heatmap")
    assert fake_redshift.count("heatmap") == 2


def test_error_de_redshift_devuelve_502(api, fake_redshift, monkeypatch):
    from backend.app.core import cache

    def falla(*_a, **_k):
        raise RuntimeError("FAILED timeout")
    monkeypatch.setattr(cache, "run", falla)
    cache._store.clear()
    r = api.get("/analytics/heatmap")
    assert r.status_code == 502
    assert "Redshift" in r.json()["detail"]


def test_cors_permite_el_frontend_local(api):
    r = api.get("/analytics/filters", headers={"Origin": "http://localhost:5173"})
    assert r.headers.get("access-control-allow-origin") == "http://localhost:5173"
