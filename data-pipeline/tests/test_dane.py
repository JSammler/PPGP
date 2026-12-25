import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).parents[1] / "ppgp_data"))
import clean_pkw
import validate
from common import RAW

if (RAW / "obwieszczenia").exists():
    KONTROLE = list(validate.kontrole())
else:   # świeże sklonowanie bez pobranych plików
    KONTROLE = []


@pytest.mark.skipif(not KONTROLE, reason="najpierw fetch.py")
@pytest.mark.parametrize("nazwa,ok,opis", KONTROLE, ids=[k[0] for k in KONTROLE])
def test_kontrola_danych(nazwa, ok, opis):
    assert ok, opis


def test_dhondt_przyklad_i_remis():
    # ilorazy: 100, 60, 50, 33,3, 30 (b), 30 (c)
    assert validate.dhondt({"a": 100, "b": 60, "c": 30}, 5) == {"a": 3, "b": 2, "c": 0}
    # remis ilorazów: pierwszeństwo ma lista z większą liczbą głosów
    assert validate.dhondt({"a": 100, "b": 50}, 2) == {"a": 2, "b": 0}


@pytest.mark.parametrize("prov,naglowki,blad", [
    ({}, {"x.csv": ["a"]}, "brak opisu"),
    ({"x.csv": {"zrodlo": "GUS", "status": "PEWNE"}}, {"x.csv": ["a"]}, "zły status"),
    ({"x.csv": {"status": "ZMIERZONE"}}, {"x.csv": ["a"]}, "brak źródła"),
    ({"x.csv": {"zrodlo": "GUS", "status": "OSZACOWANE"}}, {"x.csv": ["a"]}, "bez opisu metody"),
    ({"x.csv": {"zrodlo": "GUS", "status": "ZMIERZONE", "kolumny": {"b": ["ZAŁOŻENIE", "metoda"]}}}, {"x.csv": ["a"]}, "nie ma kolumny"),
])
def test_walidator_odrzuca_dane_bez_pochodzenia(prov, naglowki, blad):
    assert any(blad in b for b in validate.pochodzenie(prov, naglowki))


def test_walidator_przepuszcza_poprawne():
    assert validate.pochodzenie({"x.csv": {"zrodlo": "GUS", "status": "ZMIERZONE"}}, {"x.csv": ["a"]}) == []


def test_nazwy_komitetow_ujednolicone():
    assert clean_pkw.norm("KW  Prawo i Sprawiedliwość") == clean_pkw.norm("Komitet Wyborczy Prawo i Sprawiedliwość")
