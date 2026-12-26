# Jakość danych

Plik tworzy `data-pipeline/ppgp_data/validate.py`. Nie edytować ręcznie.

**Kontrole: 50 z 50 zaliczone.**

| Wynik | Kontrola | Szczegóły |
|---|---|---|
| ✅ | Każdy plik i kolumna mają źródło i status | 49 plików |
| ✅ | sejm2019: suma powiatów = obwieszczenie PKW | Dz.U. 2019 poz. 1955; 10 komitetów, uprawnieni, głosy ważne i nieważne |
| ✅ | sejm2023: suma powiatów = obwieszczenie PKW | Dz.U. 2023 poz. 2234; 11 komitetów, uprawnieni, głosy ważne i nieważne |
| ✅ | pe2019: suma powiatów = obwieszczenie PKW | Dz.U. 2019 poz. 989; 9 komitetów, uprawnieni, głosy ważne i nieważne |
| ✅ | pe2024: suma powiatów = obwieszczenie PKW | Dz.U. 2024 poz. 853; 11 komitetów, uprawnieni, głosy ważne i nieważne; wyjątek: Normalny Kraj 20 308 zamiast 20 139: niespójność wewnątrz obwieszczenia |
| ✅ | prezydent2020t1: suma powiatów = obwieszczenie PKW | Dz.U. 2020 poz. 1163; 11 komitetów, uprawnieni, głosy ważne i nieważne |
| ✅ | prezydent2020t2: suma powiatów = obwieszczenie PKW | Dz.U. 2020 poz. 1238; 2 komitetów, uprawnieni, głosy ważne i nieważne |
| ✅ | prezydent2025t1: suma powiatów = obwieszczenie PKW | Dz.U. 2025 poz. 652; 13 komitetów, uprawnieni, głosy ważne i nieważne |
| ✅ | prezydent2025t2: suma powiatów = obwieszczenie PKW | Dz.U. 2025 poz. 714; 2 komitetów, uprawnieni, głosy ważne i nieważne |
| ✅ | sejmik2018: suma powiatów = obwieszczenie PKW | Dz.U. 2018 poz. 2069; uprawnieni, głosy ważne i nieważne |
| ✅ | sejmik2024: suma powiatów = obwieszczenie PKW | Dz.U. 2024 poz. 543; uprawnieni, głosy ważne i nieważne |
| ✅ | W każdym powiecie głosy na komitety = głosy ważne | 3818 wierszy |
| ✅ | Brak powtórzonych wierszy | 5 tabel |
| ✅ | Każde wybory obejmują 380 powiatów | 10 głosowań |
| ✅ | sejm2023: podział mandatów z głosów = wynik oficjalny | pis 194, ko 157, td 65, lewica 26, konfederacja 18 |
| ✅ | sejm2019: podział mandatów z głosów = wynik oficjalny | pis 235, ko 134, lewica 49, psl 30, konfederacja 11, mn 1 |
| ✅ | pe2024: podział mandatów z głosów = wynik oficjalny | ko 21, pis 20, konfederacja 6, lewica 3, td 3 |
| ✅ | pe2019: podział mandatów z głosów = wynik oficjalny | pis 27, ke 22, wiosna 3 |
| ✅ | Sejmiki: 552 mandaty w 2018 i 2024 |  |
| ✅ | Rady 2024: obsadzone mandaty = mandaty w okręgach | 1699 okręgów |
| ✅ | Prezydenci: po jednym zwycięzcy w 66 miastach | 2018 i 2024 |
| ✅ | Senat: 100 zwycięzców, sumy powiatów = suma PKW | 2019 i 2023 |
| ✅ | Grupy wieku sumują się do ludności powiatu | razem 37 242 958 |
| ✅ | Uprawnieni do głosowania to 70-115% dorosłych w każdym powiecie | od 85% do 111% |
| ✅ | Wskaźniki powiatów w sensownych granicach |  |
| ✅ | Budżety 2025, powiaty: suma jednostek = suma krajowa GUS (±1%) | 314 jednostek; dochody -0.5%, wydatki -0.5%, dochody_wlasne -0.4%, udzial_pit -0.4%, udzial_cit -0.2%; różnica z innej daty liczby ludności |
| ✅ | Budżety 2025, gminy: suma jednostek = suma krajowa GUS (±1%) | 314 jednostek; dochody -0.4%, wydatki -0.4%, dochody_wlasne -0.4%, udzial_pit -0.4%, udzial_cit -0.2%; różnica z innej daty liczby ludności |
| ✅ | Budżety 2025, miasta_na_prawach_powiatu: suma jednostek = suma krajowa GUS (±1%) | 66 jednostek; dochody -0.4%, wydatki -0.4%, dochody_wlasne -0.3%, udzial_pit -0.3%, udzial_cit -0.1%; różnica z innej daty liczby ludności |
| ✅ | Budżety 2025: części nie przekraczają całości |  |
| ✅ | Wykształcenie: poziomy oraz miasto i wieś sumują się do ogółu | 380 powiatów |
| ✅ | Wykształcenie: struktura powiatów = tabela wojewódzka (±0,5 pkt proc.) | największa różnica 0.47 pkt proc.; osób 97.3% tabeli wojewódzkiej |
| ✅ | Mieszkania 2025: suma powiatów = GUS (208 297) |  |
| ✅ | Sejm: 460 posłów, kluby i okręgi zgodne |  |
| ✅ | Sondaże CBOS z zestawienia = oryginały CBOS | 113 liczb |
| ✅ | Sondaże miesięczne 1997-2026: sumy blisko 100% | 349 miesięcy, 86-118% |
| ✅ | Sondaże miesięczne: wrzesień 2001 blisko wyniku wyborów (lewica 41%) | lewica 48.71% |
| ✅ | Subwencje 2025: pozycje sumują się do wydatków | największa różnica 2 zł (ucięte grosze) |
| ✅ | Exit poll: udziały w każdej grupie sumują się do 88-100,5% | 68 grup, najmniej 92.5; reszta to mniejsze komitety |
| ✅ | Exit poll: ogółem blisko wyniku PKW (±2 pkt) | największa różnica 0.7 pkt |
| ✅ | Dorośli w grupach wieku modelu = dorośli GUS | 30 745 877 |
| ✅ | Pięciolatki: suma = ludność powiatów (±0,5%) |  |
| ✅ | Umieralność z Eurostatu daje zgony blisko GUS (2 × I półrocze 2026, ±8%) | 425 929 rocznie |
| ✅ | Okręgi senackie: części 4 podzielonych miast sumują się do 1 |  |
| ✅ | Samorząd na starcie: 16 + 314 + 66 jednostek i komplet radnych | {'region': 552, 'powiat': 6170, 'miasto': 1685} |
| ✅ | Samorząd na starcie: okręgi sumują się do rad, a koalicje województw mają większość |  |
| ✅ | Unia na starcie: 27 państw, 710-720 obsadzonych mandatów, delegacja Polski zgodna z grupami PE | posłów 717, ludność 452.0 mln |
| ✅ | Test prognozy, PE 2024, przy znanym wyniku krajowym: model lepszy od równego przesunięcia | średni błąd 1.773 wobec 1.956 pkt proc. |
| ✅ | Test prognozy, PE 2024, z sondaży: model lepszy od równego przesunięcia | średni błąd 2.744 wobec 2.826 pkt proc. |
| ✅ | Test prognozy, sejmiki 2024, przy znanym wyniku krajowym: model lepszy od równego przesunięcia | średni błąd 2.863 wobec 3.423 pkt proc. |
| ✅ | Test prognozy, sejmiki 2024, z sondaży: model lepszy od równego przesunięcia | średni błąd 3.462 wobec 3.791 pkt proc. |

## Znane ograniczenia

- **Wykształcenie w powiatach:** tabela BDL obejmuje 32,0 mln osób, a tabela wojewódzka 32,9 mln. Najpewniej pomija osoby przebywające długo za granicą (różnica jest największa w regionach emigracji). W modelu używać odsetków, nie liczb. Brak podziału na płeć i wiek.
- **Budżety samorządów:** w zł na mieszkańca, za 2025 r. Gminy są zsumowane w granicach powiatu.
- **Sejmiki 2024:** pliki kandydatów nie zawierają głosów na osoby skreślone, więc 5 list ma tam trochę mniej głosów niż w protokołach. Do podziału mandatów służą protokoły (`glosy_powiaty.csv`).
- **Warszawa 2018, sejmik:** protokoły dzielą miasto na 3 okręgi, a dane mamy łącznie (okręg 0). Wyniki dla okręgów są w `rady.csv`.
- **Mapa:** granice pochodzą ze starszej wersji PRG i są uproszczone.
- **Pozycje partii:** CHES 2024 nie obejmuje Rozwoju Plus, Konfederacji Korony Polskiej ani Centrum. Rozwój Plus i KKP mają w modelu wartości szacowane (`docs/MODEL.md`), Centrum nie jest osobną partią w modelu.
- **Wyniki prezydenckie:** kolumna `komitet` zawiera nazwiska kandydatów, zgodnie z oficjalnym wynikiem.
- **Ważność tematów według elektoratów:** odczytana z położenia punktów na wykresie CBOS, bo komunikat nie podaje tabeli.
- **Religijność w powiatach:** nie ma pomiaru na tym poziomie; model ujmuje ją pośrednio, przez składnik lokalny dopasowany do wyników wyborów.

## Dane wyborcze: co wykrył silnik (etap 2)

Silnik przeliczył 16 wyborów z lat 2018-2025 i porównał je z protokołami. Różnice pochodzą z danych, a nie z algorytmu:

- **Kandydaci skreśleni.** PKW nie podaje ich głosów, choć zaliczyła je listom. Dla rad i sejmików 2024 odtwarzamy je dokładnie (głosy ważne w okręgu minus reszta). Bez tego rada powiatu ciechanowskiego miałaby inny skład.
- **Gdańsk 2018, okręg 5.** Ten sam brak, ale plik z 2018 r. nie zawiera głosów ważnych w okręgu, więc luki nie da się uzupełnić. Jeden mandat wychodzi inaczej. To jedyna taka różnica.
- **Remisy.** W 5 okręgach dwie listy miały równą liczbę głosów. O mandacie decydowała liczba wygranych obwodów albo los, a tego nie ma w danych. W dwóch (Elbląg 2018, okręg 4; Siedlce 2024, okręg 1) nasze losowanie wypada inaczej niż w rzeczywistości.
- **Liczba radnych.** Dla 5 z 396 rad 2024 ludność z pliku PKW leży tuż przy progu ustawowym i reguła daje sąsiednią wartość. Gra bierze na start prawdziwą liczbę radnych.

## Pochodzenie plików

| Plik w `data/processed` | Status | Źródło | Uwagi |
|---|---|---|---|
| wybory/frekwencja.csv | ZMIERZONE | PKW, protokoły (danewyborcze.kbw.gov.pl i serwisy wyborcze) |  |
| wybory/glosy_powiaty.csv | ZMIERZONE | PKW, protokoły |  |
| wybory/rady.csv | ZMIERZONE | PKW, listy kandydatów z wynikami 2018 i 2024 | Sejmiki: głosy list z protokołów. Rady 2024: suma kandydatów, głosy na skreślonych odtworzone z głosów ważnych w okręgu. Rady powiatów i miast 2018: bez głosów na skreślonych, bo PKW ich nie podaje (24 listy z lukami w numeracji; w Gdańsku, okręg 5, brak przesuwa jeden mandat). |
| wybory/kandydaci.csv | ZMIERZONE | PKW, listy kandydatów z wynikami | Bez nazwisk. skreslony = 1: PKW nie podaje głosów; odtworzone z głosów ważnych w okręgu. W sejmiku opolskim, okręg 2, suma dwóch skreślonych z jednej listy zapisana przy pierwszym. |
| wybory/prezydenci_miast.csv | ZMIERZONE | PKW, kandydaci na prezydentów miast | Bez nazwisk. |
| wybory/senat.csv | ZMIERZONE | PKW, protokoły | Kandydaci jako numery, bez nazwisk. |
| wybory/okregi.csv | ZMIERZONE | PKW, wykazy okręgów | mandaty = 0 przy PE: liczba mandatów okręgu wynika dopiero z głosów. |
| wybory/komitety.csv | ZMIERZONE | PKW; kolumna partia: przypisanie własne | `partia`: ZAŁOŻENIE. Przypisanie komitetu do ugrupowania po nazwie. Śląscy Samorządowcy 2024 policzeni jako następca Mniejszości Niemieckiej. |
| jednostki/powiaty.csv | ZMIERZONE | Nazwy i kody: PRG (GUGiK); okręgi: protokoły PKW |  |
| jednostki/powiaty.topojson | OSZACOWANE | PRG (GUGiK) przez kopię na GitHubie | Granice uproszczone i starsze: Słupsk bez terenów przyłączonych później. Tylko do rysowania mapy. |
| spoleczenstwo/powiaty.csv | ZMIERZONE | GUS: ludność 30.06.2026, powierzchnia 2026, bezrobocie 10.2026, płace 06.2026, NSP 2021 (wyznania) | Urodzenia, zgony i migracje dotyczą pierwszego półrocza 2026. placa_srednia w Zagłębiu Miedziowym zawyżona czerwcowymi premiami, w modelu używać mediany. `katolicy`: OSZACOWANE. Odsetek wśród osób, które odpowiedziały na dobrowolne pytanie spisu.; `bezwyznaniowi`: OSZACOWANE. Jak wyżej. |
| spoleczenstwo/wiek.csv | ZMIERZONE | GUS, ludność 30.06.2026, tabela 6 |  |
| spoleczenstwo/budzety.csv | ZMIERZONE | GUS BDL, tabele P2410, P2414, P2627 i P2644, rok 2025 (eksport ręczny z 25.12.2026) | Złote na mieszkańca. rodzaj: powiat = samo starostwo, gminy = wszystkie gminy powiatu razem, miasto = miasto na prawach powiatu. podatki_lokalne puste dla starostw, bo GUS nie podaje ich w tabeli powiatów. |
| spoleczenstwo/mieszkania.csv | ZMIERZONE | GUS BDL, tabela P3824, mieszkania oddane do użytkowania w 2025 r. (eksport ręczny z 25.12.2026) |  |
| spoleczenstwo/wyksztalcenie_powiaty.csv | ZMIERZONE | GUS BDL, tabela P4319, NSP 2021, osoby od 13 lat (eksport ręczny z 25.12.2026) | Obejmuje o 2,7% mniej osób niż tabela wojewódzka, najpewniej bez długotrwale przebywających za granicą. Używać odsetków. |
| spoleczenstwo/wyksztalcenie_wojewodztwa.csv | ZMIERZONE | GUS, NSP 2021, osoby od 13 lat |  |
| makro/samorzady.csv | ZMIERZONE | GUS, Gospodarka finansowa JST 2025 | Sumy krajowe wg rodzaju samorządu, bez podziału na jednostki. |
| makro/eurostat.csv | ZMIERZONE | Eurostat API | Inflacja od 2026 r. z nowej tabeli HICP. Ludność Polski inna niż w GUS (Eurostat liczy rezydentów). |
| makro/budzet_pl.csv | ZMIERZONE | Eurostat, gov_10a_main i gov_10a_exp | Cały sektor publiczny (ESA 2010), nie sam budżet państwa. Wydatki wg funkcji kończą się na 2024 r. |
| makro/nbp_eur.csv | ZMIERZONE | NBP API, tabela A |  |
| polityka/sejm_kluby.csv | ZMIERZONE | API Sejmu |  |
| polityka/sejm_poslowie_okregi.csv | ZMIERZONE | API Sejmu |  |
| polityka/sejm_dyscyplina.csv | OSZACOWANE | API Sejmu | Próba do 6 równo rozłożonych głosowań z każdego posiedzenia. Zgodność to udział głosów zgodnych z większością klubu. Mało głosowań światopoglądowych, więc dyscyplina jest raczej zawyżona. |
| polityka/sejm_tempo.csv | OSZACOWANE | API Sejmu | Dni od wniesienia do zamknięcia, tylko projekty zakończone. Projekty wciąż leżące w Sejmie nie są liczone, więc rzeczywiste czasy są dłuższe. |
| polityka/subwencje.csv | OSZACOWANE | Art. 29 ustawy o partiach politycznych zastosowany do wyniku Sejm 2023 | Kwota z samego wzoru, bez podziału w koalicji i bez kar. |
| polityka/subwencje_wykonanie_2025.csv | ZMIERZONE | PKW, informacje finansowe partii za 2025 r. | Odczyt ręczny ze skanów, sumy kontrolne zgodne. |
| polityka/sondaze_cbos.csv | ZMIERZONE | CBOS Flash 22, 33 i 44/2026 |  |
| polityka/sondaze_wszystkie.csv | ZMIERZONE | Wikipedia (CC BY-SA 4.0), zestawienie publikacji pracowni | Źródło wtórne. Wyniki CBOS sprawdzone z oryginałami. |
| polityka/poparcie_startowe.csv | OSZACOWANE | sondaze_wszystkie.csv | Średnia z ostatniego badania każdej pracowni z 45 dni przed 1.01.2027, każda pracownia waży tyle samo, niezdecydowani rozdzieleni proporcjonalnie. |
| polityka/cbos_drugi_wybor.csv | ZMIERZONE | CBOS Flash 5/2026, tabela 2 | Styczeń 2026, przed powstaniem Rozwoju Plus. |
| polityka/cbos_elektorat_negatywny.csv | ZMIERZONE | CBOS Flash 5/2026, tabela 3 | Jak wyżej. |
| polityka/ches_partie.csv | ZMIERZONE | Chapel Hill Expert Survey 2024 | Średnie ocen ekspertów. Brak Rozwoju Plus, Konfederacji Korony Polskiej i Centrum. |
| polityka/pe_sklad.csv | ZMIERZONE | API Parlamentu Europejskiego | Stan z dnia pobrania: 717 obsadzonych mandatów z 720. |
| spoleczenstwo/wiek_wyborcy.csv | ZMIERZONE | GUS, ludność 30.06.2026, tabela 6 | Dorośli w czterech grupach wieku zgodnych z exit poll. |
| spoleczenstwo/wyksztalcenie_wiek.csv | ZMIERZONE | Eurostat, edat_lfse_03, Polska 2025 | Odsetki w całym kraju. |
| polityka/exit_poll.csv | ZMIERZONE | Wikipedia (CC BY-SA 4.0), exit poll Ipsos: Sejm 2019 i 2023, PE 2024, prezydent 2025 (I tura) | Źródło wtórne. PE 2024 nie bierze udziału w kalibracji ani w teście prognozy. |
| polityka/sondaze_przed_wyborami.csv | ZMIERZONE | Wikipedia (CC BY-SA 4.0), zestawienia sondaży | Sondaże zakończone w ostatnich 14 dniach przed wyborami; niezdecydowani rozdzieleni proporcjonalnie. |
| model/model.json | OSZACOWANE | data-pipeline/ppgp_data/build_model.py | Skalibrowany model wyborcy; wzory, źródła i status każdej części w docs/MODEL.md. |
| model/kalibracja.json | OSZACOWANE | data-pipeline/ppgp_data/build_model.py | Dokładność dopasowania i parametry błędów sondaży. |
| model/test_prognozy.json | OSZACOWANE | data-pipeline/ppgp_data/backtest.py | Błędy modelu i równego przesunięcia w wyborach z 2024 r. |
| model/poparcie_start_powiaty.csv | OSZACOWANE | data-pipeline/ppgp_data/build_model.py | Szacowane poparcie w powiatach w styczniu 2027 r.; metoda w docs/MODEL.md. |
| spoleczenstwo/wiek_pieciolatki.csv | ZMIERZONE | GUS, Ludność według wieku, 30.06.2026 (tabela06.xls) | Pięcioletnie grupy wieku; 85 oznacza 85 lat i więcej. |
| model/swiat.json | OSZACOWANE | data-pipeline/ppgp_data/build_swiat.py: GUS, Eurostat (umieralność 2024), PKW (Senat 2023), Sejm | Wskaźniki województw, ludność i umieralność do gry. Roczne urodzenia i migracje to podwojone pierwsze półrocze 2026 r. Podział Wrocławia, Łodzi, Krakowa i Warszawy na okręgi senackie z wyników 2023 r. |
| model/samorzad.json | OSZACOWANE | data-pipeline/ppgp_data/build_samorzad.py: PKW (rady i prezydenci miast 2018 i 2024), GUS (budżety 2025, ludność), en.wikipedia.org/wiki/Voivodeship_sejmik (koalicje i składy klubów, 1.10.2025) | Składy rad z wyborów 2024 r. (ZMIERZONE), a w sejmikach dolnośląskim i podlaskim po późniejszych zmianach klubów. Komitety lokalne, Bezpartyjni Samorządowcy i mniejszość niemiecka tworzą grupę „inne”. Podział Trzeciej Drogi na PSL (80%) i Polskę 2050 to ZAŁOŻENIE. Budżety województw to suma krajowa rozłożona według ludności. Przejścia radnych PiS do Rozwoju Plus są nieznane, więc zostają w PiS. |
| model/ue.json | OSZACOWANE | data-pipeline/ppgp_data/build_ue.py: Eurostat (ludność 1.01.2026), Parlament Europejski (skład), CHES 2024 (pozycje partii), en.wikipedia.org (rządy i terminy wyborów, odczyt 25.12.2026) | Ludność i liczby posłów są ZMIERZONE. Pozycja rządu to średnia partii rządzących ważona wynikiem wyborów, a pozycja grupy PE to średnia jej największych partii. Rządów Bułgarii i Luksemburga nie ma w CHES, więc ich pozycje to ZAŁOŻENIE. Podział polskich mandatów między partie wynika z list z 2024 r.; przejścia do Rozwoju Plus są nieznane, więc posłowie zostają w PiS. |
| model/historia.json | ZMIERZONE | data-pipeline/ppgp_data/build_historia.py: PKW (wyniki wyborów 2018-2025), en.wikipedia.org (składy list) | Głosy, procenty i mandaty pochodzą z plików PKW. Przypisanie komitetów do partii i składy wspólnych list wpisano ręcznie. W wyborach prezydenckich wynik jest pokazany przy partii, która wystawiła kandydaturę, bez nazwisk. |
| polityka/sondaze_miesieczne.csv | ZMIERZONE | Wikipedia (CC BY-SA 4.0), osiem stron z sondażami przed wyborami 2001-2027 | Mediana z co najmniej dwóch badań w miesiącu, po odjęciu niezdecydowanych i innych. Źródło wtórne. SLD, Zjednoczona Lewica i Lewica to jedna partia, tak samo PO i KO; miesiące zjednoczeń i rozpadów list pomija npm run realizm. |
| polityka/upadki_partii.json | ZMIERZONE | ParlGov 2024 (Döring, Manow), CC0; niezdecydowani z Wikipedii | Koalicje wyborcze i połączenia partii wyglądają w tych danych jak zniknięcie, więc odsetek partii, które zniknęły, jest zawyżony. |
| polityka/zakorzenienie.csv | OSZACOWANE | ParlGov 2024 i PKW (2023) | Średnia z wyborów od 2001 r., wynik traci połowę wagi po 8 latach. Głosy Trzeciej Drogi z 2023 r. podzielone po równo między PSL i Polskę 2050. ZAŁOŻENIE: okres 8 lat. |
