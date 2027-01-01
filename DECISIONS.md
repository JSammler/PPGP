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
| 23 | 2026-12-25 | Reguły jako osobne wersje z datami i podstawą prawną (`content/pl/reguly/wybory.json`); datą odniesienia jest dzień zarządzenia wyborów | Ustawa uchwalona w grze podmienia jedną regułę, a nie całą ordynację; przepisy przejściowe liczą się od zarządzenia |
| 24 | 2026-12-25 | Pole `od` = 21.10.2018 oznacza najstarsze wybory, na których regułę sprawdzono, a nie dzień wejścia ustawy w życie | Starszych stanów prawnych nie sprawdzaliśmy |
| 25 | 2026-12-25 | Podział mandatów na liczbach całkowitych, bez ułamków | Brak błędów zaokrągleń przy progach i remisach |
| 26 | 2026-12-25 | Remis: głosy, wygrane obwody, dopiero potem losowanie z ziarna; każde rozstrzygnięcie trafia do protokołu | Tak mówi KW 232, 233, 444; gra pokaże je w wieczór wyborczy |
| 27 | 2026-12-25 | Nieznane nam liczby wygranych obwodów zastępuje losowanie | Danych z obwodów nie zbieramy; dotyczy pojedynczych okręgów |
| 28 | 2026-12-25 | TypeScript uruchamiany wprost przez Node, bez kompilacji; jedyna biblioteka silnika to Zod | Mniej narzędzi |
| 29 | 2026-12-25 | Test pilnuje, że w kodzie silnika nie ma nazw instytucji ani liczb mandatów | Warunek paczki kraju |
| 30 | 2026-12-25 | Pakt senacki to po prostu niewystawienie kandydata; dokąd pójdą głosy, policzy model wyborcy (etap 3) | Ordynacja nie zna paktów |
| 31 | 2026-12-25 | Model: wielomianowy logit z resztą lokalną, 12 komórek i 8 klas poglądów (`docs/MODEL.md`) | Odtwarza wyniki powiatów dokładnie i bije równe przesunięcie w testach z 2024 r. |
| 32 | 2026-12-25 | Zamiast ESS badania CBOS i exit poll Ipsos | Świeższe, bez zakładania konta, z podziałem na polskie elektoraty |
| 33 | 2026-12-25 | Osie centralizacja i stosunek do elit poza decyzją wyborcy | Brak pomiaru poglądów wyborców; nie wpisujemy zgadywanych liczb |
| 34 | 2026-12-25 | Prawdziwe poparcie na starcie różni się od sondaży o losowy, wspólny błąd pracowni | Inaczej gracz znałby prawdę z sondaży z końca 2026 r. |
| 35 | 2026-12-25 | Pracownie w grze mają fikcyjne nazwy i zmierzone, anonimowe odchylenia | Nie przypisujemy prawdziwym firmom wyników, których nie opublikowały |
| 36 | 2026-12-25 | Losowe wahania to połowa zmierzonych; resztę mają dać wydarzenia i działania | Inaczej te same zmiany byłyby liczone dwa razy |
| 37 | 2026-12-25 | Partia Centrum w „innych” | Zbyt małe poparcie, żeby oszacować jej elektorat |
| 38 | 2026-12-25 | (użytkownik) Rozbudowany model społeczeństwa, dużo ustaw i linii ideowych, komisje, wybór marszałków, negocjacje koalicyjne, wotum nieufności, zmiana i nowa Konstytucja | Zapisane w `docs/PLAN.md` (sekcja 7) i `docs/LAW.md`; społeczeństwo i koalicje przedwyborcze w etapie 4, reszta w etapie 5 |
| 39 | 2026-12-25 | Pełny stan gry zna tylko silnik; okno dostaje widok partii gracza | Interfejs nie może zdradzić prawdziwego poparcia, nawet przez błąd. Pilnuje tego test |
| 40 | 2026-12-25 | Ten sam kod gry działa w aplikacji (zapisy w SQLite) i w przeglądarce (zapisy w przeglądarce) | Wersję próbną w jednym pliku HTML można otworzyć dwuklikiem, a interfejs testować automatycznie |
| 41 | 2026-12-25 | Zapis gry to spakowany stan z numerem wersji, nie tabele | Stan ma około 1 MB i zawsze jest wczytywany w całości |
| 42 | 2026-12-25 | Skutek decyzji partii dla nastrojów kraju zależy od jej wielkości | Inaczej decyzje dziewięciu partii sumowały się i same przesuwały poparcie |
| 43 | 2026-12-25 | Ogólny nastrój do głosowania: poprawka na mobilizację zawartą już w danych z 2023 r., polaryzacja i los | Bez tego każda gra kończyła się frekwencją około 77%. Teraz wychodzi 56-79%, średnio około 69% |
| 44 | 2026-12-25 | Skutki przy decyzjach opisane znakami +, −, ± i • zamiast strzałek | Strzałka w górę przy narastającym problemie wyglądała na dobrą wiadomość |
| 45 | 2026-12-25 | Programy rządu w etapie 4 uchwala koalicja bez głosowania w Sejmie | Głosowania, ministerstwa i komisje to etap 5 |
| 46 | 2026-12-25 | Aplikacja nie łączy się z siecią | Gra działa bez internetu; słowniki i aktualizacje Electrona są wyłączone |
| 47 | 2026-12-25 | Karta decyzji pojawia się tylko, gdy głos gracza może coś zmienić albo sprawa dotyczy jego partii | Inaczej każde z setek głosowań przerywałoby grę |
| 48 | 2026-12-25 | Rutynowe działania kampanijne wykonuje sztab według stałego planu | Uwaga gracza po etapie 4: od stycznia do września gra zamieniała się w klikanie |
| 49 | 2026-12-25 | O głosie klubu decyduje suma: linia, interes wyborców, stosunek do rządu, relacje, umowy i długi; gracz widzi powody | Wymaganie gracza: głosy mają wynikać z linii i interesu |
| 50 | 2026-12-25 | Po wygaśnięciu kadencji gra zaczyna nową bez ograniczenia liczby kadencji | Zmiany ustroju i wzrost małej partii mają sens tylko w długiej grze |
| 51 | 2026-12-25 | Dwie największe partie o odległych programach mają dodatkową karę za wspólny rząd | Bez niej partie głównego sporu tworzyły koalicję po pierwszej ofercie |
| 52 | 2026-12-25 | Kolejna próba utworzenia rządu zwiększa skłonność do kompromisu | Bez tego połowa gier zaczynała się od powtórki wyborów |
| 53 | 2026-12-25 | Zmiana ordynacji uchwalona na mniej niż pół roku przed wyborami działa od następnej kadencji | Trybunał Konstytucyjny, K 31/06: cisza ustawodawcza |
| 54 | 2026-12-25 | Wszyscy posłowie, senatorowie i ministrowie są zmyśleni, także ich życiorysy | Nie przypisujemy prawdziwym osobom zmyślonych czynów |
| 55 | 2026-12-25 | Stan zapisu ma numer 2; zapisy z etapu 4 nie są przenoszone | Brakuje w nich parlamentu, ludzi i rządu, a odtworzenie dałoby inną grę |
| 56 | 2026-12-25 | Projekt nowej Konstytucji musi rozstrzygać co najmniej 6 spraw, zmiana najwyżej 5 | ZAŁOŻENIE gry, nie przepis: oddziela nowelizację od nowej ustawy zasadniczej |
| 57 | 2026-12-25 | Sztab i lider pracują sami od pierwszego tygodnia i zostawiają raport; gracz może wyłączyć lidera albo ograniczyć budżet | Uwaga gracza po etapie 5: nic się nie działo, a rutyna ma nie wymagać klikania |
| 58 | 2026-12-25 | Zarząd partii ma sześć funkcji i zbiera się co siedem tygodni | Prośba gracza; każda funkcja działa na inną część partii |
| 59 | 2026-12-25 | Sondaże nowych partii mają taki sam błąd jak pozostałych, a przy wspólnych listach widać łączne poparcie | Błąd znaleziony po pytaniu gracza: sondaże nowych partii były zawyżone, a wspólny start mylił |
| 60 | 2026-12-25 | Gracz może osobiście prowadzić najwyżej 3 samorządy, reszta działa sama | 396 jednostek nie da się prowadzić bez klikania |
| 61 | 2026-12-25 | Wynik do rady powiatu zależy w 60% (miasta: 50%) od poprzedniego wyniku w tym miejscu | Regresja wyników rad z 2024 na 2018 i na głosy do sejmiku |
| 62 | 2026-12-25 | Na starcie ocena każdego samorządu wynosi 50 | Nie ma jednolitych badań dla wszystkich jednostek; zmyślone różnice przesuwałyby poparcie |
| 63 | 2026-12-25 | Próg programu naprawczego to dług równy 60% dochodów | Uproszczenie: ustawa liczy limit od spłaty rat (art. 243 ufp), a danych o ratach nie ma |
| 64 | 2026-12-25 | Marszałkowie, starostowie, prezydenci miast i wojewodowie są zmyśleni; prawdziwa jest partia, w miastach także płeć, wiek i liczba kadencji | Ta sama zasada co w decyzji 54 |
| 65 | 2026-12-25 | Polityk obejmujący miasto lub urząd wojewody oddaje mandat w parlamencie | Tych funkcji nie łączy się z mandatem |
| 66 | 2026-12-25 | Stan zapisu ma numer 4; starsze zapisy nie są przenoszone | Brakuje w nich zarządu, raportów i samorządu |
| 67 | 2026-12-25 | (użytkownik) Głosowania na żywo w Sejmie, Senacie i komisjach; Sejm jest najważniejszym miejscem między wyborami | Gracz wchodzi na salę przed końcem tygodnia. Wynik jest taki sam jak wtedy, gdy głosowanie odbywa się bez niego; pilnuje tego test |
| 68 | 2026-12-25 | (użytkownik) Sala jak w rzeczywistości: marszałek na górze, rząd obok w ławach, komisja przy jednym stole, prezydent na galerii | Schemat, nie plan budynku. W ławach siedzi tylu posłów, ilu nie zajmuje miejsca w rządzie albo prezydium; senator w rządzie jest widoczny w obu miejscach |
| 69 | 2026-12-25 | Budżet: dochody, wydatki i deficyt w kilku pozycjach, głosowany co roku; budżet na 2027 r. na starcie to ZAŁOŻENIE | Pełna klasyfikacja budżetowa nie dałaby decyzji, tylko tabelę |
| 70 | 2026-12-25 | Exposé i wystąpienia z mównicy działają słabiej, gdy są zbyt częste | Inaczej najlepszą taktyką byłoby przemawiać co tydzień |
| 71 | 2026-12-25 | Mniejszy wspólny błąd sondaży i łagodniejsza kara za ryzyko progu | Uwagi gracza: wyniki zbyt odbiegały od sondaży, a mała partia wpadała w spiralę spadków |
| 72 | 2026-12-25 | Prezydent i jego kancelaria są zmyśleni; prawdziwe są obóz, data objęcia urzędu i nazwy stanowisk | Ta sama zasada co w decyzji 54 |
| 73 | 2026-12-25 | Akty unijne, dyrektywy i szczyty są zmyślone, a procedury prawdziwe | Akty przyjęte po 1.01.2027 i tak nie istnieją; prawdziwe tytuły sugerowałyby, że gra je opisuje |
| 74 | 2026-12-25 | Na starcie dwie dyrektywy czekają na wdrożenie, a kilka aktów jest w toku | ZAŁOŻENIE: bez tego Unia ożywałaby dopiero po roku gry |
| 75 | 2026-12-25 | Kroki postępowania naruszeniowego idą w grze szybciej niż w rzeczywistości | Od terminu do kar mija około 60 tygodni; prawdziwe sprawy trwają kilka lat i skutek wypadałby poza kadencją |
| 76 | 2026-12-25 | Praworządność to jedna liczba 0-100, na starcie 58; zmieniają ją tylko uchwalone zmiany ustroju i dwa programy | ZAŁOŻENIE. Próg 40 uruchamia Komisję, 50 odblokowuje pieniądze. O zamrożeniu głosują państwa, nie wskaźnik |
| 77 | 2026-12-25 | Fundusze: 70 mld zł rocznie i 8% wpływu na dochody samorządów | ZAŁOŻENIE. Dokładnych danych nie pobrano, bo strony Rady i Komisji odrzucają połączenia |
| 78 | 2026-12-25 | Grupa najdalsza od reszty Parlamentu nie dostaje stanowisk (średnia odległość ponad 2,4) | Odtwarza praktykę większości bez wpisywania nazw grup w kod; gdy układ sił się zmieni, zmieni się i to |
| 79 | 2026-12-25 | Posłowie do PE z Rozwoju Plus: 0 na starcie | Brak danych, kto przeszedł po rozłamie; nie zgadujemy |
| 80 | 2026-12-25 | Ustawy wdrażającej dyrektywę nie można uchylić, dopóki obowiązuje | Inaczej dałoby się wdrożyć ją na tydzień i uniknąć kar |
| 81 | 2026-12-25 | Za zamrożone fundusze płacą partie rządzące według udziału w rządzie | Test trzech poziomów pokazał, że bez tego rząd tracił ocenę, ale nie wyborców |
| 82 | 2026-12-25 | Przy szukaniu koalicji mandaty i odległości programowe liczone są raz | Najwolniejszy tydzień skrócił się z 1,1 s do 0,3 s; wyniki bez zmian |
| 83 | 2026-12-25 | Stan zapisu ma numer 6; starsze zapisy nie są przenoszone | Brakuje w nich Unii, budżetu i kancelarii |
| 84 | 2026-12-26 | Kadencja jest skracana po trzech przegranych głosowaniach nad budżetem | Prośba gracza. To reguła gry ponad Konstytucję: prawo zna tylko termin czterech miesięcy (art. 225), który też działa |
| 85 | 2026-12-26 | Historyczne wybory prezydenckie są pokazane przy partiach, bez nazwisk | W grze wszyscy politycy są zmyśleni; archiwum nie miesza ich z prawdziwymi |
| 86 | 2026-12-26 | Skład Trybunału na starcie: prawdziwa jest liczba miejsc i obóz, który zgłosił sędziego, nazwiska są zmyślone | Ta sama zasada co w decyzji 54 |
| 87 | 2026-12-26 | Sędzia głosuje według wątpliwości prawnych ustawy, swoich poglądów i niezależności; wzór jest taki sam dla nominatów każdej partii | ZAŁOŻENIE. Neutralność: o wyniku decyduje skład, nie nazwa partii |
| 88 | 2026-12-26 | Tej samej ustawy Trybunał nie bada drugi raz | Inaczej opozycja skarżyłaby w kółko ustawę uznaną za zgodną |
| 89 | 2026-12-26 | Sprawy karne dotyczą zawsze zmyślonych osób i opisane są tylko nazwą czynu | Nie przypisujemy prawdziwym ludziom przestępstw |
| 90 | 2026-12-26 | Każda partia ma do czterech frakcji; ultimatum pada przy zadowoleniu poniżej 34 | ZAŁOŻENIE dobrane w próbach: kilka sporów na kadencję, rozłam rzadko |
| 91 | 2026-12-26 | Partie komputera mają te same frakcje i też mogą się rozpaść | Mechanika ta sama dla wszystkich |
| 92 | 2026-12-26 | Koszty i skutki nowych projektów ustaw to szacunki autora do balansu gry | OSZACOWANE rzędem wielkości; nie są oceną skutków regulacji |
| 93 | 2026-12-26 | Nowe działania partii są opisane danymi w pliku treści | Kolejne dopisuje się bez zmian w silniku |
| 94 | 2026-12-26 | Pochwały i wpadki działają słabiej, im dalej opinia jest od środka, a stara opinia blednie o połowę w półtora roku | Po dwóch latach niemal wszystkie partie miały wiarygodność bliską 100 i przestała ona cokolwiek znaczyć |
| 95 | 2026-12-26 | Stan zapisu ma numer 7; starsze zapisy nie są przenoszone | Brakuje w nich Trybunału, sądów, frakcji i zaplecza |
| 96 | 2026-12-26 | Zamiast „zgodnie z linią” klub głosuje tak, jak radzi jego szef; rady i powody widać na odprawie przed posiedzeniem | Prośba gracza |
| 97 | 2026-12-26 | Karty z pojedynczym głosowaniem pojawiają się na pulpicie tylko przy Konstytucji i handlu głosami | Resztę omawia odprawa, więc decyzje nie dublują się |
| 98 | 2026-12-26 | Spółki państwowe i organizacje mają nazwy opisowe, nie prawdziwe | Afery i protesty w grze są zmyślone i nie mogą dotyczyć istniejących firm ani ludzi |
| 99 | 2026-12-26 | Dawni premierzy, marszałkowie i prezydenci mają prawdziwe daty i partie, a zmyślone nazwiska | Ta sama zasada co w decyzji 54 |
| 100 | 2026-12-26 | Na starcie 43% placówek ma ambasadora | ZMIERZONE: 41 z 95 na koniec 2025 r. (prasa za MSZ); wybór placówek losowy |
| 101 | 2026-12-26 | Ambasadora zgłasza minister, wniosek przyjmuje szef rządu, powołuje prezydent, a akt ma kontrasygnatę | Ustawa o służbie zagranicznej art. 39; Konstytucja art. 133 i 144 |
| 102 | 2026-12-26 | Zagraniczni przywódcy nie mają nazwisk | Nie przypisujemy prawdziwym osobom zmyślonych słów |
| 103 | 2026-12-26 | Kadencja władz partii trwa cztery lata, kongres sześć tygodni; lider partii z zadowolonymi skrzydłami ma przewagę | ZAŁOŻENIE. Statuty partii różnią się między sobą |
| 104 | 2026-12-26 | Kandydata na sędziego może zgłosić klub, który zbierze 50 podpisów; przy kilku kandydatach izba wybiera między nimi | Regulamin Sejmu art. 30 i 31 |
| 105 | 2026-12-26 | Ocena kadencji: rządzących za obietnice, stan państwa i poparcie, opozycję za wzrost i własne ustawy | ZAŁOŻENIE. Wzór jest ten sam dla każdej partii |
| 106 | 2026-12-26 | Test „jedna decyzja, trzy poziomy” porównuje poparcie w tym samym świecie z dwiema ocenami rządu | W 20 parach światów średnia strata to 0,1-0,2 punktu, a losowe wydarzenia różnicują je o ponad pół punktu |
| 107 | 2026-12-26 | Stan zapisu ma numer 8; starsze zapisy nie są przenoszone | Brakuje w nich nowych modułów |
| 108 | 2026-12-26 | Na każdej sali partie siedzą od lewej do prawej strony ekranu według sumy swoich poglądów na wszystkich osiach. Bezpartyjni siedzą pośrodku | Życzenie gracza. „Na lewo od marszałka” liczymy z perspektywy widza. Partia, która zmieni program, przesiada się |
| 109 | 2026-12-26 | Partia spoza Sejmu, która sobie nie radzi, dołącza do większej o zbliżonych poglądach albo się rozwiązuje. Partia gracza nie znika sama | Życzenie gracza. ZAŁOŻENIE: pięć złych miesięcy, potem 30% szansy na miesiąc; za partią idzie 60% jej wyborców |
| 110 | 2026-12-26 | Powtarzana zbiórka i werbunek dają coraz mniej, a po kilku tygodniach przerwy wracają do pełnej siły | Wcześniej największa partia dochodziła do 1,6 mln członków i ponad 100 mln zł |
| 111 | 2026-12-26 | Zbiórka pieniędzy nic nie kosztuje, a przy kasie poniżej 300 tys. zł biura działają oszczędnie | Partia z długiem nie mogła wcześniej zbierać pieniędzy i nie miała jak wyjść z zapaści |
| 112 | 2026-12-26 | Partia rządząca broni budżetu własnego rządu, a po odrzuceniu rząd ustępuje w poprawkach klubom o zbliżonych poglądach | Koalicjanci głosowali przeciw własnemu budżetowi i dlatego co druga gra kończyła się wcześniejszymi wyborami |
| 113 | 2026-12-26 | Po pierwszej nieudanej próbie rząd tworzy ten, kto ma gotową większość | Wcześniej misję dostawał największy klub bez partnerów, choć inny miał większość |
| 114 | 2026-12-26 | Do listy, na której jest gracz, nowa partia wchodzi tylko za jego podpisem. Po odmowie nie pyta ponownie przez 40 tygodni | Zgłoszenie gracza: partner dopisywał kolejne partie bez pytania |
| 115 | 2026-12-26 | Komputer nie wraca z zawetowaną ustawą, dopóki urzęduje ta sama głowa państwa i trwa ta sama kadencja. Raz, po pół roku, może przynieść łagodniejszą wersję. Odrzucona przez Sejm albo uchylona wraca najwcześniej po roku, a niezgodna z konstytucją w następnej kadencji. Gracza gra tylko ostrzega | Zgłoszenie gracza. ZAŁOŻENIE: prawo nie zakazuje ponawiania projektów, terminy są nasze |
| 116 | 2026-12-26 | Rozpęd partii: osobna przyczyna poparcia, mocniejsza dla małych partii; część utrwala się zależnie od struktur | Prawdziwe sondaże ruszały się ponad dwa razy mocniej niż w grze (`docs/REALIZM.md`). ZAŁOŻENIE co do siły |
| 117 | 2026-12-26 | Rozpęd jest względny: przeciętna wszystkich partii schodzi do zera | Bez tego wszystkie partie miały dodatni rozpęd, a traciła tylko ta, która robiła mniej |
| 118 | 2026-12-26 | Skutek decyzji liczy porównanie stanu przed nią i po niej. Gracz widzi różnicę, nigdy prawdziwe poparcie | Zgłoszenie gracza: nie widać, czy decyzje coś zmieniają |
| 119 | 2026-12-26 | Partia bez subwencji ma stałych drobnych wpłacających | Zgłoszenie gracza: nową partią nie było za co grać |
| 120 | 2026-12-26 | Każda redakcja ma stosunek do każdej partii. Serwisy pokazują wyłącznie zdarzenia, które naprawdę zaszły w grze | Życzenie gracza: większa rola mediów. Redakcje pozostają fikcyjne |
| 121 | 2026-12-26 | Stan zapisu ma numer 9; zapisy z numerem 8 (wersje 1.0) są przenoszone | Gracz nie traci swojej gry |
| 122 | 2026-12-26 | Noc wyborcza zaczyna się programem specjalnym. Twarze są rysowane i wynikają ze zmyślonego nazwiska | Życzenie gracza. Nie przypominają prawdziwych polityków |
| 123 | 2026-12-26 | Test kolejności partii mierzy średnią jej własnym błędem | Rozrzut gier wzrósł; w 40 parach żadna partia nie odbiegała istotnie od zera |
| 124 | 2026-12-26 | Exit poll ogłaszany po jednej partii, od najsłabszej, z podziałem ekranu na czekające sztaby i cięciem na reakcję. Tablica jest alfabetyczna, żeby nie zdradzać wyniku | Wzór wskazany przez gracza: szwedzka noc wyborcza SVT. Obejrzano tylko miniatury filmu, nie nagranie |
| 125 | 2026-12-26 | Gracz wybiera widok nocy wyborczej: sztaby na żywo, słupki z liderami albo od razu liczenie | Życzenie gracza. Wybór jest w ustawieniach i na ekranie odliczania, gra go pamięta |
| 126 | 2026-12-26 | Upadek partii ma przyczynę: afery, wpadki, zwroty, kłótnie i słabe rządy zużywają zaufanie, a po przekroczeniu 50 ze 100 wyborcy odchodzą do niezdecydowanych | Życzenie gracza: wielkie upadki mają się zdarzać, ale tylko po serii złych decyzji. Próg i tempo są takie same dla każdej partii |
| 127 | 2026-12-26 | Lepiej prowadzona partia odbiera wyborców podobnym także bez cudzego upadku. Partia, która jeszcze nie rządziła, ma atut świeżości | Życzenie gracza: nowa partia ma móc zaistnieć przez samą rywalizację |
| 128 | 2026-12-26 | Żelazny elektorat: przy partii zostaje do 16% jej dawnego poparcia, a zmniejsza się ono o połowę przez około 17 lat. Odpływ to najwyżej 1,3% wyborców partii na tydzień | Uwaga gracza: SLD spadł z 41% do około 6%, a nie do zera, i trwało to lata. ZAŁOŻENIE dobrane do tego jednego przykładu |
| 129 | 2026-12-26 | Zła passa zabiera dużej partii mniej, dopóki ma ona zaufanie. Zapaści trafiają głównie w partie, które je zużyły | W pomiarze duża partia traciła ponad połowę poparcia od samej złej prasy |
| 130 | 2026-12-26 | Poglądy społeczeństwa zmieniają się na stałe, a mody mijają. Opinie wracają do przesuniętego poziomu, nie do początkowego | Pytanie gracza, czy poglądy są stałe. Tempo to ZAŁOŻENIE |
| 131 | 2026-12-26 | Zapis w wersji 10. Zapisy 8 i 9 wczytują się z pustymi przepływami | Gry zaczęte w 1.0 i 1.1 da się dokończyć |
| 132 | 2026-12-26 | Upadki, ruchliwość i wybicia stroimy do danych: polskie sondaże 1997-2026 i wybory w Europie Środkowej z ParlGov. Grę i rzeczywistość liczy ten sam kod | Prośba gracza, żeby oprzeć to na danych. Zachód Europy ma starsze i stabilniejsze partie niż Polska |
| 133 | 2026-12-26 | Żelazny elektorat to 35% średniego poparcia z dawnych wyborów (połowa wagi po 8 latach). Zastępuje decyzję 128 | Policzone na 53 upadkach partii, które startowały wcześniej. Nowe partie po upadku zwykle znikają |
| 134 | 2026-12-26 | Wyborcy małych partii przechodzą do większych ze strachu przed zmarnowanym głosem. Nie dotyczy to partii dobrze prowadzonych i rosnących | Bez tego efektywna liczba partii rosła z 4,5 do około 7, a w Polsce wynosi średnio 4,0 |
| 135 | 2026-12-26 | Ludzie przyzwyczajają się do stanu kraju i do przywilejów | Bunt spadał prawie do zera w każdej z 9 sprawdzonych gier, a zadowolenie grup rosło bez końca. Tempo to ZAŁOŻENIE |
| 136 | 2026-12-26 | Partie komputerowe raz w roku poprawiają program w stronę zmian poglądów. Gracz robi to sam | Partia opozycyjna upadała bez własnej winy, bo stała w miejscu, gdy społeczeństwo się zmieniało |
| 137 | 2026-12-26 | Część passy zostaje na stałe, a rywal odbiera wyborców głównie partii, która zużyła zaufanie | Skoki wracały do punktu wyjścia, więc zmiany w 1-4 lata były za małe |
| 138 | 2026-12-26 | Tura trwa do następnego posiedzenia (co 3 tygodnie). Głosowania nad drukami wypadają tylko na posiedzeniach. W kampanii parlamentarnej tura to tydzień, na finiszu 3 dni, przez ostatnie 3 dni jeden dzień. Silnik dalej liczy tygodniami | Życzenie gracza: tygodniowe tury nużą. Tura kończy się wcześniej, gdy coś z terminem wymaga decyzji, a nowe wydarzenia czekają co najmniej jedną turę |
| 139 | 2026-12-26 | Nowa partia zbliża się do potencjału: rozpoznawalność × struktury × jakość prowadzenia. Strach przed zmarnowanym głosem maleje, im dalej jej do potencjału. Uzupełnia decyzję 134 | Gracz utknął poniżej 1% mimo oceny lidera 68 i wiarygodności 74. Kara za rozmiar utrwalała się bez końca. Siła i tempo to ZAŁOŻENIE |
| 140 | 2026-12-26 | Cena działań zależy od poparcia: 20% pełnej ceny przy zerze, 100% od 15%. Dotyczy wszystkich partii | Mała partia robi mniejszą kampanię. Pełne ceny blokowały grę |
| 141 | 2026-12-26 | Partia bez subwencji i zapasów wydaje na biura najwyżej 70% wpłat | Dług nie może rosnąć sam, bo nie ma z niego wyjścia |
| 142 | 2026-12-26 | Zwykłe wydarzenie nie wraca do tego samego adresata przez 4 lata, a potem wraca rzadziej niż nowe | W trzecim roku wydarzenia się powtarzały |
| 143 | 2026-12-26 | Zapis w wersji 11. Zapisy 8-10 działają; w zapisach z 1.3 utrwalona strata nowej partii jest zdejmowana jednorazowo. Zapis można pobrać do pliku i wczytać z pliku | Gracz chce kontynuować grę z 1.3 |
| 144 | 2026-12-26 | Wyjaśnienie zmiany poparcia liczy się raz na turę, nie co tydzień | To był najdroższy rachunek w turze (ponad jedna trzecia czasu) |
| 145 | 2026-12-27 | Zużyte zaufanie ma dwie warstwy: świeżą, która goi się w miesiące, i trwałą, która mija latami. Kryzys zaczyna się od 50, trwa co najmniej 40 tygodni i kończy się poniżej 32 | W grze gracza partie nie przekraczały progu albo tylko na moment (pomiar: zużycie 1-6) |
| 146 | 2026-12-27 | Lata u władzy, zaległe obietnice i słabe oceny rządu zużywają zaufanie. Wpływ złych ocen rządu się nasyca | Jedna partia utrzymywała 45-65% przez dwie kadencje. Bez nasycenia każdy rząd kończył na 100 |
| 147 | 2026-12-27 | Partia ponad 33% powoli traci spójność, zapas ponad 20 mln zł częściowo przejada aparat, a komputer myli się częściej, gdy długo rządzi, ma duże poparcie albo zmęczonego lidera | Stabilność finansowa i bezbłędne decyzje robiły z lidera sondaży partię nie do ruszenia |
| 148 | 2026-12-27 | Wstrząsy: 50 nieprzewidzianych zdarzeń w partiach, rządzie, izbie, samorządach, Unii i za granicą. Trwają tygodniami, najwyżej cztery naraz, siła skutków 0,65 | Gra była przewidywalna. Przy pełnej sile rządy upadały za często |
| 149 | 2026-12-27 | Duże inwestycje samorządowe. Zasługę za otwarcie ma ten, kto wtedy rządzi. Partia bez władzy może budowę poprzeć albo krytykować | Samorząd był zbędny, zwłaszcza dla małej partii |
| 150 | 2026-12-27 | Delegacja europosłów ma jedno stałe zadanie i zdaje raporty. Dotacje trafiają na budowy partii | Unia była zbędna. Powiązanie z samorządem daje jej skutek w kraju |
| 151 | 2026-12-27 | Briefingi, wyłączności i sprostowania robi rzecznik, u wszystkich partii. Gracz wybiera linię; rozgłos zależy od wielkości partii | Prośba gracza. Przy równym rozgłosie scena rozpadała się na małe partie |
| 152 | 2026-12-27 | Stały tydzień lidera z sześciu bloków, forma lidera i cel kwartału. Dni zostają na zlecenia ręczne | Przy turze „od posiedzenia do posiedzenia” rozdzielanie dni co turę było nużące |
| 153 | 2026-12-27 | Partie, które zniknęły, są w Kronice, a nie na ekranie Partie | Prośba gracza |
| 154 | 2026-12-27 | Wersja zapisu zostaje 11. Nowe pola są opcjonalne i zakładane w pierwszym tygodniu | Zapisy z 1.0-1.4 mają działać |
| 155 | 2026-12-27 | „Potrzeba” przy zwykłej i bezwzględnej większości to ponad połowa liczących się głosów, a nie „przeciw + 1” | Przy 152 za i 308 przeciw gra pisała „potrzeba 309”, a wystarczy przekonać 79 osób |
| 156 | 2026-12-28 | Nazwy używane tylko w jednym pliku nie są eksportowane. Reguły prawne bez użycia w grze (wybory uzupełniające, wycofanie finalisty, rozwiązanie rady, rejestracja kandydata) zostają | Kompilator sam wykrywa wtedy martwy kod. Reguły są sprawdzone testami i przydadzą się w 2.0 |
| 157 | 2026-12-28 | W 2.0: fabuły, ludzie z pamięcią i epoki w całości; kariera i kraj na żywo na próbę albo jako osobny tryb; bez kampanii jako osobnej gry i bez rozwidleń historii | Decyzja gracza |
| 158 | 2026-12-28 | Menu ma siedem działów, a ekrany są zakładkami. Na telefonie działy są na dolnym pasku | 19 pozycji przypominało urząd, a na telefonie menu zajmowało ponad jedną trzecią ekranu |
| 159 | 2026-12-28 | Raporty to dokumenty składane z danych gry i drukowane do PDF przez przeglądarkę albo Electron, bez nowej biblioteki | Ten sam wygląd na ekranie i w pliku, bez dodatkowej wagi |
| 160 | 2026-12-28 | Dawna afera wraca dopiero po pół roku i słabnie, a przeprosiny zamykają ją na stałe | Pamięć ma karać za chowanie spraw, a nie bez końca |
| 161 | 2026-12-28 | Zapaść zależy głównie od zużytego zaufania, a nie od losu | Życzenie gracza: upadek tylko po serii win |
| 162 | 2026-12-28 | Tempo wzrostu nowej partii zostaje bez zmian | Pomiar „biernej” partii był błędny: skrypt odpowiadał na wydarzenia. Partia naprawdę bierna ma po trzech latach ok. 1% |
| 163 | 2026-12-28 | Dyscyplina klubów zostaje na poziomie 99,2-99,8% | Tyle mają duże kluby w danych (KO 99,7-99,8%) |
| 164 | 2026-12-28 | Podpis to kreski w liczbach całkowitych, najwyżej 20 tys. znaków, w zapisie gry. Podpis pod umową jest przypisany do składu koalicji | Zapis zostaje mały, a nowa koalicja wymaga nowego podpisu |
| 165 | 2026-12-29 | Sale w 3D rysuje `three` (WebGL), bez plików graficznych. Tekstury, godło i twarze powstają w kodzie | Gracz chciał widoku 360 stopni z pierwszej osoby, a gra ma pozostać jednym plikiem. Plik urósł z 3,6 do ok. 4,2 MB |
| 166 | 2026-12-29 | Schemat sali zostaje jako drugi widok i zastępuje 3D, gdy urządzenie nie ma WebGL | Schemat działa wszędzie i szybciej pokazuje, kto jak głosował |
| 167 | 2026-12-29 | Politycy na sali noszą marynarki w kolorze partii, a goście z kancelarii granatowe | Życzenie gracza. Od razu widać układ sił |
| 168 | 2026-12-29 | Uroczystości są opcjonalnym polem zapisu, wersja zapisu zostaje 12. Gra pamięta 16 ostatnich, a nieobejrzana po 60 dniach nie otwiera się sama | Zapisy z 1.0-2.0 mają działać |
| 169 | 2026-12-29 | Rząd przysięga w chwili powołania, przed głową państwa, także gdy jest to krok konstytucyjny z głosowaniem Sejmu | Silnik powołuje rząd jedną decyzją. Osobna kolejność przysięgi i wotum nic by nie zmieniała w grze |
| 170 | 2026-12-29 | Słowa „Tak mi dopomóż Bóg” zależą od poglądów partii na osi światopoglądowej | Konstytucja zostawia je do wyboru |
| 171 | 2026-12-29 | Silnik 3D rysuje tylko wtedy, gdy coś się zmienia, a na słabym sprzęcie sam zmniejsza rozdzielczość w ruchu | Gra ma działać także na starszym laptopie i telefonie |
| 172 | 2026-12-29 | Marszałek pyta kolejno: kto jest za, kto przeciw, kto się wstrzymał, a sala głosuje w tej kolejności | Życzenie gracza. W prawdziwym Sejmie wszyscy naciskają przyciski naraz, ale tak lepiej widać przebieg. Wynik można pokazać od razu |
| 173 | 2026-12-29 | Przysięga jest składana z rękami wzdłuż ciała, a uniesiona ręka przy głosowaniu jest zawsze zgięta w łokciu | Wyprostowana, uniesiona ręka źle się kojarzy |
| 174 | 2026-12-29 | Rząd i kancelaria prezydenta siedzą naprzeciw siebie, bokiem do posłów, a prezydent ma lożę na galerii. Schemat pokazuje ten sam układ | Prośba gracza i zdjęcie prawdziwej sali |
| 175 | 2026-12-31 | Gra sama dobiera długość tury: od posiedzenia do czterech, krócej, gdy dużo się dzieje. Kadencja ma trwać od 60 do 90 tur | Prośba gracza: rok ani kadencja nie mogą się dłużyć |
| 176 | 2026-12-31 | Na biurko trafiają zwykle trzy sprawy, w tym jedno zwykłe wydarzenie, a resztę rozstrzyga sztab i zapisuje skutki. Gracz może wybrać jedną albo wszystkie | Treści może być dużo bez klikania |
| 177 | 2026-12-31 | Własna ustawa zatrzymuje czas opozycji zawsze, a partii rządzącej dopiero po pierwszym posiedzeniu | Rząd ma własne druki prawie na każdym posiedzeniu |
| 178 | 2026-12-31 | Częstość wydarzeń spadła z 1,5 do 1,05, gdy przybyło 195 wydarzeń | Więcej różnorodności przy tej samej liczbie zdarzeń, bez zmiany balansu |
| 179 | 2026-12-31 | Do pierwszych wyborów gra zawsze pokazuje ważne głosowania, a potem prowadzi na obrady i zatrzymuje na nich czas tylko wtedy, gdy partia ma mandat w Sejmie albo w Senacie. Własny projekt zatrzymuje czas zawsze | Prośba gracza |
| 180 | 2026-12-31 | Spacer po Sejmie jest dodatkiem: gra zaczyna się w zwykłym menu, a pytanie o wyjście pojawia się dopiero na pustym biurku. Każde działanie z budynku jest też w menu | Decyzja gracza. Nikt nie musi chodzić, a urządzenie bez WebGL nic nie traci |
| 181 | 2026-12-31 | W pamięci jest jeden budynek naraz. Pokoje klubów i kół powstają z danych gry, a korytarz rośnie z ich liczbą | Skład izb zmienia się po wyborach i rozłamach, a telefon ma mało pamięci |
| 182 | 2026-12-31 | Partia bez mandatów wchodzi na galerię, a na salę nie | Tak działa prawdziwy Sejm |
| 183 | 2026-12-31 | Uproszczone postacie włączają się od razu na ekranach dotykowych, a na komputerze dopiero, gdy obraz się zacina. Przechodnie przystają po 25 sekundach bez ruchu gracza | Płynność i bateria |
| 184 | 2026-12-31 | Hol i piętro mają układ ze zdjęć i opisu gracza: na dole po lewej Sala Kolumnowa, na podeście Senat, na górze w lewo media i korytarz klubów, w prawo sala Sejmu. Piętra nie leżą nad sobą, a Sala Kolumnowa i stołówka są osobnymi strefami | Kolizje liczą się na planie z góry, więc w jednym punkcie może być tylko jedna podłoga |
| 185 | 2026-12-31 | Rozmowa w stołówce nie zajmuje dnia lidera, ale mieszczą się trzy na turę i jedna z tą samą osobą na 6 tygodni. Gra pokazuje te same powody, z których liczy wynik | Wybór rozmówcy i tematu ma być decyzją, a nie klikaniem |
| 186 | 2026-12-31 | Miejsce na konferencje stoi przy balustradzie, z holem za plecami mówcy, a reporterzy na żywo tyłem do korytarza i twarzą do schodów. Oba miejsca otwierają karty działań, które są też w zwykłym menu | Tak jest w prawdziwym Sejmie (zdjęcia od gracza). Osobne działania tylko dla spaceru dawałyby przewagę temu, kto chodzi |
| 187 | 2026-12-31 | Senat i stołówka zamienione miejscami w holu. Sala posiedzeń Senatu ma przed sobą osobny hol z gabinetem marszałka Senatu, a zwolniony gabinet na piętrze to Biblioteka Sejmowa | Zdjęcia i opis gracza |
| 188 | 2026-12-31 | Konferencje marszałków zależą od porządku obrad: zawsze, gdy izba głosuje, a w innych turach czasem. Odpowiedzi powtarzają dane z menu | Sala ma żyć, ale spacer nie może dawać wiedzy niedostępnej gdzie indziej |
| 189 | 2026-12-31 | Audiencja u prezydenta zajmuje dzień lidera, raz na ustawę, i przesuwa nastawienie, a nie przesądza decyzji. Nie obejmuje budżetu ani zmian konstytucji | Decyzja z kosztem i ryzykiem. Budżetu i konstytucji prezydent nie może zawetować |
| 190 | 2026-12-31 | Kolejność miejsc poza Sejmem ustala lista gracza: Pałac, kancelaria premiera z ministerstwami, Parlament Europejski ze szczytami, urząd marszałkowski, ambasada. Pałac, kancelaria i sale unijne są według zdjęć, reszta wymyślona | Prośba gracza |
| 191 | 2026-12-31 | Do gabinetów ministrów wchodzi się z korytarza kancelarii, a nie z listy na placu | Krótsza lista wyjazdów i wszystko o rządzie w jednym budynku, jak chciał gracz |
| 192 | 2026-12-31 | Porządek posiedzenia rządu powstaje z prawdziwego stanu: projekty rządowe, prawo unijne, problemy resortów, budżet i koalicja. Opozycja widzi tylko dwa pierwsze punkty | Spacer nie może dawać wiedzy niedostępnej w menu, a posiedzenia rządu są zamknięte |
| 193 | 2026-12-31 | Przed wizytą można wybrać program: długie rozmowy (mniejszy los), dużo kamer (większa stawka dla lidera) albo spotkanie z rodakami. Jest darmowy, dostępny w ambasadzie, na pulpicie i w Dyplomacji. Bez wyboru wizyta liczy się jak dawniej | Ambasada ma być miejscem decyzji, a nie dekoracją. Stare zapisy działają bez zmian |
| 194 | 2026-12-31 | W sali plenarnej siedzi około 330 postaci, po jednej na dwoje posłów, w kolorach grup. Flagi państw to trzy pasy barw z daleka | Wydajność przeglądarki |
| 195 | 2026-12-31 | Ludzie sami podchodzą do lidera tylko z powodu, który zaszedł w grze (głosowanie, ruch sondaży, uraza koalicjanta, plan rywala, zaniedbany problem, protest). Najwyżej jedna osoba naraz, co najmniej 3 tygodnie przerwy, a kto nie dostał odpowiedzi, odchodzi | Spacer ma żyć, ale nie może zasypywać gracza okienkami |
| 196 | 2026-12-31 | Rozmowy na miejscu to te same sprawy co na biurku (`sprawa`, `zaczepka`), z tymi samymi opcjami i kosztem. Skutków obejrzanych na miejscu biurko nie powtarza | Nic nie wymaga spaceru |
| 197 | 2026-12-31 | Gościa z zagranicy przyjmuje się w kancelarii (szef rządu), w Pałacu (głowa państwa) albo w centrali partii (lider opozycji), między flagą Polski a flagą jego kraju. Flagi są uproszczone, bez herbów | Prośba gracza, gra nie używa plików graficznych |
| 198 | 2026-12-31 | Miejsca zmieniają się od stanu gry: protest przed Sejmem przy ustawie szkodzącej grupie, zima od grudnia do lutego, choinka od grudnia do Trzech Króli, pusta centrala przez pół roku po klęsce, balony przez dwa miesiące po sukcesie | Pomysł przyjęty przez gracza |
| 199 | 2026-12-31 | Studio telewizyjne jest z wyobraźni i należy do stacji z gry. Mównice stoją w barwach partii zaproszonych na debatę | Bez podobieństwa do prawdziwej stacji |
| 200 | 2026-12-31 | Światła oddają mapy cieni przy zmianie miejsca, a części postaci, których nikt nie używa, nie są rysowane | Pomiar: pamięć karty rosła o dwie tekstury na każde przejście, trójkątów ubyło 25-50% |
| 201 | 2026-12-31 | Gra nigdy sama nie przełącza na salę obrad. Przed końcem tury pokazuje listę głosowań z oznaczeniem, co jest ważne i dlaczego, a gracz wybiera, czy idzie. Głosowania, które już się odbyły, też trafiają na listę z przyciskiem „Obejrzyj” | Prośba gracza |
| 202 | 2026-12-31 | Dział „Rywale” usunięty. Planom wymierzonym w gracza przeszkadza sztab, bez dni lidera, i zostawia raport. „Inne partie” są w dziale Partia, a „Politycy” w dziale Kraj, bo bez nich nie da się zawierać umów i koalicji | Prośba gracza |
| 203 | 2027-01-01 | Na finiszu kampanii lider gracza ma 5 dni w tygodniu, tak jak inni (było ok. 9), kolejne wywiady w tygodniu dają coraz mniej, a sztab pamięta, co zrobił w tym samym tygodniu | Zgłoszenie gracza. 24 gry nową partią, średnie prawdziwe poparcie 30 dni i 1 dzień przed wyborami: było 5,5% i 10,0%, jest 5,0% i 6,4% |
| 204 | 2027-01-01 | Wykres sondaży kończy się dzisiejszą średnią, także w środku tygodnia | Liczba u góry ekranu różniła się od końca wykresu |
