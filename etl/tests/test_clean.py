"""IN-01: limpieza de los datos crudos (etl/clean.py)."""
import pandas as pd

from etl.clean import clean


def test_reporte_cuenta_cada_etapa(raw_df):
    _, rep = clean(raw_df)
    assert rep["filas_raw"] == 8
    assert rep["tras_dedup_id"] == 7          # se elimina el id duplicado
    assert rep["tras_corte_mes"] == 6         # se excluye marzo (mes en curso)
    assert rep["tras_excluir_tipos"] == 5     # se excluye NON-CRIMINAL
    assert rep["coords_invalidas_anuladas"] == 1
    assert rep["filas_clean"] == 5
    assert rep["corte_hasta"] == "2024-02-29"


def test_duplicados_conservan_la_version_mas_reciente(clean_df):
    fila = clean_df[clean_df["id"] == "1"]
    assert len(fila) == 1
    assert bool(fila["arrest"].iloc[0]) is True


def test_excluye_mes_incompleto_y_no_criminales(clean_df):
    assert clean_df["date"].max() < pd.Timestamp("2024-03-01")
    assert "NON-CRIMINAL" not in set(clean_df["primary_type"])


def test_coordenadas_fuera_de_chicago_se_anulan_sin_borrar_la_fila(clean_df):
    fila = clean_df[clean_df["id"] == "4"].iloc[0]
    for col in ("latitude", "longitude", "x_coordinate", "y_coordinate"):
        assert pd.isna(fila[col])


def test_tipos_y_normalizacion(clean_df):
    assert clean_df["arrest"].dtype == bool
    assert clean_df["domestic"].dtype == bool
    assert pd.api.types.is_datetime64_any_dtype(clean_df["date"])
    assert set(clean_df["primary_type"]) == {"THEFT", "ROBBERY", "BATTERY", "HOMICIDE"}
    assert clean_df.loc[clean_df["id"] == "1", "block"].iloc[0] == "001XX N STATE ST"
    assert (clean_df["beat"].str.len() == 4).all()          # '111' -> '0111'


def test_nulos(clean_df):
    assert clean_df["location_description"].notna().all()
    assert clean_df.loc[clean_df["id"] == "3", "location_description"].iloc[0] == "UNKNOWN"
    assert pd.isna(clean_df.loc[clean_df["id"] == "5", "community_area"].iloc[0])
    assert "year" not in clean_df.columns
    assert clean_df["id"].is_unique


def test_no_modifica_el_dataframe_original(raw_df):
    copia = raw_df.copy()
    clean(raw_df)
    pd.testing.assert_frame_equal(raw_df, copia)
