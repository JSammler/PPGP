"""PKW -> data/processed/wybory/*.csv

Nazwiska kandydatów są świadomie pomijane: gra używa fikcyjnych polityków.
Jednostka to 4-cyfrowy kod TERYT powiatu albo 'zagranica' / 'statki'.
"""
import io
import re
import zipfile

import pandas as pd

from common import OUT, RAW, zapisz

# Kolejność ma znaczenie: pierwsze trafienie wygrywa.
PARTIE = [
    (r"PRAWO I SPRAWIEDLIWOŚĆ", "pis"),
    (r"KOALICJA EUROPEJSKA", "ke"),
    (r"KOALICJA OBYWATELSKA", "ko"),
    (r"TRZECIA DROGA", "td"),
    (r"KONFEDERACJA WOLNOŚĆ I NIEPODLEGŁOŚĆ|KONFEDERACJA KORWIN BRAUN|KONFEDERACJA I BEZPARTYJNI", "konfederacja"),
    (r"^KOMITET WYBORCZY (PSL|POLSKIE STRONNICTWO LUDOWE)$|^KW (PSL|POLSKIE STRONNICTWO LUDOWE)$", "psl"),
    (r"WIOSNA ROBERTA BIEDRONIA", "wiosna"),
    (r"LEWICA RAZEM - PARTIA RAZEM|^KOMITET WYBORCZY RAZEM$", "razem"),
    (r"^(KOALICYJNY KOMITET WYBORCZY|KKW) SLD LEWICA RAZEM", "sld"),
    (r"^(KOMITET WYBORCZY|KW) (SOJUSZ LEWICY DEMOKRATYCZNEJ|NOWA LEWICA)$|^(KOALICYJNY KOMITET WYBORCZY|KKW) LEWICA$", "lewica"),
    (r"BEZPARTYJNI (I )?SAMORZĄDOWCY", "bs"),
    (r"^(KOMITET WYBORCZY WYBORCÓW|KWW) (MNIEJSZOŚĆ NIEMIECKA|ŚLĄSCY SAMORZĄDOWCY)$", "mn"),
]

SKROTY = [(r"^KKW ", "KOALICYJNY KOMITET WYBORCZY "), (r"^KWW ", "KOMITET WYBORCZY WYBORCÓW "), (r"^KW ", "KOMITET WYBORCZY ")]
ALIASY = {
    "KOALICYJNY KOMITET WYBORCZY TRZECIA DROGA PSL-PL2050 SZYMONA HOŁOWNI":
        "KOALICYJNY KOMITET WYBORCZY TRZECIA DROGA POLSKA 2050 SZYMONA HOŁOWNI - POLSKIE STRONNICTWO LUDOWE",
    "KOMITET WYBORCZY PSL": "KOMITET WYBORCZY POLSKIE STRONNICTWO LUDOWE",
}


def partia(nazwa):
    for wz, pid in PARTIE:
        if re.search(wz, nazwa):
            return pid
    return "inne"


def typ_komitetu(nazwa):
    n = nazwa.upper()
    if n.startswith(("KOALICYJNY", "KKW")):
        return "koalicja"
    if "WYBORCÓW" in n[:27] or n.startswith("KWW"):
        return "wyborcy"
    return "partia"


def norm(nazwa):
    """Usuwa sygnaturę i nadmiar spacji z nazwy komitetu."""
    n = re.sub(r"\s+-\s+Z?[A-Z]+-\d+-\d+/\d+$", "", str(nazwa).strip())
    n = re.sub(r"\s+", " ", n).upper()
    # pliki mieszają pełne nazwy ze skrótami; sprowadzamy do pełnych
    for skrot, pelny in SKROTY:
        n = re.sub(skrot, pelny, n)
    return ALIASY.get(n, n)


def csvs(sciezka):
    with zipfile.ZipFile(RAW / sciezka) as z:
        for n in sorted(z.namelist()):
            if n.lower().endswith(".csv"):
                yield n, pd.read_csv(io.BytesIO(z.read(n)), sep=";", encoding="utf-8-sig", dtype=str, low_memory=False)


def jeden(sciezka):
    (_, d), = csvs(sciezka)
    return d


def xls(sciezka, fragment):
    with zipfile.ZipFile(RAW / sciezka) as z:
        n = [x for x in z.namelist() if x.endswith(fragment)]
        assert len(n) == 1, (fragment, n)
        d = pd.read_excel(io.BytesIO(z.read(n[0])), dtype=str)
    d.columns = [re.sub(r"\s+", " ", str(c)) for c in d.columns]
    return d


def num(s):
    s = s.fillna("0").astype(str).str.replace(r"\s", "", regex=True).str.replace(",", ".")
    return pd.to_numeric(s.replace({"": "0", "-": "0"})).round().astype("int64")


def kol(d, *wzory):
    for w in wzory:
        for c in d.columns:
            if re.search(w, c):
                return c
    raise KeyError(wzory)


def jednostka(kod, nazwa):
    n = "" if pd.isna(nazwa) else str(nazwa).lower()
    if "zagranica" in n:
        return "zagranica"
    if "statki" in n:
        return "statki"
    k = str(kod).strip().split(".")[0]
    if len(k) == 4 and k.isdigit():      # 2018: już kod powiatu
        return k
    if len(k) >= 8 and ("część" in n or "dzielnice" in n):    # Senat: część miasta, kod 4+5 cyfr
        return k.zfill(9)[:4]
    k = k.zfill(6)
    if not re.fullmatch(r"\d{6}", k):
        raise ValueError(f"nieznana jednostka: {kod!r} {nazwa!r}")
    # W 2019/2020 zagranica i statki bywały zapisane pod kodami gmin Warszawy
    return k[:4]


def ramka_wynikow(d, wybory, kod, nazwa, okreg, pierwszy_po):
    """Rozdziela szeroką tabelę PKW na nagłówek (frekwencja) i długą tabelę głosów."""
    i = list(d.columns).index(pierwszy_po)
    kom = [c for c in d.columns[i + 1:] if c != "Liczba obwodów"]
    j = [jednostka(k, n) for k, n in zip(d[kod] if kod else d.index, d[nazwa])]
    okr = num(d[okreg]) if okreg else 0
    fr = pd.DataFrame(dict(
        wybory=wybory, jednostka=j, okreg=okr,
        uprawnieni=num(d[kol(d, r"^Liczba wyborców uprawnionych")]),
        karty_wazne=num(d[kol(d, r"^Liczba kart ważnych")]),
        glosy_niewazne=num(d[kol(d, r"^Liczba głosów nieważnych")]),
        glosy_wazne=num(d[pierwszy_po]),
    ))
    gl = pd.concat([pd.DataFrame(dict(wybory=wybory, jednostka=j, okreg=okr, komitet=norm(c), glosy=num(d[c]))) for c in kom])
    return fr, gl[gl.glosy > 0]


WAZNE = r"^Liczba głosów ważnych"


def slownik_skrotow():
    """Skrót komitetu -> pełna nazwa, osobno dla każdych wyborów (ze zbiorów PKW)."""
    a = jeden("samorzad2024/kandydaci_sejmiki_wojewodztw_csv.zip")
    b = jeden("samorzad2018/komitety.zip")
    return {"sejmik2024": dict(zip(a["Skrót nazwy komitetu"].map(norm), a["Nazwa komitetu"].map(norm))),
            "sejmik2018": {norm(s): norm(n) for s, n in zip(b["Skrót nazwy"], b["Nazwa"]) if isinstance(s, str)}}


def krajowe():
    F, G = [], []
    zestaw = [
        ("sejm2023", "sejmsenat2023/wyniki_gl_na_listy_po_powiatach_sejm_csv.zip", "TERYT Powiatu", "Powiat", "Nr okręgu"),
        ("sejm2019", "sejmsenat2019/wyniki_gl_na_listy_po_powiatach_sejm_csv.zip", "Kod TERYT", "Powiat", None),
        ("pe2024", "pe2024/wyniki_gl_na_listy_po_powiatach_csv.zip", "TERYT Powiatu", "Powiat", "Nr okręgu"),
        ("pe2019", "pe2019/wyniki_gl_na_listy_po_powiatach_csv.zip", "TERYT", "Jednostka terytorialna", None),
        ("prezydent2020t1", "prezydent2020/tura1.zip", "Kod TERYT", "Powiat", None),
        ("prezydent2020t2", "prezydent2020/tura2.zip", "Kod TERYT", "Powiat", None),
        ("prezydent2025t1", "prezydent2025/wyniki_gl_na_kandydatow_po_powiatach_csv.zip", "TERYT Powiatu", "Powiat", None),
        ("prezydent2025t2", "prezydent2025/wyniki_gl_na_kandydatow_po_powiatach_w_drugiej_turze_csv.zip", "TERYT Powiatu", "Powiat", None),
    ]
    for w, p, kod, nazwa, okr in zestaw:
        d = jeden(p)
        f, g = ramka_wynikow(d, w, kod, nazwa, okr, kol(d, WAZNE))
        F.append(f), G.append(g)
    # sejmiki 2018: powiat x okręg
    d = xls("samorzad2018/sejmiki.zip", "po-powiatach.xlsx")
    d = d[d["TERYT"].notna()]
    f, g = ramka_wynikow(d, "sejmik2018", "TERYT", "Powiat", "Nr okr.", kol(d, WAZNE))
    F.append(f), G.append(g)
    # sejmiki 2024: z protokołów obwodowych
    for _, d in csvs("samorzad2024/protokoly_po_obwodach_sejmik_wojewodztwa_csv.zip"):
        listy = {c: norm(re.sub(r"^Głosy na listę nr \d+ - |\.\d+$", "", c)) for c in d.columns if c.startswith("Głosy na listę")}
        m = d[[c for c in d.columns if not c.startswith("Głosy na")]].copy()
        j = [jednostka(k, n) for k, n in zip(m["Teryt Powiatu"], m["Powiat"])]
        baza = dict(wybory="sejmik2024", jednostka=j, okreg=num(m["Nr okręgu"]))
        F.append(pd.DataFrame(dict(baza, uprawnieni=num(m[kol(m, r"^Liczba wyborców uprawnionych")]),
                 karty_wazne=num(m[kol(m, r"^Liczba kart ważnych")]), glosy_niewazne=num(m[kol(m, r"^Liczba głosów nieważnych")]),
                 glosy_wazne=num(m[kol(m, WAZNE)]))))
        for c, n in listy.items():
            G.append(pd.DataFrame(dict(baza, komitet=n, glosy=num(d[c]))))
    S = slownik_skrotow()
    for g in G:
        s = S.get(g.wybory.iloc[0]) if len(g) else None
        if s:
            g["komitet"] = g.komitet.map(lambda n: s.get(n, n))
    k = ["wybory", "jednostka", "okreg"]
    F = pd.concat(F).groupby(k, as_index=False).sum()
    G = pd.concat(G).groupby(k + ["komitet"], as_index=False).glosy.sum()
    return F, G[G.glosy > 0]


def glosy_2024(d, kod):
    """Głosy kandydatów wraz ze skreślonymi. PKW nie podaje ich głosów, choć zaliczyła je listom.
    Odtwarzamy je dokładnie: głosy ważne w okręgu minus suma pozostałych."""
    g = num(d["Liczba głosów"])
    k = [d[kod], d["Nr okręgu"]]
    brak = num(d["Liczba głosów ważnych oddanych w okręgu"]) - g.groupby(k).transform("sum")
    skreslony = d["Liczba głosów"].isna()
    assert (brak[skreslony | (brak != 0)] >= 0).all()
    # Dwóch skreślonych w okręgu: suma trafia do pierwszego, jeśli są z tej samej listy; inaczej nie wiadomo do kogo.
    lista = d["Nazwa komitetu"].where(skreslony).groupby(k).transform("nunique")
    assert (lista[brak != 0] == 1).all()
    pierwszy = skreslony & ~d.assign(s=skreslony, a=k[0], b=k[1])[["a", "b", "s"]].duplicated()
    return g + brak.where(pierwszy, 0), skreslony


def rady(glosy_powiatow):
    """Głosy i mandaty komitetów w okręgach: sejmiki, rady powiatów, rady 66 miast."""
    out = []
    for plik, kod, organ in [("kandydaci_sejmiki_wojewodztw", "TERYT Województwa", "sejmik"),
                             ("kandydaci_rady_powiatow", "TERYT Powiatu", "rada_powiatu"),
                             ("kandydaci_rady_gmin_powyzej_20k", "TERYT Gminy", "rada_miasta")]:
        d = jeden(f"samorzad2024/{plik}_csv.zip")
        if organ == "rada_miasta":
            t = d[kod].str.zfill(6)
            d = d[(t.str[2:4].astype(int) >= 61) & (t.str[4:] == "01")]
        out.append(pd.DataFrame(dict(rok=2024, organ=organ, kod=d[kod].str.zfill(6), okreg=num(d["Nr okręgu"]),
                   komitet=d["Nazwa komitetu"].map(norm), glosy=glosy_2024(d, kod)[0],
                   mandaty=(d["Czy uzyskał mandat"].str.strip() == "Tak").astype(int))))
    d = xls("samorzad2018/rady.zip", "kand-rady.xlsx")
    org = {"województwo": "sejmik", "powiat": "rada_powiatu"}
    out.append(pd.DataFrame(dict(rok=2018, organ=d["Szczebel"].map(org).fillna("rada_miasta"), kod=d["TERYT"].str.zfill(6),
               okreg=num(d["Nr okr."]), komitet=d["Komitet"].map(norm), glosy=num(d["Liczba głosów"]),
               mandaty=(d["Mandat"] == "T").astype(int))))
    r = pd.concat(out)
    r = r[(r.organ != "rada_miasta") | (r.kod.str[2:4].astype(int) >= 61) & (r.kod.str[4:] == "01")]
    r["jednostka"] = r.kod.where(r.organ != "sejmik", r.kod.str[:2]).str[:4]
    k = ["rok", "organ", "jednostka", "okreg", "komitet"]
    r = r.groupby(k, as_index=False)[["glosy", "mandaty"]].sum()
    # W sejmikach mamy pełne głosy list z protokołów powiatowych, razem z kandydatami skreślonymi.
    g = glosy_powiatow[glosy_powiatow.wybory.str.startswith("sejmik")]
    g = g.assign(rok=g.wybory.str[-4:].astype(int), organ="sejmik", jednostka=g.jednostka.str[:2]).groupby(k).glosy.sum()
    s = r.organ == "sejmik"
    # Warszawa w 2018 r. ma w protokole jeden wiersz na trzy okręgi: tam zostaje suma kandydatów (zgodna z protokołem).
    pelne = g.reindex(pd.MultiIndex.from_frame(r.loc[s, k]))
    r.loc[s, "glosy"] = pelne.fillna(pd.Series(r.loc[s, "glosy"].to_numpy(), pelne.index)).to_numpy()
    return r.astype({"glosy": "int64"})


def prezydenci_miast():
    out = []
    for t, p in [(1, "kandydaci_wbp"), (2, "kandydaci_wbp2")]:
        d = jeden(f"samorzad2024/{p}_csv.zip")
        out.append(pd.DataFrame(dict(rok=2024, tura=t, teryt=d["TERYT"].str.zfill(6), komitet=d["Nazwa komitetu"].map(norm),
                   partyjny=~d["Przynależność do partii"].fillna("nie").str.startswith("nie"), wiek=num(d["Wiek"]), plec=d["Płeć"].str[0],
                   glosy=num(d["Liczba głosów"]), wybrany=d["Czy uzyskał mandat"].str.strip() == "Tak")))
    for t, p in [(1, "kand-wbp-I-tura.xlsx"), (2, "kand-wbp-II-tura.xlsx")]:
        d = xls("samorzad2018/wbp.zip", p)
        out.append(pd.DataFrame(dict(rok=2018, tura=t, teryt=d["TERYT"].str.zfill(6), komitet=d[kol(d, "^Komitet")].map(norm),
                   partyjny=d["Członek partii"].notna() & ~d["Członek partii"].fillna("").str.startswith("nie"), wiek=num(d["Wiek"]), plec=d["Płeć"].str[0],
                   glosy=num(d['Głosy "za"']), wybrany=d["Wybrany"] == "Tak")))
    r = pd.concat(out)
    r = r[(r.teryt.str[2:4].astype(int) >= 61) & (r.teryt.str[4:] == "01")].copy()
    r.insert(2, "jednostka", r.teryt.str[:4])
    return r.drop(columns="teryt").sort_values(["rok", "jednostka", "tura", "glosy"], ascending=[True, True, True, False])


def senat():
    out = []
    for rok in (2019, 2023):
        kand = jeden(f"sejmsenat{rok}/kandydaci_senat_csv.zip")
        im = kand["Nazwisko i imiona"] if rok == 2023 else kand["Imiona"] + " " + kand["Nazwisko"]
        klucz = lambda s: " ".join(sorted(s.upper().split()))
        kand = kand.assign(k=im.map(klucz), o=num(kand["Nr okręgu"]))
        info = {(o, k): (norm(n), m.strip() == "Tak", int(g)) for o, k, n, m, g in
                zip(kand.o, kand.k, kand["Nazwa komitetu"], kand["Czy przyznano mandat"], num(kand["Liczba głosów"]))}
        assert len(info) == len(kand)
        plik = "wyniki_gl_na_kandydatow_po_powiatach_senat" if rok == 2023 else "wyniki_gl_na_kand_po_powiatach_senat"
        for n, d in csvs(f"sejmsenat{rok}/{plik}_csv.zip"):
            o = int(re.search(r"okr(?:eg)?_(\d+)_", n.split("/")[-1]).group(1))
            j = [jednostka(k, x) for k, x in zip(d[kol(d, "TERYT")], d["Powiat"])]
            trafione = 0
            for c in d.columns:
                q = info.get((o, klucz(re.split(r" - (?:K+W+|KOMITET|KOALICYJNY) ", c)[0])))
                if q:
                    trafione += 1
                    out.append(pd.DataFrame(dict(rok=rok, okreg=o, jednostka=j, kandydat=trafione, komitet=q[0], wybrany=q[1], glosy=num(d[c]), suma_pkw=q[2])))
            assert trafione == (kand.o == o).sum(), (rok, o, trafione)
    return pd.concat(out)


def kandydaci():
    """Głosy na kandydatów z list, bez nazwisk (decyzja 15): sprawdzenie, kto z listy bierze mandat."""
    out = []
    for w, plik, kod, pierwszy in [
        ("sejm2019", "sejmsenat2019/kandydaci_sejm", None, None), ("sejm2023", "sejmsenat2023/kandydaci_sejm", None, None),
        ("pe2019", "pe2019/kandydaci", None, None), ("pe2024", "pe2024/kandydaci", None, None),
        ("sejmik2024", "samorzad2024/kandydaci_sejmiki_wojewodztw", "TERYT Województwa", 2),
        ("rada_powiatu2024", "samorzad2024/kandydaci_rady_powiatow", "TERYT Powiatu", 4),
        ("rada_miasta2024", "samorzad2024/kandydaci_rady_gmin_powyzej_20k", "TERYT Gminy", 4),
    ]:
        d = jeden(f"{plik}_csv.zip")
        k = d[kod].str.zfill(6) if kod else None
        if w == "rada_miasta2024":
            m = (k.str[2:4].astype(int) >= 61) & (k.str[4:] == "01")
            d, k = d[m], k[m]
        g, skreslony = glosy_2024(d, kod) if kod else (num(d["Liczba głosów"]), False)
        out.append(pd.DataFrame(dict(
            wybory=w, jednostka=k.str[:pierwszy] if kod else "PL", okreg=num(d[kol(d, r"^(Nr|Numer) okręgu")]),
            komitet=d[kol(d, "^Nazwa komitetu", "^Nazwa$")].map(norm), pozycja=num(d[kol(d, "^Pozycja na liście", "^Numer na liście")]),
            plec=d["Płeć"].str[0].str.upper(), glosy=g, skreslony=skreslony,
            mandat=(d[kol(d, "^Czy ")].str.strip() == "Tak").astype(int))))
    r = pd.concat(out).astype({"skreslony": int})
    return r.sort_values(["wybory", "jednostka", "okreg", "komitet", "pozycja"])


def okregi():
    out = []
    for rok in (2019, 2023):
        d = jeden(f"sejmsenat{rok}/okregi_sejm_csv.zip")
        out.append(pd.DataFrame(dict(wybory=f"sejm{rok}", jednostka="PL", okreg=num(d["Numer okręgu"]), mandaty=num(d["Liczba mandatów"]), mieszkancy=num(d["Mieszkańcy"]), opis=d["Opis granic"])))
        d = jeden(f"sejmsenat{rok}/okregi_senat_csv.zip")
        out.append(pd.DataFrame(dict(wybory=f"senat{rok}", jednostka="PL", okreg=num(d["Numer okręgu"]), mandaty=1, mieszkancy=num(d["Mieszkańcy"]), opis=d["Opis granic"])))
    for rok in (2019, 2024):
        d = jeden(f"pe{rok}/okregi_csv.zip")
        # mandaty PE nie są przypisane do okręgów z góry
        out.append(pd.DataFrame(dict(wybory=f"pe{rok}", jednostka="PL", okreg=num(d["Numer okręgu"]), mandaty=0, mieszkancy=num(d["Mieszkańcy"]), opis=d["Opis granic"])))
    for plik, kod, w in [("okregi_sejmiki_wojewodztw", "TERYT Województwa", "sejmik2024"), ("okregi_rady_powiatow", "TERYT Powiatu", "rada_powiatu2024"), ("okregi_rady_gmin", "TERYT Gminy", "rada_miasta2024")]:
        d = jeden(f"samorzad2024/{plik}_csv.zip")
        k = d[kod].str.zfill(6)
        if w == "rada_miasta2024":
            m = (k.str[2:4].astype(int) >= 61) & (k.str[4:] == "01") & d["Wybierany organ"].str.startswith(("Rada M", "Rada m"))
            d, k = d[m], k[m]
        out.append(pd.DataFrame(dict(wybory=w, jednostka=k.str[: 2 if w == "sejmik2024" else 4], okreg=num(d["Numer okręgu"]), mandaty=num(d["Liczba mandatów"]), mieszkancy=num(d["Mieszkańcy"]), opis=d["Opis granic"])))
    r = pd.concat(out)
    r["opis"] = r.opis.str.replace(r"\s+", " ", regex=True).str.strip()
    # opisy granic gmin i osiedli nie są potrzebne w radach powiatów i miast
    r.loc[r.wybory.str.startswith("rada_"), "opis"] = ""
    return r


def main():
    F, G = krajowe()
    R, P, S, O = rady(G), prezydenci_miast(), senat(), okregi()
    nazwy = []
    for df, klucz in [(G, "wybory"), (R.assign(wybory=R.organ + R.rok.astype(str)), "wybory"), (S.assign(wybory="senat" + S.rok.astype(str)), "wybory"),
                      (P.assign(wybory="prezydent_miasta" + P.rok.astype(str)), "wybory")]:
        df = df[~df[klucz].str.startswith("prezydent20")]
        nazwy.append(df[[klucz, "komitet"]].drop_duplicates())
    K = pd.concat(nazwy).drop_duplicates()
    K["typ"], K["partia"] = K.komitet.map(typ_komitetu), K.komitet.map(partia)
    d = OUT / "wybory"
    zapisz(F, d / "frekwencja.csv"), zapisz(G, d / "glosy_powiaty.csv"), zapisz(R, d / "rady.csv")
    zapisz(kandydaci(), d / "kandydaci.csv")
    zapisz(P, d / "prezydenci_miast.csv"), zapisz(S, d / "senat.csv"), zapisz(O, d / "okregi.csv"), zapisz(K.sort_values(["wybory", "komitet"]), d / "komitety.csv")


if __name__ == "__main__":
    main()
