"""Pobieranie z API (Sejm, PE, Eurostat, NBP) do data/raw/api. Odpowiedzi są zapamiętywane."""
import hashlib
import json
from concurrent.futures import ThreadPoolExecutor

from common import RAW
from fetch import download

SEJM = "https://api.sejm.gov.pl/sejm/term10"
EST = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/"
UE = "AT BE BG CY CZ DE DK EE EL ES FI FR HR HU IE IT LT LU LV MT NL PL PT RO SE SI SK".split()
GEO = "&".join("geo=" + g for g in UE)
EUROSTAT = {
    "ludnosc": f"demo_gind?indic_de=JAN&sinceTimePeriod=2019&{GEO}",
    "pkb_na_osobe_pps": f"nama_10_pc?na_item=B1GQ&unit=PC_EU27_2020_HAB_MPPS_CP&sinceTimePeriod=2019&{GEO}",
    "deficyt": f"gov_10dd_edpt1?na_item=B9&sector=S13&unit=PC_GDP&sinceTimePeriod=2015&{GEO}",
    "dlug": f"gov_10dd_edpt1?na_item=GD&sector=S13&unit=PC_GDP&sinceTimePeriod=2015&{GEO}",
    "bezrobocie": f"une_rt_m?s_adj=SA&age=TOTAL&sex=T&unit=PC_ACT&sinceTimePeriod=2023-01&{GEO}",
    "inflacja": f"prc_hicp_manr?coicop=CP00&sinceTimePeriod=2019-01&{GEO}",
    "inflacja_2026": f"prc_hicp_minr?coicop18=TOTAL&unit=RCH_A&sinceTimePeriod=2026-01&{GEO}",
    "pkb_wzrost_kw_pl": "namq_10_gdp?na_item=B1GQ&unit=CLV_PCH_SM&s_adj=SCA&sinceTimePeriod=2015-Q1&geo=PL",
    "wydatki_panstwa_pl": "gov_10a_exp?na_item=TE&sector=S13&unit=MIO_NAC&sinceTimePeriod=2019&geo=PL",
    "dochody_panstwa_pl": "gov_10a_main?sector=S13&unit=MIO_NAC&sinceTimePeriod=2019&geo=PL",
    "stopa_3m_pl": "irt_st_m?int_rt=IRT_M3&sinceTimePeriod=2019-01&geo=PL",
}


def api(nazwa, url):
    p = RAW / "api" / f"{nazwa}.json"
    if not p.exists():
        dane = download(url)
        json.loads(dane)
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_bytes(dane)
    return json.loads(p.read_text())


def main():
    api("sejm/kluby", SEJM + "/clubs")
    api("sejm/poslowie", SEJM + "/MP")
    for i in range(0, 5000, 500):
        if len(api(f"sejm/procesy_{i}", f"{SEJM}/processes?limit=500&offset={i}")) < 500:
            break
    dni = api("sejm/glosowania", SEJM + "/votings")
    n = {}
    for d in dni:
        n[d["proceeding"]] = n.get(d["proceeding"], 0) + d["votingsNum"]
    # próba systematyczna: do 6 równo rozłożonych głosowań z każdego posiedzenia
    proba = [(p, k) for p, ile in n.items() if p > 0 for k in sorted({1 + i * (ile - 1) // 5 for i in range(6)}) if ile]
    with ThreadPoolExecutor(3) as ex:
        list(ex.map(lambda x: api(f"sejm/glos_{x[0]}_{x[1]}", f"{SEJM}/votings/{x[0]}/{x[1]}"), proba))
    api("pe/poslowie", "https://data.europarl.europa.eu/api/v2/meps/show-current?format=application%2Fld%2Bjson&limit=1000")
    for k, u in EUROSTAT.items():
        try:
            api(f"eurostat/{k}", EST + u)
        except Exception as e:
            print("BŁĄD", k, e)
    api("nbp/eur", "https://api.nbp.pl/api/exchangerates/rates/A/EUR/last/255/?format=json")
    # suma kontrolna wszystkich odpowiedzi, do porównania dwóch pobrań
    pliki = sorted((RAW / "api").rglob("*.json"))
    h = hashlib.sha256(b"".join(hashlib.sha256(p.read_bytes()).digest() for p in pliki)).hexdigest()
    print(len(pliki), "odpowiedzi API, sha256", h[:16])


if __name__ == "__main__":
    main()
