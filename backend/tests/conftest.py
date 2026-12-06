"""Dobles de prueba para el backend.

- Redshift: se reemplaza `run` (lo que usa la caché) por un falso que devuelve
  filas fijas por consulta y registra cada llamada. Así se prueban las APIs sin AWS.
- Modelo predictivo: se escriben artefactos JSON falsos en una carpeta temporal.
"""
import json

import pytest
from fastapi.testclient import TestClient

from backend.app.core import cache

FAKE_ROWS = {
    "filters": [
        {"kind": "primary_type", "value": "THEFT", "label": "THEFT"},
        {"kind": "primary_type", "value": "BATTERY", "label": "BATTERY"},
        {"kind": "community_area", "value": "32", "label": "LOOP"},
        {"kind": "community_area", "value": "8", "label": "NEAR NORTH SIDE"},
        {"kind": "date_range", "value": "20210101", "label": "20251130"},
    ],
    "summary": [{"total": 1000, "property_total": 600, "property_pct": 60.0, "arrests": 150,
                 "arrest_rate_pct": 15.0, "n_days": 365, "daily_avg": 2.7}],
    "variation": [{"current_total": 1000, "previous_total": 800, "variation_pct": 25.0,
                   "prev_from": 20230101, "prev_to": 20231231, "prev_available": True}],
    "by_crime_type": [
        {"primary_type": "THEFT", "total": 500, "share_pct": 50.0, "arrests": 50, "arrest_rate_pct": 10.0},
        {"primary_type": "BATTERY", "total": 300, "share_pct": 30.0, "arrests": 60, "arrest_rate_pct": 20.0},
        {"primary_type": "ROBBERY", "total": 200, "share_pct": 20.0, "arrests": 40, "arrest_rate_pct": 20.0},
    ],
    "by_crime_group": [
        {"crime_group": "VIOLENT", "total": 500, "share_pct": 50.0},
        {"crime_group": "NON_VIOLENT", "total": 500, "share_pct": 50.0},
    ],
    "by_zone": [
        {"zone_id": i, "zone_label": f"ZONA {i}", "total": 100 - i, "share_pct": 10.0, "zone_rank": i}
        for i in range(1, 8)
    ],
    "rate_per_100k": [
        {"zone_id": 32, "zone_label": "LOOP", "population": 40000, "total": 600,
         "rate_period": 1500.0, "rate_annualized": 1500.0},
        {"zone_id": 8, "zone_label": "NEAR NORTH SIDE", "population": 60000, "total": 400,
         "rate_period": 666.7, "rate_annualized": 666.7},
    ],
    "weapons": [{"category": "TOTAL", "total": 500, "with_weapon": 100, "weapon_pct": 20.0}],
    "timeseries": [
        {"year": 2024, "month": 11, "total": 80},
        {"year": 2024, "month": 12, "total": 90},
        {"year": 2025, "month": 1, "total": 70},
    ],
    "heatmap": [{"day_of_week": 1, "day_name": "Monday", "hour_of_day": 0, "total": 10, "avg_per_day": 0.2}],
    "geo_grid": [{"lat": 41.88, "lon": -87.63, "total": 5}],
}


class FakeRedshift:
    def __init__(self):
        self.calls: list[tuple[str, dict | None, str | None]] = []
        self.rows = {k: [dict(r) for r in v] for k, v in FAKE_ROWS.items()}

    def __call__(self, name, params=None, zone=None):
        self.calls.append((name, params, zone))
        return self.rows[name]

    def count(self, name):
        return sum(1 for n, *_ in self.calls if n == name)


@pytest.fixture
def fake_redshift(monkeypatch):
    fake = FakeRedshift()
    monkeypatch.setattr(cache, "run", fake)
    cache._store.clear()
    yield fake
    cache._store.clear()


@pytest.fixture
def api(fake_redshift):
    from backend.app.descriptive_main import app
    return TestClient(app)


FORECAST = {
    "last_month": "2025-11",
    "horizon": 3,
    "stable_threshold_pct": 2.0,
    "table": [{
        "primary_type": "THEFT", "next_q": 3000.0, "last_q": 2900.0, "year_ago_q": 3100.0,
        "variation_pct": 3.4, "variation_lo_pct": -1.0, "variation_hi_pct": 7.9,
        "vs_year_ago_pct": -3.2, "trend": "UP", "clear": False, "avg_monthly": 980.0,
    }],
    "series": {
        "THEFT": {
            "history": [{"month": f"2025-{m:02d}", "total": 1000.0} for m in range(1, 13) if m <= 11]
            + [{"month": "2024-12", "total": 950.0}],
            "forecast": [{"month": f"2026-{m:02d}", "forecast": 1000.0, "lo": 900.0, "hi": 1100.0}
                         for m in (1, 2, 3)],
        },
        "TOTAL": {
            "history": [{"month": "2025-11", "total": 20000.0}],
            "forecast": [{"month": "2026-01", "forecast": 19000.0, "lo": 18000.0, "hi": 20000.0}],
        },
    },
    "excluded": ["PUBLIC INDECENCY"],
}
METRICS = {
    "origins": 6, "samples": 120,
    "direction_acc_pct": {"model": 70.0}, "variation_mae_pp": {"model": 5.0},
    "quarter_wape_pct": {"model": 8.0}, "interval80_in_sample_coverage_pct": 81.0,
}


@pytest.fixture
def predict_api(tmp_path, monkeypatch):
    from backend.app.services import predictions
    (tmp_path / "forecast_types.json").write_text(json.dumps(FORECAST))
    (tmp_path / "metrics_types.json").write_text(json.dumps(METRICS))
    monkeypatch.setattr(predictions, "ART", tmp_path)
    predictions._load.cache_clear()
    from backend.app.predictive_main import app
    yield TestClient(app)
    predictions._load.cache_clear()
