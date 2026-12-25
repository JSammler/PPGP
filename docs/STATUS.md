# Status

**Etap 3 (model wyborcy i sondaże): gotowy, czeka na akceptację.** Silnik zna poparcie w 380 powiatach, przeprowadza sondaże, prognozuje mandaty i wyjaśnia zmiany. Nie ma jeszcze okna gry, partii gracza ani kampanii (etap 4).

- **Model, źródła liczb i raport błędu: `docs/MODEL.md`**
- Plan i ryzyka: `docs/PLAN.md`
- Źródła: `docs/DATA_SOURCES.md`; jakość i pochodzenie danych: `docs/DATA_QUALITY.md`
- Prawo, ustawy w toku: `docs/LAW.md`
- Decyzje: `DECISIONS.md`

## Uruchomienie
Node 22.18 lub nowszy:
```bash
npm install
npm run wybory
npm run wybory -- sejm2023
npm run wybory -- sejm2023 --zmien sejm.prog.koalicja=15
npm run model -- poparcie
npm run model -- sondaze --ziarno abc
npm run model -- dzis
npm run model -- dlaczego --partia ko
npm test
```
Dane (potrzebne tylko do ich przebudowy; wymagany też program `pdftotext`):
```bash
python3 -m venv .venv && .venv/bin/pip install -r data-pipeline/requirements.txt
.venv/bin/python data-pipeline/ppgp_data/build_all.py
.venv/bin/python -m pytest -q data-pipeline/tests
```

## Gdzie co jest
- `engine/src`: silnik. Nie zna Polski, dysku, zegara ani okna gry.
- `engine/node`: wczytywanie danych, polecenia `npm run wybory` i `npm run model`.
- `content/pl`: paczka kraju: reguły wyborcze, dni wolne, parametry modelu, pracownie sondażowe.
- `tests/engine`: testy silnika.

## Test prognozy 2023 → 2024
Średni błąd w powiecie w punktach procentowych, przy znanym wyniku krajowym (warianty z samych sondaży: `docs/MODEL.md`):

| Wybory | Równe przesunięcie | Model |
|---|---|---|
| PE 2024 | 1,96 | 1,77 |
| Sejmiki 2024 | 3,42 | 2,86 |

## Zgodność z PKW
| Wybory | Mandaty | Wynik |
|---|---|---|
| Sejm 2019, 2023 | 460, 460 | zgodne w każdym okręgu, te same osoby z list |
| Senat 2019, 2023 | 100, 100 | zgodne |
| PE 2019, 2024 | 52, 53 | zgodne w każdym okręgu, te same osoby z list |
| Prezydent RP 2020, 2025 | | zgodni finaliści i zwycięzca |
| Sejmiki 2018, 2024 | 552, 552 | zgodne |
| Rady powiatów 2018, 2024 | 6244, 6170 | zgodne |
| Rady 66 miast 2018, 2024 | 1711, 1685 | zgodne poza 1 okręgiem z luką w danych i 2 okręgami z remisem (`docs/DATA_QUALITY.md`) |
| Prezydenci 66 miast 2018, 2024 | 66, 66 | zgodni |

## Czego brakuje
- Podział Wrocławia, Łodzi, Krakowa i Warszawy między okręgi senackie: potrzebny w etapie 4.
- Wspólne listy (koalicje) w modelu: etap 4.
- Siła lidera, rządu, gospodarki i kampanii to założenia; strojenie w etapie 9.
- Budżet UE, fundusze dla Polski i zasady głosowania w Radzie: etap 7.
- Zmiana mandatów według druku 2704: jest wzór na mandaty okręgów, reguła dojdzie, gdy ustawa zostanie podpisana.

## Otwarte
- Docelowy system operacyjny (zakładamy Windows).
- Druki 2704, 2705, 2080 czekają na podpis prezydenta (sprawdzone 25.12.2026); do gry liczy się stan na 1.01.2027.
- Sondaże i dane miesięczne odświeżyć po 1.01.2027, żeby start odpowiadał zamrożonej dacie.

## Następny krok
Etap 4 (grywalność: okno gry, dwa starty, kampania 2027) po akceptacji.
