# Balans gry

> Tabele niżej dotyczą wersji 1.0. Wersję 1.1 sprawdzono tylko na 16 pełnych grach: powyżej 10% choć przez kwartał wchodzą Lewica (62%), KKP (44%), Razem (25%), Rozwój Plus (13%) i PSL (6%). Powyżej 20%: Lewica w 1 grze na 16. Pełny pomiar na 200 grach jest do powtórzenia.

**ZMIERZONE w symulacjach gry**, nie w rzeczywistości: 204 pełne gry po 270 tygodni (nieco ponad 5 lat), grane bez człowieka. Każdą z dziewięciu partii prowadził sztab gracza, a w sprawach padała odpowiedź domyślna. Plan zakładał tysiąc gier; gracz zdecydował o wydaniu wersji po 204. Żadna gra nie przerwała się błędem.

Powtórzenie pomiaru:
```bash
npm run balans -- --gier 200
```

## Nowa partia od zera (wersja 1.1)
Zgłoszenie gracza: 3 lata partią PPPP, zwykle 1,5%, najwyżej 3%, w kasie ok. 500 tys. zł. Zmierzone prostym programem: 4 programy partii, po 3 lata, raz z aktywnym liderem, raz biernie.

| Program | Szczyt, aktywnie | Szczyt, biernie | Kasa aktywnej partii co pół roku, tys. zł |
|---|---|---|---|
| socjaldemokracja | 9,7% | 3,7% | 206-1712 |
| liberalizm | 4,4% | 1,5% | 618-1489 |
| socjalliberalizm | 9,5% (25 mandatów) | 4,0% | 1955-4179 |
| liberalizm konserwatywny | 5,8% | 2,3% | 380-1580 |

Aktywna gra ponad dwukrotnie podnosi szczyt. Szczyt nie jest stałym poziomem: na koniec te partie miały 1-4%.

### Od wersji 1.2: ta sama partia prowadzona przeciętnie i bardzo dobrze
Automat gra nową partią. Wersja 1.2: 6 lat, cztery programy. Wersja 1.3: 4 lata, sześć programów (bardzo dobrze) i cztery (przeciętnie). „Bardzo dobrze” oznacza, że ocena lidera nie spada poniżej 80, a wiarygodność poniżej 86 na 100.

| Prowadzenie | Najwyższe poparcie w grach | Co dalej |
| --- | --- | --- |
| przeciętne, 1.2 | 14; 11,5; 11; 10,8% | zwykle 3-9% |
| bardzo dobre, 1.2 | 26,6; 34,9; 36,5; 29% | jedna partia utrzymała 160 mandatów, inne po błędach spadły do 3-11% |
| przeciętne, 1.3 | 14; 6; 3; 4; 17; 2% | zwykle 1-6% |
| bardzo dobre, 1.3 | 39; 17; 18; 19; 30; 11% | zwykle 7-19% |
| bierne, 1.3 | 1-1,4% | poniżej 1% |

W 1.3 jest trudniej, bo wyborcy małej partii boją się zmarnować głos. Wynik mocno zależy od programu.

## Partie po 5 latach w wersji 1.3
16 gier prowadzonych przez komputer. Tabela „Wyniki” niżej pochodzi z wersji 1.0.

| Poparcie, % | Średnio (10%-90% gier) | Najwięcej w jakiejkolwiek grze |
|---|---|---|
| KO | 32 (12-45) | 59 |
| PiS | 18 (9-26) | 44 |
| Konfederacja | 13 (2-29) | 43 |
| Lewica | 10 (2-21) | 46 |
| Razem | 5 (1-9) | 20 |
| Rozwój Plus | 4 (0-9) | 34 |
| Polska 2050 | 4 (0-8) | 29 |
| PSL | 4 (2-5) | 15 |
| Konfederacja Korony Polskiej | 4 (0-9) | 18 |

Bunt przeciw klasie politycznej (start 50) mieści się zwykle między 26 a 58, średni poziom problemów państwa wynosi 46.

## Wyniki
| Co | Przed strojeniem (36 gier) | Wersja 1.0 (204 gry) |
|---|---|---|
| Gry z wcześniejszymi wyborami | ok. 45% | 16% |
| Członkowie największej partii po 5 latach | 1,64 mln | 88 tys. |
| Kasa największej partii po 5 latach | 127 mln zł | 10 mln zł |
| Kasa najsłabszych partii po 5 latach | dług 5-11 mln zł | około zera |
| Średni poziom problemów państwa (start 53,7) | 34 | ok. 45 |
| Podwójne wybory prezydenckie po reelekcji | 7 gier | 0 |

| Poparcie, % | Start | Po 5 latach (10%-90% gier) | Najwięcej w jakiejkolwiek grze |
|---|---|---|---|
| KO | 33,8 | 32,9 (24-41) | 50,5 |
| PiS | 22,6 | 27,3 (20-35) | 43,4 |
| Konfederacja | 13,2 | 8,0 (4-12) | 20,4 |
| Lewica | 6,5 | 8,4 (5-13) | 25,0 |
| Konfederacja Korony Polskiej | 8,5 | 5,1 (2-9) | 13,4 |
| Razem | 4,8 | 4,9 (3-8) | 12,5 |
| Rozwój Plus | 4,7 | 3,6 (2-5) | 7,8 |
| PSL | 3,6 | 3,0 (2-4) | 7,1 |
| Polska 2050 | 1,3 | 0,9 (0-1); w 44% gier już nie istnieje | 3,2 |

- Frekwencja: Sejm 70%, Parlament Europejski 40%, prezydent 60% i 64%, samorząd 41% i 45%.
- Samodzielna większość: 3% pierwszych wyborów, 12% drugich.
- Zmienność między wyborami (suma zmian podzielona przez dwa): średnio 14 punktów.
- Na tydzień przypada 0,75 decyzji i 1,4 wydarzenia. Kryzysów jest średnio 4 na 5 lat, afer w spółkach 9-10.
- Pojedyncza gra liczy tydzień średnio 0,024 s, najdłużej 0,17 s.

## Co jest do poprawy
- PiS z czasem średnio zyskuje, a Konfederacja traci. Mechanika jest wspólna, ale przyczyny nie rozebrano na części.
- Oceny liderów i wiarygodność wszystkich partii rosną średnio o 15-25 punktów ponad start.
- Partia prowadzona przez sztab gracza ma o 4-8 punktów niższą wiarygodność niż ta sama partia u komputera.
