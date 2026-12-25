"""Zestawienie sondaży (Wikipedia, CC BY-SA) -> sondaze_wszystkie.csv i średnia startowa."""
import io
import re

import pandas as pd

from common import OUT, RAW, zapisz

ID = {"PiS": "pis", "KO": "ko", "Polska 2050": "pl2050", "PSL": "psl", "Lewica": "lewica", "Razem": "razem", "Konfederacja": "konfederacja",
      "KKP": "kkp", "R+": "rozwoj_plus", "UC": "centrum", "Others": "inne", "Don't know": "nie_wiem"}
START = pd.Timestamp("2027-01-01")


def koniec(txt, rok):
    m = re.search(r"(\d{1,2})\s+([A-Z][a-z]{2})[a-z]*\s*(\d{4})?\s*$", re.sub(r"\[.*?\]", "", txt))
    return pd.to_datetime(f"{m[1]} {m[2]} {m[3] or rok}", format="%d %b %Y") if m else None


def main():
    T = pd.read_html(io.StringIO((RAW / "sondaze/wikipedia_sondaze.html").read_text()))
    d = next(t for t in T if t.shape[0] > 50)   # pierwsza długa tabela = bieżący rok, sondaże od najnowszego
    d.columns = [c[0] for c in d.columns]
    assert "R+" in d.columns, list(d.columns)
    out, rok, poprz = [], 2026, None
    for r in d.to_dict("records"):
        k = koniec(str(r["Fieldwork date"]), rok)
        firma = re.sub(r"\[.*?\]", "", str(r["Polling firm/Link"])).strip()
        proba = re.sub(r"\D", "", str(r["Sample size"]))
        if k is None or not proba or "election" in firma or firma == str(r["Fieldwork date"]):
            continue
        assert poprz is None or k <= poprz + pd.Timedelta(days=45), (firma, k, poprz)
        poprz = k
        for kol, pid in ID.items():
            v = re.sub(r"\[.*?\]", "", str(r.get(kol, "nan"))).strip()
            if re.fullmatch(r"\d+(\.\d+)?", v):
                out.append((firma, k.date().isoformat(), int(proba), pid, float(v)))
    s = pd.DataFrame(out, columns=["pracownia", "koniec_badania", "proba", "partia", "proc"])
    zapisz(s, OUT / "polityka/sondaze_wszystkie.csv")
    # średnia: ostatnie badanie każdej pracowni z 6 tygodni przed startem, niezdecydowani rozdzieleni proporcjonalnie
    s["firma"] = s.pracownia.str.split("/").str[0].str.strip()
    q = s[(START - pd.to_datetime(s.koniec_badania)).dt.days.between(0, 45)]
    q = q[q.koniec_badania == q.groupby("firma").koniec_badania.transform("max")]
    p = q[q.partia != "nie_wiem"].pivot_table(index=["firma", "koniec_badania"], columns="partia", values="proc").fillna(0)
    p = p.div(p.sum(axis=1), axis=0) * 100
    zapisz(pd.DataFrame({"partia": p.columns, "poparcie": p.mean().round(2).values, "rozrzut_miedzy_pracowniami": p.std().round(2).values, "pracowni": len(p)})
           .sort_values("poparcie", ascending=False), OUT / "polityka/poparcie_startowe.csv")


if __name__ == "__main__":
    main()
