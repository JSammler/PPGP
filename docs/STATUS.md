# Status

**Etap 4 (pierwsza grywalna wersja): gotowy, czeka na akceptację.** Można przejść grę od 1 stycznia 2027 r. do nocy wyborczej, istniejącą albo własną partią.

- **Model, źródła liczb i raport błędu: `docs/MODEL.md`**
- Plan i ryzyka: `docs/PLAN.md`
- Źródła: `docs/DATA_SOURCES.md`; jakość i pochodzenie danych: `docs/DATA_QUALITY.md`
- Prawo, ustawy w toku: `docs/LAW.md`
- Decyzje: `DECISIONS.md`

## Uruchomienie
Windows: zainstaluj Node.js 22.18 lub nowszy i kliknij dwukrotnie `Graj.cmd`. Pierwszy start pobiera biblioteki (kilkaset MB). To samo z terminala:
```bash
npm install
npm start
```
Bez instalacji: `dist/PPGP-proba.html` otwarty w przeglądarce (tworzy go `npm run web:plik`). Zapisy z przeglądarki i z aplikacji są osobne.

Narzędzia i testy:
```bash
npm run gra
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
- `engine/node`: wczytywanie danych, polecenia `npm run wybory`, `model` i `gra`.
- `app/ui`: ekrany; `app/glowny`: okno aplikacji i zapisy; `app/wspolne`: jedyne przejście między oknem a silnikiem.
- `content/pl`: paczka kraju: reguły wyborcze, dni wolne, parametry; `content/pl/gra`: wydarzenia, problemy, programy, linie ideowe, media.
- `tests/engine`, `tests/app`: testy silnika, zapisów i sesji.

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
- Po wyborach gra się kończy. Rozmowy o rządzie, Sejm i Senat, ustawy, ministerstwa, komisje, marszałkowie, wotum nieufności i Konstytucja: etap 5.
- Programy rządu przechodzą bez głosowania w Sejmie: do zmiany w etapie 5.
- Przemówienie lidera w wieczór wyborczy: etap 5, razem z rozmowami o rządzie.
- Młodzieżówka, biuro prasowe, eksperci i frakcje w partii: etap 8.
- Wydarzeń jest 49; w dłuższej grze zaczną się powtarzać. Rozbudowa w etapie 8.
- Instalator dla Windows. Aplikację sprawdzono na Linuksie, na Windows jeszcze nie.
- Siła lidera, rządu, gospodarki i kampanii to założenia; strojenie w etapie 9.
- Budżet UE, fundusze dla Polski i zasady głosowania w Radzie: etap 7.
- Zmiana mandatów według druku 2704: jest wzór na mandaty okręgów, reguła dojdzie, gdy ustawa zostanie podpisana.

## Otwarte
- Docelowy system operacyjny (zakładamy Windows).
- Druki 2704, 2705, 2080 czekają na podpis prezydenta (sprawdzone 25.12.2026); do gry liczy się stan na 1.01.2027.
- Sondaże i dane miesięczne odświeżyć po 1.01.2027, żeby start odpowiadał zamrożonej dacie.

## Następny krok
Etap 5 (Sejm, Senat, rząd, ustawy, koalicje, Konstytucja) po akceptacji.
