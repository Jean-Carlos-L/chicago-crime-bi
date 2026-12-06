"""IN-03: validación del modelo estrella local (etl/validate.py) y datos de referencia."""
import pytest

import etl.validate as validate_mod
from etl.reference import (
    COMMUNITY_AREAS,
    CRIME_GROUP,
    NON_VIOLENT,
    PROPERTY_TYPES,
    VIOLENT,
)
from etl.transform import transform


@pytest.fixture
def star_on_disk(tmp_path, clean_df, monkeypatch):
    """Escribe el clean y el modelo estrella en una carpeta temporal."""
    clean_file = tmp_path / "crimes_clean.parquet"
    clean_df.to_parquet(clean_file, index=False)
    star_dir = tmp_path / "star"
    star_dir.mkdir()
    tables = transform(clean_df)
    for name, t in tables.items():
        t.to_parquet(star_dir / f"{name}.parquet", index=False)
    monkeypatch.setattr(validate_mod, "CLEAN_FILE", clean_file)
    monkeypatch.setattr(validate_mod, "STAR_DIR", star_dir)
    return star_dir, tables


def test_validacion_aprueba_un_modelo_correcto(star_on_disk, capsys):
    validate_mod.validate()
    salida = capsys.readouterr().out
    assert "FALLA" not in salida


def test_validacion_detecta_llaves_huerfanas(star_on_disk):
    star_dir, tables = star_on_disk
    fact = tables["fact_crime"].copy()
    fact.loc[0, "location_key"] = 9999
    fact.to_parquet(star_dir / "fact_crime.parquet", index=False)
    with pytest.raises(AssertionError, match="validaciones fallidas"):
        validate_mod.validate()


def test_validacion_detecta_filas_perdidas(star_on_disk):
    star_dir, tables = star_on_disk
    tables["fact_crime"].iloc[1:].to_parquet(star_dir / "fact_crime.parquet", index=False)
    with pytest.raises(AssertionError):
        validate_mod.validate()


def test_referencias_consistentes():
    assert len(COMMUNITY_AREAS) == 77
    assert set(COMMUNITY_AREAS) == set(range(1, 78))
    assert not VIOLENT & NON_VIOLENT
    assert set(CRIME_GROUP) == VIOLENT | NON_VIOLENT
    assert {"THEFT", "BURGLARY"} <= PROPERTY_TYPES
