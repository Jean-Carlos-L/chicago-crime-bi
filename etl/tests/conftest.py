"""Datos de muestra para las pruebas del pipeline ETL.

La muestra imita el formato que devuelve la API de Socrata (todo como texto)
e incluye a propósito los casos que el pipeline debe corregir:
un id duplicado, un registro del mes en curso, un tipo NON-CRIMINAL,
coordenadas fuera de Chicago y valores geográficos nulos.
"""
import pandas as pd
import pytest


def _row(**kw):
    base = {
        "id": "1", "case_number": "JA000001", "date": "2024-01-15T10:30:00",
        "block": " 001XX n state st ", "iucr": "0820", "primary_type": "theft ",
        "description": "$500 AND UNDER", "location_description": "STREET",
        "arrest": "false", "domestic": "false", "beat": "111", "district": "1",
        "ward": "42", "community_area": "32", "fbi_code": "06",
        "x_coordinate": "1176000", "y_coordinate": "1900000", "year": "2024",
        "updated_on": "2024-01-20T00:00:00", "latitude": "41.88", "longitude": "-87.63",
    }
    base.update(kw)
    return base


@pytest.fixture
def raw_df() -> pd.DataFrame:
    rows = [
        _row(),
        # Duplicado del id 1 con actualización más reciente: debe conservarse este
        _row(arrest="true", updated_on="2024-02-01T00:00:00"),
        _row(id="2", case_number="JA000002", date="2024-01-20T23:10:00",
             iucr="031A", primary_type="ROBBERY", description="ARMED - HANDGUN",
             arrest="true", community_area="8", beat="1834", district="18"),
        _row(id="3", case_number="JA000003", date="2024-02-03T02:00:00",
             iucr="0486", primary_type="BATTERY", description="DOMESTIC BATTERY SIMPLE",
             domestic="true", location_description=None),
        # Coordenadas fuera de Chicago: la fila se conserva, las coordenadas se anulan
        _row(id="4", case_number="JA000004", date="2024-02-10T14:00:00",
             latitude="40.0", longitude="-80.0"),
        # Sin área comunitaria, distrito ni ward
        _row(id="5", case_number="JA000005", date="2024-02-12T08:00:00",
             community_area=None, district=None, ward=None, primary_type="HOMICIDE",
             iucr="0110", description="FIRST DEGREE MURDER", fbi_code="01A"),
        # Tipo que no es crimen: se excluye
        _row(id="6", case_number="JA000006", date="2024-02-14T09:00:00",
             primary_type="NON-CRIMINAL", iucr="5114", description="FOID - REVOCATION"),
        # Mes en curso (incompleto): se excluye
        _row(id="7", case_number="JA000007", date="2024-03-02T12:00:00"),
    ]
    return pd.DataFrame(rows)


@pytest.fixture
def clean_df(raw_df):
    from etl.clean import clean
    df, _ = clean(raw_df)
    return df
