# Plan projektu (etap 0)

Stan na 2026-12-25. Reguły prawne i ich sprawdzenie: `docs/LAW.md`. Źródła: `docs/DATA_SOURCES.md`.

## 1. Architektura

```
data-pipeline (Python) ──> data/processed/*.json ──┐
                           content/*.json ─────────┼──> engine (TS, Web Worker) <──komendy/widoki──> ui (React)
                           reguły prawne ──────────┘            │
                                                         zapis (IndexedDB / plik)
```

- **Pipeline** ma trzy kroki: `fetch` (z pamięcią podręczną i sumą SHA-256), `clean`, `validate`. Tylko `fetch` używa sieci. Plik pobrany ręcznie trafia do tego samego katalogu i przechodzi tę samą walidację.
- **Silnik** to funkcja `(stan, komendy, seed) -> (stan, dziennik)`. Nie importuje Reacta, DOM ani zegara systemowego. Działa w workerze i w Node, więc te same symulacje służą testom.
- **UI** nigdy nie dostaje pełnego stanu. Worker wysyła widok gracza, w którym nie ma prawdziwego poparcia. To gwarantuje zasadę „gracz widzi tylko sondaże”.
- **AI partii** dostaje taki sam widok ze swojej perspektywy i wydaje te same komendy co gracz. Test: AI nie ma w typach dostępu do pełnego stanu.
- **Paczka kraju** = `country.json` + reguły + jednostki + partie + treść. Silnik nie zawiera nazw „Sejm” ani liczb 460 czy 41.

### Kolejność tygodnia
decyzje gracza -> decyzje AI -> wydarzenia -> polityka i gospodarka -> wyborcy -> sondaże -> media -> rozliczenie przyczyn

### Losowość i powtarzalność
- Osobny strumień losowy dla każdego podsystemu (wyborcy, wydarzenia, AI, sondaże). Dodanie wydarzenia nie przesuwa losowań w innych modułach.
- `Math.exp` i `Math.log` mogą dawać różne ostatnie bity w różnych przeglądarkach. Silnik użyje własnych implementacji, a test porówna skrót stanu w Node i Chromium.

### Rozliczenie przyczyn
Każdy efekt ma identyfikator źródła (akcja, wydarzenie, ustawa). Zmianę poparcia dzielimy na źródła przez dodawanie ich w stałej kolejności, uśrednionej z kolejnością odwrotną. Składniki sumują się dokładnie do zmiany.

## 2. Schemat danych

Każda wartość liczbowa z zewnątrz lub z balansu ma pochodzenie:

```ts
type Pochodzenie = {
  typ: 'ZMIERZONE' | 'OSZACOWANE' | 'ZAŁOŻENIE';
  zrodlo?: string;      // id z rejestru źródeł, wymagane dla ZMIERZONE
  metoda?: string;      // wymagane dla OSZACOWANE
  uzasadnienie?: string;// wymagane dla ZAŁOŻENIE
  dataDanych?: string;
};
```
Tabele mają pochodzenie na poziomie kolumny, z wyjątkami na poziomie wiersza. Walidator odrzuca plik bez pochodzenia.

| Byt | Klucz | Najważniejsze pola |
|---|---|---|
| `Jednostka` | TERYT + `od`/`do` | poziom, nadrzędna, nazwa, id BDL, geometria |
| `ZmianaTERYT` | stary kod, nowy kod, data | udział ludności |
| `Okreg` | typ wyborów, nr, `od`/`do` | mandaty, lista jednostek (także części miast) |
| `WynikWyborow` | wybory, jednostka, komitet | głosy, uprawnieni, ważne, nieważne |
| `Komitet` | wybory, id | typ (partia, koalicja, KWW, mniejszość), partie składowe |
| `Regula` | id, `od`/`do` | wartość, podstawa prawna, ustawa zmieniająca |
| `Segment` | powiat, cechy | liczebność, poglądy, ważność tematów, przyzwyczajenie, frekwencja |
| `Partia` | id | osie, kasa, struktury, frakcje, relacje, pamięć |
| `Polityk` | id | cechy, partia, urząd, rozpoznawalność wg powiatu, `fikcyjny` |
| `Ustawa` | id | warianty, etap, koszt, efekty z opóźnieniem, zmieniane reguły |
| `Wydarzenie` | id | warunki, waga, termin, opcje, efekty, odstęp, łańcuch |
| `Obietnica` | id | treść, koszt, termin, stan |

Warunki i efekty wydarzeń oraz ustaw to dane w małym, zamkniętym języku (pole, operator, wartość), sprawdzane schematem przy budowaniu. Bez kodu w plikach treści, dzięki czemu późniejszy edytor jest bezpieczny.

## 3. Model wyborców

Użyteczność partii *p* dla segmentu *s* w powiecie *d*:

`U = -Σ waga_tematu · (pogląd_s - pozycja_p)² + lider + wiarygodność + ocena rządu · gospodarka + przyzwyczajenie + kandydat lokalny + kampania - obawa o próg + ξ_d,p`

- Najpierw frekwencja (logit), potem wybór partii (wielomianowy logit).
- `ξ` to reszta lokalna dopasowana tak, by model odtwarzał wynik bazowy powiatu. Bez niej test prognozy przegra z równym przesunięciem.
- Segmenty łączymy tak, by było ich ok. 12-24 na powiat. Pełny iloczyn cech dałby setki komórek bez pokrycia w danych.
- Niepewność: składnik krajowy + regionalny + przestrzennie skorelowany lokalny.

## 4. Uwagi do briefu: co proponuję zmienić

1. **Test 1000 symulacji po 10 lat.** To ok. 520 000 tygodni. Przy limicie 0,5 s na tydzień trwałby ok. 72 godzin. Cel dla silnika bez UI to **20 ms na tydzień**: ok. 3 h na jednym rdzeniu, poniżej godziny na czterech. Limit 0,5 s zostaje dla gracza.
2. **Test prognozy 2023 -> 2024.** Wybory samorządowe i europejskie mają inną frekwencję i inne komitety niż sejmowe. Raport poda dwa błędy: przy znanym wyniku krajowym (jakość przestrzenna) oraz bez niego (prawdziwa prognoza). Równe przesunięcie dostanie te same informacje. Danych z 2024 r. nie użyjemy do kalibracji.
3. **Religijność w powiatach.** Nie zakładam, że istnieje pomiar powiatowy. Najpewniej będzie `OSZACOWANE` z danych regionalnych lub diecezjalnych.
4. **Okręgi senackie i duże miasta.** Powiat jest za gruby tam, gdzie okręg obejmuje część miasta. Takie miasta podzielimy na części według danych z gmin, dzielnic lub obwodów.
5. **Około 2,5 tys. gmin.** Pełna symulacja każdej co tydzień jest kosztowna i niewidoczna dla gracza. Propozycja: pełny model w powiatach, a w gminach wynik liczony w dniu wyborów i szczegółowe rządzenie tylko w wybranych.
6. **Układ sił w trakcie kadencji.** Wynik z 2023 r. nie zawiera Rozwoju Plus ani osobnego Razem. Ich rozkład terytorialny będzie `OSZACOWANE` i to największa niepewność startu 2027.

## 5. Etapy i warunki zakończenia

| Etap | Warunek zakończenia |
|---|---|
| 1 Dane | Sumy z powiatów równe wynikom krajowym; raport luk; każda kolumna ma pochodzenie |
| 2 Silnik wyborczy | Zgodność mandatów co do jednego: Sejm 2023, PE 2024, sejmiki 2024; testy remisów i progów |
| 3 Wyborcy | Raport błędu względem równego przesunięcia; `docs/MODEL.md` |
| 4 Grywalność | Pełna rozgrywka od stycznia 2027 do nocy wyborczej; 30 wydarzeń; Twoja ocena, czy to wciąga |
| 5 Rząd i parlament | Każda ścieżka powołania rządu przetestowana; 60 ustaw; gra w opozycji |
| 6 Samorząd | Wszystkie organy wybieralne; wybrane jednostki grywalne |
| 7 UE | Test jednej decyzji widocznej na trzech poziomach |
| 8 Treść | 200 wydarzeń, wywiady, debaty, frakcje |
| 9 Balans | Wszystkie testy z sekcji 13 briefu |

Etap 4 jest punktem decyzji: jeśli gra nie wciąga, poprawiamy ją przed etapem 5.

## 6. Ryzyka

| Ryzyko | Skutek | Odpowiedź |
|---|---|---|
| Serwisy urzędowe niedostępne z tego środowiska | Brak danych do etapu 1 | Odblokowanie hostów albo ręczne pobranie plików |
| Zmiany prawa przed wyborami 2027 | Błędne mandaty lub zasady | Reguły z datami; ponowne sprawdzenie na początku etapów 2 i 6 |
| Dwa cykle wyborcze to mało do kalibracji | Przeuczenie modelu | Mało parametrów, test poza próbą, prosty model jako zapas |
| Licencje badań (CBOS, ESS, CHES) | Zakaz dalszego rozpowszechniania | W repozytorium tylko wyniki obliczeń, jeśli licencja pozwala |
| Zakres większy niż gra zdoła unieść | Trzy płytkie minigry | Pionowy przekrój w etapie 4, bramka jakości po każdym etapie |
| Fikcyjni ludzie w prawdziwych partiach | Skojarzenia z prawdziwymi osobami | Lista zakazanych nazwisk, stała informacja o fikcji, tryb w pełni fikcyjny |
| Ukryta stronniczość parametrów | Gra nieuczciwa | Test zamiany etykiet partii: wynik ma się zamienić tak samo |
