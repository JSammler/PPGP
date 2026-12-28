# Czy silnik odpowiada rzeczywistości?

Audyt z 26.12.2026, pomiary powtórzone w wersji 1.3.0. Trzy stopnie: **zgodne z danymi**, **zgodne z badaniami co do kierunku**, **założenie**.
Powtórzenie: `npm run realizm -- --gier 4 --tygodni 312`. Prawdziwe sondaże i sondaże z gry liczy ten sam kod (`engine/node/ruchliwosc.ts`).

## Dane
- **Polska, 1997-2026:** 2622 badania z ośmiu stron Wikipedii, zebrane w mediany miesięczne (`data/processed/polityka/sondaze_miesieczne.csv`). Miesięcy, w których partie łączyły albo dzieliły listy, miara nie liczy.
- **Europa, 1990-2023:** wybory w 31 krajach z bazy ParlGov (`upadki_partii.json`). Dla partii od 18% to 438 par kolejnych wyborów, w tym 143 w Europie Środkowej.
- **Gra 1.3:** 24 gry po 6 lat prowadzone przez komputer, inne niż te, na których dobierano siły.

Cel strojenia to Europa Środkowa, bo tam partie są młodsze i mniej trwałe niż na Zachodzie, tak jak w Polsce.

## Ruchliwość poparcia
Odchylenie standardowe zmiany logarytmu poparcia.

| Okres | Partia | Polska | Gra 1.2 | Gra 1.3 |
|---|---|---|---|---|
| 6 miesięcy | poniżej 5% | 0,57 | 0,54 | 0,62 |
| 6 miesięcy | 5-10% | 0,40 | 0,37 | 0,43 |
| 6 miesięcy | 10-20% | 0,32 | 0,29 | 0,31 |
| 6 miesięcy | powyżej 20% | 0,22 | 0,15 | 0,16 |
| rok | 10-20% | 0,42 | 0,34 | 0,39 |
| rok | powyżej 20% | 0,30 | 0,19 | 0,21 |
| 2 lata | 10-20% | 0,64 | 0,42 | 0,53 |
| 2 lata | powyżej 20% | 0,46 | 0,27 | 0,31 |
| 4 lata | poniżej 5% | 0,97 | 0,74 | 1,05 |
| 4 lata | 10-20% | 1,03 | 0,55 | 0,72 |
| 4 lata | powyżej 20% | 0,65 | 0,40 | 0,47 |

Polska ma tylko jedną historię, z falą upadków z lat 2000-2005. W wyborach w Europie Środkowej odchylenie wynosi 0,71 dla partii 10-20% i 0,60 dla partii powyżej 20%, więc pierwsza grupa już pasuje, a największe partie nadal są trochę za spokojne.

## Upadki
| Partie od 18%, zmiana w 4 lata | Europa | Europa Środkowa | Gra 1.3 |
|---|---|---|---|
| Ponad połowę traci partia rządząca | 13% | 26% | 26% |
| Ponad połowę traci partia opozycyjna | 6% | 13,5% | 14% |
| Typowa partia rządząca zachowuje | 0,89 | 0,76 | 0,74 |
| Typowa partia opozycyjna zachowuje | 1,03 | 0,92 | 1,00 |
| Rozkład (5, 25, 50, 75, 95% partii) | 0,34; 0,76; 0,93; 1,06; 1,33 | 0,23; 0,56; 0,81; 1,08; 1,45 | 0,30; 0,55; 0,89; 1,13; 1,49 |

- **Tempo:** w Polsce od szczytu do połowy mijało zwykle 31 miesięcy (AWS 31, SLD 31, Samoobrona 19, Nowoczesna 12, PO 87), w grze 38.
- **Częstość:** w Polsce 7 upadków w 29 lat, czyli 2,4 na dekadę. W grze 1,7. Nie zdarzają się w każdej grze.
- **Żelazny elektorat.** Z partii, które miały za sobą co najmniej cztery wybory, znikło 15%, a typowej zostało 28% szczytu. Z nowych znikło 83%. Dlatego żelazny elektorat to 35% średniego poparcia z dawnych wyborów, w której wynik sprzed 8 lat waży połowę. Na starcie daje to PiS 11%, KO 9%, Lewicy 3,6%, PSL 2,3%, a KKP i Rozwojowi Plus zero.

## Liczba partii i wybicia
- **Efektywna liczba partii:** w Polsce średnio 4,0 (2,4-6,2), w grze 1.3 średnio 4,6 (2,9-8,5). Przed poprawką po 5-6 latach dochodziła zwykle do 6-8.
- **Wybicia** (wzrost co najmniej 1,8 raza w pół roku, do 7% i więcej): jedna mała partia wybija się w Polsce raz na 4,7 roku, w grze raz na 4,5. W grze jest ich razem więcej (1,5 wobec 0,9 rocznie), bo dziś małych partii jest więcej niż średnio od 1997 r.
- **Niezdecydowani:** w badaniach z lat 2023-2026 zwykle 5-9%, w latach 2005-2007 11-17%. W grze zwykle 9-12%.

- **Wersja 1.4** (8 gier po 6 lat, mniejsza próba niż w 1.3): efektywna liczba partii 4,3, wybicia 1,29 rocznie, upadki 1,2 na 10 lat, do połowy w 33,5 miesiąca. Zmiany dla nowych partii nie rozchwiały sceny.
- **Wersja 1.5** (24 gry po 6 lat; na 12 z nich dobierano siły, 12 to nowe ziarna):

| Partie od 18%, zmiana w 4 lata | Europa Środkowa | Gra 1.5, 24 gry | w tym 12 nowych |
|---|---|---|---|
| Ponad połowę traci partia rządząca | 26% | 33% | 37% |
| Ponad połowę traci partia opozycyjna | 13,5% | 4% | 3% |
| Typowa partia rządząca zachowuje | 0,76 | 0,65 | 0,62 |
| Rozkład (5, 25, 50, 75, 95% partii) | 0,23; 0,56; 0,81; 1,08; 1,45 | 0,32; 0,58; 0,85; 1,09; 1,41 | 0,31; 0,55; 0,87; 1,12; 1,46 |

  Efektywna liczba partii 4,7 (Polska 4,0), wybicia 1,36 rocznie (0,93), upadki 2,1 na 10 lat (2,4), do połowy w 28 miesięcy (31).
  Pomiar zrobiono tuż przed dodaniem budów trwających już na starcie gry. Działają one lokalnie i po ich dodaniu powtórzono tylko pomiar dominacji (`docs/BALANS.md`).
  **Znane odchylenie:** rządzący tracą trochę za często, a opozycja za rzadko. W całości wychodzi 19% wobec 22%. To kierunek wybrany świadomie po skardze na partię nie do ruszenia.

- **Wersja 2.0** (40 gier po 6 lat na nowych ziarnach; na żadnym z nich nie dobierano sił):

| Miara | Dane | Gra 1.5 | Gra 2.0 |
|---|---|---|---|
| Ponad połowę traci partia rządząca (4 lata) | 26% | 33% | 28% |
| Ponad połowę traci partia opozycyjna (4 lata) | 13,5% | 4% | 7% |
| Typowa partia rządząca zachowuje | 0,76 | 0,65 | 0,67 |
| Typowa partia opozycyjna zachowuje | 0,92 | - | 1,05 |
| Efektywna liczba partii | 4,0 | 4,7 | 4,3 |
| Wybicia rocznie | 0,93 | 1,36 | 1,17 |
| Upadki na 10 lat | 2,4 | 2,1 | 1,8 |
| Rok, partie 10-20% | 0,42 | 0,39 (1.3) | 0,45 |
| Rok, partie powyżej 20% | 0,30 | 0,21 (1.3) | 0,24 |

  Dane o upadkach dotyczą Europy Środkowej, reszta Polski. Wyniki dla partii rządzących w kolejnych próbach po 20 gier wahały się od 25 do 30%.
  **Znane odchylenia:** opozycja nadal traci za rzadko, partie 5-10% są zbyt ruchliwe w skali roku (0,66 wobec 0,48), a największe trochę za spokojne.
- **Nowa partia po trzech latach, 8 gier na sposób gry:** bez żadnych odpowiedzi 0,4-4,4%, przy losowych odpowiedziach 0,9-6,7%, przy starannych 7-45%.

## Co wykrył ten pomiar
Pięciu błędów nie było widać w krótkiej grze:
1. Scena polityczna rozpadała się z roku na rok na coraz mniejsze partie. Brakowało lęku przed zmarnowanym głosem.
2. Bunt przeciw klasie politycznej po 4 latach spadał prawie do zera i tam zostawał, bo ludzie porównywali kraj z rokiem 2027.
3. Zadowolenie grup rosło po każdej ustawie i nie mijało, co podtrzymywało każdy rząd.
4. Partie komputerowe przez całą grę nie zmieniały programu, choć społeczeństwo zmieniało poglądy.
5. Trwałe przepływy rosły wszystkim naraz, więc partia założona później startowała z ukrytą stratą.

## Co się zgadza
| Mechanizm | Podstawa |
|---|---|
| Liczenie mandatów, okręgi, progi | Dane: wyniki PKW odtworzone (`docs/STATUS.md`) |
| Geografia, wiek i wykształcenie wyborców | Dane PKW i GUS |
| Błąd sondaży i odchylenia pracowni | Dane: sondaże wobec wyników |
| Subwencja od 3% (partia) i 6% (koalicja) | Ustawa o partiach politycznych |
| Droga ustawy, weta, dyscyplina klubów | Konstytucja, regulamin Sejmu, dane o głosowaniach |
| Skutek reklamy szybko znika | Eksperyment: po tygodniu lub dwóch prawie nic nie zostaje ([Gerber i in. 2011](https://isps.yale.edu/research/publications/isps11-005)). W grze połowa znika po 4 tygodniach, więc kampania jest raczej za trwała niż za słaba |
| Kampania ma niski sufit | 49 eksperymentów: przeciętny skutek w wyborach powszechnych bliski zeru ([Kalla i Broockman 2018](https://papers.ssrn.com/abstract=3042867)). Badania z USA, przy dwóch partiach; w Polsce skutek może być większy |
| Rządzenie kosztuje | Średnio 2¼% głosów na kadencję ([Nannestad i Paldam](https://repec.econ.au.dk/repec/afn/wp/99/wp99_9.pdf)); wynik bywa podważany. W grze koszt wynika z ocen rządu, a jego średniej nie zmierzono |
| Rozpęd przyciąga | Holenderski eksperyment na 23 421 osobach: sam wynik sondażu nie działa, ale podkreślanie **wzrostu** tak, choć słabo ([van der Meer i in. 2016](https://research.vu.nl/en/publications/off-the-fence-onto-the-bandwagon-a-large-scale-survey-experiment-/)) |

W badaniach czytano streszczenia, nie pełne teksty.

## Co jest założeniem
| Mechanizm | Ocena |
|---|---|
| Siła rozpędu, odpływu i rywalizacji | Dobrana tak, żeby zmiany w skali od miesiąca do 4 lat były jak prawdziwe. Dane mówią, ile partie zyskują i tracą, ale nie dowodzą, że dokładnie z tych powodów |
| Pamięć żelaznego elektoratu (połowa po 8 latach) | Sam okres to założenie; udział 35% policzono przy nim z danych |
| Przyzwyczajanie się do stanu kraju, korekta programów | Kierunek prawdopodobny, tempo wymyślone |
| Ocena lidera i wiarygodność | Kierunek oczywisty, siła nieznana. W Polsce lider znaczy pewnie więcej, niż zakłada gra |
| Media i stosunki z redakcjami | Kierunek prawdopodobny, siła wymyślona. Redakcje są fikcyjne |
| Skutki wydarzeń, organizacji, afer | Dobrane do balansu |
| Koszty działań i drobne wpłaty | Rzędy wielkości. „Stali wpłacający” to ułatwienie dla małych partii |
| Praca w Sejmie daje poparcie | **Najpewniej przeszacowane.** W rzeczywistości mało kto śledzi głosowania. Zostaje, bo Sejm ma być treścią gry |
| Skutki ustaw dla problemów kraju | Szacunki autora, nie ocena skutków regulacji |

## Czego brakuje
- **Nowa partia na szczycie bez gracza.** W Europie w co dziesiątych wyborach zupełnie nowa partia zdobywa od razu ponad 20% (26 na 252, razem z nowymi koalicjami). W grze z 49 nowych partii komputera 6 doszło do 10%, a jedna do 20%. Na szczyt częściej wchodzą małe partie, które już istniały.
- **Największe partie** nadal ruszają się wolniej niż w Polsce.
- **Podział elektoratu.** Od wersji 1.2 partia odbiera wyborców głównie podobnym i słabnącym. Nadal nie ma jednak uderzenia w jeden wybrany elektorat, takiego jak Nowoczesna w PO.
- **Pogłębiona pamięć afer.** Afera w grze gaśnie, w rzeczywistości potrafi wrócić po latach.
- **Wydarzenia z zewnątrz o skali wojny albo pandemii**, które przestawiają całą scenę.
