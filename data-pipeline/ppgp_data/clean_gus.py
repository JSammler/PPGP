"""Pliki GUS -> data/processed/spoleczenstwo (dane dla 380 powiatów) i finanse samorządów wg rodzaju."""
import re
import warnings
import zipfile

import pandas as pd

from common import OUT, RAW, ROOT, zapisz

warnings.filterwarnings("ignore", message=".*xlrd|Cannot parse header")
G = RAW / "gus"
GRUPY = {"18-24": (18, 24), "25-34": (25, 34), "35-44": (35, 44), "45-54": (45, 54), "55-64": (55, 64), "65-74": (65, 74), "75+": (75, 200)}


def liczba(x):
    return 0 if isinstance(x, str) and x.strip() in ("-", "") else x


def kod(x):
    # część arkuszy GUS zapisuje kody miast jako liczby
    return re.fullmatch(r"\d{4}", str(x).strip()) is not None


def ludnosc():
    z = zipfile.ZipFile(G / "ludnosc_2026-06-30.zip")
    wiek = []
    for d in pd.read_excel(z.open("tabela06.xls"), sheet_name=None, header=None, dtype=object).values():
        t = None
        for r in d.itertuples(index=False):
            if kod(r[1]):
                t, suma = str(r[1]).strip(), (r[3], r[4])
                wiek.append((t, "ogolem", *suma))
                continue
            m = re.fullmatch(r"\s*(\d+)(?:\s*-\s*(\d+)|\s*i więcej)?\s*", str(r[0]).split("\n")[0]) if t else None
            if m:
                a = int(m[1])
                b = int(m[2]) if m[2] else (200 if "więcej" in str(r[0]) else a)
                wiek.append((t, (a, b), liczba(r[3]), liczba(r[4])))
    w = pd.DataFrame(wiek, columns=["teryt", "zakres", "m", "k"])
    assert w.teryt.nunique() == 380
    out, wyborcy, piec = [], [], []
    for t, g in w.groupby("teryt"):
        d = {z_: (m, k) for z_, m, k in g[["zakres", "m", "k"]].itertuples(index=False)}
        pieciolatki = {z_: v for z_, v in d.items() if z_ != "ogolem" and (z_[1] - z_[0] == 4 or z_[1] == 200)}
        assert len(pieciolatki) == 18, (t, sorted(pieciolatki))
        piec += [(t, a, sum(v)) for (a, _), v in sorted(pieciolatki.items())]
        for a, b in ((18, 29), (30, 39), (40, 59), (60, 200)):
            s = sum(sum(v) for (x, y), v in pieciolatki.items() if a <= x and y <= b) + (sum(d[18, 18]) + sum(d[19, 19]) if a == 18 else 0)
            wyborcy.append((t, f"{a}-{b}" if b < 200 else f"{a}+", s))
        for i in (0, 1):
            assert sum(v[i] for v in pieciolatki.values()) == d["ogolem"][i], t   # grupy wieku sumują się do ogółu
            for nazwa, (a, b) in {"0-17": (0, 17), **GRUPY}.items():
                s = sum(v[i] for (x, y), v in pieciolatki.items() if a <= x and y <= b)
                if a == 0:
                    s += sum(d[x, x][i] for x in (15, 16, 17))
                elif a == 18:
                    s += sum(d[x, x][i] for x in (18, 19))
                out.append((t, "mk"[i], nazwa, s))
    zapisz(pd.DataFrame(out, columns=["teryt", "plec", "wiek", "osoby"]), OUT / "spoleczenstwo/wiek.csv")
    zapisz(pd.DataFrame(wyborcy, columns=["teryt", "wiek", "osoby"]), OUT / "spoleczenstwo/wiek_wyborcy.csv")
    zapisz(pd.DataFrame(piec, columns=["teryt", "od_lat", "osoby"]), OUT / "spoleczenstwo/wiek_pieciolatki.csv")

    d = pd.read_excel(z.open("Tabela_II.xls"), header=None, dtype=object)
    d = d[d[1].map(kod)]
    ruch = pd.DataFrame({"teryt": d[1].map(lambda x: str(x).strip()), "ludnosc": d[2], "urodzenia": d[4], "zgony": d[5], "saldo_migracji": d[14]}).map(liczba)
    d = pd.read_excel(z.open("tabela05.xls"), header=None, dtype=object)
    d = d[d[1].map(kod)]
    return ruch, pd.DataFrame({"teryt": d[1].map(lambda x: str(x).strip()), "ludnosc_miasta": d[5].map(liczba)})


def powiaty():
    ruch, miasta = ludnosc()
    d = pd.read_excel(G / "powierzchnia_2026.xlsx", sheet_name="Tabl. 2", header=None, dtype=object)
    d = d[d[0].map(kod)]
    pow_ = pd.DataFrame({"teryt": d[0].map(str), "powierzchnia_ha": d[2]})
    d = pd.read_excel(G / "bezrobocie_2026-10.xlsx", sheet_name=1, header=None, dtype=str)
    d = d[d[0].str.fullmatch(r"\d\d", na=False) & d[1].str.fullmatch(r"\d\d", na=False) & (d[1] != "00")]
    bezr = pd.DataFrame({"teryt": d[0] + d[1], "stopa_bezrobocia": d[4].astype(float)})
    place = []
    for ark, n in (("Tabl. 11.A", "placa_srednia"), ("Tabl. 11.B", "placa_mediana")):
        d = pd.read_excel(G / "place_2026-06.xlsx", sheet_name=ark, header=None, dtype=str)
        d = d[d[2].str.fullmatch(r"\d\d", na=False) & d[5].str.fullmatch(r"\d\d", na=False) & (d[5] != "00") & (d[2] != "00")]
        place.append(pd.Series(d[7].astype(float).values, index=d[2] + d[5], name=n))
    place = pd.concat(place, axis=1).rename_axis("teryt").reset_index()
    d = pd.read_excel(G / "wyznania_nsp2021.xlsx", sheet_name="TABL.4", header=None, dtype=str)
    d = d[d[3].map(kod)]
    d["w"] = d[10].replace("-", "0").astype(float)
    naz = d[[5, 6, 7, 8, 9]].bfill(axis=1)[5].str.strip()
    sel = lambda wz: d[naz.str.match(wz)].groupby(3).w.first()
    odp = sel("Udzielający")
    rel = pd.DataFrame({"wyznanie_odsetek_odpowiedzi": odp / sel("Ogółem"), "katolicy": sel("Kościół katolicki") / odp,
                        "bezwyznaniowi": sel("nienależący") / odp}).round(4).rename_axis("teryt").reset_index()
    p = ruch
    for x in (miasta, pow_, bezr, place, rel):
        assert len(x) == 380 and x.teryt.is_unique, (len(x), list(x))
        p = p.merge(x, on="teryt", how="outer", validate="1:1")
    assert len(p) == 380 and p.notna().all().all()
    p["ludnosc_miasta"] = (p.ludnosc_miasta / p.ludnosc).astype(float).round(4)
    zapisz(p.rename(columns={"ludnosc_miasta": "udzial_miast"}).sort_values("teryt"), OUT / "spoleczenstwo/powiaty.csv")


def jst():
    z = zipfile.ZipFile(G / "jst_2025.zip")
    out = []
    for ark, rodzaj in (("2", "gminy"), ("3", "powiaty"), ("4", "miasta_na_prawach_powiatu"), ("5", "wojewodztwa")):
        d = pd.read_excel(z.open("B_I.xls"), sheet_name=ark, header=None, dtype=object)
        lata = {i: int(float(x)) for i, x in d.iloc[2].items() if re.fullmatch(r"20\d\d(\.0)?", str(x).strip())}
        for poz, wz in (("dochody", r"^dochodyog"), ("wydatki", r"^wydatkiog"), ("wydatki_majatkowe", r"^wydatkimaj"), ("wynik", r"^wynikbud"),
                        ("dochody_wlasne", r"^(wtym:)?dochodywłasne"), ("udzial_pit", r"^odosóbfiz"), ("udzial_cit", r"^odosóbpraw")):
            r = d[d[0].map(lambda x: re.match(wz, re.sub(r"\s", "", str(x)).lower()) is not None)]
            assert len(r) == 1, (rodzaj, poz, len(r))
            for i, rok in lata.items():
                if rok >= 2019:
                    out.append((rodzaj, rok, poz, liczba(r.iloc[0][i])))
    zapisz(pd.DataFrame(out, columns=["rodzaj", "rok", "pozycja", "mln_zl"]).round({"mln_zl": 3}), OUT / "makro/samorzady.csv")


def bdl(plik, rok, kolumny, jednostek):
    """Eksport ręczny z BDL. kolumny: nazwa -> dokładny początek nagłówka."""
    d = pd.read_csv(ROOT / "data-pipeline/manual" / plik, sep=";", decimal=",", dtype={"Kod": str}).dropna(axis=1, how="all")
    out = pd.DataFrame({"teryt": d.Kod.str[:4]})
    for n, naglowek in kolumny.items():
        k = [c for c in d if c.startswith(f"{naglowek};{rok};")]
        assert len(k) == 1, (plik, naglowek, k)
        out[n] = d[k[0]]
    kraj, out = out[out.teryt == "0000"].iloc[0], out[out.teryt != "0000"].sort_values("teryt").reset_index(drop=True)
    assert len(out) == jednostek and out.teryt.is_unique and out.notna().all().all(), plik
    return out, kraj


def budzety():
    """Złote na mieszkańca. rodzaj: powiat (starostwo), gminy (razem w powiecie ziemskim), miasto (na prawach powiatu)."""
    pit = "dochody własne - udziały w podatkach stanowiących dochody budżetu państwa podatek dochodowy od osób "
    doch = {"dochody": "ogółem", "dochody_wlasne": "dochody własne", "udzial_pit": pit + "fizycznych", "udzial_cit": pit + "prawnych"}
    podatki = {"podatki_lokalne": "dochody własne - dochody podatkowe ustalone i pobierane na podstawie odrębnych ustaw"}
    wyd = {"wydatki": "ogółem", "wydatki_oswiata": "w Dziale 801- Oświata i wychowanie", "wydatki_kultura": "w Dziale 921 - Kultura i ochrona dziedzictwa narodowego",
           "wydatki_inwestycyjne": "wydatki inwestycyjne"}
    p = bdl("bdl_P2410_dochody_powiatow_2025.csv", 2025, doch, 314)[0].merge(bdl("bdl_P2414_wydatki_powiatow_2025.csv", 2025, wyd, 314)[0], on="teryt", validate="1:1")
    r = "gminy łącznie z miastami na prawach powiatu;"
    g = bdl("bdl_P2627_dochody_gmin_i_miast_2025.csv", 2025, {k: r + v for k, v in {**doch, **podatki}.items()}, 380)[0].merge(
        bdl("bdl_P2644_wydatki_gmin_i_miast_2025.csv", 2025, {k: r + v for k, v in wyd.items()}, 380)[0], on="teryt", validate="1:1")
    p.insert(1, "rodzaj", "powiat")
    g.insert(1, "rodzaj", g.teryt.str[2:].astype(int).map(lambda n: "miasto" if n > 60 else "gminy"))
    zapisz(pd.concat([p, g])[list(g)].sort_values(["teryt", "rodzaj"]), OUT / "spoleczenstwo/budzety.csv")


def mieszkania():
    formy = {"indywidualne": "indywidualne", "spoldzielcze": "spółdzielcze", "na_sprzedaz_lub_wynajem": "przeznaczone na sprzedaż lub wynajem", "komunalne": "komunalne",
             "spoleczne_czynszowe": "społeczne czynszowe", "zakladowe": "zakładowe"}
    d, kraj = bdl("bdl_P3824_mieszkania_2025.csv", 2025, {"mieszkania": "ogółem;mieszkania", "powierzchnia_m2": "ogółem;powierzchnia użytkowa mieszkań", **{k: v + ";mieszkania" for k, v in formy.items()}}, 380)
    assert (d.drop(columns="teryt").sum() == kraj.drop("teryt")).all() and (d[list(formy)].sum(axis=1) == d.mieszkania).all()
    zapisz(d, OUT / "spoleczenstwo/mieszkania.csv")


def wyksztalcenie_powiaty():
    """NSP 2021, osoby 13+."""
    poziomy = {"ogolem": "ogółem", "wyzsze": "wyższe", "sr": "średnie i policealne - ogółem", "so": "średnie i policealne - średnie ogólnokształcące", "sz": "średnie i policealne - średnie zawodowe",
               "zawodowe": "zasadnicze zawodowe/branżowe", "gimnazjalne": "gimnazjalne", "podstawowe": "podstawowe ukończone",
               "bez_podstawowego": "podstawowe nieukończone i bez wykształcenia szkolnego", "nieustalone": "nieustalony"}
    out = []
    for m, n in (("ogolem", "ogółem"), ("miasta", "w miastach"), ("wies", "na wsi")):
        d, kraj = bdl("bdl_P4319_wyksztalcenie_nsp2021.csv", 2021, {k: f"{n};{v}" for k, v in poziomy.items()}, 380)
        assert (d.drop(columns="teryt").sum() == kraj.drop("teryt")).all()
        d["srednie"] = d.so + d.sz
        d["policealne"] = d.sr - d.srednie
        d = d[["teryt", "ogolem", "wyzsze", "policealne", "srednie", "zawodowe", "gimnazjalne", "podstawowe", "bez_podstawowego", "nieustalone"]]
        out.append(d.melt("teryt", var_name="poziom", value_name="osoby").assign(miejsce=m))
    zapisz(pd.concat(out)[["teryt", "miejsce", "poziom", "osoby"]].sort_values(["teryt", "miejsce"], kind="stable"), OUT / "spoleczenstwo/wyksztalcenie_powiaty.csv")


def wyksztalcenie():
    """NSP 2021, osoby 13+, z podziałem na płeć (powiaty mają tylko miasto/wieś)."""
    d = pd.read_excel(G / "nsp2021_aneks.xlsx", sheet_name="Tabl. 16", header=None, dtype=object)
    kol = {1: "ogolem", 2: "wyzsze", 7: "policealne", 8: "srednie", 11: "zawodowe", 12: "gimnazjalne", 13: "podstawowe", 14: "bez_podstawowego", 15: "nieustalone"}
    out, sekcja, czesc = [], None, "ogolem"
    for r in d.iloc[9:].itertuples(index=False):
        n = str(r[0]).replace("\n", " ")
        if "ODSETKACH" in str(r[1]):
            break
        if not isinstance(r[1], (int, float)) or r[1] != r[1]:
            czesc = {"Miasta": "miasta", "Wieś": "wies"}.get(str(r[1]).split()[0], czesc)
            continue
        if not n.startswith(" "):
            sekcja = {"MĘŻCZYŹNI": "m", "KOBIETY": "k"}.get(n.split(" ")[0], "mk")
        else:
            out += [(n.strip().lower(), czesc, sekcja, nazwa, liczba(r[i])) for i, nazwa in kol.items()]
    x = pd.DataFrame(out, columns=["wojewodztwo", "miejsce", "plec", "poziom", "osoby"])
    zapisz(x, OUT / "spoleczenstwo/wyksztalcenie_wojewodztwa.csv")


if __name__ == "__main__":
    powiaty()
    jst()
    budzety()
    mieszkania()
    wyksztalcenie_powiaty()
    wyksztalcenie()
