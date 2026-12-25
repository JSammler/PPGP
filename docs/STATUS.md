# Status

**Etap 2 (silnik wyborczy): gotowy, czeka na akceptację.** Silnik liczy wybory z podanych głosów. Samych głosów jeszcze nie przewiduje (etap 3) i nie ma okna gry (etap 4).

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
- `engine/node`: wczytywanie danych i polecenie `npm run wybory`.
- `content/pl`: paczka kraju, na razie reguły wyborcze i dni wolne.
- `tests/engine`: testy silnika.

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
- Poglądy wyborców z ESS (wymaga konta) i ważność tematów z CBOS: potrzebne w etapie 3.
- Pozycje programowe Rozwoju Plus, KKP i Centrum (nie ma ich w CHES): etap 3.
- Budżet UE, fundusze dla Polski i zasady głosowania w Radzie: etap 7.
- Zmiana mandatów według druku 2704: jest wzór na mandaty okręgów, reguła dojdzie, gdy ustawa zostanie podpisana.

## Otwarte
- Docelowy system operacyjny (zakładamy Windows).
- Druki 2704, 2705, 2080 czekają na podpis prezydenta (sprawdzone 25.12.2026); do gry liczy się stan na 1.01.2027.
- Sondaże i dane miesięczne odświeżyć po 1.01.2027, żeby start odpowiadał zamrożonej dacie.

## Następny krok
Etap 3 (model wyborcy i sondaże) po akceptacji.
