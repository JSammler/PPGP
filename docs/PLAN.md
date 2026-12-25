# Plan projektu (etap 0)

Stan na 2026-12-25. Reguły prawne i ich sprawdzenie: `docs/LAW.md`. Źródła: `docs/DATA_SOURCES.md`.

## 1. Architektura

Aplikacja desktopowa: Electron, TypeScript, React, Vite. Baza: SQLite wbudowany w Node (`node:sqlite`).

```
data-pipeline (Python) --> data/processed (CSV/JSON w gicie) --> build --> world.sqlite (tylko odczyt)
content (JSON) ------------------------------------------------> build ----^
                                                                           |
   ui (React, okno) <--widok gracza / komendy--> engine (osobny proces) <--+
                                                      |
                                                 zapis gry: jeden plik .sqlite
```

### Podział pracy z bazą
- **`world.sqlite`**: jednostki, okręgi, wyniki, reguły z datami, treść, pochodzenie danych. Powstaje przy budowaniu, więc w gicie zostają czytelne pliki tekstowe.
- **Zapis gry**: osobny plik na rozgrywkę. Trzyma migawkę stanu i historię tygodni (poparcie, sondaże, przyczyny, głosowania, kronika). Wersja w `PRAGMA user_version`, migracje przy otwarciu.
- **Silnik liczy w pamięci.** Baza dostaje jedną transakcję na koniec tury i nie bierze udziału w obliczeniach. Silnik nie zna SQLite: używa interfejsu, który w testach zastępuje pamięć.
- **Tryb ironman** zapisuje po każdej turze w tej samej transakcji.

- **Pipeline** ma trzy kroki: `fetch` (z pamięcią podręczną i sumą SHA-256), `clean`, `validate`. Tylko `fetch` używa sieci. Plik pobrany ręcznie trafia do tego samego katalogu i przechodzi tę samą walidację.
- **Silnik** to funkcja `(stan, komendy, seed) -> (stan, dziennik)`. Nie importuje Reacta, DOM ani zegara systemowego. Działa w osobnym procesie aplikacji i w samym Node, więc te same symulacje służą testom.
- **UI** nigdy nie dostaje pełnego stanu. Silnik wysyła widok gracza, w którym nie ma prawdziwego poparcia. To gwarantuje zasadę „gracz widzi tylko sondaże”.
- **AI partii** dostaje taki sam widok ze swojej perspektywy i wydaje te same komendy co gracz. Test: AI nie ma w typach dostępu do pełnego stanu.
- **Paczka kraju** = `country.json` + reguły + jednostki + partie + treść. Silnik nie zawiera nazw „Sejm” ani liczb 460 czy 41.

### Kolejność tygodnia
decyzje gracza -> decyzje AI -> wydarzenia -> polityka i gospodarka -> wyborcy -> sondaże -> media -> rozliczenie przyczyn

### Losowość i powtarzalność
- Osobny strumień losowy dla każdego podsystemu (wyborcy, wydarzenia, AI, sondaże). Dodanie wydarzenia nie przesuwa losowań w innych modułach.
- Gra i testy działają na przypiętej wersji Electrona, czyli na jednym silniku JavaScript. Znika ryzyko różnic między przeglądarkami. Test porówna skrót stanu dla tego samego seeda.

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

Szkic z etapu 0. Zbudowana wersja: `docs/MODEL.md`.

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
5. **Gminy.** Decyzją użytkownika gra działa od powiatu w górę (zakres niżej).
6. **Układ sił w trakcie kadencji.** Wynik z 2023 r. nie zawiera Rozwoju Plus ani osobnego Razem. Ich rozkład terytorialny będzie `OSZACOWANE` i to największa niepewność startu 2027.

### Zakres samorządu po rezygnacji z gmin
- **Zostają:** 16 sejmików, 314 rad powiatów, 66 miast na prawach powiatu z radą i prezydentem (w tym Warszawa), wojewodowie, RIO.
- **Odpadają:** rady i wójtowie pozostałych gmin oraz rady dzielnic Warszawy. Zniesienie limitu kadencji odczują więc wprost tylko prezydenci 66 miast.
- **Dane z gmin i obwodów** nadal służą w tle do podziału największych miast na okręgi senackie i do kontroli sum. Gracz ich nie widzi.

### Dwa starty w etapie 4
Przejęcie istniejącej partii i założenie nowej powstają równolegle, na tych samych mechanikach. Różnią się stanem początkowym, celami i pierwszymi tygodniami (podpisy, rejestracja). Oba mają osobny test balansu. Dla nowej partii sukcesem w 2027 r. może być subwencja, wspólna lista albo wejście do Sejmu.

## 5. Etapy i warunki zakończenia

| Etap | Warunek zakończenia |
|---|---|
| 1 Dane | Sumy z powiatów równe wynikom krajowym; raport luk; każda kolumna ma pochodzenie |
| 2 Silnik wyborczy | Zgodność mandatów co do jednego: Sejm 2023, PE 2024, sejmiki 2024; testy remisów i progów |
| 3 Wyborcy | Raport błędu względem równego przesunięcia; `docs/MODEL.md` |
| 4 Grywalność i społeczeństwo | Pełna rozgrywka od stycznia 2027 do nocy wyborczej obiema ścieżkami: istniejąca i nowa partia; 30 wydarzeń; Twoja ocena, czy to wciąga |
| 5 Rząd, parlament i Konstytucja | Każda ścieżka powołania rządu przetestowana; co najmniej 120 ustaw; gra w opozycji; zmiana Konstytucji i nowa Konstytucja przeprowadzone od projektu do ogłoszenia; zakres w sekcji 7 |
| 6 Samorząd | Sejmiki, powiaty i 66 miast; wybrane jednostki grywalne |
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

## 7. Rozszerzenia uzgodnione 25.12.2026

### Społeczeństwo (etap 4, rozbudowa w 5 i 8)
Osobny system, równie ważny jak decyzje i wydarzenia losowe:
- **Problemy** ze stanem, trendem i różnicami regionalnymi, które wpływają na siebie nawzajem.
- **Fale społeczne**: wielomiesięczne zmiany poglądów i zainteresowań, które mają przyczyny, fazy i koniec.
- **Grupy społeczne** z zadowoleniem i żądaniami.
- **Poglądy** wyborców dryfują: przez wydarzenia, przez reakcję na politykę rządu i przez wymianę pokoleń.
- **Ludność**: wiek, zgony, dorastanie, migracje w każdym powiecie.
- **Nastrój wobec polityki**: zaufanie i bunt przeciw partiom. Otwiera miejsce dla małych i nowych partii; partie mogą też powstawać z ruchów społecznych.

### Ustawy i głosowania (etap 5)
- Co najmniej 120 ustaw z wariantami (zamiast 60).
- Każda partia ma jedną z ok. 20 linii ideowych. O głosie decydują: linia, interes wyborców i grup, umowa koalicyjna, relacja z wnioskodawcą, dyscyplina. Gracz widzi, dlaczego dany klub głosuje tak, a nie inaczej.
- Pojedynczy posłowie mogą się wyłamać.

### Rząd i izby (etap 5)
- Panel ministerstwa, posiedzenie Rady Ministrów, wybór marszałków i wicemarszałków Sejmu i Senatu, komisje obu izb i komisje śledcze.
- Negocjacje umowy koalicyjnej, wotum zaufania, konstruktywne wotum nieufności, wotum nieufności wobec ministra.
- Koalicje przedwyborcze i pakt senacki: już w etapie 4.

### Zmiana Konstytucji i nowa Konstytucja (etap 5)
Procedura z art. 235 (szczegóły w `docs/LAW.md`). Katalog zmian: ordynacja i wielkość izb, sposób wyboru prezydenta, prawa obywatela, sądownictwo, samorząd, próg długu, stosunek do prawa UE. Silnik czyta reguły z danych, więc przyjęta zmiana od razu zmienia sposób wyborów.
Zwykła ustawa wystarcza do zmiany metody liczenia głosów (np. d'Hondt na Sainte-Laguë) i progów. Konstytucji wymagają m.in. liczba posłów, proporcjonalność wyborów do Sejmu i liczba senatorów (art. 96 i 97).
