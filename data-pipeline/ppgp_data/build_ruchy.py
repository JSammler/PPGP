"""Jak naprawdę rosną i upadają partie.

1. Polskie sondaże 1997-2026 (Wikipedia, CC BY-SA) -> polityka/sondaze_miesieczne.csv: mediana miesięczna z co najmniej dwóch badań.
2. Wybory w 31 krajach Europy od 1990 r. (ParlGov, CC0) -> polityka/upadki_partii.json: zmiany między wyborami i to, co zostaje po upadku.
3. Zakorzenienie dzisiejszych partii -> polityka/zakorzenienie.csv: średnia z wyborów od 2001 r., połowa wagi po 8 latach.
"""
import io
import json
import re

import numpy as np
import pandas as pd

from common import OUT, RAW, zapisz

MIESIACE = {m: i + 1 for i, m in enumerate("jan feb mar apr may jun jul aug sep oct nov dec".split())}
KOLUMNY = [(r"^AWS", "aws"), (r"^UW$|^PD$", "uw"), (r"^UP$", "up"), (r"^SDPL", "sdpl"), (r"^SLD$|^Democratic Lef|^United Left|^The Left|^Lewica$", "lewica"),
           (r"^PSL$|^Polish People|^Polish Coaliti", "psl"), (r"^ROP", "rop"), (r"^SRP", "samoobrona"), (r"^LPR", "lpr"), (r"^PO$|^KO$|^Civic Platform|^Civic Coalitio", "ko"),
           (r"^PiS$|^Law and Justic|^United Right", "pis"), (r"^RP$|^TR$", "ruch_palikota"), (r"^PJN", "pjn"), (r"^SP$", "solidarna_polska"), (r"^PR[ZJ]", "polska_razem"),
           (r"^Kukiz|^K'15", "kukiz"), (r"^\.N", "nowoczesna"), (r"^KNP$|^KORWiN$|^Confederation|^Konfederacja$", "konfederacja"), (r"^Razem$", "razem"), (r"^Spring", "wiosna"),
           (r"^Third Way|^TD$", "trzecia_droga"), (r"^Poland 2050|^Polska 2050", "pl2050"), (r"^KKP$", "kkp"), (r"^R\+$", "rozwoj_plus"), (r"^AGROunia", "agrounia"),
           (r"^There is One|^PJJ", "pjj"), (r"^Agreement", "porozumienie"), (r"^BS$|^Nonpartisan", "bs")]
# Strona -> (tabele z sondażami partii, rok najnowszego badania)
STRONY = {"2001": (range(1, 6), 2001), "2005": (range(1, 6), 2005), "2007": (range(1, 4), 2007), "2011": (range(1, 6), 2011), "2015": (range(1, 6), 2015),
          "2019": (range(2, 8), 2019), "2023": (range(1, 7), 2023), "next": (range(3, 7), 2026)}
# Partie, które bywają wpisane razem z większą: ta sama liczba w sąsiedniej kolumnie to wynik wspólnej listy
MALE = {"up", "nowoczesna", "uw", "sdpl", "razem", "wiosna", "kukiz", "pl2050", "psl", "trzecia_droga", "agrounia", "porozumienie", "lewica"}
KRAJE = "AUT BEL BGR HRV CYP CZE DNK EST FIN FRA DEU GRC HUN ISL IRL ITA LVA LTU LUX MLT NLD NOR POL PRT ROU SVK SVN ESP SWE CHE GBR".split()
SRODKOWA = set("BGR HRV CZE EST HUN LVA LTU POL ROU SVK SVN".split())
KOSZE = [(0.7, 5, "<5"), (5, 10, "5-10"), (10, 20, "10-20"), (20, 101, "20+")]


def data(txt):
    t = re.sub(r"\[.*?\]", "", str(txt))
    lata = re.findall(r"(?:19|20)\d\d", t)
    bez = re.sub(r"(?:19|20)\d\d", "", t)
    m = [MIESIACE[x[:3].lower()] for x in re.findall(r"[A-Za-z]{3,}", bez) if x[:3].lower() in MIESIACE]
    if not m:
        return None
    dni = [int(x) for x in re.findall(r"\d{1,2}", bez) if 1 <= int(x) <= 31]
    return int(lata[-1]) if lata else None, m[-1], min(dni[-1], 28) if dni else 15


def liczba(v):
    v = re.sub(r"\[.*?\]", "", str(v)).replace(",", ".").replace("%", "").replace("<", "").strip()
    return float(v) if re.fullmatch(r"\d+(\.\d+)?", v) else np.nan


def sondaze():
    out = []
    for strona, (tabele, rok) in STRONY.items():
        T = pd.read_html(io.StringIO((RAW / f"sondaze_historia/{strona}.html").read_text()))
        poprz = 12
        for i in tabele:
            kol = [str(c[0]) if isinstance(c, tuple) else str(c) for c in T[i].columns]
            kd = next(j for j, k in enumerate(kol) if re.search("[Dd]ate|Peri", k))
            kf = next(j for j, k in enumerate(kol) if "irm" in k)
            mapa = [(j, n) for j, k in enumerate(kol) for n in [next((n for r, n in KOLUMNY if re.search(r, k.strip())), None)] if n]
            for w in T[i].itertuples(index=False):
                d = data(w[kd])
                firma = re.sub(r"\[.*?\]", "", str(w[kf])).strip()
                if not d:
                    continue
                r, m, dzien = d
                if r is None:   # tabele idą od najnowszych: skok miesiąca w górę to poprzedni rok
                    rok -= m > poprz + 3
                    r = rok
                rok, poprz = r, m
                if re.search("lection|exit|late poll|results", firma, re.I) or re.search("election", str(w[kd]), re.I):
                    continue
                x, pop = {}, None
                for j, n in mapa:
                    v = liczba(w[j])
                    if np.isnan(v):
                        pop = None
                        continue
                    if pop and v == pop[1] and pop[0] != n and n in MALE and v >= 3:
                        continue
                    x.setdefault(n, v)
                    pop = (n, v)
                if len(x) >= 4 and 55 <= sum(x.values()) <= 104:   # reszta to niezdecydowani
                    out += [(firma, f"{r}-{m:02d}-{dzien:02d}", n, 100 * v / sum(x.values())) for n, v in x.items()]
    s = pd.DataFrame(out, columns=["pracownia", "data", "partia", "udzial"]).drop_duplicates(["pracownia", "data", "partia"])
    s["miesiac"] = s.data.str[:7]
    q = s.groupby(["miesiac", "partia"]).udzial.agg(["median", "size"]).reset_index()
    q = q[q["size"] >= 2].rename(columns={"median": "udzial", "size": "badan"})
    q["udzial"] = q.udzial.round(2)
    print("badań:", s.groupby(["pracownia", "data"]).ngroups)
    zapisz(q, OUT / "polityka/sondaze_miesieczne.csv")


def niezdecydowani():
    """Tylko tabele, które podają niezdecydowanych w osobnej kolumnie."""
    out = {}
    for strona, tabele in {"2007": (1, 2, 3), "2023": (1,), "next": (3, 4, 5, 6)}.items():
        T = pd.read_html(io.StringIO((RAW / f"sondaze_historia/{strona}.html").read_text()))
        x = []
        for i in tabele:
            k = next(j for j, c in enumerate(T[i].columns) if re.search("Undecided|Don't know", str(c)))
            x += [v for v in map(liczba, T[i].iloc[:, k]) if 0 < v < 40]
        out[{"2007": "2005-2007", "2023": "2023", "next": "2023-2026"}[strona]] = {"badan": len(x), **{f"q{q:02d}": round(float(np.percentile(x, q)), 1) for q in (5, 25, 50, 75, 95)}}
    return out


def opis(x):
    r = x.r.dropna()
    return {"n": len(r), "odchylenie_log": round(float(np.log(r).std()), 2), "stracila_ponad_polowe": round(float((r < .5).mean()), 3),
            **{f"q{int(100 * q):02d}": round(float(r.quantile(q)), 2) for q in (.05, .25, .5, .75, .95)}}


def parlgov():
    e = pd.read_csv(RAW / "parlgov/elections.csv", parse_dates=["election_date"])
    e = e[(e.election_type == "parliament") & (e.election_date >= "1945") & e.country_name_short.isin(KRAJE)]
    e = e[~e.party_name_short.isin(["none", "no-seat", "one-seat", "etc", "other"])]
    c = pd.read_csv(RAW / "parlgov/cabinets.csv")
    rzad = set(zip(c[c.cabinet_party == 1].election_id, c[c.cabinet_party == 1].party_id))
    zmiany, upadki, nowe, wyborow = [], [], [], 0
    for kraj, g in e.groupby("country_name_short"):
        T = g.groupby("election_id").election_date.first().sort_values()
        ids = list(T.index)
        lata = lambda i, j: (T.iloc[j] - T.iloc[i]).days / 365.25
        # wiersz bez wyniku: partia w cudzej liście (nie wiemy, ile miała); brak wiersza: nie startowała
        jest = g.assign(x=1).groupby(["party_id", "election_id"]).x.max().unstack().reindex(columns=ids).notna()
        S = g.groupby(["party_id", "election_id"]).vote_share.sum(min_count=1).unstack().reindex(index=jest.index, columns=ids)
        wyborow += sum(t.year >= 1993 for t in T[1:])
        for p in S.index:
            v, b = S.loc[p].values, jest.loc[p].values
            for i in range(len(ids)):
                if np.isnan(v[i]):
                    continue
                if i and T.iloc[i].year >= 1993 and v[i] >= 10 and not b[:i].any():
                    nowe.append(v[i])
                if T.iloc[i].year < 1990:
                    continue
                j = next((j for j in range(i + 1, len(ids)) if lata(i, j) >= 2.5), None)
                if j is not None and not np.isnan(v[j]):
                    zmiany.append((kraj, p, v[i], v[j] / v[i], (ids[i], p) in rzad))
                # upadek: lokalny szczyt od 15%, potem w 13 lat spadek poniżej połowy
                dalej = [(np.nan if b[q] and np.isnan(v[q]) else 0 if not b[q] else v[q]) for q in range(i + 1, len(ids)) if lata(i, q) <= 13]
                sasiedzi = [v[q] for q in (i - 1, i + 1) if 0 <= q < len(ids) and not np.isnan(v[q])]
                if v[i] < 15 or T.iloc[i].year > 2012 or len(dalej) < 2 or v[i] < max(sasiedzi, default=0) or np.isnan(dalej).all() or np.nanmin(dalej) > .5 * v[i]:
                    continue
                korzen = sum((v[q] if not np.isnan(v[q]) else 0) * .5 ** (lata(q, i) / 8) * (lata(q - 1, q) if q else 4) for q in range(i + 1)) * np.log(2) / 8
                upadki.append((kraj, T.iloc[i].year, v[i], int(b[:i].sum()), korzen, np.nanmin(dalej)))
    Z = pd.DataFrame(zmiany, columns=["kraj", "partia", "u", "r", "rzad"])
    U = pd.DataFrame(upadki, columns=["kraj", "rok", "szczyt", "wczesniej", "korzenie", "minimum"])
    grupy = {"cala_europa": Z, "europa_srodkowa": Z[Z.kraj.isin(SRODKOWA)], "europa_zachodnia": Z[~Z.kraj.isin(SRODKOWA)]}
    D = Z[Z.u >= 18]
    po = {}
    for nazwa, od, do in [("nowa", 0, 0), ("1-3 wcześniejsze wybory", 1, 3), ("4 i więcej", 4, 99)]:
        x = U[U.wczesniej.between(od, do)]
        po[nazwa] = {"n": len(x), "zniknela": round(float((x.minimum < 1).mean()), 2), "zostalo_mediana": round(float((x.minimum / x.szczyt).median()), 2),
                     "zostalo_q25": round(float((x.minimum / x.szczyt).quantile(.25)), 2), "zostalo_q75": round(float((x.minimum / x.szczyt).quantile(.75)), 2)}
    # ile z zakorzenienia zostaje w najgorszej chwili (prosta przez zero, każda partia waży tyle samo)
    zak = U[U.wczesniej >= 1]
    wynik = {
        "opis": "Wybory parlamentarne w 31 krajach Europy, 1990-2023. Zmiana: wynik w następnych wyborach (po co najmniej 2,5 roku) podzielony przez poprzedni",
        "zrodlo": "ParlGov 2024 (Döring, Manow), CC0 1.0, doi.org/10.7910/DVN/2VZ5ZC", "status": "ZMIERZONE",
        "zmiany_miedzy_wyborami": {n: {k: opis(x[(x.u >= a) & (x.u < b)]) for a, b, k in KOSZE} for n, x in grupy.items()},
        "duze_partie_od_18": {"wszystkie": opis(D), "europa_srodkowa": opis(D[D.kraj.isin(SRODKOWA)]), "w_rzadzie": opis(D[D.rzad]), "w_opozycji": opis(D[~D.rzad]),
                              "srodkowa_w_rzadzie": opis(D[D.rzad & D.kraj.isin(SRODKOWA)]), "srodkowa_w_opozycji": opis(D[~D.rzad & D.kraj.isin(SRODKOWA)])},
        "co_zostaje_po_upadku": po,
        "minimum_do_zakorzenienia": round(float((zak.minimum * zak.korzenie).sum() / (zak.korzenie ** 2).sum()), 3),
        "z_ponizej_8_na_20": {"n": int((Z.u.between(.7, 8)).sum()), "razy": int(((Z.u < 8) & (Z.u * Z.r >= 20)).sum())},
        "niezdecydowani_w_polskich_sondazach": niezdecydowani(),
        "nowe_partie": {"wyborow": int(wyborow), "od_10": len(nowe), "od_20": int(sum(x >= 20 for x in nowe))},
    }
    (OUT / "polityka/upadki_partii.json").write_text(json.dumps(wynik, ensure_ascii=False, indent=1) + "\n")
    print(json.dumps(wynik, ensure_ascii=False, indent=1))
    return e[e.country_name_short == "POL"]


def zakorzenienie(pol):
    """SLD, LiD, Zjednoczona Lewica i Lewica to jedna ciągłość, tak samo KORWiN i Konfederacja."""
    nr = {"ko": [512], "pis": [528], "psl": [664], "lewica": [629, 180], "konfederacja": [2602], "razem": [2625]}
    x2023 = {"ko": 30.70, "pis": 35.38, "psl": 7.2, "pl2050": 7.2, "lewica": 8.61, "konfederacja": 7.16}
    T = sorted(pol[pol.election_date >= "2001"].election_date.unique())
    out = []
    for p in ["ko", "pis", "konfederacja", "lewica", "psl", "razem", "kkp", "rozwoj_plus", "pl2050"]:
        w = [(t, float(pol[(pol.election_date == t) & pol.party_id.isin(nr.get(p, []))].vote_share.sum())) for t in T] + [(pd.Timestamp("2023-10-15"), x2023.get(p, 0))]
        # stan na 1.01.2027: każdy wynik obowiązuje do następnych wyborów i traci połowę wagi co 8 lat
        konce = [t for t, _ in w[1:]] + [pd.Timestamp("2027-01-01")]
        kon = pd.Timestamp("2027-01-01")
        z = sum(v * (.5 ** ((kon - b).days / 365.25 / 8) - .5 ** ((kon - a).days / 365.25 / 8)) for (a, v), b in zip(w, konce))
        out.append((p, round(z, 1)))
    zapisz(pd.DataFrame(out, columns=["partia", "zakorzenienie"]), OUT / "polityka/zakorzenienie.csv")


if __name__ == "__main__":
    sondaze()
    zakorzenienie(parlgov())
