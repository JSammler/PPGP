# Model wyborcy, sondaże i prognoza

Kod: kalibracja w `data-pipeline/ppgp_data/{model,build_model,backtest}.py`, obliczenia w grze w `engine/src/{elektorat,nastroje,wyjasnienie,sondaze,prognoza}.ts`. Wynik kalibracji: `data/processed/model/`. Parametry gry: `content/pl/model/`.

## 1. Test prognozy: 2023 → 2024

Model ustawiono tylko na wynikach z lat 2018-2023. Potem przewidział powiaty w wyborach z 2024 r. Tabela podaje średni błąd bezwzględny w punktach procentowych, z 380 powiatów i 6 ugrupowań. W nawiasie średnia ważona liczbą głosów.

| Wybory | Co wiadomo o wyniku krajowym | Równe przesunięcie | Model | Średni zysk (przedział 95%) | Powiaty, w których model jest lepszy |
|---|---|---|---|---|---|
| PE 2024 | prawdziwy wynik | 1,96 (1,82) | **1,77 (1,62)** | 0,18 (0,07 do 0,30) | 238 z 380 |
| PE 2024 | tylko sondaże | 2,83 (2,76) | **2,74 (2,69)** | 0,08 (-0,01 do 0,17) | 225 z 380 |
| Sejmiki 2024 | prawdziwy wynik | 3,42 (3,11) | **2,86 (2,50)** | 0,56 (0,37 do 0,77) | 249 z 380 |
| Sejmiki 2024 | tylko sondaże | 3,79 (3,72) | **3,46 (3,20)** | 0,33 (0,13 do 0,54) | 223 z 380 |

Obie metody dostają te same informacje. Przedział liczymy, losując całe województwa, bo sąsiednie powiaty mylą się podobnie.

Jak to czytać:

- **Model jest lepszy w każdym wariancie, ale przewaga jest umiarkowana:** 9% w PE i 16% w sejmikach przy znanym wyniku krajowym. Przy samych sondażach w PE to tylko 3%, a przedział obejmuje zero, więc tam przewaga nie jest pewna.
- **Skąd przewaga.** W PE niemal cała pochodzi z tego, że partia zmienia się proporcjonalnie do swojej siły, a nie wszędzie o tyle samo punktów. W sejmikach większość daje pamięć lokalnej siły z wyborów 2018 r.
- **Demografia prawie nie poprawia prognozy powiatów.** Same wiek i wykształcenie dają z wynikami z 2023 r. korelację od 0,51 (Konfederacja) i 0,45 (KO) do zera (Trzecia Droga). W grze służą do czego innego: decydują, do kogo trafia działanie.
- **Słabe punkty.** Nie każdej partii model przewiduje powiaty lepiej. Najbardziej przegrywa przy PiS w PE (2,11 wobec 1,78). Mniejsze straty ma przy Lewicy w PE, Konfederacji w sejmikach oraz PiS i Lewicy w sejmikach liczonych z sondaży. Błędy każdej partii są w `data/processed/model/test_prognozy.json`.
- **Główny błąd pochodzi z sondaży, a nie z geografii.** W PE 2024 średnia sondaży zawyżyła Trzecią Drogę o ponad połowę.

Pamięć lokalną (0,5) ustalono przed testem. Wrażliwość przy znanym wyniku krajowym:

| Pamięć | 0 | 0,25 | **0,5** | 0,75 | 1 |
|---|---|---|---|---|---|
| PE | 1,78 | 1,76 | **1,77** | 1,81 | 1,87 |
| Sejmiki | 3,30 | 2,98 | **2,86** | 2,97 | 3,27 |

Dane o ludności (GUS 2026, spis 2021, Eurostat 2025) są nowsze niż 2023 r., ale nie zawierają nic o wyborach. Test w `data-pipeline/tests/test_model.py` pilnuje, że kalibracja nie czyta wyników z 2024 r.

## 2. Jak model liczy głosy

**Jednostki:** 380 powiatów i zagranica (razem ze statkami). **Komórki:** 4 grupy wieku × 3 poziomy wykształcenia. **Klasy poglądów:** 8, po dwie na każdy z czterech typów wyborców CBOS.

Udział partii *p* w komórce *c* powiatu *d* na starcie:

`P0(p | d,c) ∝ exp( S[c,p] + L[d,p] )`

- `S`: jak wiek i wykształcenie wiążą się z partią; dopasowane do exit poll.
- `L`: reszta lokalna, dobrana tak, że model dokładnie odtwarza poparcie w powiecie. Mieszczą się w niej religijność, tradycja i wszystko, czego nie mierzymy.

Klasa *k* w komórce ma udział `w[k] = Σ_p P0(p | d,c) · R[k | p]`, gdzie `R` to skład elektoratu partii. Gdy coś się wydarzy, dochodzą skutki `E`:

`P(p | d,c,k) ∝ P0(p | d,c) · R[k | p] · exp( E_teren[d,p] + E_komórka[c,p] + E_klasa[k,p] )`

**Frekwencja jest liczona osobno:**

`szansa pójścia na wybory = logit⁻¹( τ[c] + T[d, rodzaj wyborów] + M[d,p] )`

`M` to mobilizacja zwolenników partii. Partia może stracić głosy, choć nikt nie przeszedł do rywala.

Model przyjmuje, że niegłosujący mają podobne sympatie jak głosujący w tej samej komórce i powiecie (`ZAŁOŻENIE`).

### Co wchodzi do decyzji wyborcy

| Czynnik z briefu | Jak działa |
|---|---|
| Bliskość poglądów, ważność tematów | `-β · 0,5 · Σ waga[typ,oś] · (pogląd - stanowisko)² / wariancja / 6`, liczona jako zmiana wobec startu |
| Ocena lidera, wiarygodność | punkty 0-100, zmiana od startu |
| Ocena rządu, gospodarka | działa na partie rządzące, najmocniej na partię premiera |
| Przyzwyczajenie | stan startowy (`S`, `L`, `R`), do którego poparcie wraca, gdy skutki słabną |
| Kandydat lokalny | wpływ na wybrane powiaty |
| Kampania, wydarzenia | wpływy słabnące o połowę po 4 i 6 tygodniach |
| Głosowanie taktyczne | kara dla partii, która według **sondaży** nie przekroczy progu; rośnie od 12 tygodni przed wyborami |

Działania o tej samej przyczynie, partii i zasięgu nasycają się razem: `max · (1 - exp(-suma / max))`.

### Osie poglądów
Gospodarka, światopogląd, Europa, klimat, migracja, Ukraina. W grze każda ma skalę 1-7.

Dwóch osi z briefu, **centralizacji i stosunku do elit, tu nie ma**. CHES opisuje w nich partie, ale nie znaleźliśmy pomiaru poglądów wyborców. Wpisanie liczb byłoby zmyśleniem.

## 3. Skąd są liczby

| Część | Status | Metoda i źródło |
|---|---|---|
| Wiek w powiatach | ZMIERZONE | GUS, 30.06.2026 |
| Wykształcenie w powiatach | ZMIERZONE | spis 2021 |
| Wiek razem z wykształceniem | OSZACOWANE | dopasowanie proporcjonalne do obu brzegów, związek cech z Eurostatu |
| `S`, poparcie według wieku i wykształcenia | OSZACOWANE | exit poll 2025 (I tura): kandydat reprezentuje partię; PSL z exit poll 2019 |
| Poparcie krajowe na starcie | OSZACOWANE | średnia sondaży z końca 2026 r. |
| Rozkład partii w powiatach | OSZACOWANE | patrz niżej |
| Frekwencja według wieku / wykształcenia | ZMIERZONE / OSZACOWANE | exit poll 2023 / deklaracje CBOS 127/2023 |
| Frekwencja w powiatach | ZMIERZONE | Sejm 2023, PE 2024, sejmiki 2024 |
| Klasy poglądów i ich przepływy | OSZACOWANE | dopasowanie do drugiego wyboru (CBOS Flash 37/2026) i typów wyborców (CBOS 43/2025) |
| Poglądy typów | OSZACOWANE | najmniejsze kwadraty ze średnich w elektoratach (CBOS 43/2025), średni błąd 0,16 na skali 1-7 |
| Ważność osi | OSZACOWANE | CBOS Flash 34/2026. Osie nie pokrywają się z pytaniami: oś „Ukraina” dostała wagę obronności, „Europa” wagę pozycji Polski w świecie |
| Stanowiska partii | ZMIERZONE | CHES 2024 |
| Stanowisko Rozwoju Plus | OSZACOWANE | 69% PiS i 31% Konfederacji, w proporcji pochodzenia wyborców (CBOS Flash 15/2026) |
| Stanowisko KKP | ZAŁOŻENIE | jak Konfederacja, ale skrajne w sprawie UE i Ukrainy oraz o 0,5 bardziej konserwatywne |
| `β` = 1,47 | OSZACOWANE | regresja: odległość tłumaczy 78% różnic poparcia między typami |
| Połowa `β` dla zmian w czasie | ZAŁOŻENIE | różnice między ludźmi są większe niż skutki zmiany stanowiska |
| Siła lidera, wiarygodności, rządu, gospodarki, nasycenie, zanik, taktyka | ZAŁOŻENIE | każdy z opisem w `content/pl/model/parametry.json`; dostrojone w symulacjach (`docs/BALANS.md`) |

**Rozkład partii w powiatach (styczeń 2027).** Bierzemy względną siłę partii w powiecie i skalujemy do dzisiejszego poparcia:

- KO, PiS, Konfederacja, Lewica: średnia geometryczna z Sejmu 2023 i pierwszej tury 2025
- KKP, Razem, Polska 2050: tylko kandydat z 2025 r. (Braun, Zandberg, Hołownia)
- PSL: Sejm 2019
- Rozwój Plus: mieszanka PiS (60%) i Konfederacji (27%)

Metodę z kandydatem sprawdziliśmy na przykładzie Bosaka w 2020 r. i Konfederacji w 2023 r.: korelacja 0,75, średni błąd 0,68 pkt. Gdyby założyć wszędzie tyle samo, błąd wyniósłby 0,96. **Rozkład Rozwoju Plus jest najmniej pewną częścią startu**, bo ta partia nigdy nie startowała.

**Drugi wybór:** średni błąd 2,3 pkt, korelacja 0,98. Największa pomyłka: wyborcy KO wybierają w modelu Lewicę częściej (49%) niż w badaniu.

## 4. Losowość i błędy

Błąd partii z poparciem *u* w skali logarytmu to `σ / √u`: mała partia ma większy błąd względny.

| Składnik | Wartość | Źródło |
|---|---|---|
| Wspólny błąd wszystkich pracowni | σ = 0,062 (ok. 3 pkt dla partii z 25%) | OSZACOWANE: Sejm 2023, PE 2024, sejmiki 2024 |
| Błąd regionalny | σ = 0,063, zasięg 60 km | OSZACOWANE: reszty testu PE 2024 |
| Błąd lokalny | σ = 0,038 | jak wyżej |
| Tygodniowe wahania | 0,027 w logarytmie, z czego połowa losowa | OSZACOWANE z sondaży 2026; podział na pół to ZAŁOŻENIE |
| Odchylenie pracowni | typowo 1,1 pkt | OSZACOWANE ze 127 sondaży z 2026 r. |
| Błąd próby | 1,08 razy większy niż przy zwykłym losowaniu | jak wyżej |

Błędy sąsiednich powiatów są skorelowane: `exp(-odległość / 60 km)`.

## 5. Sondaże w grze

- **Gracz nigdy nie widzi prawdziwego poparcia.** Na starcie sondaże pokazują to samo co prawdziwe sondaże z końca 2026 r., a prawda różni się od nich o losowy, wspólny błąd pracowni. W każdej grze jest inna.
- Pięć pracowni ma fikcyjne nazwy. Ich odchylenia to zmierzone profile prawdziwych firm, podane bez nazw. Koszt i wielkość próby to ZAŁOŻENIE.
- Sondaż wewnętrzny można zamówić dla dowolnej grupy powiatów.
- Prognoza „gdyby wybory były dziś” korzysta tylko ze średniej sondaży i znanej geografii poparcia. Losuje błędy z sekcji 4 i każde losowanie zamienia na mandaty prawdziwą ordynacją.

## 6. Wyjaśnianie zmian

Każdy wpływ ma przyczynę. Zmianę między dwoma tygodniami dzielimy tak: przechodzimy od starego stanu do nowego w 4 krokach, w każdym dokładamy po kolei każdą przyczynę, na przemian w obu kolejnościach. Wkłady sumują się dokładnie do całej zmiany.

## 7. Ograniczenia

- Religijność i sytuacja ekonomiczna nie są osobnymi cechami wyborcy. W powiatach mieszczą się w składniku lokalnym `L`.
- Wieś i miasto różnią się tylko między powiatami, nie wewnątrz nich.
- Wrocław, Łódź, Kraków i Warszawa leżą w kilku okręgach senackich. Dzielimy je według wyników z 2023 r., więc różnice wewnątrz miasta się nie zmieniają.
- Centrum nie jest osobną partią, mieści się w „innych”.
- Test prognozy obejmuje tylko dwa głosowania. Błędu dla wyborów po dłuższym czasie nie znamy.

## 8. Społeczeństwo w grze (etap 4)

Kod: `engine/src/gra/spoleczenstwo.ts`. Treść i liczby: `content/pl/gra/`. **Siły skutków w tym rozdziale to ZAŁOŻENIA**, dobrane tak, żeby sondaże ruszały się podobnie jak w rzeczywistości. Start wskaźników gospodarki to dane GUS i Eurostatu.

- **16 problemów** ma poziom w każdym województwie i uwagę opinii publicznej. Zaniedbany narasta, a uwaga zwiększa wagę powiązanej osi poglądów.
- **12 grup społecznych** ocenia rząd. Ich niezadowolenie obciąża partie rządzące, głównie premiera.
- **30 zjawisk** (np. strach przed automatyzacją) narasta, trwa i wygasa. Przesuwają poglądy, problemy albo liczebność typów wyborców.
- **Poglądy** wyborców zmieniają się same i reagują na rządy: im dłużej polityka idzie w jedną stronę, tym więcej osób chce powrotu.
- **Nowe partie** powstają, gdy nastroje antysystemowe i niezagospodarowane poglądy dają im miejsce.
- **Ludność**: starzenie i umieralność według województw.
- **Frekwencja**: baza z 2023 r., minus poprawka 0,45, plus polaryzacja, plus los (odchylenie 0,17; wszystko w logarytmie szans).

Próby bez udziału gracza:

| Co mierzymy | Wynik |
|---|---|
| Zmiana prawdziwego poparcia od startu do wyborów (48 gier) | KO średnio -1,6, PiS -0,3, Konfederacja +0,7 pkt; odchylenie między grami około 2 pkt, skrajnie do 8 pkt |
| Nowe partie rywali (48 gier) | 22; najlepsza około 7,6%, 7 z nich miało co najmniej 5% |
| Nowa partia prowadzona przez komputer (42 gry) | 0-8,7%, w większości gier poniżej progu |
| Frekwencja (84 gry) | 56-79%, średnio około 69% |

KO traci średnio najwięcej, bo jest partią premiera, a rządzenie w modelu kosztuje poparcie każdą partię.

Trwałą zmianę poglądów opisuje rozdział 16. Ograniczenia: ruch między województwami jest stały, a grupy społeczne nie mają własnych organizacji ani liderów.

## 9. Parlament i rząd (etap 5)
Wszystkie siły poniżej to ZAŁOŻENIA dobrane tak, żeby głosowania i koalicje wyglądały podobnie do rzeczywistych. Skład klubów na starcie jest ZMIERZONY (API Sejmu).
- **Głos klubu**: zgodność projektu z linią partii, korzyść dla jej wyborców, stosunek do rządu, relacja z wnioskodawcą, umowa koalicyjna, długi wdzięczności. Suma powyżej progu to głos za, poniżej przeciw, pośrodku wstrzymanie się.
- **Poseł** może się wyłamać. Szansa zależy od lojalności, własnych poglądów i dyscypliny. Punkt odniesienia: zgodność klubów 96-99,8% i obecność 81-94% w głosowaniach Sejmu X kadencji.
- **Tempo prac**: mediany z Sejmu X kadencji: projekt rządowy 43 dni, poselski 138, obywatelski 361, senacki 105.
- **Koalicja**: różnica programów, relacje, umiejętności kandydata, podział ministerstw i postulaty. Dwie największe partie o odległych programach mają dodatkową karę. Skłonność do kompromisu rośnie z każdym nieudanym krokiem.
- **Minister** z kompetencjami powyżej 30 co tydzień zmniejsza problem wybrany jako priorytet, proporcjonalnie do wagi resortu.
- **Ustrój**: uchwalona zmiana dopisuje nową wersję reguły, z której korzysta ten sam kod, co przy wyborach historycznych.

## 10. Samorząd (etap 6)
Składy rad, głosy, okręgi, dochody i wydatki są ZMIERZONE (PKW, GUS). Budżety województw to krajowa suma podzielona według ludności: OSZACOWANE. Koalicje w sejmikach pochodzą z Wikipedii (stan na 1.10.2025), w powiatach i miastach układa je algorytm: OSZACOWANE. Siły poniżej to ZAŁOŻENIA, jeśli nie podano inaczej.
- **Ocena mieszkańców** (0-100, start 50) dąży do wartości wynikającej z kierunku wydatków, kompetencji na szczycie, pieniędzy i większości w radzie.
- **Wpływ na kraj**: partia zyskuje albo traci tylko tam, gdzie rządzi. Koalicjant dostaje 40% tego efektu.
- **Problemy**: kierunek wydatków zmienia problemy w regionie względem innych regionów; poziom krajowy zostaje sprawą rządu.
- **Koalicje**: różnica programów, relacje kierownictw, wspólny rząd, zakaz lidera i kara dla dwóch głównych rywali.
- **Rady**: dawny wynik w tym samym miejscu ma w powiatach wagę 0,6, w miastach 0,5 (OSZACOWANE regresją 2018-2024), resztę daje dzisiejsze poparcie. W sejmikach liczy się samo dzisiejsze poparcie.
- **Komitety lokalne** startują osobno, więc przy podziale mandatów ich głosy ważą mniej: 0,85 w powiatach i miastach, 0,35 w sejmikach.
- **Prezydent miasta** w drugiej turze przejmuje głosy odpadłych według odległości programowej. Najwyżej dwie kadencje.
- **Odwołania**: rada powiatu i sejmik głosują 3/5 składu; w mieście decyduje referendum z progiem frekwencji z ustawy.
- **Pieniądze**: zależą od wzrostu gospodarczego i czterech ustaw o dochodach samorządów.

## 11. Sejm na żywo, budżet i sondaże (etap 6b)
- **Różnica sondaż-wynik**: typowo około 1,5 punktu na partię (wcześniej 2,1-2,9), najwyżej 4,4 w próbach. Ekran „Sondaże” pokazuje porównanie po wyborach.
- **Praca w Sejmie**: aktywna partia zyskiwała w próbach 0,9-1,7 punktu w 36 tygodni.
- **Budżet**: limit wydatków na programy wynika z uchwalonego budżetu. Bez budżetu w terminie prezydent może skrócić kadencję.

## 12. Unia (etap 7)
Ludność państw, liczba posłów, grupy, rządy i kalendarz wyborów są ZMIERZONE (Eurostat, Parlament Europejski, Wikipedia). Pozycje grup są OSZACOWANE jako średnia pozycji partii z CHES 2024. Siły poniżej to ZAŁOŻENIA.
- **Głos państwa w Radzie**: zgodność aktu z poglądami rządu, interes kraju, stosunki z nami, obietnice i mały szum. Rząd ma pozycję swoich grup, więc wybory w innym kraju zmieniają układ sił.
- **Nasz głos** wynika ze składu rządu. Gdy rządzi gracz, może go zmienić.
- **Rozmowy**: trzy tygodniowo. „Głos za głos” zostawia obietnicę; złamana kosztuje stosunki na lata.
- **Parlament**: każdy głosuje między linią partii i linią grupy.
- **Szczyt**: cel, trzy rundy pod presją czasu, słowa dla kraju. Wynik i słowa oceniają wyborcy osobno.
- **Wdrażanie**: po terminie Komisja przechodzi do wezwania, opinii, skargi i kar. Skarga zmniejsza wypłaty o 2%, kary o 5% za sprawę, razem najwyżej o 30%.
- **Warunkowość**: gdy praworządność spadnie poniżej 40, Rada głosuje po trzech miesiącach nad zamrożeniem 35% pieniędzy.
- **Pieniądze a samorząd**: zmiana wypłat dochodzi do dochodów samorządów stopniowo, a dochody do ocen gospodarzy i do głosów.
- **Wybory do PE**: ten sam model wyborcy z niższą frekwencją (w próbach 33-42%), 53 mandaty, 13 okręgów.
- **Ludzie**: znana osoba na liście przyciąga głosy, a po wygranej zwalnia mandat w kraju. Popularny prezydent miasta może kandydować do Sejmu, wejść do rządu, startować na prezydenta kraju albo odejść do innej partii.

### Jedna decyzja, trzy poziomy
Test `tests/engine/unia.test.ts` prowadzi dwa identyczne światy przez 41 tygodni. W jednym wchodzi zmiana Konstytucji o pierwszeństwie prawa krajowego. Trzy próby, różnica między światami:

| Poziom | Skutek |
|---|---|
| Unia | praworządność spada z 58 do 36, Rada zamraża 35% funduszy |
| Samorząd | dochody niższe o 0,5-0,9%, oceny gospodarzy o 0,9-1,6 punktu |
| Kraj | ocena rządu niższa o 2,3-4,0 punktu, partia premiera traci wyborców |

Dochody samorządów spadają powoli, dlatego po 41 tygodniach widać dopiero część skutku.

## 13. Trybunał, sądy, frakcje i zaplecze (etap 8)
Wszystkie siły w tej sekcji to ZAŁOŻENIA. Wynik strojenia: `docs/BALANS.md`.
- **Trybunał**: każda ustawa ma poziom wątpliwości prawnych. Sędzia łączy go ze swoimi poglądami; im bardziej niezależny, tym mniej liczą się poglądy. Pełny skład to 11 sędziów, zwykły 5. Prezydent pyta przed podpisem, grupa parlamentarzystów skarży ustawę już obowiązującą.
- **Sądy**: ważność wyborów, tryb wyborczy, dobra osobiste, sprawozdania finansowe i sprawy karne. Sprawa idzie przez instancje tygodniami. Immunitet uchyla izba.
- **Frakcje**: siła zależy od liczby ludzi. Zadowolenie zmieniają miejsca w zarządzie, linia partii, wynik w sondażach i postulat, który czeka. Ultimatum zostawione bez zgody może skończyć się rozłamem.
- **Zaplecze**: młodzieżówka (członkowie i młodzi wyborcy), biuro prasowe (ton tekstów), eksperci (siła obietnic, mniej wątpliwości prawnych). Trzy poziomy, koszt co tydzień.
- **Opinia o partii i liderze**: zmiana słabnie w miarę oddalania się od środka, a co tydzień wygasa 2% oceny lidera i 1,5% wiarygodności.
- **Budżet**: trzy próby głosowania, potem nowe wybory.

## 14. Moduły wersji 0.9
Siły w tej sekcji to ZAŁOŻENIA, chyba że napisano inaczej.
- **Odprawa**: rada szefa klubu pochodzi z tego samego rachunku co głos klubu komputera. Klub bez decyzji lidera głosuje zgodnie z radą, chyba że poprawki zmienią treść ustawy.
- **Poprawki**: łagodzą albo wzmacniają ustawę, zmieniają koszt i wątpliwości prawne. Głosuje komisja.
- **Referendum**: odsetek „tak” zależy od poglądów, stanowisk partii i kampanii. Frekwencja zależy od wagi tematu, mobilizacji i bojkotu, a rośnie, gdy tego dnia są wybory. Punkty odniesienia (ZMIERZONE): 32,4% w 1996 r., 58,9% w 2003 r., 7,8% w 2015 r., 40,9% w 2023 r.
- **Kongres i prawybory**: poparcie delegatów wynika z cech osoby, siły skrzydeł, urzędu i kampanii. Bez większości jest druga tura.
- **Komisja śledcza**: pytanie działa, gdy cecha pytającego przeważa nad odpornością świadka. Komisja nie ustali więcej, niż świadek wie.
- **Spółki**: ludzie partii obniżają wyniki i zwiększają ryzyko afery; wynik powyżej 56 pomaga w danej dziedzinie, poniżej szkodzi.
- **Organizacje**: stosunek do partii liczy się z poglądów i czynów. Zignorowane żądanie podnosi napięcie, a potem zaczyna się protest.
- **Kryzysy**: w symulacjach średnio 4 na pięć lat. Wyborcy oceniają rząd za opanowanie.
- **Dyplomacja**: szansa na podpis zależy od obozu, relacji i polaryzacji. Partyjny kandydat na ambasadora ma ją o 22 punkty procentowe mniejszą.
- **Renoma**: urząd, dawne urzędy (słabną z czasem), przywództwo, charyzma, kompetencje, wiarygodność partii.

## 15. Rozpęd i media (wersja 1.1)
- `impet` (-100 do 100) rośnie i spada po wydarzeniach, wystąpieniach, głosowaniach i tekstach prasowych. Co tydzień zostaje 90%, a przeciętna partii schodzi do zera.
- `baza` to część rozpędu, która zamieniła się w stały elektorat. Bez struktur znika szybciej.
- Skutek w logarytmie szans: `wrazliwosc(u) · (rozpedSila · impet / 100 + baza)`, gdzie `wrazliwosc(u) = 0,62 + 0,46 · exp(-u / 0,14)`, a `u` to poparcie.
- Wybicie albo zapaść partii i moda na ideę to serie pchnięć przez kilka miesięcy, a potem odpływ.
- Stosunek redakcji zmienia ton tekstów i wywiadów, a przez nie rozpęd. Sam wraca do poziomu wynikającego z poglądów i pracy rzecznika.

## 16. Trwałe przepływy wyborców (wersje 1.2 i 1.3)
Kod: `engine/src/gra/przeplywy.ts`. Rozpęd mija w miesiące, a przepływy zostają na lata. Zasady są takie same dla wszystkich partii.

1. **Zużyte zaufanie (0-100).** Rośnie po wpadkach, które obniżają ocenę lidera i wiarygodność, a także przez źle oceniany rząd, zapaść, skłócone frakcje i rozłam. Pojedyncza wpadka znika. Seria waży więcej niż suma jej części. Nowy lider zdejmuje 40%.
2. **Odpływ.** Powyżej 50 część wyborców odchodzi co tydzień do niezdecydowanych. Gracz dostaje wtedy kartę: rozliczyć winnych, zrobić nowe otwarcie albo zaprzeczać. Partie komputerowe mają te same trzy wyjścia.
3. **Żelazny elektorat.** To 35% średniego poparcia z dawnych lat, w której wynik sprzed 8 lat waży połowę. Na starcie liczy się wybory od 2001 r. (`zakorzenienie.csv`). Wierni nie odchodzą ani przy odpływie, ani w złej passie. Nowa partia zaczyna bez nich.
4. **Niezdecydowani.** Zwykle 5-15% pytanych. Więcej jest po upadkach i przy silnym buncie, mniej w kampanii. Wybierają głównie w swoim obozie, a tam partię lepiej prowadzoną i bardziej znaną. Im więcej jest takich, którzy odeszli i jeszcze nie wybrali, tym niższa frekwencja.
5. **Rywalizacja.** Jakość prowadzenia to lider, wiarygodność, passa, struktury, zużyte zaufanie i odpowiedzialność za rząd. Partia z przewagą odbiera co tydzień małą część wyborców partiom podobnym, a najłatwiej tym, które zużyły zaufanie.
6. **Pokolenia.** Na każdej osi poglądy przesuwają się na stałe: przez epoki trwające po sześć lat i przez ślad po długich falach.

7. **Utrwalanie passy.** Co tydzień 2,8% skutku rozpędu zostaje na stałe. Zła passa utrwala się w pełni dopiero przy zużytym zaufaniu.
8. **Zmarnowany głos.** Wyborcy małych partii przechodzą powoli do większych i podobnych, w kampanii 2,5 raza szybciej. Partii, która jest dobrze prowadzona i rośnie, to prawie nie dotyczy.
9. **Suma zerowa.** Średnia ważona trwałych przepływów wynosi zawsze zero.

Udział żelaznego elektoratu policzono z danych. Pozostałe siły dobrano tak, żeby gra odtwarzała częstość, wielkość i tempo prawdziwych zmian (`docs/REALIZM.md`).

## 17. Przyzwyczajenie i programy (wersja 1.3)
- **Oczekiwania.** Zadowolenie grup i bunt zależą od różnicy między stanem kraju a tym, do czego ludzie przywykli. Połowa różnicy znika w 3 lata, a wdzięczność za przywileje mija dwa razy szybciej.
- **Minister** poprawia sprawy dopiero powyżej 50 punktów kompetencji. Słabszy je pogarsza.
- **Poglądy** tym trudniej przesunąć, im dalej odeszły od początkowych.
- **Korekta programu.** Raz w roku partia komputerowa idzie za połową zmiany poglądów, a w sprawach, w których jej zwolennicy są stanowczy, za 15%. Program gracza zmienia tylko gracz.

## 18. Potencjał nowej partii (wersja 1.4)
Dotyczy tylko partii założonych w grze.

`potencjał = 4,5% × rozpoznawalność/100 × min(1,25; 0,55 + struktury/70) × exp(1,1 × jakość)`, od 0,2% do 25%.

- Jakość to ta sama ocena, którą liczą przepływy: lider, wiarygodność, rozpęd i zużyte zaufanie na tle innych partii.
- Poniżej potencjału partia co tydzień odrabia 7,5% dystansu (w logarytmie), najwyżej 0,2.
- Strach przed zmarnowanym głosem mnoży się przez `(poparcie / potencjał)²`, więc słabnie, gdy partia jest dużo mniejsza, niż na to zasługuje.
- Powyżej potencjału wzór niczego nie zmienia: działają zwykłe przepływy.

**ZAŁOŻENIE:** 4,5%, wykładnik i tempo dobrano w próbach, nie z danych. Granice są takie: partia bez żadnych działań ma zostać poniżej 1%, a prowadzona przeciętnie ma dojść do kilku procent.

## 19. Kryzys zaufania, wstrząsy i praca w tle (wersja 1.5)
Dotyczy wszystkich partii tak samo.

**Zużyte zaufanie** (0-100) = trwały uraz + świeże zużycie.
- Świeże zużycie maleje o 3,5% tygodniowo, a 35% tego, co się zagoiło, przechodzi w uraz.
- Uraz w opozycji maleje o 0,55% tygodniowo (połowa w ok. 2,4 roku), u władzy o 0,15%.
- Rządzenie: `udział w rządzie × 0,048 (do wersji 1.5: 0,1) × (0,6 + tygodnie u władzy/260) × korekta za ocenę rządu (0,6-1,8)`, od razu do urazu.
- Zła ocena rządu: `0,063 (do wersji 1.5: 0,13) × x/(1 + x/12)`, gdzie `x` to liczba punktów poniżej -6.
- Kryzys zaczyna się powyżej 50. Partia traci co tydzień do ok. 1% niezwiązanych na stałe wyborców. Kończy się poniżej 32 i nie wcześniej niż po 40 tygodniach. Rozliczenie i nowy lider zmniejszają obie warstwy.

**Hamulce dominacji.** Ponad 33% poparcia działa siła rozchodzenia się 0,03 na jednostkę udziału tygodniowo. Zapas ponad 20 mln zł maleje o 2% tygodniowo. Omyłki komputera rosną z latami u władzy, poparciem i zmęczeniem lidera.

**Wstrząsy.** Szansa 30% tygodniowo, najwyżej cztery naraz, każdy z innego obszaru; to samo zdarzenie nie wraca przez 150 tygodni. Częściej spotykają duże partie i te o zużytym zaufaniu.

**Budowy.** Tempo zależy od kompetencji gospodarza, opieki i dotacji. Dług narasta razem z postępem. Skutek otwarcia działa w tym miejscu, nie w całym kraju.

**Forma lidera** dąży do `26 + 36 × bloki odpoczynku - wiek + odporność`, z tempem 12% tygodniowo. Poniżej 40 grożą gafy.

**ZAŁOŻENIE:** wielkości z tego rozdziału dobrano tak, by ruchy poparcia pasowały do danych (`docs/REALIZM.md`). Same częstości wstrząsów, tempo budów i formy nie pochodzą z danych.

## 20. Pamięć afer, przegrane i wielkość partii (wersja 2.0)
Dotyczy wszystkich partii tak samo. Wartości: `content/pl/gra/parametry.json`.

**Pamięć afer.** Tydzień, w którym oceny partii spadają łącznie o co najmniej 4 punkty, trafia do archiwum.
- Po pół roku ciszy sprawa może wrócić: `0,0005 × suma sił dawnych afer` tygodniowo, w kampanii 3 razy częściej, przy nowej wpadce 2 razy.
- Siła maleje o połowę co trzy lata, a każda odsłona zostawia 55% poprzedniej. Po ośmiu latach sprawa wygasa.
- Gracz dostaje kartę. Przeprosiny kosztują najwięcej, ale usuwają sprawę z archiwum.

**Przegrana w opozycji.** Partia, która miała co najmniej 12% i nie rządzi, traci zaufanie, jeśli nie zajmie pierwszego miejsca: `36 × (0,5 do 2)`, zależnie od spadku. Zwycięzca z opozycji odzyskuje piątą część zaufania.

**Zapaść** zależy głównie od zużytego zaufania: `0,0033 × (0,1 + zużycie/14)`. Partia bez win prawie nigdy nie zapada się przypadkiem.

**Członkowie.** Pojemność partii to `15 tys. + 90 tys. × poparcie`, a dla partii ze startu nie mniej niż jej liczba członków z 2027 r. Nadmiar odchodzi, do 4% tygodniowo.

**Struktury** utrzymują członkowie: `21 × ln(członkowie/1500)`, nie mniej niż 38. Z nadwyżki znika 3% tygodniowo. Wzór dopasowano do partii ze startu gry. Wcześniej po trzech latach każda duża partia miała 99 punktów i 180 tys. ludzi, teraz 76-92 punkty i 45-80 tys.

**Kampania** słabnie o połowę w 2,5 tygodnia, a nie w 4. Eksperymenty z reklamą polityczną pokazują zanik w tydzień lub dwa.
