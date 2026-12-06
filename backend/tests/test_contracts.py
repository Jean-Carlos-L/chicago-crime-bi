"""IN-12 e IN-13: contratos de las APIs.

Los modelos de abajo replican las interfaces de `frontend/src/types/api.ts`.
Si una respuesta deja de cumplirlos, el frontend se rompería: la prueba falla.
`extra="forbid"` no se usa a propósito: campos adicionales no rompen el frontend.
"""
from typing import Literal

import pytest
from pydantic import BaseModel, TypeAdapter


class Filters(BaseModel):
    date_from: str
    date_to: str
    primary_types: str
    community_areas: str


class CrimeTypeRow(BaseModel):
    primary_type: str
    total: int
    share_pct: float
    arrests: int
    arrest_rate_pct: float


class GroupRow(BaseModel):
    crime_group: Literal["VIOLENT", "NON_VIOLENT", "OTHER"]
    total: int
    share_pct: float


class ZoneRow(BaseModel):
    zone_id: int | str
    zone_label: str
    total: int
    share_pct: float
    zone_rank: int


class RateRow(BaseModel):
    zone_id: int
    zone_label: str
    population: int
    total: int
    rate_period: float
    rate_annualized: float


class WeaponRow(BaseModel):
    category: str
    total: int
    with_weapon: int
    weapon_pct: float


class Variation(BaseModel):
    current: int
    previous: int
    pct: float | None
    previous_period: tuple[int, int]


class Rate(BaseModel):
    city_annualized: float | None
    by_area: list[RateRow]


class Arrest(BaseModel):
    overall_pct: float | None
    by_type: list[CrimeTypeRow]


class Summary(BaseModel):
    filters: Filters
    total: int
    top_crime_type: CrimeTypeRow | None
    property_pct: float | None
    groups: list[GroupRow]
    variation: Variation
    daily_avg: float | None
    top_zone: ZoneRow | None
    hotspots: list[ZoneRow]
    rate_per_100k: Rate
    arrest: Arrest
    weapons: list[WeaponRow]


class TimeseriesRow(BaseModel):
    year: int
    month: int | None = None
    total: int


class HeatmapRow(BaseModel):
    day_of_week: int
    day_name: str
    hour_of_day: int
    total: int
    avg_per_day: float


class PointRow(BaseModel):
    lat: float
    lon: float
    total: int


class CommunityArea(BaseModel):
    id: int
    name: str


class DateRange(BaseModel):
    min: str
    max: str


class FilterOptions(BaseModel):
    primary_types: list[str]
    community_areas: list[CommunityArea]
    date_range: DateRange


class TrendRow(BaseModel):
    primary_type: str
    next_q: float
    last_q: float
    year_ago_q: float
    variation_pct: float
    variation_lo_pct: float
    variation_hi_pct: float
    vs_year_ago_pct: float
    trend: Literal["UP", "DOWN", "STABLE"]
    clear: bool
    avg_monthly: float


class TrendsResponse(BaseModel):
    last_month: str
    horizon: int
    stable_threshold_pct: float
    table: list[TrendRow]
    excluded: list[str]


class HistoryPoint(BaseModel):
    month: str
    total: float


class ForecastPoint(BaseModel):
    month: str
    forecast: float
    lo: float
    hi: float


class TypeSeries(BaseModel):
    history: list[HistoryPoint]
    forecast: list[ForecastPoint]


class TrendMetrics(BaseModel):
    origins: int
    samples: int
    direction_acc_pct: dict[str, float]
    variation_mae_pp: dict[str, float]
    quarter_wape_pct: dict[str, float]
    interval80_in_sample_coverage_pct: float


DESCRIPTIVE = {
    "/analytics/filters": FilterOptions,
    "/analytics/summary": Summary,
    "/analytics/crime-types": list[CrimeTypeRow],
    "/analytics/timeseries": list[TimeseriesRow],
    "/analytics/timeseries?granularity=year": list[TimeseriesRow],
    "/analytics/map/zones": list[ZoneRow],
    "/analytics/map/zones?zone=district": list[ZoneRow],
    "/analytics/map/points": list[PointRow],
    "/analytics/heatmap": list[HeatmapRow],
}
PREDICTIVE = {
    "/predict/trends": TrendsResponse,
    "/predict/series/THEFT": TypeSeries,
    "/predict/metrics": TrendMetrics,
}


@pytest.mark.parametrize("path,model", DESCRIPTIVE.items(), ids=list(DESCRIPTIVE))
def test_contrato_api_descriptiva(api, path, model):
    r = api.get(path)
    assert r.status_code == 200
    TypeAdapter(model).validate_python(r.json(), strict=False)


@pytest.mark.parametrize("path,model", PREDICTIVE.items(), ids=list(PREDICTIVE))
def test_contrato_api_predictiva(predict_api, path, model):
    r = predict_api.get(path)
    assert r.status_code == 200
    TypeAdapter(model).validate_python(r.json(), strict=False)


def _documented_paths(client):
    return set(client.get("/openapi.json").json()["paths"])


def test_openapi_descriptiva_documenta_todos_los_endpoints(api):
    expected = {p.split("?")[0] for p in DESCRIPTIVE} | {"/health"}
    assert _documented_paths(api) == expected


def test_openapi_predictiva_documenta_todos_los_endpoints(predict_api):
    assert _documented_paths(predict_api) == {
        "/predict/trends", "/predict/series/{primary_type}", "/predict/metrics", "/health"}


def test_openapi_documenta_los_filtros(api):
    spec = api.get("/openapi.json").json()
    params = {p["name"]: p for p in spec["paths"]["/analytics/summary"]["get"]["parameters"]}
    assert set(params) == {"date_from", "date_to", "primary_types", "community_areas", "zone"}
    assert params["date_from"]["schema"]["anyOf"][0]["pattern"] == r"^\d{8}$"
    assert set(params["zone"]["schema"]["enum"]) == {"community_area", "district", "beat"}


def test_errores_de_validacion_cumplen_el_esquema_openapi(api):
    """Las respuestas 422 siguen el esquema HTTPValidationError que publica OpenAPI."""
    body = api.get("/analytics/summary?date_from=mal").json()
    assert isinstance(body["detail"], list)
    assert {"loc", "msg", "type"} <= set(body["detail"][0])
