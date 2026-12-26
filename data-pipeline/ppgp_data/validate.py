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


def clean_wynik(G, K):
    """Udziały ugrupowań, które exit poll podaje osobno, w głosach ważnych."""
    g = G[G.wybory.isin(["sejm2019", "sejm2023", "pe2024"])].merge(K, on=["wybory", "komitet"])
    u = g.groupby(["wybory", "partia"]).glosy.sum() / g.groupby("wybory").glosy.sum() * 100
    return {i: v for i, v in u.items() if i[1] in ("pis", "ko", "lewica", "konfederacja")}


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

    B, M = wczytaj("spoleczenstwo/budzety.csv"), wczytaj("makro/samorzady.csv")
    miasta = {t for t in J.teryt if int(t[2:]) > 60}
    lud = L.set_index("teryt").ludnosc
    for r, n, maks, jedn in (("powiat", "powiaty", .01, set(J.teryt) - miasta), ("gminy", "gminy", .01, set(J.teryt) - miasta), ("miasto", "miasta_na_prawach_powiatu", .01, miasta)):
        b = B[B.rodzaj == r].set_index("teryt")
        kraj = M[(M.rodzaj == n) & (M.rok == 2025)].set_index("pozycja").mln_zl
        roz = {k: (b[k] * lud.reindex(b.index)).sum() / 1e6 / kraj[k] - 1 for k in ("dochody", "wydatki", "dochody_wlasne", "udzial_pit", "udzial_cit")}
        yield f"Budżety 2025, {n}: suma jednostek = suma krajowa GUS (±{maks:.0%})", set(b.index) == jedn and b.index.is_unique and max(map(abs, roz.values())) < maks, f"{len(b)} jednostek; " + ", ".join(f"{k} {v:+.1%}" for k, v in roz.items()) + "; różnica z innej daty liczby ludności"
    skl = B.dochody_wlasne.le(B.dochody) & (B.udzial_pit + B.udzial_cit + B.podatki_lokalne.fillna(0)).le(B.dochody_wlasne) & (B.wydatki_oswiata + B.wydatki_kultura).lt(B.wydatki) & B.wydatki_inwestycyjne.lt(B.wydatki)
    yield "Budżety 2025: części nie przekraczają całości", bool(skl.all()), "" if skl.all() else ", ".join(B.teryt[~skl])
    E, V = wczytaj("spoleczenstwo/wyksztalcenie_powiaty.csv"), wczytaj("spoleczenstwo/wyksztalcenie_wojewodztwa.csv")
    x = E.pivot(index=["teryt", "miejsce"], columns="poziom", values="osoby")
    y = x.drop(columns="ogolem").sum(axis=1)
    yield "Wykształcenie: poziomy oraz miasto i wieś sumują się do ogółu", (y == x.ogolem).all() and (x.xs("miasta", level=1) + x.xs("wies", level=1) == x.xs("ogolem", level=1)).all().all() and E.teryt.nunique() == 380, "380 powiatów"
    a = x.xs("ogolem", level=1).groupby(J.set_index("teryt").wojewodztwo).sum()
    c = V[(V.plec == "mk") & (V.miejsce == "ogolem")].pivot(index="wojewodztwo", columns="poziom", values="osoby").reindex(a.index)
    m = (a.div(a.ogolem, axis=0) - c.div(c.ogolem, axis=0)).abs().max().max()
    yield "Wykształcenie: struktura powiatów = tabela wojewódzka (±0,5 pkt proc.)", m < .005, f"największa różnica {100 * m:.2f} pkt proc.; osób {a.ogolem.sum() / c.ogolem.sum():.1%} tabeli wojewódzkiej"
    H = wczytaj("spoleczenstwo/mieszkania.csv")
    yield "Mieszkania 2025: suma powiatów = GUS (208 297)", H.mieszkania.sum() == 208297 and set(H.teryt) == set(J.teryt), ""

    kl, po = wczytaj("polityka/sejm_kluby.csv"), wczytaj("polityka/sejm_poslowie_okregi.csv")
    m = O[O.wybory == "sejm2023"].set_index("okreg").mandaty
    yield "Sejm: 460 posłów, kluby i okręgi zgodne", kl.poslowie.sum() == 460 and (po.groupby("okreg").poslowie.sum() == m).all() and po.groupby("klub").poslowie.sum().to_dict() == kl.set_index("klub").poslowie.to_dict(), ""
    c, a = wczytaj("polityka/sondaze_cbos.csv"), wczytaj("polityka/sondaze_wszystkie.csv")
    x = a[a.pracownia == "CBOS"].assign(miesiac=lambda d: d.koniec_badania.str[:7]).merge(c, on=["miesiac", "partia"])
    x = x[x.partia != "inne"]   # Wikipedia dolicza tu Centrum
    yield "Sondaże CBOS z zestawienia = oryginały CBOS", len(x) > 80 and (x.proc_x - x.proc_y).abs().max() < .051, f"{len(x)} liczb"
    r = wczytaj("polityka/sondaze_miesieczne.csv")
    sumy = r.groupby("miesiac").udzial.sum()
    yield "Sondaże miesięczne 1997-2026: sumy blisko 100%", len(sumy) > 330 and sumy.between(80, 112).mean() > .97, f"{len(sumy)} miesięcy, {sumy.min():.0f}-{sumy.max():.0f}%"
    ost = r[r.miesiac < "2001-10"].groupby("partia").last().udzial
    yield "Sondaże miesięczne: wrzesień 2001 blisko wyniku wyborów (lewica 41%)", abs(ost["lewica"] - 41) < 8, f"lewica {ost['lewica']}%"
    u = wczytaj("polityka/subwencje_wykonanie_2025.csv").pivot(index="pozycja", columns="partia", values="zl")
    rozn = (u.loc["wydatki_razem"] - u.drop(["wydatki_razem", "otrzymana_subwencja"]).sum()).abs().max()
    yield "Subwencje 2025: pozycje sumują się do wydatków", rozn <= 10, f"największa różnica {rozn} zł (ucięte grosze)"

    e = wczytaj("polityka/exit_poll.csv")
    x = e[e.partia != "frekwencja"].groupby(["wybory", "grupa", "kategoria"]).proc.sum()
    yield "Exit poll: udziały w każdej grupie sumują się do 88-100,5%", x.between(88, 100.5).all(), f"{len(x)} grup, najmniej {x.min():.1f}; reszta to mniejsze komitety"
    k = clean_wynik(G, K)
    r = max(abs(e[(e.wybory == w) & (e.kategoria == "ogol") & (e.partia == p)].proc.iloc[0] - v) for (w, p), v in k.items())
    yield "Exit poll: ogółem blisko wyniku PKW (±2 pkt)", r <= 2, f"największa różnica {r:.1f} pkt"
    d = wczytaj("spoleczenstwo/wiek_wyborcy.csv").osoby.sum()
    yield "Dorośli w grupach wieku modelu = dorośli GUS", d == W[W.wiek != "0-17"].osoby.sum(), f"{d:,}".replace(",", " ")
    pi = wczytaj("spoleczenstwo/wiek_pieciolatki.csv")
    sw = json.loads((OUT / "model/swiat.json").read_text())
    kraj = pi.groupby("od_lat").osoby.sum()
    yield "Pięciolatki: suma = ludność powiatów (±0,5%)", abs(pi.osoby.sum() / wczytaj("spoleczenstwo/powiaty.csv").ludnosc.sum() - 1) < .005, ""
    zg = float((kraj.values * sw["umieralnosc"]).sum())
    yield "Umieralność z Eurostatu daje zgony blisko GUS (2 × I półrocze 2026, ±8%)", abs(zg / (2 * wczytaj("spoleczenstwo/powiaty.csv").zgony.sum()) - 1) < .08, f"{zg:,.0f} rocznie".replace(",", " ")
    yield "Okręgi senackie: części 4 podzielonych miast sumują się do 1", all(abs(sum(c["udzial"] for c in m.values()) - 1) < .001 for m in sw["podzieloneJednostki"].values()) and len(sw["podzieloneJednostki"]) == 4, ""
    sam = json.loads((OUT / "model/samorzad.json").read_text())
    ile = {r: [x for x in sam if x["rodzaj"] == r] for r in ("region", "powiat", "miasto")}
    radni = {r: sum(sum(x["sklad"].values()) for x in v) for r, v in ile.items()}
    yield "Samorząd na starcie: 16 + 314 + 66 jednostek i komplet radnych", [len(v) for v in ile.values()] == [16, 314, 66] and radni == dict(region=552, powiat=6170, miasto=1685), str(radni)
    yield "Samorząd na starcie: okręgi sumują się do rad, a koalicje województw mają większość", all(sum(o["m"] for o in x["okregi"]) == sum(x["sklad"].values()) for x in sam) and all(2 * sum(x["sklad"][p] for p in x["zarzad"]) > sum(x["sklad"].values()) for x in ile["region"]), ""
    ue = json.loads((OUT / "model/ue.json").read_text())
    nasi = {g: sum(v.get(g, 0) for v in ue["delegacja"].values()) for g in ue["grupy"]}
    yield "Unia na starcie: 27 państw, 710-720 obsadzonych mandatów, delegacja Polski zgodna z grupami PE", len(ue["panstwa"]) == 27 and 710 <= sum(sum(x["poslowie"].values()) for x in ue["panstwa"]) <= 720 and all(nasi[g] == n for g, n in next(x for x in ue["panstwa"] if x["id"] == "PL")["poslowie"].items()), f"posłów {sum(sum(x['poslowie'].values()) for x in ue['panstwa'])}, ludność {sum(x['ludnosc'] for x in ue['panstwa']) / 1e6:.1f} mln"
    t = json.loads((OUT / "model/test_prognozy.json").read_text())
    for w, n in (("pe2024", "PE 2024"), ("sejmik2024", "sejmiki 2024")):
        for c, cn in (("znany_wynik_krajowy", "przy znanym wyniku krajowym"), ("z_sondazy", "z sondaży")):
            a, b = t[w][c]["model"]["sredni"], t[w][c]["rowne_przesuniecie"]["sredni"]
            yield f"Test prognozy, {n}, {cn}: model lepszy od równego przesunięcia", a < b, f"średni błąd {a} wobec {b} pkt proc."


UWAGI = """
## Znane ograniczenia

- **Wykształcenie w powiatach:** tabela BDL obejmuje 32,0 mln osób, a tabela wojewódzka 32,9 mln. Najpewniej pomija osoby przebywające długo za granicą (różnica jest największa w regionach emigracji). W modelu używać odsetków, nie liczb. Brak podziału na płeć i wiek.
- **Budżety samorządów:** w zł na mieszkańca, za 2025 r. Gminy są zsumowane w granicach powiatu.
- **Sejmiki 2024:** pliki kandydatów nie zawierają głosów na osoby skreślone, więc 5 list ma tam trochę mniej głosów niż w protokołach. Do podziału mandatów służą protokoły (`glosy_powiaty.csv`).
- **Warszawa 2018, sejmik:** protokoły dzielą miasto na 3 okręgi, a dane mamy łącznie (okręg 0). Wyniki dla okręgów są w `rady.csv`.
- **Mapa:** granice pochodzą ze starszej wersji PRG i są uproszczone.
- **Pozycje partii:** CHES 2024 nie obejmuje Rozwoju Plus, Konfederacji Korony Polskiej ani Centrum. Rozwój Plus i KKP mają w modelu wartości szacowane (`docs/MODEL.md`), Centrum nie jest osobną partią w modelu.
- **Wyniki prezydenckie:** kolumna `komitet` zawiera nazwiska kandydatów, zgodnie z oficjalnym wynikiem.
- **Ważność tematów według elektoratów:** odczytana z położenia punktów na wykresie CBOS, bo komunikat nie podaje tabeli.
- **Religijność w powiatach:** nie ma pomiaru na tym poziomie; model ujmuje ją pośrednio, przez składnik lokalny dopasowany do wyników wyborów.

## Dane wyborcze: co wykrył silnik (etap 2)

Silnik przeliczył 16 wyborów z lat 2018-2025 i porównał je z protokołami. Różnice pochodzą z danych, a nie z algorytmu:

- **Kandydaci skreśleni.** PKW nie podaje ich głosów, choć zaliczyła je listom. Dla rad i sejmików 2024 odtwarzamy je dokładnie (głosy ważne w okręgu minus reszta). Bez tego rada powiatu ciechanowskiego miałaby inny skład.
- **Gdańsk 2018, okręg 5.** Ten sam brak, ale plik z 2018 r. nie zawiera głosów ważnych w okręgu, więc luki nie da się uzupełnić. Jeden mandat wychodzi inaczej. To jedyna taka różnica.
- **Remisy.** W 5 okręgach dwie listy miały równą liczbę głosów. O mandacie decydowała liczba wygranych obwodów albo los, a tego nie ma w danych. W dwóch (Elbląg 2018, okręg 4; Siedlce 2024, okręg 1) nasze losowanie wypada inaczej niż w rzeczywistości.
- **Liczba radnych.** Dla 5 z 396 rad 2024 ludność z pliku PKW leży tuż przy progu ustawowym i reguła daje sąsiednią wartość. Gra bierze na start prawdziwą liczbę radnych.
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
