"""Prawdziwe wyniki wyborów 2018-2025 do archiwum w grze -> data/processed/model/historia.json. Liczby: PKW. Skład wspólnych list wpisany ręcznie."""
import json

import pandas as pd

from common import OUT

DATY = {"sejmik2018": "2018-10-21", "pe2019": "2019-05-26", "sejm2019": "2019-10-13", "prezydent2020t1": "2020-06-28", "prezydent2020t2": "2020-07-12",
        "sejm2023": "2023-10-15", "sejmik2024": "2024-04-07", "pe2024": "2024-06-09", "prezydent2025t1": "2025-05-18", "prezydent2025t2": "2025-06-01"}
TYTULY = {"sejm": ("parlament", "Wybory parlamentarne"), "sejmik": ("samorzad", "Wybory samorządowe (sejmiki)"), "pe": ("unia", "Wybory do Parlamentu Europejskiego"), "prezydent": ("glowa", "Wybory prezydenckie")}
# skrót, pełna nazwa z członkami; koalicja ma w skrócie członków przez ukośnik, wspólna lista nazwę największej partii
NAZWY = {
    "ko": ("KO", "Koalicja Obywatelska (PO, .N, iPL, Zieloni)"), "pis": ("PiS", "Prawo i Sprawiedliwość"), "td": ("PL2050/PSL", "Trzecia Droga (Polska 2050, PSL)"), "lewica": ("LEW", "Lewica"), "konfederacja": ("KONF", "Konfederacja"),
    "psl": ("PSL", "Polskie Stronnictwo Ludowe"), "bs": ("BS", "Bezpartyjni Samorządowcy"), "mn": ("MN", "Mniejszość Niemiecka"), "sld": ("SLD", "SLD Lewica Razem"), "wiosna": ("Wiosna", "Wiosna"), "razem": ("RAZEM", "Lewica Razem"), "ke": ("KE", "Koalicja Europejska (PO, PSL, SLD, .N, Zieloni)"), "inne": ("inne", "Pozostałe komitety"),
    ("sejmik2018", "ko"): ("PO/.N", "Koalicja Obywatelska (PO, .N)"), ("sejm2019", "lewica"): ("SLD", "SLD (SLD, Wiosna, Razem)"), ("sejm2019", "psl"): ("PSL", "PSL (PSL, Kukiz'15)"), ("sejm2023", "lewica"): ("LEW", "Nowa Lewica (Nowa Lewica, Razem)"),
}
# Kandydaci według partii, która ich wystawiła albo poparła. W grze wszyscy politycy są fikcyjni, więc archiwum nie podaje nazwisk.
KANDYDACI = {"DUDA": "pis", "BOSAK": "konfederacja", "TRZASKOWSKI": "ko", "BIEDROŃ": "lewica", "KOSINIAK-KAMYSZ": "psl", "NAWROCKI": "pis", "MENTZEN": "konfederacja", "BRAUN": "kkp", "BIEJAT": "lewica", "ZANDBERG": "razem"}
PRZEZYDENCKIE = {"kkp": ("KKP", "Kandydatura KKP"), "razem": ("RAZEM", "Kandydatura Razem"), "pl2050": ("PL2050", "Kandydatura Polski 2050"), "niezalezny": ("niezal.", "Kandydatura niezależna"), "inne": ("inne", "Pozostałe kandydatury")}


def kandydat(wybory, k):
    for n, p in KANDYDACI.items():
        if n in k:
            return p
    if "HOŁOWNIA" in k:
        return "niezalezny" if "2020" in wybory else "pl2050"
    return "inne"


def main():
    kom = pd.read_csv(OUT / "wybory/komitety.csv").set_index(["wybory", "komitet"]).partia
    glosy = pd.read_csv(OUT / "wybory/glosy_powiaty.csv", dtype=dict(jednostka=str))
    fr = pd.read_csv(OUT / "wybory/frekwencja.csv").groupby("wybory")[["uprawnieni", "karty_wazne"]].sum()
    kand = pd.read_csv(OUT / "wybory/kandydaci.csv", low_memory=False)
    rady = pd.read_csv(OUT / "wybory/rady.csv", dtype=dict(jednostka=str))
    senat = pd.read_csv(OUT / "wybory/senat.csv").query("wybrany").drop_duplicates(["rok", "okreg"])
    wynik = []
    for w, data in sorted(DATY.items(), key=lambda x: x[1]):
        typ = w.rstrip("t12").rstrip("0123456789") if w.startswith("prezydent") else w.rstrip("0123456789")
        g = glosy[glosy.wybory == w].copy()
        g["p"] = [kandydat(w, k) if typ == "prezydent" else kom[w, k] for k in g.komitet]
        m = {}
        if typ in ("sejm", "pe"):
            x = kand[(kand.wybory == w) & (kand.mandat == 1)]
            m = x.komitet.map(lambda k: kom[w, k]).value_counts().to_dict()
        elif typ == "sejmik":
            x = rady[(rady.organ == "sejmik") & (rady.rok == int(w[-4:]))]
            m = x.mandaty.groupby([kom[w, k] for k in x.komitet]).sum().to_dict()
        suma = g.groupby("p").glosy.sum()
        # Małe komitety bez mandatu trafiają do wspólnej pozycji
        maly = {p for p in suma.index if suma[p] / suma.sum() < .005 and not m.get(p)} | {"inne"}
        g["p"] = g.p.where(~g.p.isin(maly), "inne")
        suma = g.groupby("p").glosy.sum().sort_values(ascending=False)
        kolejnosc = [p for p in suma.index if p != "inne"] + (["inne"] if "inne" in suma.index else [])
        woj = g.assign(v=g.jednostka.where(g.jednostka.str.fullmatch(r"\d{4}"), "").str[:2]).pivot_table(index="v", columns="p", values="glosy", aggfunc="sum", fill_value=0)[kolejnosc]
        def nazwa(p):
            if typ == "prezydent":
                return PRZEZYDENCKIE.get(p) or (NAZWY[p][0], f"Kandydatura {NAZWY[p][0]}")
            return NAZWY.get((w, p)) or NAZWY[p]
        rodzaj, tytul = TYTULY[typ]
        tura = int(w[-1]) if typ == "prezydent" else None
        d = [] if typ != "sejm" else [dict(nazwa="druga", ile={p: int(n) for p, n in senat[senat.rok == int(w[-4:])].komitet.map(lambda k: kom[f"senat{w[-4:]}", k]).value_counts().items()})]
        wynik.append(dict(id=w, rodzaj=rodzaj, tura=tura, tytul=tytul + (f", {'pierwsza' if tura == 1 else 'druga'} tura" if tura else ""), data=data, frekwencja=round(100 * fr.karty_wazne[w] / fr.uprawnieni[w], 2),
                          listy=[dict(id=p, skrot=nazwa(p)[0], nazwa=nazwa(p)[1], procent=round(100 * suma[p] / suma.sum(), 2), mandaty=int(m.get(p, 0)) if m else None) for p in kolejnosc],
                          regiony={v: [int(x) for x in r] for v, r in zip(woj.index, woj.to_numpy())}, dodatkowe=d))
        print(w, wynik[-1]["frekwencja"], [(x["skrot"], x["procent"], x["mandaty"]) for x in wynik[-1]["listy"]], d)
    (OUT / "model/historia.json").write_text(json.dumps(wynik, ensure_ascii=False, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    main()
