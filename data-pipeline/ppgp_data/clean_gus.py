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
    out = []
    for t, g in w.groupby("teryt"):
        d = {z_: (m, k) for z_, m, k in g[["zakres", "m", "k"]].itertuples(index=False)}
        pieciolatki = {z_: v for z_, v in d.items() if z_ != "ogolem" and (z_[1] - z_[0] == 4 or z_[1] == 200)}
        assert len(pieciolatki) == 18, (t, sorted(pieciolatki))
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


def budzety_powiatow():
    """Eksport ręczny z BDL (P2410, P2414), zł na mieszkańca. Tylko 314 powiatów ziemskich, bez budżetów gmin i 66 miast."""
    def czytaj(plik, nazwy):
        d = pd.read_csv(ROOT / "data-pipeline/manual" / plik, sep=";", decimal=",", dtype={"Kod": str}).dropna(axis=1, how="all")
        assert len(d.columns) == 2 + len(nazwy) and all(wz in k and ";2025;" in k for k, wz in zip(d.columns[2:], nazwy.values())), list(d)
        d.columns = ["teryt", "nazwa", *nazwy]
        d["teryt"] = d.teryt.str[:4]
        return d[d.teryt != "0000"].drop(columns="nazwa")
    p = czytaj("bdl_P2410_dochody_powiatow_2025.csv", {"dochody": "ogółem", "dochody_wlasne": "dochody własne", "udzial_pit": "osób fizycznych", "udzial_cit": "osób prawnych"})
    w = czytaj("bdl_P2414_wydatki_powiatow_2025.csv", {"wydatki": "ogółem", "wydatki_oswiata": "801", "wydatki_kultura": "921", "wydatki_inwestycyjne": "inwestycyjne"})
    d = p.merge(w, on="teryt", how="outer", validate="1:1")
    assert len(d) == 314 and d.notna().all().all()
    zapisz(d.sort_values("teryt"), OUT / "spoleczenstwo/budzety_powiatow.csv")


def wyksztalcenie():
    """NSP 2021, osoby 13+. GUS nie publikuje w plikach podziału na powiaty (jest tylko w BDL)."""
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
    budzety_powiatow()
    wyksztalcenie()
