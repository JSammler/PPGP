"""Profile wyborców z exit poll, sondaże przed wyborami i wyborcy według wieku i wykształcenia."""
import io
import json
import re

import numpy as np
import pandas as pd

from clean_polls import koniec
from common import OUT, RAW, zapisz

W = RAW / "wikipedia"
KATEGORIE = {"18–29 years old": ("wiek", "18-29"), "30–39 years old": ("wiek", "30-39"), "40–49 years old": ("wiek", "40-49"), "50–59 years old": ("wiek", "50-59"),
             "60 or older": ("wiek", "60+"), "60 and older": ("wiek", "60+"), "Elementary": ("wyksztalcenie", "podstawowe"), "Vocational": ("wyksztalcenie", "zawodowe"),
             "Secondary": ("wyksztalcenie", "srednie"), "Higher": ("wyksztalcenie", "wyzsze"), "Rural": ("miejsce", "wies"), "<50,000 pop.": ("miejsce", "miasto_do_50"),
             "51,000 - 200,000 pop.": ("miejsce", "miasto_50_200"), "201,000 - 500,000 pop.": ("miejsce", "miasto_200_500"), ">500,000 pop.": ("miejsce", "miasto_500"),
             "Men": ("plec", "m"), "Women": ("plec", "k"), "Total vote": ("ogol", "ogol")}
KATEGORIE = {k.replace(" – ", " - "): v for k, v in KATEGORIE.items()}
EXIT = {"sejm2019": ("2019_Polish_parliamentary_election", {"Turnout": "frekwencja", "Law and Justice": "pis", "Civic Coalition": "ko", "The Left": "lewica", "Polish Coalition": "psl", "Confederation": "konfederacja"}),
        "sejm2023": ("2023_Polish_parliamentary_election", {"Turnout": "frekwencja", "Law and Justice": "pis", "Civic Coalition": "ko", "Third Way": "td", "The Left": "lewica", "Confederation": "konfederacja"}),
        "pe2024": ("2024_European_Parliament_election_in_Poland", {"Turnout": "frekwencja", "Law and Justice": "pis", "Civic Coalition": "ko", "Third Way": "td", "The Left": "lewica", "Confederation": "konfederacja"}),
        "prezydent2025t1": ("2025_Polish_presidential_election", {"Trzaskowski KO": "ko", "Nawrocki PiS": "pis", "Mentzen KWiN": "konfederacja", "Braun KKP": "kkp", "Hołownia TD": "pl2050", "Zandberg Razem": "razem", "Biejat The Left": "lewica"})}
SONDAZE = {"sejm2023": ("Opinion_polling_for_the_2023_Polish_parliamentary_election", "Nonpartisan", "2023-10-15", {"United Right": "pis", "Civic Coalition": "ko", "Third Way": "td", "The Left": "lewica", "Confederation": "konfederacja"}),
           "sejmik2024": ("Opinion_polling_for_the_2024_Polish_local_elections", "Nonpartisan", "2024-04-07", {"United Right": "pis", "Civic Coalition": "ko", "Third Way": "td", "The Left": "lewica", "Confederation": "konfederacja"}),
           "pe2024": ("2024_European_Parliament_election_in_Poland", "There is One Poland NI", "2024-06-09", {"United Right ECR": "pis", "Third Way EPP–Ren.": "td", "Civic Coalition EPP–G/EFA–Ren.": "ko", "The Left S&D": "lewica", "Confederation NI": "konfederacja"})}


def tabele(strona):
    return pd.read_html(io.StringIO((W / f"{strona}.html").read_text()))


def czysto(x):
    return re.sub(r"\[.*?\]", "", str(x)).strip()


def liczba(teksty):
    """Komórka scalona powtarza jedną wartość; dwie różne to składowe koalicji badane osobno, więc suma."""
    wartosci = {float(t) for t in teksty}
    return sum(wartosci) if wartosci else np.nan


def exit_poll():
    out = []
    for wybory, (strona, partie) in EXIT.items():
        t = next(t for t in tabele(strona) if t.shape[0] > 40 and "Vocational" in t.astype(str).to_string())
        # nazwa partii stoi w innym wierszu nagłówka na każdej stronie; kolumny drugiej tury pomijamy
        kol = {}
        for i, c in enumerate(t.columns):
            poziomy = [czysto(x) for x in (c if isinstance(c, tuple) else (c,))]
            if "Second round" in poziomy:
                continue
            for p in poziomy:
                if p in partie:
                    kol.setdefault(partie[p], i)
        assert set(kol) == set(partie.values()), (wybory, kol)
        jest = set()
        for r in t.itertuples(index=False):
            k = KATEGORIE.get(czysto(r[0]).replace(" – ", " - "))
            if k is None or k in jest:
                continue
            jest.add(k)
            for p, i in kol.items():
                v = czysto(r[i]).rstrip("%")
                if re.fullmatch(r"\d+(\.\d+)?", v):
                    out.append((wybory, *k, p, float(v)))
        assert len(jest) == 17, (wybory, jest)
    zapisz(pd.DataFrame(out, columns=["wybory", "grupa", "kategoria", "partia", "proc"]), OUT / "polityka/exit_poll.csv")


def sondaze_przed():
    """Wszystkie sondaże zakończone w ostatnich 14 dniach przed wyborami (exit poll i wynik pominięte)."""
    out = []
    for wybory, (strona, znak, dzien, partie) in SONDAZE.items():
        dzien = pd.Timestamp(dzien)
        t = next(t for t in tabele(strona) if t.shape[0] > 10 and any(znak in str(c) for c in t.columns) and "Sample" in str(t.columns[2]))
        kol = {}
        for i, c in enumerate(t.columns):
            p = partie.get(czysto(c[0] if isinstance(c, tuple) else c))
            if p:
                kol.setdefault(p, []).append(i)
        assert len(kol) == 5, (wybory, kol)
        for r in t.itertuples(index=False):
            firma, data, proba = czysto(r[0]), czysto(r[1]), re.sub(r"\D", "", czysto(r[2]))
            k = koniec(data, dzien.year)
            if k is None or not 0 < (dzien - k).days <= 14 or "Poll)" in firma or "election" in firma.lower() or re.fullmatch(r"\d+ \w+", data) and not proba:
                continue
            wart = {p: liczba({m[0] for i in ii if (m := re.match(r"\d+(\.\d+)?", czysto(r[i])))}) for p, ii in kol.items()}
            nw = [i for i, c in enumerate(t.columns) if "Don't know" in str(c)][0]
            m = re.match(r"\d+(\.\d+)?", czysto(r[nw]))
            zdecydowani = 100 - (float(m[0]) if m else 0)
            if any(np.isnan(v) for v in wart.values()):
                continue
            out += [(wybory, firma, k.date().isoformat(), proba, p, round(v / zdecydowani * 100, 2)) for p, v in wart.items()]
    d = pd.DataFrame(out, columns=["wybory", "pracownia", "koniec_badania", "proba", "partia", "proc"])
    print(d.groupby("wybory").pracownia.count() // 5)
    zapisz(d, OUT / "polityka/sondaze_przed_wyborami.csv")


def eurostat_wiek_wyksztalcenie():
    """Wykształcenie według wieku w Polsce: potrzebne, bo GUS nie podaje obu cech naraz dla powiatów."""
    d = json.loads((RAW / "eurostat_wyksztalcenie/edat_lfse_03_PL_2025.json").read_text())
    os_, roz = d["id"], d["size"]
    kody = {k: list(v["category"]["index"]) for k, v in d["dimension"].items()}
    out = []
    for n, v in d["value"].items():
        i = np.unravel_index(int(n), roz)
        r = {k: kody[k][j] for k, j in zip(os_, i)}
        if r["isced11"] in ("ED0-2", "ED3_4", "ED5-8"):
            out.append((r["age"], r["isced11"], v))
    zapisz(pd.DataFrame(out, columns=["wiek", "poziom", "proc"]), OUT / "spoleczenstwo/wyksztalcenie_wiek.csv")


if __name__ == "__main__":
    exit_poll()
    sondaze_przed()
    eurostat_wiek_wyksztalcenie()
