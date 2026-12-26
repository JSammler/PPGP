# Czy silnik odpowiada rzeczywistości?

Audyt z 26.12.2026 (wersja 1.1.0, uzupełniony w 1.2.0). Trzy stopnie: **zgodne z danymi**, **zgodne z badaniami co do kierunku**, **założenie**.
Powtórzenie pomiaru ruchliwości sondaży: `npm run realizm -- --gier 8 --tygodni 156`.

## Ruchliwość poparcia
Odchylenie standardowe zmiany logarytmu poparcia. Rzeczywistość: polskie sondaże 2011-2026 (tabele z Wikipedii, `data/processed/polityka/zmiennosc_sondazy.json`). Gra: 8 gier po 3 lata.

| Okres, wielkość partii | Prawdziwe | Gra 1.0 | Gra 1.1 |
|---|---|---|---|
| 6 miesięcy, poniżej 5% | 0,64 | ok. 0,28 | 0,55 |
| 6 miesięcy, 5-10% | 0,37 | ok. 0,19 | 0,40 |
| 6 miesięcy, 10-20% | 0,33 | ok. 0,16 | 0,25 |
| 6 miesięcy, powyżej 20% | 0,18 | 0,08 | 0,15 |
| 12 miesięcy, poniżej 5% | 0,74 | 0,34 | 0,59 |
| 12 miesięcy, powyżej 20% | 0,24 | 0,10 | 0,18 |

**Wniosek:** w wersji 1.0 poparcie ruszało się ponad dwa razy za mało. To był największy błąd silnika i powód, dla którego decyzji prawie nie było widać. Partie 10-20% w skali roku nadal są za spokojne (0,26 wobec 0,47).

**Wybicia** (wzrost co najmniej 1,8 raza w pół roku, do 7% i więcej): w Polsce ok. 0,7 rocznie, w grze 1.0 ok. 0,2, teraz ok. 1,4. To więcej niż w rzeczywistości, w części dlatego, że w grze powstaje więcej nowych partii i rozłamów. Skok powyżej 20% (Nowoczesna, Polska 2050) pozostaje w grze rzadszy.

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
| Siła rozpędu | Dobrana tak, żeby sondaże ruszały się jak prawdziwe. Badania potwierdzają kierunek, nie wielkość |
| Ocena lidera i wiarygodność | Kierunek oczywisty, siła nieznana. W Polsce lider znaczy pewnie więcej, niż zakłada gra |
| Media i stosunki z redakcjami | Kierunek prawdopodobny, siła wymyślona. Redakcje są fikcyjne |
| Skutki wydarzeń, organizacji, afer | Dobrane do balansu |
| Koszty działań i drobne wpłaty | Rzędy wielkości. „Stali wpłacający” to ułatwienie dla małych partii |
| Praca w Sejmie daje poparcie | **Najpewniej przeszacowane.** W rzeczywistości mało kto śledzi głosowania. Zostaje, bo Sejm ma być treścią gry |
| Skutki ustaw dla problemów kraju | Szacunki autora, nie ocena skutków regulacji |

## Upadki i wejścia na szczyt (wersja 1.2)
Wzór: SLD miał 41% w 2001 r. i 11% w 2005 r., a lewica po latach ma około 6%. PO i PiS powstały w 2001 r. i już cztery lata później były dwiema największymi partiami.

Pomiar na 16 grach po 6 lat, prowadzonych tylko przez komputer. Upadek to spadek średniej rocznej z co najmniej 18% poniżej połowy szczytu.
- Upadek zdarzył się w 8 grach, w 8 nie było żadnego. W jednej grze upadły dwie partie.
- Do połowy partie spadały od 76 do 196 tygodni po szczycie, zwykle około 2-3 lat.
- Najniższa średnia roczna po upadku wynosiła 5-17%.
- Niezdecydowanych było od 3 do 18%, w środku rozkładu około 10%.

W dwóch osobnych grach po 12 lat były 4 upadki, a na 25-26% weszły partie, które startowały z kilku procent.

Ruchliwość sondaży w wersji 1.2 (4 gry po 3 lata) pozostała zbliżona do prawdziwej: w pół roku 0,52 wobec 0,64 dla partii poniżej 5% i 0,14 wobec 0,18 dla partii powyżej 20%. Partie 10-20% nadal są za spokojne w skali roku (0,31 wobec 0,47).

To próba mała i zgodna z życzeniem gracza co do kierunku. Nie jest to częstość wyliczona z historii.

## Czego brakuje
- **Podział elektoratu.** Od wersji 1.2 partia odbiera wyborców głównie podobnym i słabnącym. Nadal nie ma jednak uderzenia w jeden wybrany elektorat, takiego jak Nowoczesna w PO.
- **Pogłębiona pamięć afer.** Afera w grze gaśnie, w rzeczywistości potrafi wrócić po latach.
- **Wydarzenia z zewnątrz o skali wojny albo pandemii**, które przestawiają całą scenę.
