import json

import numpy as np
import pytest

import backtest
import model as m
from common import OUT


def test_prognozy_powtarzalny_i_lepszy_od_rownego_przesuniecia(tmp_path, monkeypatch):
    zapisane = json.loads((OUT / "model/test_prognozy.json").read_text())
    monkeypatch.setattr(backtest, "OUT", tmp_path)
    backtest.main()
    policzone = json.loads((tmp_path / "model/test_prognozy.json").read_text())
    for w in ("pe2024", "sejmik2024"):
        for c in ("znany_wynik_krajowy", "z_sondazy"):
            x = policzone[w][c]
            assert x["model"]["sredni"] == pytest.approx(zapisane[w][c]["model"]["sredni"], abs=.002)
            assert x["model"]["sredni"] < x["rowne_przesuniecie"]["sredni"]
            assert x["model"]["wazony"] < x["rowne_przesuniecie"]["wazony"]


def test_model_nie_korzysta_z_wynikow_2024_przed_ocena(monkeypatch):
    """Podmieniamy głosy z 2024 r. na zera: kalibracja ma dać dokładnie to samo."""
    prawdziwe = m.glosy

    def ocenzurowane(wybory, *a, **k):
        assert "2024" not in wybory, "kalibracja sięgnęła po dane z 2024 r."
        return prawdziwe(wybory, *a, **k)
    monkeypatch.setattr(m, "glosy", ocenzurowane)
    with pytest.raises(AssertionError, match="2024"):
        backtest.main()     # zatrzymuje się dopiero przy ocenie, na pierwszym odczycie wyniku
    k = backtest.kalibracja()
    assert k["blad_2023"] < 1e-6


def test_skladnik_lokalny_odtwarza_wynik_dokladnie():
    r = np.random.default_rng(0)
    cel, S, waga = r.dirichlet([2] * 4, 30), r.normal(size=(12, 4)), r.random((30, 12))
    L = m.skladnik_lokalny(waga, S, cel)
    assert np.abs(m.udzial(np.einsum("dc,dcp->dp", waga, m.softmax(S[None] + L[:, None]))) - cel).max() < 1e-8


def test_komorki_zgodne_z_gus():
    N = m.komorki()
    assert N.shape == (381, 12)
    assert np.allclose(N.sum(1), 1)
    w = m.wczytaj("spoleczenstwo/wiek_wyborcy.csv").pivot(index="teryt", columns="wiek", values="osoby")[m.WIEK]
    assert np.abs(N[:380].reshape(380, 4, 3).sum(2) - m.udzial(w.values)).max() < 1e-9
