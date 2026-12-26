# Rejestr źródeł danych

Sprawdzono 2026-12-25 z tego środowiska. **To test dostępności, a nie pobranie danych.** Pełne pobranie z sumami kontrolnymi to etap 1.

Status: ✅ działa · ⚠️ działa z ograniczeniem · ❌ nie działa stąd

## Wybory (PKW)

Każdy serwis ma stronę `…/pl/dane_w_arkuszach`. Lista plików jest rysowana skryptem, więc adresy odczytano przeglądarką. Pliki CSV w ZIP, kodowanie UTF-8, separator `;`.

| Wybory | Adres | Status | Najniższy poziom wyników |
|---|---|---|---|
| Sejm i Senat 2023 | sejmsenat2023.pkw.gov.pl | ✅ pobrano próbkę | obwód, także na kandydatów |
| Sejm i Senat 2019 | sejmsenat2019.pkw.gov.pl | ✅ lista plików | obwód |
| Samorząd 2024 | samorzad2024.pkw.gov.pl | ✅ lista plików | obwód, wszystkie organy i II tura |
| Samorząd 2018 | wybory2018.pkw.gov.pl | ✅ lista plików | pliki zbiorcze, szczegóły w etapie 1 |
| PE 2024 | pe2024.pkw.gov.pl | ✅ lista plików | obwód |
| PE 2019 | pe2019.pkw.gov.pl | ⚠️ wśród znalezionych plików brak wyników głosowania | do odszukania w etapie 1 |
| Prezydent 2025 | prezydent2025.pkw.gov.pl | ✅ lista plików | obwód, obie tury |
| Prezydent 2020 | prezydent20200628.pkw.gov.pl | ✅ lista plików | obwód, obie tury |
| Sprawozdania finansowe partii | pkw.gov.pl | ⚠️ strona działa, plików nie szukano | etap 1 |

**Próba na danych Sejm 2023:**
- Głosy ważne w pliku powiatowym i okręgowym są równe: 21 596 674. Sumy komitetów też się zgadzają.
- Surowe głosy z okręgów, progi 5% i 8% oraz metoda d'Hondta dają PiS 194, KO 157, Trzecia Droga 65, Lewica 26, Konfederacja 18, razem 460.
- Plik powiatowy ma 382 wiersze: 380 powiatów oraz „zagranica” i „statki”, oba bez kodu TERYT i przypisane do okręgu 19.

PE 2024 i sejmików 2024 jeszcze nie przeliczono.

## Ludność, granice, gospodarka

| Źródło | Status | Uwagi |
|---|---|---|
| GUS BDL, `bdl.stat.gov.pl/api/v1/` | ⚠️ | Poziomy: Polska, województwo, powiat, gmina i in. Limit anonimowy: 5/s, 100/15 min, 1 000/12 h, 10 000/7 dni. Z kluczem: 10/s, 500/15 min, 5 000/12 h, 50 000/7 dni. Pierwsze zapytanie dostało błąd 429, mimo że nic wcześniej nie pobrano (prawdopodobnie wspólny adres IP). Ponowna próba: 3 z 3 zapytań udane. Jeden wskaźnik dla 380 powiatów to 4 zapytania, więc 100 wskaźników to ok. 400. **Klucz nie jest potrzebny**, wystarczy pamięć podręczna i wolne tempo. |
| GUS TERYT, `eteryt.stat.gov.pl` | ✅ | Strona plików pełnych działa |
| GUS, `stat.gov.pl` | ✅ | Przekierowuje na `new.stat.gov.pl` |
| PRG / GUGiK, `mapy.geoportal.gov.pl`, `integracja.gugik.gov.pl` | ❌ | Host dozwolony, ale połączenie wygasa. Przyczyna nieznana, możliwa blokada ruchu spoza Polski |
| Granice zapasowe: `github.com/waszkiewiczja/GeoJSON-Polska-Wojewodztwa-Powiaty-Gminy` | ✅ | Według autora: Geoportal, sierpień 2025, uproszczone 5%. 16 / 380 / 2479 jednostek, kody TERYT unikalne i kompletne. Brak pliku licencji w repozytorium |
| NBP, `api.nbp.pl` | ✅ | Ostatnia tabela A: 2026-12-23 |
| Ministerstwo Finansów, `www.gov.pl` oraz `dane.gov.pl` | ❌ | Host dozwolony, ale połączenie zrywa się lub wygasa |
| Eurostat, `ec.europa.eu/eurostat/api` | ✅ | Ludność Polski 1.01.2026: 36 332 765. Zbiór deficytu i długu `gov_10dd_edpt1` odpowiada, więc zastępuje MF w tej części |

## Polityka i prawo

| Źródło | Status | Uwagi |
|---|---|---|
| API Sejmu, `api.sejm.gov.pl/sejm` | ✅ | Kluby, druki, przebieg procesów, głosowania |
| Akty prawne, `api.sejm.gov.pl/eli` | ✅ | Teksty w PDF. Konstytucja to skan z błędami rozpoznania tekstu |
| ISAP | ⚠️ | Strona główna przekierowuje; niepotrzebny przy działającym ELI |
| Parlament Europejski, `data.europarl.europa.eu/api/v2` | ✅ | |
| Rada UE, `consilium.europa.eu` | ❌ | 403 dla automatów. Zamiast tego Traktat z Lizbony z Dziennika Ustaw (Dz.U. 2009 nr 203 poz. 1569) |
| Rządy państw UE i daty wyborów, Wikipedia (skład Rady Europejskiej, terminy wyborów) | ✅ | Źródło wtórne, CC BY-SA; `data-pipeline/manual/ue_rzady.csv` |
| Koalicje w sejmikach, Wikipedia „Voivodeship sejmik” | ✅ | Źródło wtórne, CC BY-SA, stan na 1.10.2025 |
| Komisja, `commission.europa.eu` | ❓ | Nie sprawdzono po odblokowaniu sieci |

## Opinia publiczna

| Źródło | Status | Uwagi |
|---|---|---|
| CBOS | ✅ | Strona trendów działa; warunki użycia do sprawdzenia |
| Chapel Hill Expert Survey | ✅ | Fala 2024 obejmuje 31 krajów. Nie zna Rozwoju Plus, bo ten powstał w 2026 r. |
| European Social Survey | – | Niepotrzebne, patrz „Stan po etapach 1 i 3” |
| Sondaże partyjne | ⚠️ | Tylko publikacje prasowe, brak zbiorczego oficjalnego pliku. Zostaną spisane z podaniem pracowni, dat i próby |

## Co może wymagać ręcznego pobrania

1. PRG, jeśli granice zapasowe nie wystarczą: paczka „Państwowy Rejestr Granic, jednostki administracyjne” z geoportal.gov.pl.
2. Szczegóły budżetu państwa z gov.pl, jeśli Eurostat nie wystarczy.

## Stan po etapach 1 i 3

Pełna lista pobranych plików z adresami, licencjami i sumami kontrolnymi: `data-pipeline/sources.json` i `data/raw/manifest.json`. Wyniki kontroli: `docs/DATA_QUALITY.md`. Zmiany względem tabel powyżej:

| Dane | Stan |
|---|---|
| PE 2019 | ✅ pliki znalezione, wynik zgodny z obwieszczeniem PKW |
| Obwieszczenia PKW (Dziennik Ustaw, API Sejmu) | ✅ niezależne źródło do kontroli |
| GUS: ludność i wiek, powierzchnia, bezrobocie, płace, wyznania | ✅ pliki Excel ze stat.gov.pl zamiast BDL, świeższe |
| BDL P4319: wykształcenie w 380 powiatach (NSP 2021) | ✅ eksport ręczny, `data-pipeline/manual/bdl_*.csv` |
| BDL P2410, P2414, P2627, P2644: budżety starostw, gmin i 66 miast, 2025 | ✅ jak wyżej |
| BDL P3824: mieszkania oddane w 2025 r. | ✅ jak wyżej |
| Sondaże wielu pracowni | ✅ zestawienie z Wikipedii (CC BY-SA), kontrola z oryginałami CBOS |
| Sondaże 1997-2026 | ✅ osiem stron Wikipedii (CC BY-SA), źródło wtórne; `build_ruchy.py` |
| Wybory w 31 krajach od 1945 r. | ✅ ParlGov 2024 (Döring, Manow; CC0), kopia na GitHubie `datasets/parlgov` w ustalonej wersji |
| CHES 2024 | ✅ 7 polskich partii; brak Rozwoju Plus, KKP i Centrum |
| ESS (poglądy wyborców) | Niepotrzebne: zastąpione badaniem CBOS 43/2025 (12 kwestii, typy wyborców) i exit poll Ipsos |
| Rada UE (wagi głosów) | ✅ liczone z ludności Eurostatu |
| Komisja (fundusze dla Polski, budżet UE) | ❌ strony odrzucają połączenie; w grze ZAŁOŻENIE 70 mld zł rocznie |
| Sprawozdania partii | ⚠️ tylko subwencja za 2025 r. (6 partii); pełne sprawozdania to skany |
| Stopa referencyjna NBP | ⚠️ 3,75% wg prasy (bank.pl, decyzja z 1-2.12.2026), nie wpisana do danych; w danych jest stopa 3M z Eurostatu |
| Ważność tematów, drugi wybór, elektorat Rozwoju Plus | ✅ CBOS Flash 34, 37 i 15/2026, przepisane ręcznie do `data-pipeline/manual/cbos_*.csv` |
| Exit poll 2019-2025, sondaże przed wyborami 2023 i 2024 | ✅ z Wikipedii (źródło wtórne, CC BY-SA) |
| Wykształcenie według wieku | ✅ Eurostat, `edat_lfse_03` |

| Wyniki wyborów 2018-2025 w archiwum gry | ✅ PKW; składy wspólnych list wpisane ręcznie |
| Skład Trybunału na starcie | ⚠️ en.wikipedia.org i prasa; w grze obóz zgłaszający, nazwiska zmyślone |
| Obsada ambasad | ⚠️ prasa za MSZ, grudzień 2025: 41 ambasadorów w 95 ambasadach ([xyz.pl](https://xyz.pl/spor-sikorskiego-i-nawrockiego-o-ambasadorow-w-hierarchii-respektowanych-partnerow-polecielismy-bardzo-w-dol/)); lista placówek w grze to wybór 50 |
| Dawni premierzy, marszałkowie i prezydenci | ⚠️ en.wikipedia.org (listy urzędów, CC BY-SA); w grze daty i partie, nazwiska zmyślone |
