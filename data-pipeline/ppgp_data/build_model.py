"""Model wyborcy na start gry (styczeń 2027) -> data/processed/model/model.json. Wzory: docs/MODEL.md"""
import json

import numpy as np
import pandas as pd
from scipy.optimize import minimize

import backtest
import model as m
from common import OUT, RAW, zapisz

P = ["ko", "pis", "konfederacja", "kkp", "lewica", "razem", "rozwoj_plus", "psl", "pl2050", "inne"]
TYPY = ["progresywisci", "liberalowie", "konserwatysci", "centrysci"]
KLAS_NA_TYP = 2      # każdy typ poglądów CBOS dzielimy na dwie klasy, żeby odtworzyć drugi wybór
K = len(TYPY) * KLAS_NA_TYP
TYP_KLASY = np.repeat(np.arange(len(TYPY)), KLAS_NA_TYP)
reczny = lambda n: pd.read_csv(m.RECZNE / n, comment="#")
okr = lambda x, n=4: np.round(np.asarray(x, float), n).tolist()


def srednia_geo(*x):
    return np.exp(np.mean([np.log(np.maximum(y, .02)) for y in x], axis=0))


def rozklad_w_powiatach(cel):
    """Udziały partii w powiatach w styczniu 2027. OSZACOWANE: względna siła partii w powiecie z ostatnich wyborów, w których jej elektorat widać osobno."""
    def r(wybory, kolumna, mapa=None):
        g = m.glosy(wybory, [kolumna, "inne"], mapa)
        return m.udzial(np.maximum(g, .5))[:, 0] / m.krajowo(g)[0]
    pr = "prezydent2025t1"
    d = {"ko": srednia_geo(r("sejm2023", "ko"), r(pr, "TRZASKOWSKI")), "pis": srednia_geo(r("sejm2023", "pis"), r(pr, "NAWROCKI")),
         "konfederacja": srednia_geo(r("sejm2023", "konfederacja"), r(pr, "MENTZEN")), "kkp": r(pr, "BRAUN"), "razem": r(pr, "ZANDBERG"),
         "lewica": srednia_geo(r("sejm2023", "lewica"), r(pr, "BIEJAT")), "pl2050": r(pr, "HOŁOWNIA"), "psl": r("sejm2019", "psl"), "inne": np.ones(len(m.JEDN))}
    d["psl"][-1] = max(d["psl"][-1], .05)
    # Rozwój Plus nie startował w żadnych wyborach. CBOS Flash 15/2026: 60% jego wyborców to PiS, 27% Konfederacja, 2% KKP, 2% KO, 9% niezdecydowani
    d["rozwoj_plus"] = (.60 * d["pis"] + .27 * d["konfederacja"] + .02 * d["kkp"] + .02 * d["ko"] + .09) / 1.0
    x = np.stack([d[p] for p in P], 1)
    w = m.frekwencja("sejm2023")[1]
    a = m.dopasuj_kraj(lambda a: m.udzial(x * np.exp(a)), cel, w)
    return m.udzial(x * np.exp(a))


def profile_2027(waga, cel):
    """Przekroje wiek i wykształcenie dla dzisiejszych partii: względna siła w grupie razy dzisiejsze poparcie."""
    A25, B25, o25 = m.profil("prezydent2025t1", ["ko", "pis", "konfederacja", "kkp", "lewica", "razem", "pl2050", "inne"])
    A19, B19, o19 = m.profil("sejm2019", ["ko", "pis", "lewica", "psl", "konfederacja", "inne"])
    n25 = ["ko", "pis", "konfederacja", "kkp", "lewica", "razem", "pl2050", "inne"]
    out = []
    for X25, X19, w in ((A25, A19, waga.reshape(4, 3).sum(1)), (B25, B19, waga.reshape(4, 3).sum(0))):
        d = {p: X25[:, i] / o25[i] for i, p in enumerate(n25)}
        d["psl"] = X19[:, 3] / o19[3]
        d["inne"] = np.ones(len(X25))
        d["rozwoj_plus"] = .60 * d["pis"] + .27 * d["konfederacja"] + .02 * d["kkp"] + .02 * d["ko"] + .09
        x = np.stack([d[p] for p in P], 1)
        # wiersze sumują się do 1, a średnia ważona kolumn daje poparcie krajowe
        x = m.ipf(x * w[:, None], ((1,), w[:, None]), ((0,), cel[None] * w.sum()))
        out.append(m.udzial(x))
    return out


def klasy_ukryte(cel):
    """Klasy wyborców zgodne naraz z poparciem, z typami poglądów (CBOS 43/2025) i z drugim wyborem (CBOS Flash 37/2026).
    Zwraca udziały klas pi[k] i użyteczności u[k, p]."""
    d = reczny("cbos_drugi_wybor_2026_10.csv").set_index("partia_docelowa")
    el = [p for p in P if p in d.columns]
    D = np.array([[0 if q == e else float(np.nan_to_num(d.loc[q, e])) for q in P] for e in el])
    n2 = d.loc["liczebnosc", el].values.astype(float) * D.sum(1) / 100
    D = m.udzial(D + 1e-9)
    ie = [P.index(e) for e in el]
    t = reczny("cbos_typy_wyborcow.csv").set_index("elektorat")
    # elektorat Trzeciej Drogi z 2025 r. przypisujemy obu partiom, które ją tworzyły
    pary = [("ko", "ko", 1), ("lewica", "lewica", 1), ("td", "psl", .5), ("td", "pl2050", .5), ("konfederacja", "konfederacja", 1), ("pis", "pis", 1)]
    Tobs = np.array([t.loc[z, TYPY].values / t.loc[z, TYPY].sum() for z, _, _ in pary], float)
    nT = np.array([t.loc[z, "liczebnosc"] * w for z, _, w in pary])
    iT = [P.index(p) for _, p, _ in pary]
    ogol = t.loc["wyborcy", TYPY].values.astype(float) / 100
    M = np.eye(len(TYPY))[TYP_KLASY]
    poza = ~np.eye(len(P), dtype=bool)

    def rozpakuj(x):
        pi = np.exp(x[:K] - x[:K].max())
        return pi / pi.sum(), x[K:].reshape(K, len(P))

    def model(x):
        pi, u = rozpakuj(x)
        q = m.softmax(u)
        J = pi[:, None] * q                     # klasa x partia
        s = J.sum(0)
        Pkp = J / s                             # P(klasa | partia)
        drugi = np.stack([(Pkp[:, i, None] * q * poza[i] / (1 - q[:, i, None])).sum(0) for i in ie])
        return pi, q, s, Pkp, drugi

    def strata(x):
        pi, q, s, Pkp, drugi = model(x)
        typ = (M.T @ Pkp)[:, iT].T
        return (-(n2[:, None] * D * np.log(drugi + 1e-9)).sum() - (nT[:, None] * Tobs * np.log(typ + 1e-9)).sum()
                - 1600 * (ogol * np.log(M.T @ pi + 1e-9)).sum() - 20000 * (cel * np.log(s)).sum() + .5 * ((rozpakuj(x)[1]) ** 2).sum())

    # start: typy CBOS, każda klasa wychylona ku innym partiom; ziarno stałe, najlepszy z kilku startów
    naj = None
    for ziarno in range(4):
        r = np.random.default_rng(ziarno)
        x0 = np.concatenate([np.zeros(K), (np.log(cel)[None] + r.normal(0, 1, (K, len(P)))).ravel()])
        w = minimize(strata, x0, method="L-BFGS-B", options=dict(maxiter=600, maxfun=200000))
        if naj is None or w.fun < naj.fun:
            naj = w
    pi, q, s, Pkp, drugi = model(naj.x)
    typ = (M.T @ Pkp)[:, iT].T
    miary = dict(drugi_wybor_sredni_blad_pkt=round(float(np.average(np.abs(drugi - D).mean(1), weights=n2) * 100), 2),
                 drugi_wybor_korelacja=round(float(np.corrcoef(drugi[D > 0], D[D > 0])[0, 1]), 3), typy_sredni_blad_pkt=round(float(np.abs(typ - Tobs).mean() * 100), 2),
                 drugi_wybor={e: {p: round(float(v) * 100, 1) for p, v in zip(P, w) if v > .01} for e, w in zip(el, drugi)})
    return pi, q, Pkp, miary


# oś gry -> (pytania CBOS i ich kierunek; zmienna CHES i jej biegun odpowiadający 7 w skali gry, zakres skali CHES)
OSIE = {
    "gospodarka": ([("swiadczenia", 1), ("podatki", 1), ("praca", 1), ("prywatyzacja", -1)], ("lrecon", 10, 0, 10)),
    "swiatopoglad": ([("aborcja", 1), ("konkordat", 1), ("zwiazki_partnerskie", 1)], ("galtan", 10, 0, 10)),
    "europa": ([("integracja_ue", 1)], ("eu_position", 1, 1, 7)),
    "klimat": ([("wegiel", 1)], ("climate_change", 10, 0, 10)),
    "migracja": ([("migracja", 1)], ("immigrate_policy", 10, 0, 10)),
    "ukraina": ([("ukraina", 1)], ("eu_russia", 10, 0, 10)),
}


def poglady(pi):
    """Poglądy czterech typów na osiach: najmniejsze kwadraty z ich udziałów w elektoratach i średnich elektoratów."""
    e = reczny("cbos_poglady_elektoratow.csv").set_index("kwestia")
    t = reczny("cbos_typy_wyborcow.csv").set_index("elektorat")
    kto = ["ogol", "ko", "lewica", "td", "konfederacja", "pis"]
    X = t.loc[kto, TYPY].values.astype(float)
    X /= X.sum(1, keepdims=True)
    w = np.sqrt(t.loc[kto, "liczebnosc"].values)
    typ, odch, srednia = {}, {}, {}
    bledy = []
    for os_, (pyt, _) in OSIE.items():
        z = np.mean([[v if s > 0 else 8 - v for v in e.loc[q, kto]] for q, s in pyt], axis=0)
        b = np.linalg.lstsq(np.vstack([X * w[:, None], .5 * w.min() * np.eye(4)]), np.concatenate([z * w, np.full(4, z[0]) * .5 * w.min()]), rcond=None)[0]
        bledy.append(np.abs(X @ b - z).mean())
        typ[os_], srednia[os_], odch[os_] = np.clip(b, 1, 7), z[0], float(np.mean([e.loc[q, "sd"] for q, _ in pyt]))
    return typ, srednia, odch, round(float(np.mean(bledy)), 3)


def pozycje_partii():
    c = pd.read_csv(OUT / "polityka/ches_partie.csv").pivot(index="party", columns="zmienna", values="wartosc")
    out = {}
    for os_, (_, (zm, biegun, lo, hi)) in OSIE.items():
        x = (c[zm] - lo) / (hi - lo)
        out[os_] = 1 + 6 * (x if biegun == hi else 1 - x)
    z = pd.DataFrame(out)
    # Partii powstałych po badaniu CHES eksperci nie ocenili
    z.loc["kkp"] = z.loc["konfederacja"]
    z.loc["kkp", ["europa", "ukraina", "swiatopoglad"]] = [7, 7, min(7, z.loc["konfederacja", "swiatopoglad"] + .5)]
    z.loc["rozwoj_plus"] = .69 * z.loc["pis"] + .31 * z.loc["konfederacja"]
    return z.loc[[p for p in P if p != "inne"]]


def sila_pogladow(q, pi, typ, odch, z, W):
    """Nachylenie beta: jak bardzo odległość poglądów tłumaczy różnice poparcia między typami (typ x partia, po odjęciu średnich)."""
    ches = ["ko", "pis", "konfederacja", "lewica", "razem", "psl", "pl2050"]
    J = np.zeros((4, len(P)))
    np.add.at(J, TYP_KLASY, pi[:, None] * q)
    u = np.log(np.maximum(m.udzial(J)[:, [P.index(p) for p in ches]], .002))
    d = np.array([[np.mean([(typ[o][t] - z.loc[p, o]) ** 2 / odch[o] ** 2 * W[t, i] for i, o in enumerate(OSIE)]) for p in ches] for t in range(4)])
    w = np.sqrt(np.outer(J.sum(1), J.sum(0)[[P.index(p) for p in ches]]))
    c = lambda x: x - x.mean(0) - x.mean(1, keepdims=True) + x.mean()
    x, y = c(-d), c(u)
    beta = float((w * x * y).sum() / (w * x * x).sum())
    return beta, float(1 - (w * (y - beta * x) ** 2).sum() / (w * y ** 2).sum())


# oś -> najbliższe jej sprawy z CBOS Flash 34/2026
SPRAWY = {"gospodarka": ["inflacja", "finanse_publiczne", "przedsiebiorcy"], "swiatopoglad": ["aborcja"], "europa": ["pozycja_polski"], "klimat": ["klimat"], "migracja": ["imigracja"], "ukraina": ["obronnosc"]}


def waznosc(q, pi):
    """Waga osi dla każdego typu: średnie oceny ważności w elektoratach ważone składem typu, w skali o średniej 1."""
    d = reczny("cbos_waznosc_spraw.csv").set_index("sprawa")
    J = np.zeros((4, len(P)))
    np.add.at(J, TYP_KLASY, pi[:, None] * q)
    J = m.udzial(J)
    W = np.array([[sum(J[t, i] * np.mean([d.loc[s, p if p in d.columns else "ogol"] for s in SPRAWY[o]]) for i, p in enumerate(P)) - 1 for o in OSIE] for t in range(4)])
    return W / W.mean(1, keepdims=True)


def bledy_sondazy():
    """Odchylenia pracowni i tempo zmian poparcia z sondaży z 2026 r.; błąd średniej sondaży z trzech ostatnich wyborów."""
    s = m.wczytaj("polityka/sondaze_wszystkie.csv")
    s["firma"] = s.pracownia.str.split("/").str[0].str.strip()
    s = s[~s.partia.isin(["nie_wiem", "centrum"])]
    t = s.pivot_table(index=["firma", "koniec_badania", "proba"], columns="partia", values="proc").fillna(0)
    t = (t.div(t.sum(axis=1), axis=0)).reset_index()
    dzien = (pd.to_datetime(t.koniec_badania) - pd.Timestamp("2026-01-01")).dt.days.values.astype(float)
    # Rozwój Plus pojawił się w połowie roku, dlatego tempo zmian mierzymy na partiach obecnych cały rok
    cale = ["ko", "pis", "konfederacja", "kkp", "lewica", "razem", "psl", "pl2050"]
    x, firmy, n = t[cale].values, t.firma.values, t.proba.values.astype(float)
    dom, wygl = {f: np.zeros(len(cale)) for f in set(firmy)}, None
    for _ in range(30):
        y = x - np.array([dom[f] for f in firmy])
        k = np.exp(-.5 * ((dzien[:, None] - dzien[None]) / 14) ** 2)
        np.fill_diagonal(k, 0)      # badanie nie wygładza samo siebie, inaczej błąd wyszedłby zaniżony
        wygl = k @ y / k.sum(1, keepdims=True)
        for f in dom:
            i = firmy == f
            dom[f] = (x[i] - wygl[i]).sum(0) / (i.sum() + 1)      # ściąganie ku zeru przy małej liczbie badań
        sr = np.mean([dom[f] for f in dom], axis=0)
        dom = {f: v - sr for f, v in dom.items()}
    r = x - wygl - np.array([dom[f] for f in firmy])
    losowy = wygl * (1 - wygl) / n[:, None]
    poza_proba = np.sqrt(max(float((r ** 2).sum() / losowy.sum()), 1))      # ile razy rozrzut większy niż z samego losowania
    # błądzenie losowe w skali logitowej: wariancja różnic dwóch badań tej samej firmy rośnie z odstępem czasu
    lo, dt, vs = np.log(np.maximum(x, .005)), [], []
    for f in dom:
        i = np.flatnonzero(firmy == f)
        for a in i:
            for b in i:
                if 0 < dzien[b] - dzien[a] <= 200:
                    for p in range(4):      # cztery największe partie, małe mają zbyt duży błąd próby
                        dt.append((dzien[b] - dzien[a]) / 7)
                        vs.append((lo[b, p] - lo[a, p]) ** 2)
    nach = float(np.polyfit(dt, vs, 1)[0])
    prz = m.wczytaj("polityka/sondaze_przed_wyborami.csv").groupby(["wybory", "partia"]).proc.mean().unstack()
    bl = []
    for w in prz.index:
        k = m.krajowo(m.glosy(w, list(prz.columns) + ["inne"]))[:-1]
        bl.append((np.log(prz.loc[w].values / 100) - np.log(k)) * np.sqrt(k))      # mała partia ma większy błąd względny, skala 1/pierwiastek z poparcia
    return dict(odchylenia_firm={f: {p: round(float(v) * 100, 2) for p, v in zip(cale, dom[f])} for f in sorted(dom)}, badan={f: int((firmy == f).sum()) for f in sorted(dom)},
                typowe_odchylenie_firmy_pkt=round(float(np.sqrt(np.mean([v ** 2 for f, v in dom.items() if (firmy == f).sum() > 2]))) * 100, 2),
                krotnosc_bledu_proby=round(float(poza_proba), 2), tygodniowe_bladzenie_log=round(float(np.sqrt(max(nach, 0))), 4),
                blad_sredniej_sondazy=round(float(np.sqrt(np.mean(np.square(bl)))), 3),
                bledy_przed_wyborami={w: {p: round(float(x), 2) for p, x in zip(prz.columns, b)} for w, b in zip(prz.index, bl)})


def blad_terytorialny(srodki, reszty):
    """Rozkład reszt z testu prognozy na część regionalną (malejącą z odległością) i lokalną."""
    d = np.sqrt(((srodki[:, None] - srodki[None]) ** 2).sum(-1))
    i, j = np.triu_indices(len(d), 1)
    koszyki = [0, 30, 60, 100, 150, 200, 300, 450]
    w = {}
    for n in ("pe2024", "sejmik2024"):
        r, kraj = reszty[n]
        r = (r - r.mean(0)) * np.sqrt(kraj)      # ta sama skala co błąd sondaży
        kow = (r[i] * r[j]).mean(1)
        w[n] = [float(kow[(d[i, j] >= a) & (d[i, j] < b)].mean()) for a, b in zip(koszyki, koszyki[1:])] + [float((r ** 2).mean())]
    v = np.array(w["pe2024"])      # wybory krajowe: bez siły lokalnych komitetów
    sr = np.array([(a + b) / 2 for a, b in zip(koszyki, koszyki[1:])])
    naj = min(((float(np.sum((s * np.exp(-sr / l) - np.maximum(v[:-1], 0)) ** 2)), s, l) for s in np.linspace(.001, v[-1], 60) for l in range(20, 401, 10)))
    return dict(regionalny_sd=round(naj[1] ** .5, 3), zasieg_km=naj[2], lokalny_sd=round(max(v[-1] - naj[1], 0) ** .5, 3), kowariancja_wg_odleglosci={k: okr(x) for k, x in w.items()})


def srodki_powiatow():
    """Środki powiatów w kilometrach (rzut lokalny, wystarcza do odległości)."""
    from shapely.geometry import shape
    t = json.loads((RAW / "granice/powiaty.json").read_text())
    kod = next(k for k in t["features"][0]["properties"] if all(str(f["properties"][k]).zfill(4) in set(m.POWIATY.teryt) for f in t["features"][:20]))
    c = {str(f["properties"][kod]).zfill(4): shape(f["geometry"]).centroid for f in t["features"]}
    return np.array([[(c[k].x - 19) * 111.32 * np.cos(np.radians(52)), (c[k].y - 52) * 111.32] for k in m.POWIATY.teryt])


def main():
    s = pd.read_csv(OUT / "polityka/poparcie_startowe.csv").set_index("partia").poparcie
    cel = np.array([s[p] for p in P])
    cel /= cel.sum()
    N = m.komorki()
    upr, waz = m.frekwencja("sejm2023")
    upr27 = m.frekwencja("prezydent2025t1")[0]
    kraj = np.average(N, axis=0, weights=upr)
    t = m.frekwencja_komorek(kraj)
    A, B = profile_2027(kraj * t, cel)
    S = m.powinowactwa(kraj * t, A, B, cel)

    # frekwencja: składnik powiatu dopasowany do wyniku z 2023 r.
    logit = lambda x: np.log(x / (1 - x))
    tau = logit(t)
    fr = np.clip(waz / upr, .02, .97)
    fr_pe, fr_sj = (np.clip(np.divide(*m.frekwencja(w)[::-1], out=np.full(len(fr), .3), where=m.frekwencja(w)[0] > 0), .02, .97) for w in ("pe2024", "sejmik2024"))

    def skladnik_frekwencji(cel_):
        T = np.zeros(len(cel_))
        for _ in range(100):
            q = (N / (1 + np.exp(-(tau[None] + T[:, None])))).sum(1)
            T += logit(cel_) - logit(q)
        return T
    T = skladnik_frekwencji(fr)
    waga = N / (1 + np.exp(-(tau[None] + T[:, None])))
    cel_d = rozklad_w_powiatach(cel)
    # przekroje krajowe i powiaty muszą dać tę samą średnią przy wadze głosów z 2027
    glosujacy = upr27 * fr
    a = m.dopasuj_kraj(lambda a: m.udzial(cel_d * np.exp(a)), cel, glosujacy)
    cel_d = m.udzial(cel_d * np.exp(a))
    L = m.skladnik_lokalny(waga, S, cel_d)

    pi, q, Pkp, miary = klasy_ukryte(cel)
    typ, srednia, odch, blad_pogladow = poglady(pi)
    z = pozycje_partii()
    W = waznosc(q, pi)
    beta, r2 = sila_pogladow(q, pi, typ, odch, z, W)
    print("klasy:", {k: v for k, v in miary.items() if k != "drugi_wybor"}, "beta", round(beta, 3), "R2", round(r2, 2), "blad pogladow", blad_pogladow)
    for e, w in miary["drugi_wybor"].items():
        print("  ", e, w)
    sond, ter = bledy_sondazy(), blad_terytorialny(srodki_powiatow(), backtest.main())
    print({k: v for k, v in sond.items() if k not in ("odchylenia_firm", "badan")}, ter)

    # lokalna siła partii zależna od rodzaju wyborów, średnia z dwóch ostatnich cykli, ze ściągnięciem o połowę
    mapa24 = {"psl": "td", "td": "td"}
    p5 = ["ko", "pis", "td", "konfederacja", "lewica", "inne"]
    pe24, sj24 = m.reszta_rodzaju("sejm2023", "pe2024", p5, mapa24) / 2, m.reszta_rodzaju("sejm2023", "sejmik2024", p5, mapa24) / 2
    sj24[-1] = 0
    skad = {"ko": 0, "pis": 1, "konfederacja": 3, "kkp": 3, "lewica": 4, "razem": 4, "rozwoj_plus": 1, "psl": 2, "pl2050": 2, "inne": 5}
    odchylki = {k: np.stack([x[:, skad[p]] for p in P], 1) for k, x in (("pe", pe24), ("sejmik", sj24))}

    pow_ = m.POWIATY
    sr = srodki_powiatow()
    out = dict(
        partie=P, komorki=m.KOMORKI, klasy=[f"{TYPY[t]}_{i % KLAS_NA_TYP + 1}" for i, t in enumerate(TYP_KLASY)], typKlasy=TYP_KLASY.tolist(), typy=TYPY,
        jednostki=[dict(id=r.teryt, woj=str(r.woj).zfill(2), okreg=str(r.okreg_sejm), x=round(sr[i][0], 1), y=round(sr[i][1], 1)) for i, r in enumerate(pow_.itertuples())]
        + [dict(id="zagranica", woj="", okreg="19", x=None, y=None)],
        uprawnieni=[int(x) for x in upr27], sklad=okr(N, 5), powinowactwo=okr(S), lokalny=okr(L), klasyPartii=okr(Pkp, 5),
        frekwencja=dict(komorka=okr(tau), sejm=okr(T), pe=okr(skladnik_frekwencji(fr_pe)), sejmik=okr(skladnik_frekwencji(fr_sj))),
        odchylkiRodzaju={k: okr(v, 3) for k, v in odchylki.items()},
        osie=list(OSIE), poglady=[okr([typ[o][t] for o in OSIE], 3) for t in range(4)], odchylenieOsi=okr([odch[o] for o in OSIE], 3), sredniaOsi=okr([srednia[o] for o in OSIE], 3),
        waznosc=okr(W, 3), pozycje={p: okr(z.loc[p, list(OSIE)], 3) for p in z.index}, silaPogladow=round(beta, 3),
        bledy=dict(kraj=sond["blad_sredniej_sondazy"], region=ter["regionalny_sd"], zasiegKm=ter["zasieg_km"], lokalny=ter["lokalny_sd"], tydzien=sond["tygodniowe_bladzenie_log"],
                   sondazFirma=sond["typowe_odchylenie_firmy_pkt"], sondazKrotnosc=sond["krotnosc_bledu_proby"]),
        start={p: round(float(x), 5) for p, x in zip(P, cel)},
    )
    (OUT / "model/model.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n")
    tab = pd.DataFrame(cel_d * 100, columns=P).round(3)
    tab.insert(0, "jednostka", m.JEDN)
    zapisz(tab, OUT / "model/poparcie_start_powiaty.csv")
    (OUT / "model/kalibracja.json").write_text(json.dumps(dict(klasy=miary, sila_pogladow=dict(beta=round(beta, 3), r2=round(r2, 2)), blad_pogladow_typow=blad_pogladow, sondaze=sond, teren=ter), ensure_ascii=False, indent=1) + "\n")
    print("model.json", round((OUT / "model/model.json").stat().st_size / 1024), "KB")


if __name__ == "__main__":
    main()
