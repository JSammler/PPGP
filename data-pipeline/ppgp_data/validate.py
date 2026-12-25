"""Kontrola danych. Wynik: docs/DATA_QUALITY.md; kod wyjścia 1, gdy coś się nie zgadza."""
import json
import re
import subprocess
import sys

import pandas as pd

from common import OUT, RAW, ROOT

STATUSY = {"ZMIERZONE", "OSZACOWANE", "ZAŁOŻENIE"}
OBWIESZCZENIA = {"sejm2019": "Dz.U. 2019 poz. 1955", "sejm2023": "Dz.U. 2023 poz. 2234", "pe2019": "Dz.U. 2019 poz. 989", "pe2024": "Dz.U. 2024 poz. 853",
                 "prezydent2020t1": "Dz.U. 2020 poz. 1163", "prezydent2020t2": "Dz.U. 2020 poz. 1238", "prezydent2025t1": "Dz.U. 2025 poz. 652",
                 "prezydent2025t2": "Dz.U. 2025 poz. 714", "sejmik2018": "Dz.U. 2018 poz. 2069", "sejmik2024": "Dz.U. 2024 poz. 543"}
MANDATY = {"sejm2023": dict(pis=194, ko=157, td=65, lewica=26, konfederacja=18), "sejm2019": dict(pis=235, ko=134, lewica=49, psl=30, konfederacja=11, mn=1),
           "pe2024": dict(ko=21, pis=20, konfederacja=6, td=3, lewica=3), "pe2019": dict(pis=27, ke=22, wiosna=3)}

# Obwieszczenie podaje w skali kraju 20 139 głosów, ale jego własne wyniki okręgów (3054 + 1596 + 5460 + 3950 + 6248) dają 20 308
WYJATKI = {("pe2024", "KOMITET WYBORCZY NORMALNY KRAJ"): (20308, "Normalny Kraj 20 308 zamiast 20 139: niespójność wewnątrz obwieszczenia")}


def wczytaj(n):
    return pd.read_csv(OUT / n, dtype={"jednostka": str, "teryt": str, "woj": str, "okreg_senat": str, "okreg_sejmik": str})


def pochodzenie(prov, naglowki):
    """Zwraca listę błędów: pliki i kolumny bez źródła albo statusu."""
    b = [f"{f}: brak opisu pochodzenia" for f in naglowki if f not in prov] + [f"{f}: opis bez pliku" for f in prov if f not in naglowki]
    for f, p in prov.items():
        if not p.get("zrodlo"):
            b.append(f"{f}: brak źródła")
        for s in [p.get("status"), *(k[0] for k in p.get("kolumny", {}).values())]:
            if s not in STATUSY:
                b.append(f"{f}: zły status {s}")
        if (p.get("status") != "ZMIERZONE" and not p.get("uwaga")) or any(len(k) < 2 or not k[1] for k in p.get("kolumny", {}).values()):
            b.append(f"{f}: szacunek lub założenie bez opisu metody")
        b += [f"{f}: nie ma kolumny {k}" for k in p.get("kolumny", {}) if k not in naglowki.get(f, [])]
    return b


def dhondt(glosy, mandaty):
    """Równe ilorazy: pierwszeństwo listy z większą liczbą głosów (art. 232 § 2 KW)."""
    il = sorted(((g / d, g, k) for k, g in glosy.items() for d in range(1, mandaty + 1)), reverse=True)[:mandaty]
    w = dict.fromkeys(glosy, 0)
    for *_, k in il:
        w[k] += 1
    return w


def mandaty(G, K, O, wybory):
    g = G[G.wybory == wybory].merge(K, on=["wybory", "komitet"], validate="m:1")
    kraj = g.groupby("komitet").glosy.sum() / g.glosy.sum()
    x = K[K.wybory == wybory].set_index("komitet")
    ok = [k for k, v in kraj.items() if v >= (0.08 if x.typ[k] == "koalicja" and wybory.startswith("sejm") else 0.05) or x.partia[k] == "mn"]
    g = g[g.komitet.isin(ok)]
    suma = {}
    if wybory.startswith("pe"):
        czesci = [(g.groupby("komitet").glosy.sum().to_dict(), {"pe2019": 52, "pe2024": 53}[wybory])]
    else:
        m = O[O.wybory == "sejm2023"].set_index("okreg").mandaty
        o = okregi_sejm(g) if wybory == "sejm2019" else g
        czesci = [(q.groupby("komitet").glosy.sum().to_dict(), int(m[i])) for i, q in o.groupby("okreg")]
    for gl, n in czesci:
        for k, v in dhondt(gl, n).items():
            if v:
                suma[x.partia[k]] = suma.get(x.partia[k], 0) + v
    return suma


def okregi_sejm(g):
    """Protokoły z 2019 r. nie mają numeru okręgu; okręgi sejmowe nie zmieniły się do 2023 r."""
    f = wczytaj("wybory/frekwencja.csv")
    return g.drop(columns="okreg").merge(f[f.wybory == "sejm2023"][["jednostka", "okreg"]], on="jednostka", validate="m:1")


def kontrole():
    G, F, K, O, R, P, S = (wczytaj(f"wybory/{n}.csv") for n in ("glosy_powiaty", "frekwencja", "komitety", "okregi", "rady", "prezydenci_miast", "senat"))
    J, L, W = wczytaj("jednostki/powiaty.csv"), wczytaj("spoleczenstwo/powiaty.csv"), wczytaj("spoleczenstwo/wiek.csv")
    prov = json.loads((ROOT / "data-pipeline/provenance.json").read_text())
    nagl = {str(p.relative_to(OUT)): (list(pd.read_csv(p, nrows=0)) if p.suffix == ".csv" else []) for p in OUT.rglob("*") if p.is_file()}
    b = pochodzenie(prov, nagl)
    yield "Każdy plik i kolumna mają źródło i status", not b, "; ".join(b) or f"{len(prov)} plików"

    for w, dz in OBWIESZCZENIA.items():
        t = subprocess.run(["pdftotext", "-layout", str(RAW / f"obwieszczenia/{w.replace('sejmik', 'rady')}.pdf"), "-"], capture_output=True, text=True, check=True).stdout
        n = {int(re.sub(r"\D", "", x)) for x in re.findall(r"(?<!\d)\d{1,3}(?: \d{3})+(?!\d)", re.sub(r"\s+", " ", t))}
        k = G[G.wybory == w].groupby("komitet").glosy.sum()
        k = k[k >= 1000] if not w.startswith("sejmik") else k[:0]   # obwieszczenia o radach nie podają wyników komitetów do sejmików
        u = F[F.wybory == w][["uprawnieni", "glosy_niewazne", "glosy_wazne"]].sum()
        zle = [str(x) for x, v in {**k, **u}.items() if int(v) not in n and WYJATKI.get((w, x), (None,))[0] != v]
        wyj = "".join("; wyjątek: " + o for (a, _), (_, o) in WYJATKI.items() if a == w)
        yield f"{w}: suma powiatów = obwieszczenie PKW", not zle, f"{dz}; " + (", ".join(zle) or (f"{len(k)} komitetów, " if len(k) else "") + "uprawnieni, głosy ważne i nieważne" + wyj)
    s = G.groupby(["wybory", "jednostka", "okreg"]).glosy.sum()
    f = F.set_index(["wybory", "jednostka", "okreg"]).glosy_wazne
    yield "W każdym powiecie głosy na komitety = głosy ważne", s.sort_index().equals(f.sort_index()) or bool((s.reindex(f.index) == f).all()), f"{len(f)} wierszy"
    d = [n for n, x, k in (("głosy", G, ["wybory", "jednostka", "okreg", "komitet"]), ("frekwencja", F, ["wybory", "jednostka", "okreg"]), ("powiaty", J, ["teryt"]),
                          ("rady", R, ["rok", "organ", "jednostka", "okreg", "komitet"]), ("wiek", W, ["teryt", "plec", "wiek"])) if x.duplicated(k).any()]
    yield "Brak powtórzonych wierszy", not d, ", ".join(d) or "5 tabel"
    braki = [w for w, x in F.groupby("wybory") if set(x.jednostka) - {"zagranica", "statki"} != set(J.teryt)]
    yield "Każde wybory obejmują 380 powiatów", not braki and len(J) == 380, ", ".join(braki) or f"{F.wybory.nunique()} głosowań"

    for w, cel in MANDATY.items():
        m = mandaty(G, K, O, w)
        yield f"{w}: podział mandatów z głosów = wynik oficjalny", m == cel, ", ".join(f"{k} {v}" for k, v in sorted(m.items(), key=lambda x: -x[1]))
    q = R.groupby(["rok", "organ"]).mandaty.sum()
    yield "Sejmiki: 552 mandaty w 2018 i 2024", q[2018, "sejmik"] == q[2024, "sejmik"] == 552, ""
    a = R[R.rok == 2024].groupby(["organ", "jednostka", "okreg"]).mandaty.sum()
    c = O[O.wybory.isin(["sejmik2024", "rada_powiatu2024", "rada_miasta2024"])].assign(organ=lambda x: x.wybory.str[:-4]).set_index(["organ", "jednostka", "okreg"]).mandaty
    zle = pd.concat([a, c], axis=1, keys=["a", "c"]).query("not (a == c)")
    yield "Rady 2024: obsadzone mandaty = mandaty w okręgach", zle.empty, f"{len(c)} okręgów" if zle.empty else f"{len(zle)} niezgodnych: {zle.index[:4].tolist()}"
    zw = P[P.wybrany].groupby(["rok", "jednostka"]).size()
    yield "Prezydenci: po jednym zwycięzcy w 66 miastach", len(zw) == 132 and (zw == 1).all(), "2018 i 2024"
    zs = S[S.wybrany].drop_duplicates(["rok", "okreg", "kandydat"]).groupby("rok").okreg.agg(["size", "nunique"])
    ks = S.groupby(["rok", "okreg", "kandydat"]).agg(g=("glosy", "sum"), p=("suma_pkw", "first"))
    yield "Senat: 100 zwycięzców, sumy powiatów = suma PKW", (zs == 100).all().all() and (ks.g == ks.p).all(), "2019 i 2023"

    ws = W.groupby("teryt").osoby.sum()
    yield "Grupy wieku sumują się do ludności powiatu", (ws == L.set_index("teryt").ludnosc).all() and len(ws) == 380, f"razem {ws.sum():,}".replace(",", " ")
    dor = W[W.wiek != "0-17"].groupby("teryt").osoby.sum()
    up = F[(F.wybory == "prezydent2025t2")].set_index("jednostka").uprawnieni.reindex(dor.index)
    r = up / dor
    yield "Uprawnieni do głosowania to 70-115% dorosłych w każdym powiecie", r.between(.7, 1.15).all(), f"od {r.min():.0%} do {r.max():.0%}"
    zakres = L.stopa_bezrobocia.between(0.5, 30) & L.placa_mediana.between(4806, 15000) & L.katolicy.between(0, 1) & L.udzial_miast.between(0, 1)
    yield "Wskaźniki powiatów w sensownych granicach", bool(zakres.all()), ""

    B, M = wczytaj("spoleczenstwo/budzety_powiatow.csv"), wczytaj("makro/samorzady.csv")
    ziemskie = {t for t in J.teryt if int(t[2:]) < 61}
    lud = L.set_index("teryt").ludnosc
    kraj = M[(M.rodzaj == "powiaty") & (M.rok == 2025)].set_index("pozycja").mln_zl
    b = B.set_index("teryt")
    roz = {k: (b[k] * lud.reindex(b.index)).sum() / 1e6 / kraj[k] - 1 for k in ("dochody", "wydatki", "dochody_wlasne", "udzial_pit", "udzial_cit")}
    yield "Budżety 314 powiatów ziemskich = suma krajowa GUS (±1%)", set(B.teryt) == ziemskie and B.teryt.is_unique and max(map(abs, roz.values())) < .01, ", ".join(f"{k} {v:+.1%}" for k, v in roz.items()) + "; różnica z innej daty liczby ludności"
    skl = b.dochody_wlasne.lt(b.dochody) & (b.udzial_pit + b.udzial_cit).le(b.dochody_wlasne) & (b.wydatki_oswiata + b.wydatki_kultura).lt(b.wydatki) & b.wydatki_inwestycyjne.lt(b.wydatki)
    yield "Budżety powiatów: części nie przekraczają całości", bool(skl.all()), "" if skl.all() else ", ".join(skl.index[~skl])

    kl, po = wczytaj("polityka/sejm_kluby.csv"), wczytaj("polityka/sejm_poslowie_okregi.csv")
    m = O[O.wybory == "sejm2023"].set_index("okreg").mandaty
    yield "Sejm: 460 posłów, kluby i okręgi zgodne", kl.poslowie.sum() == 460 and (po.groupby("okreg").poslowie.sum() == m).all() and po.groupby("klub").poslowie.sum().to_dict() == kl.set_index("klub").poslowie.to_dict(), ""
    c, a = wczytaj("polityka/sondaze_cbos.csv"), wczytaj("polityka/sondaze_wszystkie.csv")
    x = a[a.pracownia == "CBOS"].assign(miesiac=lambda d: d.koniec_badania.str[:7]).merge(c, on=["miesiac", "partia"])
    x = x[x.partia != "inne"]   # Wikipedia dolicza tu Centrum
    yield "Sondaże CBOS z zestawienia = oryginały CBOS", len(x) > 80 and (x.proc_x - x.proc_y).abs().max() < .051, f"{len(x)} liczb"
    u = wczytaj("polityka/subwencje_wykonanie_2025.csv").pivot(index="pozycja", columns="partia", values="zl")
    rozn = (u.loc["wydatki_razem"] - u.drop(["wydatki_razem", "otrzymana_subwencja"]).sum()).abs().max()
    yield "Subwencje 2025: pozycje sumują się do wydatków", rozn <= 10, f"największa różnica {rozn} zł (ucięte grosze)"


UWAGI = """
## Znane ograniczenia

- **Wykształcenie:** mamy je dla województw z podziałem na miasto i wieś (NSP 2021). Dane powiatowe są tylko w Banku Danych Lokalnych GUS, który odrzuca teraz zapytania.
- **Budżety 66 miast na prawach powiatu:** brak danych dla poszczególnych miast, mamy tylko ich sumę krajową. Budżety 314 powiatów ziemskich są (BDL, 2025), ale bez budżetów gmin.
- **Mieszkania w powiatach:** brak, dane są tylko w BDL.
- **Sejmiki 2024:** pliki kandydatów nie zawierają głosów na osoby skreślone, więc 5 list ma tam trochę mniej głosów niż w protokołach. Do podziału mandatów służą protokoły (`glosy_powiaty.csv`).
- **Warszawa 2018, sejmik:** protokoły dzielą miasto na 3 okręgi, a dane mamy łącznie (okręg 0). Wyniki dla okręgów są w `rady.csv`.
- **Mapa:** granice pochodzą ze starszej wersji PRG i są uproszczone.
- **Pozycje partii:** CHES 2024 nie obejmuje Rozwoju Plus, Konfederacji Korony Polskiej ani Centrum. Na etapie 2 dostaną wartości `ZAŁOŻENIE` z opisem.
- **Wyniki prezydenckie:** kolumna `komitet` zawiera nazwiska kandydatów, zgodnie z oficjalnym wynikiem.
"""


def main():
    w = list(kontrole())
    prov = json.loads((ROOT / "data-pipeline/provenance.json").read_text())
    t = ["# Jakość danych", "", "Plik tworzy `data-pipeline/ppgp_data/validate.py`. Nie edytować ręcznie.", "",
         f"**Kontrole: {sum(bool(x[1]) for x in w)} z {len(w)} zaliczone.**", "", "| Wynik | Kontrola | Szczegóły |", "|---|---|---|"]
    t += [f"| {'✅' if ok else '❌'} | {n} | {s} |" for n, ok, s in w]
    t += [UWAGI, "## Pochodzenie plików", "", "| Plik w `data/processed` | Status | Źródło | Uwagi |", "|---|---|---|---|"]
    for f, p in prov.items():
        kol = "; ".join(f"`{k}`: {v[0]}. {v[1]}" for k, v in p.get("kolumny", {}).items())
        t.append(f"| {f} | {p['status']} | {p['zrodlo']} | {' '.join(x for x in (p.get('uwaga', ''), kol) if x)} |")
    (ROOT / "docs/DATA_QUALITY.md").write_text("\n".join(t) + "\n")
    for n, ok, s in w:
        if not ok:
            print("NIEZGODNE:", n, "|", s)
    print(f"kontrole: {sum(bool(x[1]) for x in w)}/{len(w)}")
    sys.exit(not all(x[1] for x in w))


if __name__ == "__main__":
    main()
