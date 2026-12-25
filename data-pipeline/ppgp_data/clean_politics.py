"""Sejm, PE, CHES, CBOS, subwencje, makro -> data/processed/{polityka,makro}"""
import json
import re
import subprocess
from collections import Counter, defaultdict

import pandas as pd

from common import OUT, RAW, ROOT, zapisz

J = lambda n: json.loads((RAW / "api" / f"{n}.json").read_text())
MIES = dict(I=1, II=2, III=3, IV=4, V=5, VI=6, VII=7, VIII=8, IX=9, X=10, XI=11, XII=12)
CBOS = {"Koalicja Obywatelska": "ko", "Prawo i Sprawiedliwość": "pis", "Konfederacja Wolność i Niepodległość": "konfederacja",
        "Konfederacja Korony Polskiej": "kkp", "Razem": "razem", "Nowa Lewica": "lewica", "Rozwój Plus": "rozwoj_plus",
        "Polskie Stronnictwo Ludowe": "psl", "Polska 2050 Rzeczypospolitej Polskiej": "pl2050", "Unia Centrum": "centrum",
        "Inna partia": "inne", "Trudno powiedzieć": "nie_wiem", "Odmowa odpowiedzi": "odmowa"}
# kolumny tabeli 1 w kolejnych komunikatach (daty pomiarów z nagłówków publikacji)
CBOS_KOL = {"022": ["2025-11", "2025-12", "2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06"],
            "033": ["2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06", "2026-07", "2026-08", "2026-09"],
            "044": ["2026-04", "2026-05", "2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"]}


def cbos():
    seria = {}
    for nr, kol in CBOS_KOL.items():
        t = subprocess.run(["pdftotext", "-layout", str(RAW / f"cbos/fl_{nr}_2026.pdf"), "-"], capture_output=True, text=True, check=True).stdout
        t = t[t.index("TABELA 1"):]
        for nazwa, pid in CBOS.items():
            m = re.search(rf"^ *{re.escape(nazwa)}\*{{0,2}} +((?:-|\d+,\d)(?: +(?:-|\d+,\d))+) *$", t, re.M)
            if not m:
                assert nr == "022" and pid in ("rozwoj_plus", "centrum"), (nr, nazwa)
                continue
            w = m.group(1).split()
            assert len(w) == len(kol), (nr, nazwa, w)
            for k, v in zip(kol, w):
                if v != "-":
                    v = float(v.replace(",", "."))
                    assert seria.setdefault((k, pid), v) == v, (nr, k, pid, v)   # te same pomiary w dwóch komunikatach
    d = pd.DataFrame([(k, p, v) for (k, p), v in seria.items()], columns=["miesiac", "partia", "proc"]).sort_values(["miesiac", "partia"])
    d.insert(0, "pracownia", "CBOS")
    return d


def sejm():
    kl = [(c["id"], c["membersCount"]) for c in J("sejm/kluby")]
    posl = [p for p in J("sejm/poslowie") if p["active"]]
    okr = Counter((p["club"], p["districtNum"]) for p in posl)
    glos = [json.loads(p.read_text()) for p in sorted((RAW / "api/sejm").glob("glos_*.json"))]
    zg, ob, og = defaultdict(int), defaultdict(int), defaultdict(int)
    uzyte = 0
    for g in glos:
        if g["kind"] != "ELECTRONIC":
            continue
        uzyte += 1
        rok = g["date"][:4]
        k = defaultdict(Counter)
        for v in g["votes"]:
            k[v["club"]][v["vote"]] += 1
        for club, c in k.items():
            odd = {x: c[x] for x in ("YES", "NO", "ABSTAIN")}
            og[club, rok] += sum(c.values())
            ob[club, rok] += sum(odd.values())
            zg[club, rok] += max(odd.values())
    dysc = pd.DataFrame([(c, r, uzyte, ob[c, r], round(zg[c, r] / ob[c, r], 4), round(ob[c, r] / og[c, r], 4)) for c, r in sorted(og) if ob[c, r]],
                        columns=["klub", "rok", "glosowan_w_probie", "oddanych_glosow", "zgodnosc", "obecnosc"])
    proc = {}
    for p in sorted((RAW / "api/sejm").glob("procesy_*.json")):
        proc.update({x["number"]: x for x in json.loads(p.read_text())})
    r = []
    for x in proc.values():
        if x.get("documentTypeEnum") == "BILL" and x.get("closureDate") and x.get("processStartDate"):
            kto = x["title"].split()[0].lower()
            r.append((kto if kto in ("rządowy", "poselski", "senacki", "obywatelski", "komisyjny", "przedstawiony") else "inny",
                      bool(x.get("passed")), (pd.Timestamp(x["closureDate"]) - pd.Timestamp(x["processStartDate"])).days))
    r = pd.DataFrame(r, columns=["wnioskodawca", "uchwalony", "dni"]).replace({"przedstawiony": "prezydencki"})
    tempo = r.groupby(["wnioskodawca", "uchwalony"]).dni.agg(liczba="size", dni_q25=lambda s: s.quantile(.25), dni_mediana="median", dni_q75=lambda s: s.quantile(.75)).reset_index()
    return (pd.DataFrame(kl, columns=["klub", "poslowie"]), pd.DataFrame([(c, o, n) for (c, o), n in sorted(okr.items())], columns=["klub", "okreg", "poslowie"]), dysc, tempo)


def subwencje():
    """Art. 29 ustawy o partiach politycznych zastosowany do wyniku Sejm 2023."""
    G = pd.read_csv(OUT / "wybory/glosy_powiaty.csv")
    K = pd.read_csv(OUT / "wybory/komitety.csv")
    g = G[G.wybory == "sejm2023"].merge(K).groupby(["komitet", "partia", "typ"], as_index=False).glosy.sum()
    suma, out = g.glosy.sum(), []
    for x in g.itertuples():
        if x.glosy / suma < (0.06 if x.typ == "koalicja" else 0.03):
            continue
        kw = sum(max(0, min(x.glosy, b * suma) - a * suma) * m for a, b, m in [(0, .05, 5.77), (.05, .1, 4.61), (.1, .2, 4.04), (.2, .3, 2.31), (.3, 1, .87)])
        out.append((x.partia, x.glosy, round(kw, 2)))
    return pd.DataFrame(out, columns=["partia", "glosy", "subwencja_roczna_wg_wzoru"])


def eurostat(n):
    d = J(f"eurostat/{n}")
    ids, size = d["id"], d["size"]
    kody = [sorted(d["dimension"][i]["category"]["index"], key=d["dimension"][i]["category"]["index"].get) for i in ids]
    out = []
    for k, v in d["value"].items():
        k, w = int(k), {}
        for i, s, c in reversed(list(zip(ids, size, kody))):
            w[i] = c[k % s]
            k //= s
        out.append((w["geo"].replace("EL", "GR"), w["time"], v))
    assert all(len(kody[i]) == 1 for i, x in enumerate(ids) if x not in ("geo", "time", "na_item")), (n, ids, size)
    return pd.DataFrame(out, columns=["kraj", "okres", "wartosc"]).assign(wskaznik=n)


def budzet():
    """Sektor instytucji rządowych i samorządowych: dochody wg rodzaju, wydatki wg funkcji (COFOG), mln zł."""
    out = []
    for n, wym, kody in (
        ("dochody_panstwa_pl", "na_item", {"TR": "dochody_razem", "D211REC": "vat", "D2REC": "podatki_od_produkcji_i_importu", "D5REC": "podatki_dochodowe", "D61REC": "skladki_spoleczne", "TE": "wydatki_razem", "B9": "saldo", "D41PAY": "odsetki"}),
        ("wydatki_panstwa_pl", "cofog99", {"GF01": "uslugi_ogolne", "GF02": "obrona", "GF03": "bezpieczenstwo", "GF04": "gospodarka", "GF05": "srodowisko", "GF06": "mieszkalnictwo", "GF07": "zdrowie", "GF08": "kultura", "GF09": "edukacja", "GF10": "ochrona_socjalna", "TOTAL": "razem"}),
    ):
        d = J(f"eurostat/{n}")
        ix, czas = d["dimension"][wym]["category"]["index"], d["dimension"]["time"]["category"]["index"]
        for k, nazwa in kody.items():
            for rok, j in czas.items():
                v = d["value"].get(str(ix[k] * len(czas) + j))   # pozostałe wymiary mają po jednej wartości
                if v is not None:
                    out.append(("dochody" if wym == "na_item" else "wydatki", nazwa, rok, v))
    return pd.DataFrame(out, columns=["dzial", "pozycja", "rok", "mln_zl"])


def main():
    P, M = OUT / "polityka", OUT / "makro"
    kl, okr, dysc, tempo = sejm()
    zapisz(kl, P / "sejm_kluby.csv"), zapisz(okr, P / "sejm_poslowie_okregi.csv"), zapisz(dysc, P / "sejm_dyscyplina.csv"), zapisz(tempo, P / "sejm_tempo.csv")
    zapisz(cbos(), P / "sondaze_cbos.csv"), zapisz(subwencje(), P / "subwencje.csv")
    s = pd.read_csv(ROOT / "data-pipeline/manual/subwencje_2025.csv", comment="#")
    zapisz(s.melt("pozycja", var_name="partia", value_name="zl"), P / "subwencje_wykonanie_2025.csv")
    zapisz(budzet(), M / "budzet_pl.csv")
    for n in ("cbos_drugi_wybor", "cbos_elektorat_negatywny"):
        d = pd.read_csv(ROOT / f"data-pipeline/manual/{n}.csv", comment="#", dtype=str)
        zapisz(d.melt(d.columns[0], var_name="elektorat", value_name="proc"), P / f"{n}.csv")
    c = pd.read_csv(RAW / "ches/CHES_2024_final_v2.csv", low_memory=False)
    c = c[c.country == 26].drop(columns=["country", "electionyear"])
    c["party"] = c.party.map({"Nowa Lewica": "lewica", "PO": "ko", "PiS": "pis", "PSL": "psl", "Konfederacja": "konfederacja", "Razem": "razem", "Polska 2050": "pl2050"})
    assert c.party.notna().all()
    zapisz(c.drop(columns=["party_id", "family", "vote", "seat", "epvote"]).melt("party", var_name="zmienna", value_name="wartosc").round(3), P / "ches_partie.csv")
    pe = Counter((x["api:country-of-representation"], x["api:political-group"]) for x in J("pe/poslowie")["data"])
    zapisz(pd.DataFrame([(k, g, n) for (k, g), n in sorted(pe.items())], columns=["kraj", "grupa", "poslowie"]), P / "pe_sklad.csv")
    e = pd.concat([eurostat(p.stem) for p in sorted((RAW / "api/eurostat").glob("*.json")) if p.stem not in ("dochody_panstwa_pl", "wydatki_panstwa_pl")])
    e["wskaznik"] = e.wskaznik.replace({"inflacja_2026": "inflacja"})   # od 2026 r. Eurostat liczy HICP w nowej tabeli
    zapisz(e.sort_values(["wskaznik", "kraj", "okres"])[["wskaznik", "kraj", "okres", "wartosc"]], M / "eurostat.csv")
    zapisz(pd.DataFrame([(r["effectiveDate"], r["mid"]) for r in J("nbp/eur")["rates"]], columns=["data", "pln_za_eur"]), M / "nbp_eur.csv")


if __name__ == "__main__":
    main()
