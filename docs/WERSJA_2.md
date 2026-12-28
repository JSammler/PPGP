# Wersja 2.0: propozycja

**Zrobione 28.12.2026:** punkty 1, 2 i 7 w całości oraz pomysły z `docs/POMYSLY.md` poza 1 i 21. Punkty 3 i 4 czekają jako osobne tryby.

Stan na 28.12.2026, po wersji 1.5.1.

## Decyzja gracza
| Zmiana | Decyzja |
|---|---|
| 1. Fabuły, 2. Ludzie, którzy pamiętają, 7. Epoki | wchodzą w całości |
| 3. Kariera, 4. Kraj na żywo | na próbę albo jako osobny tryb; zwykła gra i obecne menu zostają |
| 5. Kampania jako osobna gra, 6. Rozwidlenia historii | nie wchodzą |

Opisy niżej to pierwotna propozycja.

## Diagnoza
Gra ma już szerokość. Brakuje jej **pamięci i bohaterów**.

| Zmierzone w 1.5 | Wynik | Co z tego wynika |
|---|---|---|
| Wydarzenia | 329, z tego 4 prowadzą do następnego | Prawie każda decyzja kończy się na jednej karcie |
| Karty na turę (3 lata, odpowiedzi domyślne) | nowa partia 2,6, KO 3,6, najwyżej 8 | Tempo jest dobre, więc nowa treść ma zastępować karty, a nie dokładać następne |
| Najczęstsze skutki wydarzeń | wiarygodność 616 razy, lider 358 | Różne historie kończą się tym samym: kilkoma punktami |
| Menu | 19 pozycji, 43 pliki ekranów | Gra przypomina urząd. Łatwo coś przeoczyć |
| Dźwięk | brak | |
| Relacje między politykami | brak, są tylko relacje między partiami | Nie ma przyjaciół, wrogów ani zdrady |
| Czas liczenia tury | ok. 0,2 s | Jest zapas na ambitniejszą symulację |

Ocena autora kodu, nie pomiar: zakres 9/10, zgodność z prawem i danymi 8/10, oprawa 6/10, przejrzystość 5/10, dramat i emocje 4/10.

**Hasło 2.0: grasz człowiekiem, a nie partią.**

## Siedem dużych zmian

### 1. Fabuły zamiast kart
Wątek ma obsadę, 4-10 scen, kilka zakończeń i pamięta decyzje przez lata. Przykład: darczyńca prosi o drobną przysługę, rok później dostaje kontrakt, dziennikarka znajduje maile, zastępca wie o wszystkim i ma ambicje.
- Na start 20 wątków, a dzisiejsze wydarzenia dostają role: źródło, zaostrzenie albo finał.
- Najwyżej trzy wątki gracza naraz, za to o połowę mniej luźnych kart.
- **Najpierw to**, bo korzystają z tego wszystkie pozostałe punkty.

### 2. Ludzie, którzy pamiętają
Politycy mają przyjaźnie, urazy, długi wdzięczności, tajemnice i cele. Zastępca może wbić nóż w plecy, a były wróg uratować rząd. Każdy rywal ma styl i plan na kadencję, który gracz może rozszyfrować.

### 3. Kariera: życie po porażce
Utrata przywództwa nie kończy historii. Gracz zostaje szeregowym posłem, zakłada nową partię, walczy o miasto, jedzie do Brukseli albo kandyduje na prezydenta. Grę można też zacząć jako radny. Na końcu jest biografia: co zostało po tym człowieku.

### 4. Kraj na żywo zamiast menu
Mapa jest głównym ekranem: widać trasę lidera, budowy, protesty i wędrujące poparcie. Dawne działy stają się miejscami: biuro, sala narad, Sejm, studio, kancelaria. Zostaje siedem pozycji menu, a resztę otwiera się z miejsca zdarzenia.

### 5. Kampania jako osobna gra
Ostatnie sześć tygodni gra się dzień po dniu: autobus na mapie, sztaby rywali, kryzys w środku nocy. Finałem jest debata na żywo z zegarem, ripostami i pułapkami przygotowanymi na podstawie dawnych słów gracza.

### 6. Rozwidlenia historii
Silnik jest powtarzalny: ten sam stan i te same decyzje dają ten sam wynik. Można więc wrócić do ważnej decyzji i zobaczyć obok siebie dwie Polski: „podpisałem” i „zawetowałem”. Po kadencji powstaje skrót „rok w trzy minuty”.

### 7. Epoki i wielkie wstrząsy
Pandemia, wojna za granicą, krach albo przełom technologiczny zmieniają zasady na 2-3 lata: tematy, wydatki, pole ideowe i podziały. Zdarzają się rzadko i nie w każdej grze. Scenariusze startowe: rozłam rządzących, przyspieszone wybory, rok 2015, partia tuż po skandalu. Rok 2015 wymaga osobnego zebrania danych.

## Najodważniejsze: gra we dwoje
Silnik traktuje partie prawie tak samo, więc rywalem mógłby być drugi człowiek. Najpierw przy jednym komputerze albo przez wymianę pliku zapisu, bez serwera. To duża przebudowa: dziś wydarzenia, sprawy i widok znają jednego gracza. Proponuję dopiero po 2.0.

## Co uprościć
- Sądy, spółki, organizacje i dyplomacja: mniej osobnych tabel, więcej udziału w wątkach.
- Jedna skrzynka na wydarzenia, sprawy, wstrząsy i żądania zamiast kilku podobnych rodzajów kart.
- Praca w Sejmie daje pewnie za dużo poparcia (`docs/REALIZM.md`). Niech daje głównie wpływ, nazwiska i materiał na wątki.

## Fundament techniczny
1. Zapis w wersji 12 z przeniesieniem starych gier. Rozgrywka z 1.x działa dalej, tylko bez wątków z przeszłości.
2. Podział największych plików: `unia.ts`, `samorzad.ts`, `rzad.ts`, `ustawy.ts`.
3. Skutki także dla osób i wątków, a nie tylko dla partii.
4. Pomiar powtórek i dominacji przy każdej wersji, tak jak w 1.5.

## Droga
| Wersja | Zawartość | Co gracz zauważy |
|---|---|---|
| 1.6 | Silnik fabuł, 6 pierwszych wątków, jedna skrzynka | Decyzje wracają |
| 1.7 | Relacje, tajemnice, rywale z planem | Ludzie zamiast liczb |
| 1.8 | Epoki i wielkie wstrząsy | Zasady potrafią się zmienić |
| 1.9 | Na próbę: kariera i kraj na żywo, włączane osobno | Nowe tryby do oceny |
| 2.0 | 20 wątków, poprawki po próbach | Każda gra to inna historia |

Każda wersja jest grywalna i daje się ocenić przed następną.

**Kiedy to jest 2.0:** po trzech latach gry gracz umie opowiedzieć, co się stało, używając nazwisk, a nie procentów.
