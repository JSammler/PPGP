"""Samorząd na starcie gry: 16 województw, 314 powiatów i 66 miast -> data/processed/model/samorzad.json"""
import json

import numpy as np
import pandas as pd

import model as m
from common import OUT

GRUPY = ["ko", "pis", "td", "lewica", "konfederacja", "inne"]
# ZAŁOŻENIE: ilu radnych i głosów Trzeciej Drogi przypada na PSL; PKW podaje tylko wspólny komitet
UDZIAL_PSL = .8
# Sejmiki, w których skład na 1.10.2025 różni się od wyniku wyborów (kluby się przegrupowały), oraz koalicje rządzące: en.wikipedia.org/wiki/Voivodeship_sejmik
SKLAD_2025 = {"02": dict(pis=6, ko=15, td=4, lewica=1, inne=10), "20": dict(pis=12, ko=8, td=6, konfederacja=1, inne=3)}
KOALICJE = {
    "02": ["ko", "td", "inne"], "04": ["ko", "td"], "06": ["pis"], "08": ["ko", "td"], "10": ["ko", "td", "lewica"], "12": ["pis"], "14": ["ko", "td"], "16": ["ko", "inne", "td"],
    "18": ["pis"], "20": ["ko", "td", "inne"], "22": ["ko"], "24": ["ko", "td", "lewica"], "26": ["pis"], "28": ["ko", "td"], "30": ["ko", "td", "lewica"], "32": ["ko", "td", "lewica"],
}


def grupa(k, organ, rok):
    x = k[k.wybory == f"{organ}{rok}"].set_index("komitet").partia
    return lambda s: s.map(x).where(lambda y: y.isin(GRUPY), "inne")


def rozdziel(sklad):
    """Trzecia Droga -> PSL i Polska 2050, metodą największej reszty."""
    x = {k: int(v) for k, v in sklad.items() if v}
    td = x.pop("td", 0)
    psl = int(td * UDZIAL_PSL + .5)
    return x | ({"psl": psl} if psl else {}) | ({"pl2050": td - psl} if td - psl else {})


def odchylki(a, b):
    """Logarytm: ile razy lepiej grupa wypadła w a niż w b. Brak list w a -> brak wpisu."""
    a, b = a / a.sum(), b / b.sum()
    return {g: round(float(np.log((a[g] + .01) / (b[g] + .01))), 2) for g in GRUPY if a[g] > 0}


def okregi(r):
    """Wielkość okręgów, ich udział w głosach i odchylenia partii od wyniku całej jednostki."""
    calosc = r.groupby("g").glosy.sum().reindex(GRUPY, fill_value=0)
    return [dict(m=int(o.mandaty.sum()), u=round(o.glosy.sum() / r.glosy.sum(), 4), odch=odchylki(o.groupby("g").glosy.sum().reindex(GRUPY, fill_value=0), calosc)) for _, o in r.groupby("okreg")]


def main():
    P = m.POWIATY.reset_index(drop=True)
    P["woj"] = P.teryt.str[:2]
    nr = {t: i for i, t in enumerate(P.teryt)}
    k, R = m.wczytaj("wybory/komitety.csv"), m.wczytaj("wybory/rady.csv")
    R = R[R.rok == 2024].copy()
    R["g"] = ""
    for organ in R.organ.unique():
        w = R.organ == organ
        R.loc[w, "g"] = grupa(k, organ, 2024)(R[w].komitet)
    G = m.wczytaj("wybory/glosy_powiaty.csv")
    G = G[G.wybory == "sejmik2024"].copy()
    G["g"] = grupa(k, "sejmik", 2024)(G.komitet)
    wojewodzkie = G.pivot_table(index="jednostka", columns="g", values="glosy", aggfunc="sum", fill_value=0).reindex(columns=GRUPY, fill_value=0)
    B = m.wczytaj("spoleczenstwo/budzety.csv")
    lud = m.wczytaj("spoleczenstwo/powiaty.csv").set_index("teryt").ludnosc
    M = m.wczytaj("makro/samorzady.csv")
    kraj = M[(M.rodzaj == "wojewodztwa") & (M.rok == 2025)].set_index("pozycja").mln_zl
    dzialy = M[(M.rodzaj == "wojewodztwa")].pozycja.unique()
    W = m.wczytaj("wybory/prezydenci_miast.csv")
    out = []

    for woj, d in P.groupby("woj"):
        r = R[(R.organ == "sejmik") & (R.jednostka.astype(str).str.zfill(2) == woj)]
        okr = []
        for o, x in r.groupby("okreg"):
            czesci = [(nr[t.teryt], len(str(t.okreg_sejmik).split("|"))) for t in d.itertuples() if str(o) in str(t.okreg_sejmik).split("|")]
            suma = pd.Series(0., GRUPY)
            for i, ile in czesci:
                suma += wojewodzkie.loc[P.teryt[i]] / ile
            # tylko podzielone miasta mają odchylenia wewnątrz jednostki
            okr.append(dict(m=int(x.mandaty.sum()), d=[[i, round(1 / ile, 3)] for i, ile in czesci]) | (dict(odch=odchylki(x.groupby("g").glosy.sum().reindex(GRUPY, fill_value=0), suma)) if any(i > 1 for _, i in czesci) else {}))
        sklad = SKLAD_2025.get(woj) or r.groupby("g").mandaty.sum().to_dict()
        assert sum(sklad.values()) == r.mandaty.sum(), woj
        czesc = lud[d.teryt].sum() / lud.sum()
        zarzad = [y for g in KOALICJE[woj] for y in (["psl", "pl2050"] if g == "td" else [g])]
        x = rozdziel(sklad)
        out.append(dict(id=woj, rodzaj="region", nazwa=d.wojewodztwo.iloc[0], woj=woj, sklad=x, zarzad=[z for z in zarzad if z in x], okregi=okr, udzialy={}, ludnosc=int(lud[d.teryt].sum()),
                        glosy=int(r.glosy.sum()), dochody=round(kraj.dochody * czesc), wydatki=round(kraj.wydatki * czesc), inwestycje=round(kraj.wydatki_majatkowe / kraj.wydatki, 3)))

    for t in P.itertuples():
        miasto = t.typ != "powiat"
        organ = "rada_miasta" if miasto else "rada_powiatu"
        r = R[(R.organ == organ) & (R.jednostka.astype(str).str.zfill(4) == t.teryt)]
        b = B[(B.teryt == t.teryt) & (B.rodzaj == ("miasto" if miasto else "powiat"))].iloc[0]
        ile = lud[t.teryt]
        x = dict(id=t.teryt, rodzaj="miasto" if miasto else "powiat", nazwa=t.nazwa, woj=t.woj, sklad=rozdziel(r.groupby("g").mandaty.sum().to_dict()), okregi=okregi(r),
                 udzialy={g: round(v, 4) for g, v in (r.groupby("g").glosy.sum() / r.glosy.sum()).items() if v}, ludnosc=int(ile), glosy=int(r.glosy.sum()),
                 dochody=round(b.dochody * ile / 1e6), wydatki=round(b.wydatki * ile / 1e6), inwestycje=round(b.wydatki_inwestycyjne / b.wydatki, 3))
        if miasto:
            w = W[W.jednostka == t.teryt]
            p = w[(w.rok == 2024) & w.wybrany].iloc[0]
            dawny = w[(w.rok == 2018) & w.wybrany]
            partia = grupa(k, "prezydent_miasta", 2024)(pd.Series([p.komitet])).iloc[0]
            # ta sama płeć i wiek starszy o 5-6 lat niż u zwycięzcy z 2018 r. = druga kadencja z rzędu
            druga = len(dawny) and dawny.iloc[0].plec == p.plec and p.wiek - dawny.iloc[0].wiek in (5, 6)
            x["szef"] = dict(partia="psl" if partia == "td" else partia, plec="k" if p.plec == "K" else "m", wiek=int(p.wiek) + 3, kadencje=2 if druga else 1)
        out.append(x)
    assert len(out) == 396
    p = OUT / "model/samorzad.json"
    p.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n")
    razem = pd.DataFrame([dict(rodzaj=x["rodzaj"], **x["sklad"]) for x in out]).groupby("rodzaj").sum().astype(int)
    print(p.name, round(p.stat().st_size / 1024), "KB\n", razem, "\ndruga kadencja:", sum(x.get("szef", {}).get("kadencje") == 2 for x in out), "; działy", list(dzialy))
    print({x["szef"]["partia"]: sum(y.get("szef", {}).get("partia") == x["szef"]["partia"] for y in out) for x in out if "szef" in x})


if __name__ == "__main__":
    main()
