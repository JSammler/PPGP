"""Unia Europejska na starcie gry: 27 państw, grupy polityczne i skład PE -> data/processed/model/ue.json"""
import json

import numpy as np
import pandas as pd

import model as m
from build_model import OSIE
from common import OUT, RAW

KODY = {1: "BE", 2: "DK", 3: "DE", 4: "GR", 5: "ES", 6: "FR", 7: "IE", 8: "IT", 10: "NL", 12: "PT", 13: "AT", 14: "FI", 16: "SE", 20: "BG", 21: "CZ", 22: "EE", 23: "HU", 24: "LV", 25: "LT",
        26: "PL", 27: "RO", 28: "SK", 29: "SI", 31: "HR", 37: "MT", 40: "CY"}
# Delegacja kraju gracza podzielona między partie. Grupy: API PE; partie: listy wybrane w 2024 r. i późniejsze przejścia (OSZACOWANE)
PARTIE_PL = {"ko": {"PPE": 21}, "psl": {"PPE": 2}, "pl2050": {"Renew": 1}, "pis": {"ECR": 20}, "lewica": {"S&D": 3}, "konfederacja": {"PfE": 3, "ESN": 2}, "kkp": {"NI": 1}}


def oceny():
    """Pozycje partii CHES na sześciu osiach gry w skali 1-7."""
    c = pd.read_csv(RAW / "ches/CHES_2024_final_v2.csv", keep_default_na=False)      # „NA” to też skrót łotewskiej partii
    c = c[c.country.isin(KODY)].assign(kraj=lambda x: x.country.map(KODY))
    for os_, (_, (zm, biegun, lo, hi)) in OSIE.items():
        x = (pd.to_numeric(c[zm], errors="coerce") - lo) / (hi - lo)
        c[os_] = 1 + 6 * (x if biegun == hi else 1 - x)
    c["waga"] = pd.to_numeric(c.vote, errors="coerce").fillna(0).clip(lower=.5)
    c["waga_pe"] = pd.to_numeric(c.epvote, errors="coerce").fillna(c.waga)
    return c.set_index(["kraj", "party"]).sort_index()


def srednia(t, waga):
    """Średnia ważona osobno na każdej osi, bo ekspertom brakuje części ocen."""
    out = []
    for o in OSIE:
        ok = t[o].notna()
        assert ok.any(), o
        out.append(round(float(np.average(t.loc[ok, o], weights=t.loc[ok, waga])), 3))
    return out


def main():
    c = oceny()
    rzady = pd.read_csv(m.RECZNE / "ue_rzady.csv", comment="#")
    grupy = pd.read_csv(m.RECZNE / "ue_grupy_ches.csv", comment="#").set_index("grupa").partie
    ludnosc = m.wczytaj("makro/eurostat.csv").query("wskaznik == 'ludnosc' and okres == '2026'").set_index("kraj").wartosc
    sklad = m.wczytaj("polityka/pe_sklad.csv")
    # ludność ważąca partie w grupie: wynik partii razy liczba mandatów kraju
    mand = sklad.groupby("kraj").poslowie.sum()
    poz = {}
    for g, lista in grupy.items():
        t = c.loc[[tuple(x.split(":", 1)) for x in lista.split("|")]].copy()
        t["waga_pe"] = t.waga_pe.values * mand.loc[t.index.get_level_values(0)].values
        poz[g] = srednia(t, "waga_pe")
    poz["NI"] = srednia(c.assign(waga_pe=c.waga_pe.values * mand.loc[c.index.get_level_values(0)].values), "waga_pe")
    panstwa = []
    for r in rzady.itertuples():
        p = srednia(c.loc[[(r.kraj, x) for x in r.partie.split("|")]], "waga") if isinstance(r.partie, str) else [round((a + b) / 2, 3) for a, b in zip(poz["PPE"], poz["Renew"])]
        panstwa.append(dict(id=r.kraj, nazwa=r.nazwa, ludnosc=int(ludnosc[r.kraj]), grupa=r.grupa, pozycje=p, wybory=r.wybory, poslowie={x.grupa: int(x.poslowie) for x in sklad[sklad.kraj == r.kraj].itertuples()}, **({"zalozenie": True} if r.zalozenie else {})))
    pl = next(x for x in panstwa if x["id"] == "PL")["poslowie"]
    for g, n in pl.items():
        assert sum(v.get(g, 0) for v in PARTIE_PL.values()) == n, (g, n)
    assert len(panstwa) == 27 and 710 <= sum(sum(x["poslowie"].values()) for x in panstwa) <= 720      # reszta to mandaty chwilowo nieobsadzone
    j = pd.read_csv(OUT / "jednostki/powiaty.csv", dtype=str).set_index("teryt").okreg_pe.to_dict()
    # Głosy z zagranicy i statków należą do okręgu warszawskiego
    okregi = {x["id"]: j.get(x["id"], "4") for x in json.loads((OUT / "model/model.json").read_text())["jednostki"]}
    assert len(set(okregi.values())) == 13
    (OUT / "model/ue.json").write_text(json.dumps(dict(panstwa=panstwa, grupy=poz, delegacja=PARTIE_PL, okregi=okregi), ensure_ascii=False, indent=1) + "\n")
    print(f"ue.json: {len(panstwa)} państw, {len(poz)} grup")
    print(pd.DataFrame(poz, index=list(OSIE)).round(1).to_string())
    print(pd.DataFrame({x['id']: x['pozycje'] for x in panstwa}, index=list(OSIE)).T.round(1).to_string())


if __name__ == "__main__":
    main()
