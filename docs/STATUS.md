# Status

**Etap 5 (Sejm, Senat, rząd, Konstytucja): gotowy, czeka na akceptację.** Po wyborach zaczyna się nowa kadencja i gra toczy się dalej, w rządzie albo w opozycji. Zapisy z etapu 4 nie działają w tej wersji.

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

## Co sprawdzono w etapie 5
- Testy: 209 silnika i sesji, 57 danych, 45 kontroli danych. Każda droga powołania rządu ma własny test: trzy kroki, konstruktywne wotum nieufności, rząd mniejszościowy, nowe wybory po trzech porażkach.
- Zmiana Konstytucji i nowa Konstytucja przechodzą drogę od projektu do ogłoszenia, także z referendum. Po każdej z 15 zmian ordynacji rozgrywane są pełne wybory.
- 140 ustaw i 15 rozporządzeń, 33 linie ideowe, 45 zmian ustroju, 31 komisji Sejmu i 16 Senatu, 87 wydarzeń, 40 fal społecznych.
- W 24 grach po dwie kadencje trzy próby powołania rządu zawiodły 6 razy.

### Czy mała partia może dojść do 20%?
Zmierzone prostym programem grającym Lewicą przez 3-4 kadencje: wynik w wyborach do 12% (49 mandatów), chwilowe poparcie do 16-20%, ale część gier kończy się na 2-7%. Program był uproszczony: nie prowadził rozmów w Sejmie, a cechy jego lidera rosły z czasem. 20% w wyborach nie padło w żadnej próbie. Strojenie w etapie 9.

## Czego brakuje
- Ustawa budżetowa: jest limit wydatków na programy, nie ma corocznego głosowania nad budżetem.
- Poprawki do ustaw: gracz może projekt złagodzić, ale nie pisze własnych poprawek.
- Rozprawy komisji śledczej i jawne przesłuchania są opisane skrótowo, jako decyzje.
- Samorząd: etap 6. Unia Europejska, budżet UE i zasady głosowania w Radzie: etap 7.
- Młodzieżówka, biuro prasowe, eksperci i frakcje w partii: etap 8.
- Instalator dla Windows. Aplikację sprawdzono na Linuksie, na Windows jeszcze nie.
- Siła lidera, rządu, gospodarki i kampanii to założenia; strojenie w etapie 9.
- Regulamin Sejmu sprawdzono w tekście z obwieszczenia MP 2026 poz. 573; późniejszych zmian z 2026 r. (poz. 665, 901, 925, 1175, 1215) jeszcze nie.
- Zmiana mandatów według druku 2704: jest wzór na mandaty okręgów, reguła dojdzie, gdy ustawa zostanie podpisana.

## Otwarte
- Docelowy system operacyjny (zakładamy Windows).
- Druki 2704, 2705, 2080 czekają na podpis prezydenta (sprawdzone 25.12.2026); do gry liczy się stan na 1.01.2027.
- Sondaże i dane miesięczne odświeżyć po 1.01.2027, żeby start odpowiadał zamrożonej dacie.

## Następny krok
Etap 6 (samorząd) po akceptacji.
