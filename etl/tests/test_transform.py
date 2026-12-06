"""IN-02: construcción del modelo estrella (etl/transform.py)."""
import pandas as pd
import pytest

from etl.transform import build_dim_date, build_dim_time, make_dim, transform


@pytest.fixture
def star(clean_df):
    return transform(clean_df)


def test_genera_todas_las_tablas(star):
    assert set(star) == {"dim_date", "dim_time", "dim_location", "dim_crime_type",
                         "dim_location_description", "fact_crime"}


def test_hechos_conservan_todas_las_filas(star, clean_df):
    fact = star["fact_crime"]
    assert len(fact) == len(clean_df)
    assert fact["crime_id"].is_unique


@pytest.mark.parametrize("fk,dim", [
    ("date_key", "dim_date"), ("time_key", "dim_time"),
    ("location_key", "dim_location"), ("crime_type_key", "dim_crime_type"),
    ("loc_desc_key", "dim_location_description"),
])
def test_sin_llaves_foraneas_huerfanas(star, fk, dim):
    assert star["fact_crime"][fk].isin(star[dim][fk]).all()


def test_llaves_sustitutas_secuenciales_y_unicas():
    df = pd.DataFrame({"a": ["x", "y", "x"], "b": [1, 2, 1]})
    dim = make_dim(df, ["a", "b"], "k")
    assert list(dim["k"]) == [1, 2]
    assert dim["k"].is_unique


def test_geografia_nula_se_mapea_a_unknown(star):
    loc = star["dim_location"]
    fila = loc[loc["community_area"] == -1].iloc[0]
    assert fila["community_area_name"] == "UNKNOWN"
    assert loc.loc[loc["community_area"] == 32, "community_area_name"].iloc[0] == "LOOP"


def test_atributos_de_tipo_de_delito(star):
    ct = star["dim_crime_type"].set_index("primary_type")
    assert ct.loc["THEFT", "is_property"]
    assert ct.loc["ROBBERY", "crime_group"] == "VIOLENT"
    assert ct.loc["THEFT", "crime_group"] == "NON_VIOLENT"
    assert ct.loc["HOMICIDE", "crime_group"] == "VIOLENT"
    assert ct.loc["ROBBERY", "weapon_involved"]          # ARMED - HANDGUN
    assert not ct.loc["BATTERY", "weapon_involved"]


def test_dim_date_cubre_el_rango_y_marca_festivos():
    d = build_dim_date(pd.Timestamp("2024-01-01"), pd.Timestamp("2024-12-31"))
    assert len(d) == 366
    assert d["date_key"].is_unique
    primero = d.iloc[0]
    assert primero["date_key"] == 20240101
    assert primero["is_holiday"]                  # Año Nuevo
    assert primero["day_of_week"] == 1            # lunes
    assert d.loc[d["date_key"] == 20240106, "is_weekend"].iloc[0]


def test_dim_time_tiene_24_horas_y_franjas():
    t = build_dim_time()
    assert list(t["hour"]) == list(range(24))
    franjas = dict(zip(t["hour"], t["part_of_day"]))
    assert franjas[3] == "MADRUGADA"
    assert franjas[9] == "MANANA"
    assert franjas[15] == "TARDE"
    assert franjas[22] == "NOCHE"


def test_time_key_es_la_hora_del_delito(star):
    fact = star["fact_crime"]
    assert (fact["time_key"] == fact["occurred_at"].dt.hour).all()
