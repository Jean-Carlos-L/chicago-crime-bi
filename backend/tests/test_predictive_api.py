"""IN-10 e IN-11: API predictiva con artefactos del modelo de prueba."""
import pytest


def test_trends(predict_api):
    body = predict_api.get("/predict/trends").json()
    assert body["horizon"] == 3
    assert body["excluded"] == ["PUBLIC INDECENCY"]
    assert body["table"][0]["primary_type"] == "THEFT"
    assert "series" not in body


@pytest.mark.parametrize("tipo", ["THEFT", "theft", "TOTAL"])
def test_series_de_un_tipo(predict_api, tipo):
    r = predict_api.get(f"/predict/series/{tipo}")
    assert r.status_code == 200
    assert set(r.json()) == {"history", "forecast"}


def test_series_tiene_tres_meses_de_pronostico(predict_api):
    s = predict_api.get("/predict/series/THEFT").json()
    assert len(s["forecast"]) == 3
    assert len(s["history"]) == 12
    assert all(p["lo"] <= p["forecast"] <= p["hi"] for p in s["forecast"])


@pytest.mark.parametrize("tipo", ["PUBLIC INDECENCY", "NO-EXISTE"])
def test_tipo_excluido_o_inexistente_devuelve_404(predict_api, tipo):
    assert predict_api.get(f"/predict/series/{tipo}").status_code == 404


def test_metrics(predict_api):
    assert predict_api.get("/predict/metrics").json()["origins"] == 6


def test_sin_artefactos_devuelve_503(predict_api, tmp_path, monkeypatch):
    from backend.app.services import predictions
    monkeypatch.setattr(predictions, "ART", tmp_path / "vacio")
    predictions._load.cache_clear()
    r = predict_api.get("/predict/trends")
    assert r.status_code == 503
    assert "make train" in r.json()["detail"]
