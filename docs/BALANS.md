# Balans gry (wersja 1.0)

**ZMIERZONE w symulacjach gry**, nie w rzeczywistości: 204 pełne gry po 270 tygodni (nieco ponad 5 lat), grane bez człowieka. Każdą z dziewięciu partii prowadził sztab gracza, a w sprawach padała odpowiedź domyślna. Plan zakładał tysiąc gier; gracz zdecydował o wydaniu wersji po 204. Żadna gra nie przerwała się błędem.

Powtórzenie pomiaru:
```bash
npm run balans -- --gier 200
```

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
- **Małe partie nie wybijają się bez gracza.** Powyżej 20% weszły w 1 na 200 gier (Lewica, Konfederacja), a Razem i PSL nigdy. Nie zmierzono, ile osiąga nimi aktywny gracz.
- PiS z czasem średnio zyskuje, a Konfederacja traci. Mechanika jest wspólna, ale przyczyny nie rozebrano na części.
- Oceny liderów i wiarygodność wszystkich partii rosną średnio o 15-25 punktów ponad start.
- Partia prowadzona przez sztab gracza ma o 4-8 punktów niższą wiarygodność niż ta sama partia u komputera.
