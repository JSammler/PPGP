"""Klient API BDL GUS: pamięć podręczna na dysku i własny budżet zapytań (limit anonimowy: 1000/12 h)."""
import json
import time
import urllib.error
import urllib.parse
import urllib.request

from common import RAW

BAZA = "https://bdl.stat.gov.pl/api/v1/"
KAT = RAW / "bdl"
BUDZET = 900
ODSTEP = 9.5          # sekundy; daje najwyżej 95 zapytań na 15 minut
MAX_CZEKANIE = 1000   # dłuższy zakaz serwera oznacza przerwanie pracy
_uzyte = 0
_ostatnie = 0.0


def pobierz(sciezka, **q):
    global _uzyte, _ostatnie
    q = {"format": "json", "lang": "pl", "page-size": 100, **q}
    s = sciezka + "?" + urllib.parse.urlencode(q, doseq=True)
    plik = KAT / (urllib.parse.quote(s, safe="") + ".json")
    if plik.exists():
        return json.loads(plik.read_text())
    for _ in range(3):
        if _uzyte >= BUDZET:
            raise RuntimeError("wyczerpany własny budżet zapytań BDL; wróć po 12 h")
        time.sleep(max(0, _ostatnie + ODSTEP - time.monotonic()))
        _uzyte, _ostatnie = _uzyte + 1, time.monotonic()
        try:
            with urllib.request.urlopen(BAZA + s, timeout=40) as r:
                d = json.load(r)
            break
        except urllib.error.HTTPError as e:
            if e.code != 429:
                raise
            czekaj = int((e.headers.get("Retry-After") or "900").split()[0]) + 5
            print(f"429, serwer każe czekać {czekaj} s", flush=True)
            if czekaj > MAX_CZEKANIE:
                raise RuntimeError(f"BDL odmawia przez {czekaj} s; uruchom ponownie później")
            time.sleep(czekaj)
    else:
        raise RuntimeError(f"BDL odmawia (429): {s}")
    KAT.mkdir(parents=True, exist_ok=True)
    plik.write_text(json.dumps(d, ensure_ascii=False))
    return d


def wszystkie(sciezka, **q):
    out, strona = [], 0
    while True:
        d = pobierz(sciezka, page=strona, **q)
        out += d["results"]
        strona += 1
        if strona * 100 >= d["totalRecords"]:
            return out
