"""Test prognozy: model ustawiony wyłącznie na danych do 2023 r. przewiduje powiaty w wyborach do PE i sejmików 2024."""
import json

import numpy as np

import model as m
from common import OUT

P = ["ko", "pis", "td", "konfederacja", "lewica", "inne"]
PAMIEC = .5     # ustalone przed testem: połowa lokalnej odchyłki z poprzednich wyborów tego rodzaju wraca


def blad(q, akt):
    e = np.abs(q - m.udzial(akt))[:380] * 100
    return dict(sredni=round(float(e.mean()), 3), wazony=round(float(np.average(e.mean(1), weights=akt[:380].sum(1))), 3), partie={p: round(float(x), 2) for p, x in zip(P, e.mean(0))})


def przedzial(d, n=2000):
    """Przedział 95% średniego zysku. Losujemy całe województwa, bo błędy sąsiednich powiatów są podobne."""
    woj = m.POWIATY.woj.values
    grupy = [d[woj == w] for w in np.unique(woj)]
    r = np.random.default_rng(1)
    s = [np.concatenate([grupy[i] for i in r.integers(len(grupy), size=len(grupy))]).mean() for _ in range(n)]
    return [round(float(x), 3) for x in np.percentile(s, [2.5, 97.5])]


def kalibracja():
    """Wszystko, co model wie przed wyborami z 2024 r. Czyta tylko wyniki z lat 2018-2023."""
    s23 = m.glosy("sejm2023", P)
    N = m.komorki()
    upr, _ = m.frekwencja("sejm2023")
    kraj = np.average(N, axis=0, weights=upr)
    t = m.frekwencja_komorek(kraj)
    A, B, og = m.profil("sejm2023", P)
    S = m.powinowactwa(kraj * t, A, B, og)
    waga = N * t
    L = m.skladnik_lokalny(waga, S, m.udzial(s23))
    # lokalne odchyłki rodzaju wyborów: tylko dane z lat 2018-2019
    blok = {"ko": "blok", "psl": "blok", "lewica": "blok", "ke": "blok", "razem": "blok", "wiosna": "blok", "sld": "blok"}
    pe = m.reszta_rodzaju("sejm2019", "pe2019", ["blok", "pis", "konfederacja", "inne"], blok)
    sj = m.reszta_rodzaju("sejm2019", "sejmik2018", ["ko", "pis", "psl", "lewica", "inne"], {"sld": "lewica", "konfederacja": "inne"})
    q = m.udzial(np.einsum("dc,dcp->dp", waga, m.softmax(S[None] + L[:, None])))
    return dict(s23=s23, waga=waga, S=S, L=L, pe=pe, sj=sj, t=t, blad_2023=float(np.abs(q - m.udzial(s23)).max()))


def main():
    s23, waga, S, L, pe, sj, t, _ = kalibracja().values()
    zero = np.zeros(len(L))
    odch = {"pe2024": np.stack([pe[:, 0], pe[:, 1], pe[:, 0], pe[:, 2], pe[:, 0], zero], 1), "sejmik2024": np.stack([sj[:, 0], sj[:, 1], sj[:, 2], zero, sj[:, 3], sj[:, 4]], 1)}
    odch["sejmik2024"][-1] = 0      # w wyborach samorządowych nie ma zagranicy
    demografia = m.udzial(np.einsum("dc,cp->dp", waga, np.exp(S)))
    wynik = {"demografia_korelacja": {p: round(float(np.corrcoef(demografia[:380, i], m.udzial(s23)[:380, i])[0, 1]), 2) for i, p in enumerate(P)}}
    reszty = {}
    sond = m.wczytaj("polityka/sondaze_przed_wyborami.csv")
    for w in ("pe2024", "sejmik2024"):
        akt = m.glosy(w, P)
        akt = np.maximum(akt, 1e-9)
        v = akt.sum(1)
        s = sond[sond.wybory == w].groupby("partia").proc.mean()
        s = np.array([s[p] for p in P[:-1]])
        cele = {"znany_wynik_krajowy": m.krajowo(akt), "z_sondazy": np.append(s, 100 - s.sum()) / 100}
        for nazwa, cel in cele.items():
            cel = np.maximum(cel, .002) / np.maximum(cel, .002).sum()
            wagi = np.maximum(s23.sum(1), 1) if nazwa == "z_sondazy" else np.maximum(v, 1e-6)
            rowne = m.udzial(np.clip(m.udzial(s23) + cel - m.krajowo(s23), 0, None))
            wyn = {"rowne_przesuniecie": blad(rowne, akt)}
            for pam in (0, .25, PAMIEC, .75, 1):
                f = lambda a, c=odch[w] * pam: m.udzial(np.einsum("dc,dcp->dp", waga, m.softmax(S[None] + (L + a + c)[:, None])))
                q = f(m.dopasuj_kraj(f, cel, wagi))
                wyn["model" if pam == PAMIEC else f"model_pamiec_{pam}"] = blad(q, akt)
                if nazwa == "znany_wynik_krajowy" and pam == PAMIEC:
                    reszty[w] = ((np.log(np.maximum(m.udzial(akt), .003)) - np.log(np.maximum(q, .003)))[:380, :5], cel[:5])
                if pam == PAMIEC:
                    d = (np.abs(rowne - m.udzial(akt)) - np.abs(q - m.udzial(akt)))[:380].mean(1) * 100
                    wyn["porownanie"] = dict(powiaty_lepsze_od_rownego=int((d > 0).sum()), zysk_pkt=round(float(d.mean()), 3), zysk_przedzial95=przedzial(d))
            wynik.setdefault(w, {})[nazwa] = wyn
    # czy kandydat na prezydenta pokazuje, gdzie mieszka elektorat jego partii? Bosak 2020 -> Konfederacja 2023
    b = m.glosy("prezydent2020t1", ["BOSAK", "inne"])
    k = m.udzial(s23)[:, 3]
    prog = m.udzial(b)[:, 0] / m.krajowo(b)[0] * m.krajowo(s23)[3]
    wynik["kandydat_a_partia"] = dict(korelacja=round(float(np.corrcoef(prog[:380], k[:380])[0, 1]), 2), sredni_blad_pkt=round(float(np.abs(prog - k)[:380].mean() * 100), 2),
                                      blad_gdyby_wszedzie_tak_samo=round(float(np.abs(k[:380] - m.krajowo(s23)[3]).mean() * 100), 2))
    (OUT / "model").mkdir(exist_ok=True)
    (OUT / "model/test_prognozy.json").write_text(json.dumps(wynik, ensure_ascii=False, indent=1) + "\n")
    for w in ("pe2024", "sejmik2024"):
        for n, x in wynik[w].items():
            print(w, n, {k: (v["sredni"], v["wazony"]) for k, v in x.items() if k != "porownanie"}, x["porownanie"])
    print(wynik["demografia_korelacja"], wynik["kandydat_a_partia"], np.round(t.reshape(4, 3), 2))
    return reszty


if __name__ == "__main__":
    main()
