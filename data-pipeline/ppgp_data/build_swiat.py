"""Dane do modelu społeczeństwa i wyborów do Senatu -> data/processed/model/swiat.json"""
import json

import numpy as np
import pandas as pd

import model as m
from common import OUT, RAW

okr = lambda x, n=3: np.round(np.asarray(x, float), n).tolist()


# partie, które w 2023 r. wspierały kandydatów danego obozu (Rozwój Plus wyszedł z PiS)
OBOZY = dict(prawica=["pis", "rozwoj_plus"], pakt=["ko", "lewica", "razem", "psl", "pl2050"])


def umieralnosc():
    """Roczne prawdopodobieństwo zgonu w pięcioletnich grupach wieku (Eurostat 2024, obie płci)."""
    d = json.loads((RAW / "eurostat_demografia/demo_mlifetable_PL.json").read_text())
    wiek = list(d["dimension"]["age"]["category"]["index"])
    plec = list(d["dimension"]["sex"]["category"]["index"]).index("T")
    lata = d["size"][5]
    q = [d["value"][str((plec * len(wiek) + i) * lata + lata - 1)] for i, a in enumerate(wiek) if a != "Y_GE85"]      # ta grupa powtarza lata 85-95+
    assert len(q) == 96
    # ostatnia grupa (85+): średnia z wagą dożycia, bo sama tablica nie zna liczby osób w każdym wieku
    zyje = np.cumprod(np.r_[1, 1 - np.array(q[85:96])])[:-1]
    return [float(np.mean(q[a:a + 5])) for a in range(0, 85, 5)] + [float(np.average(q[85:96], weights=zyje))]


def senat_miasta():
    """Miasta podzielone między okręgi: udział każdej części w głosach i odchylenia obozów od średniej miasta (Senat 2023)."""
    s = m.wczytaj("wybory/senat.csv")
    s = s[s.rok == 2023]
    podzielone = m.POWIATY[m.POWIATY.okreg_senat.astype(str).str.contains(r"\|")]
    k = m.wczytaj("wybory/komitety.csv")
    out = {}
    for r in podzielone.itertuples():
        g = s[s.jednostka == r.teryt].copy()
        n = g.komitet.str.upper()
        g["oboz"] = np.select([n.str.contains("PRAWO I SPRAW"), n.str.contains("KONFEDERACJA"), n.str.contains("KOALICJA OBYW|LEWICA|TRZECIA DROGA|POLSKA 2050|PSL")], ["prawica", "konfederacja", "pakt"], "inni")
        t = g.pivot_table(index="okreg", columns="oboz", values="glosy", aggfunc="sum").fillna(0)
        u = t.div(t.sum(axis=1), axis=0)
        kraj = t.sum() / t.values.sum()
        czesci = {}
        for o in t.index:
            czesci[str(o)] = dict(udzial=round(float(t.loc[o].sum() / t.values.sum()), 4), **{b: round(float(np.log(u.loc[o, b] / kraj[b])), 3) if b in u and u.loc[o, b] > 0 else 0.0 for b in ("prawica", "pakt")})
        for b in ("prawica", "pakt"):       # obóz bez kandydata w którejś części miasta: porównanie nic nie znaczy
            zle = (t.get(b, pd.Series([0])) == 0).any()
            for c in czesci.values():
                x = 0.0 if zle else c[b]
                c |= {partia: x for partia in OBOZY[b] if x}
                del c[b]
        out[r.teryt] = czesci
    return out


def main():
    p = m.wczytaj("spoleczenstwo/powiaty.csv").set_index("teryt").loc[m.POWIATY.teryt]
    mieszk = m.wczytaj("spoleczenstwo/mieszkania.csv").set_index("teryt").loc[m.POWIATY.teryt]
    w = m.wczytaj("spoleczenstwo/wiek_pieciolatki.csv").pivot(index="teryt", columns="od_lat", values="osoby").loc[m.POWIATY.teryt]
    q = umieralnosc()
    W = w.values.astype(float)
    woj = m.POWIATY.woj.astype(str).str.zfill(2).values
    kody = sorted(set(woj))
    lud = p.ludnosc.values

    def wojew(x, waga=lud):
        return [float(np.average(x[woj == k], weights=waga[woj == k])) for k in kody]

    def norm(x):
        """Odchylenie województwa od średniej krajowej w odchyleniach standardowych."""
        x = np.array(x)
        return (x - x.mean()) / x.std()
    seniorzy = W[:, 13:].sum(1) / W.sum(1)
    nowe = mieszk.mieszkania.values / lud * 1000
    wsk = {
        "bezrobocie": norm(wojew(p.stopa_bezrobocia.values)), "placa": norm(wojew(p.placa_mediana.values)), "nowe_mieszkania": norm(wojew(nowe)),
        "seniorzy": norm(wojew(seniorzy)), "ubytek_ludnosci": -norm(wojew((p.urodzenia - p.zgony + p.saldo_migracji).values / lud)), "wies": norm(wojew(1 - p.udzial_miast.values)),
        "religijnosc": norm(wojew(p.katolicy.values)),
    }
    e = pd.read_csv(OUT / "makro/eurostat.csv")
    ost = lambda n: e[(e.wskaznik == n) & (e.kraj == "PL")].sort_values("okres")
    mies = lambda n: float(ost(n).wartosc.astype(float).diff().tail(24).std())
    out = dict(
        wojewodztwa=[dict(id=k, nazwa=m.POWIATY.wojewodztwo[woj == k].iloc[0]) for k in kody],
        nazwy={r.teryt: r.nazwa for r in m.POWIATY.itertuples()}, wskazniki={k: okr(v, 2) for k, v in wsk.items()},
        # cechy jednostek ze średnią ważoną 1; wyborcy za granicą: miasto, przeciętna religijność
        cechy={k: okr(np.append(v / np.average(v, weights=lud), z), 2) for k, v, z in (("wies", 1 - p.udzial_miast.values, 0), ("miasto", p.udzial_miast.values, 1), ("religijnosc", p.katolicy.values, 1))},
        wiek=W.astype(int).tolist(), umieralnosc=okr(q, 6),
        # saldo migracji i urodzenia obejmują pierwsze półrocze 2026, stąd mnożnik 2
        migracja=okr(2 * p.saldo_migracji.values / lud, 5), urodzenia=okr(2 * p.urodzenia.values / lud, 5),
        makro={n: dict(start=float(ost(z).wartosc.iloc[-1]), miesieczneWahanie=round(mies(z), 3)) for n, z in (("inflacja", "inflacja"), ("bezrobocie", "bezrobocie"))}
        | dict(wzrost=dict(start=float(ost("pkb_wzrost_kw_pl").wartosc.iloc[-1])), dlug=dict(start=float(ost("dlug").wartosc.iloc[-1])), deficyt=dict(start=-float(ost("deficyt").wartosc.iloc[-1]))),
        podzieloneJednostki=senat_miasta(),
        okregJednomandatowy={r.teryt: str(r.okreg_senat) for r in m.POWIATY.itertuples()} | {"zagranica": "44"},
        kluby={r.klub: int(r.poslowie) for r in pd.read_csv(OUT / "polityka/sejm_kluby.csv").itertuples()},
    )
    (OUT / "model/swiat.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n")
    print("swiat.json", round((OUT / "model/swiat.json").stat().st_size / 1024), "KB", out["makro"], out["podzieloneJednostki"], q)


if __name__ == "__main__":
    main()
