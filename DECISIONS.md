# Decyzje

| Nr | Data | Decyzja | Powód |
|---|---|---|---|
| 1 | 2026-12-25 | Surowe pliki poza gitem; w gicie manifest (URL, data, SHA-256, licencja) i `data/processed` | Rozmiar i licencje, a wynik nadal da się odtworzyć |
| 2 | 2026-12-25 | Schematy w Zod, z których powstaje JSON Schema dla Pythona i tabele SQLite | Jedno źródło prawdy dla obu języków |
| 3 | 2026-12-25 | Mapy jako uproszczone TopoJSON rysowane przez D3, bez serwera kafli | Gra ma działać lokalnie i offline |
| 4 | 2026-12-25 | Osobne strumienie losowe dla podsystemów | Zmiana jednego modułu nie zmienia losowań w innych |
| 5 | 2026-12-25 | UI i AI dostają tylko widok partii, nigdy pełny stan | AI nie oszukuje, a gracz nie zobaczy prawdziwego poparcia |
| 6 | 2026-12-25 | Projekty ustaw będące w toku na starcie są procesem w grze, a nie obowiązującą regułą | Prawo obowiązuje dopiero po publikacji i vacatio legis |
| 7 | 2026-12-25 | (użytkownik) Gra prywatna, niekomercyjna | Upraszcza kwestię logotypów i licencji; nowa decyzja potrzebna przed jakimkolwiek udostępnieniem |
| 8 | 2026-12-25 | (użytkownik) Stan świata zamrożony na 1.01.2027 | Późniejsze wydarzenia nie zmieniają startu |
| 9 | 2026-12-25 | (użytkownik) Najniższy poziom gry to powiat | Rezygnacja z rad i wójtów zwykłych gmin |
| 10 | 2026-12-25 | (użytkownik) Istniejąca i nowa partia dopracowane równolegle w etapie 4 | |
| 11 | 2026-12-25 | (użytkownik) Aplikacja desktopowa zamiast przeglądarkowej | Wymóg działania na telefonie odpada |
| 12 | 2026-12-25 | Electron zamiast Tauri | Jeden język, ten sam silnik JS wszędzie (powtarzalność), SQLite w zestawie. Koszt: ok. 275 MB po rozpakowaniu |
| 13 | 2026-12-25 | SQLite na dane świata i zapisy, obliczenia w pamięci | Próba na sztucznych danych: zapis 3800 wierszy na tydzień to śr. 3 ms; 10 lat to 2 mln wierszy i 44 MB |
| 14 | 2026-12-25 | BDL bez klucza | Rejestracja GUS nie działa; 4 zapytania na wskaźnik dla 380 powiatów mieszczą się w limicie |
| 15 | 2026-12-25 | W `data/processed` nie ma nazwisk kandydatów (poza kandydatami na prezydenta RP) | Politycy w grze będą fikcyjni; nie są potrzebne dane prawdziwych osób |
| 16 | 2026-12-25 | Jednostka: 4-cyfrowy kod powiatu oraz `zagranica` i `statki` | Głosy z zagranicy trafiają do okręgu warszawskiego (Sejm, Senat) i okręgu 4 (PE) |
| 17 | 2026-12-25 | Pliki Excel GUS zamiast API BDL tam, gdzie się da | API odmawia, a pliki są nowsze i nie zużywają limitu |
| 18 | 2026-12-25 | Poparcie startowe: po jednym najnowszym badaniu z każdej pracowni z ostatnich 45 dni, równe wagi | Jedna pracownia z wieloma sondażami nie dominuje średniej |
| 19 | 2026-12-25 | Pochodzenie i status danych w `data-pipeline/provenance.json`; dane bez opisu nie przechodzą kontroli | Zasada: żadnych danych bez źródła |
| 20 | 2026-12-25 | W płacach używamy mediany, nie średniej | Średnią z czerwca zawyżają premie w Zagłębiu Miedziowym |
| 21 | 2026-12-25 | Trzy osobne budżety w zł na mieszkańca: starostwo, gminy powiatu razem, miasto na prawach powiatu | Miasto wykonuje zadania gminy i powiatu; porównywalna z nim jest suma starostwa i gmin. Do pojedynczych gmin gra nie schodzi |
| 22 | 2026-12-25 | Tabele BDL z eksportu ręcznego trzymane w repozytorium (`data-pipeline/manual`) | API odmawia, a dzięki temu dane da się odtworzyć bez BDL |
