"""IN-02 (referencia): tabla de población por área comunitaria (etl/population.py)."""
import pandas as pd
import pytest

from etl import population


@pytest.fixture
def paths(tmp_path, monkeypatch):
    src = tmp_path / "community_population.csv"
    star = tmp_path / "star"
    star.mkdir()
    monkeypatch.setattr(population, "SRC", src)
    monkeypatch.setattr(population, "STAR_DIR", star)
    return src, star


def _csv(src, areas, population_value=35000):
    pd.DataFrame({"community_area": areas, "population": population_value,
                  "source_year": 2020, "name": "x"}).to_csv(src, index=False)


def test_genera_parquet_con_las_77_areas(paths):
    src, star = paths
    _csv(src, range(1, 78))
    population.main()
    out = pd.read_parquet(star / "ref_community_population.parquet")
    assert list(out.columns) == ["community_area", "population", "source_year"]
    assert len(out) == 77
    assert (out.dtypes == "int32").all()


def test_rechaza_areas_faltantes(paths):
    src, _ = paths
    _csv(src, range(1, 77))
    with pytest.raises(AssertionError, match="77"):
        population.main()


def test_rechaza_poblacion_no_positiva(paths):
    src, _ = paths
    _csv(src, range(1, 78), population_value=0)
    with pytest.raises(AssertionError):
        population.main()
