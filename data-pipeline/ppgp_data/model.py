"""Wspólne części modelu wyborcy: komórki demograficzne, dopasowanie do wyniku w powiatach. Wzory: docs/MODEL.md"""
import numpy as np
import pandas as pd

from common import OUT, ROOT

WIEK = ["18-29", "30-39", "40-59", "60+"]
WYKSZT = ["podstawowe_zawodowe", "srednie", "wyzsze"]
KOMORKI = [f"{w}|{e}" for w in WIEK for e in WYKSZT]
RECZNE = ROOT / "data-pipeline/manual"


def wczytaj(n, **kw):
    return pd.read_csv(OUT / n, dtype={"teryt": str, "jednostka": str}, **kw)


POWIATY = wczytaj("jednostki/powiaty.csv")
JEDN = list(POWIATY.teryt) + ["zagranica"]


def _suma_jednostek(t):
    """Statki liczymy razem z zagranicą: obie grupy głosują w okręgu warszawskim."""
    t = t.copy()
    if "statki" in t.index:
        t.loc["zagranica"] += t.loc["statki"]
    return t.reindex(JEDN).fillna(0)


def glosy(wybory, partie, mapa=None):
    """Tablica powiat x partia. mapa: ugrupowanie z danych -> kolumna; reszta trafia do 'inne'."""
    g = wczytaj("wybory/glosy_powiaty.csv")
    k = wczytaj("wybory/komitety.csv")
    g = g[g.wybory == wybory]
    if wybory.startswith("prezydent"):
        p = g.komitet.str.split().str[-1 if "2020" in wybory else 0]     # 2020: imię NAZWISKO, 2025: NAZWISKO imię
    else:
        p = g.komitet.map(k[k.wybory == wybory].set_index("komitet").partia)
    assert p.notna().all()
    p = p.map(lambda x: (mapa or {}).get(x, x if x in partie else "inne"))
    t = _suma_jednostek(g.assign(p=p).pivot_table(index="jednostka", columns="p", values="glosy", aggfunc="sum").fillna(0))
    return t.reindex(columns=partie).fillna(0).values


def frekwencja(wybory):
    f = wczytaj("wybory/frekwencja.csv")
    t = _suma_jednostek(f[f.wybory == wybory].groupby("jednostka")[["uprawnieni", "glosy_wazne"]].sum())
    return t.uprawnieni.values, t.glosy_wazne.values


def udzial(x):
    return x / x.sum(axis=1, keepdims=True)


def krajowo(x):
    return x.sum(axis=0) / x.sum()


def softmax(u):
    e = np.exp(u - u.max(axis=-1, keepdims=True))
    return e / e.sum(axis=-1, keepdims=True)


def ipf(x, *brzegi, obroty=500):
    """Dopasowanie proporcjonalne: brzegi to pary (osie sumowania, cel o kształcie z keepdims)."""
    for _ in range(obroty):
        for osie, cel in brzegi:
            s = x.sum(axis=osie, keepdims=True)
            x = x * np.divide(cel, s, out=np.zeros_like(s), where=s > 0)
    return x


def komorki():
    """Udziały 12 komórek wiek x wykształcenie wśród dorosłych każdego powiatu. OSZACOWANE:
    brzegi zmierzone (wiek GUS 2026, wykształcenie NSP 2021), ich związek z Eurostatu dla całego kraju."""
    w = wczytaj("spoleczenstwo/wiek_wyborcy.csv").pivot(index="teryt", columns="wiek", values="osoby").loc[POWIATY.teryt, WIEK].values.astype(float)
    e = wczytaj("spoleczenstwo/wyksztalcenie_powiaty.csv")
    e = e[e.miejsce == "ogolem"].pivot(index="teryt", columns="poziom", values="osoby").loc[POWIATY.teryt]
    E = np.stack([e[["podstawowe", "gimnazjalne", "bez_podstawowego", "zawodowe"]].sum(axis=1), e[["srednie", "policealne"]].sum(axis=1), e.wyzsze], 1).astype(float)
    q = wczytaj("spoleczenstwo/wyksztalcenie_wiek.csv").pivot(index="wiek", columns="poziom", values="proc")
    baza = {"18-29": ["Y18-24", "Y25-29"], "30-39": ["Y30-34", "Y35-44"], "40-59": ["Y35-44", "Y45-54", "Y55-64"], "60+": ["Y55-74"]}
    ziarno = np.array([q.loc[baza[a], ["ED0-2", "ED3_4", "ED5-8"]].mean().values for a in WIEK])
    # Eurostat nie oddziela zawodowego od średniego: dzielimy po równo, a proporcję w powiecie poprawia brzeg z NSP
    z = np.stack([ziarno[:, 0] + ziarno[:, 1] / 2, ziarno[:, 1] / 2, ziarno[:, 2]], 1)
    X = np.repeat(z[None], len(w), 0)
    W = w / w.sum(1, keepdims=True)
    # osoby bez średniego w wieku 13-17 zawyżają brzeg NSP, dlatego wykształcenie skalujemy do dorosłych przez IPF, a wiek ma ostatnie słowo
    X = ipf(X, ((1,), (E / E.sum(1, keepdims=True))[:, None, :]), ((2,), W[:, :, None]))
    X /= X.sum((1, 2), keepdims=True)
    kraj = np.average(X, axis=0, weights=w.sum(1))
    return np.concatenate([X, kraj[None]]).reshape(len(JEDN), -1)   # zagranica: skład jak w kraju (założenie, resztę niesie składnik lokalny)


def profil(wybory, partie):
    """Exit poll -> (wiek x partia, wykształcenie x partia), wiersze sumują się do 1; kolumna 'inne' to reszta."""
    x = wczytaj("polityka/exit_poll.csv")
    x = x[(x.wybory == wybory) & (x.partia != "frekwencja")].pivot(index=["grupa", "kategoria"], columns="partia", values="proc")
    kol = [p for p in partie if p != "inne"]

    def w(grupa, kat):
        v = x.loc[[(grupa, k) for k in kat], kol].mean().values
        return np.append(v, max(100 - v.sum(), .3)) / 100
    A = np.array([w("wiek", k) for k in (["18-29"], ["30-39"], ["40-49", "50-59"], ["60+"])])
    # podstawowe i zawodowe łączymy z wagą 1:2 (tak liczne są te grupy w spisie)
    B = np.array([w("wyksztalcenie", k) for k in (["podstawowe", "zawodowe", "zawodowe"], ["srednie"], ["wyzsze"])])
    o = w("ogol", ["ogol"])
    return udzial(A), udzial(B), o / o.sum()


def frekwencja_komorek(Nk, wybory="sejm2023"):
    """Prawdopodobieństwo głosowania w komórkach: wiek z exit poll, wykształcenie z deklaracji CBOS 127/2023 przeskalowanych do prawdziwej frekwencji."""
    x = wczytaj("polityka/exit_poll.csv")
    x = x[(x.wybory == wybory) & (x.partia == "frekwencja")].set_index("kategoria").proc / 100
    tw = np.array([x["18-29"], x["30-39"], (x["40-49"] + x["50-59"]) / 2, x["60+"]])
    d = pd.read_csv(RECZNE / "cbos_deklaracje_2023.csv", comment="#").set_index("grupa")
    dol = d.loc[["podstawowe", "zawodowe"]]
    dekl = np.array([np.average(dol.proc, weights=dol.liczebnosc), d.proc.srednie, d.proc.wyzsze]) / 100
    N = Nk.reshape(4, 3)
    o = x["ogol"]
    so = lambda p: np.log(p / (1 - p))
    # deklaracje są zawyżone w każdej grupie, ale odstępy między grupami w skali logitowej są użyteczne
    te = 1 / (1 + np.exp(-(so(o) + so(dekl) - so(d.proc.ogol / 100))))
    T = np.full((4, 3), o)
    for _ in range(300):
        T = np.clip(T * (tw / ((T * N).sum(1) / N.sum(1)))[:, None], .02, .985)
        k = te * o / ((te * N.sum(0)).sum() / N.sum())
        T = np.clip(T * (k / ((T * N).sum(0) / N.sum(0)))[None], .02, .985)
    return T.reshape(-1)


def powinowactwa(waga, A, B, og):
    """Addytywny model wielomianowy na komórkach, który odtwarza oba przekroje exit poll. waga: głosujący w komórkach. Zwraca log P(partia | komórka)."""
    W = waga.reshape(4, 3)
    x = W[:, :, None] * og[None, None]
    for _ in range(400):
        for os_, cel in ((1, A[:, None, :]), (0, B[None])):
            s = x.sum(axis=os_, keepdims=True)
            x = x * cel * s.sum(axis=2, keepdims=True) / np.maximum(s, 1e-12)
    # suma krajowa jest wspólnym przesunięciem partii, więc kończymy na niej
    x = x * (og / krajowo(x.reshape(-1, len(og))))[None, None]
    return np.log(x / x.sum(2, keepdims=True)).reshape(12, -1)


def skladnik_lokalny(waga, S, cel):
    """L[powiat, partia] takie, że model daje dokładnie udziały 'cel'. waga: powiat x komórka."""
    L = np.zeros(cel.shape)
    log_c = np.log(np.maximum(cel, 1e-5))
    for _ in range(500):
        q = np.einsum("dc,dcp->dp", waga, softmax(S[None] + L[:, None]))
        d = log_c - np.log(udzial(q))
        L += d
        if np.abs(d).max() < 1e-10:
            break
    return L - L.mean(1, keepdims=True)


def dopasuj_kraj(f, cel, wagi):
    """Znajduje przesunięcie krajowe a, przy którym średnia ważona f(a) równa się 'cel'."""
    a = np.zeros(len(cel))
    for _ in range(500):
        d = np.log(cel) - np.log(np.average(f(a), axis=0, weights=wagi))
        a += d
        if np.abs(d).max() < 1e-10:
            break
    return a


def reszta_rodzaju(z, na, partie, mapa):
    """O ile (w logarytmie udziału) partia była w powiecie silniejsza w wyborach 'na' niż wynikałoby z wyborów 'z' i zmiany w kraju."""
    a, b = glosy(z, partie, mapa), glosy(na, partie, mapa)
    A, B = udzial(np.maximum(a, 1)), udzial(np.maximum(b, 1))
    cel, w = krajowo(b), b.sum(1)
    p = dopasuj_kraj(lambda x: udzial(A * np.exp(x)), np.maximum(cel, 1e-6), np.maximum(w, 1e-9))
    return np.clip(np.log(B) - np.log(udzial(A * np.exp(p))), -1.5, 1.5)
