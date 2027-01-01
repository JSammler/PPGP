# Status

**Wersja 3.4.1, 1.01.2027.** Zapisy z wersji 1.0-3.4 działają.

Poprawka 3.4.1: partia gracza nie rośnie już w każdej kampanii na samym finiszu (DECISIONS 203), a wykres sondaży zgadza się z liczbą u góry.

Nowe w 3.4: zamiast samoczynnego przejścia na salę jest lista głosowań z wagą (`PytanieOGlosowania`, `WynikiGlosowan` w `app/ui/panstwo.tsx`, `wynikiGlosowan` w `engine/src/gra/posiedzenie.ts`). Dział „Rywale” zniknął, a planom wymierzonym w gracza przeszkadza sztab (`sztabPilnuje` w `engine/src/gra/rywale.ts`).

Nowe w 3.3: ludzie sami podchodzą do lidera (`engine/src/gra/zaczepki.ts`, `app/ui/ekrany/Rozmowy.tsx`), goście z zagranicy czekają w kancelarii, Pałacu albo centrali z flagą swojego kraju, rundy szczytu rozgrywa się przy okrągłym stole, minister pyta o zdanie na posiedzeniu rządu. Przed Sejmem stają protesty, w grudniu jest choinka i śnieg, a centrala wygląda inaczej po klęsce i po sukcesie. Nowe miejsce: studio telewizyjne (`app/ui/scena3d/studio.ts`). Ekrany w Parlamencie Europejskim i na szczycie pokazują ostatnie głosowanie i temat rozmów. W sieni Pałacu jest trzeci łuk.

Wydajność 3.3 (pomiar w programowym WebGL, bez karty graficznej): budowa miejsca 14-64 ms, 30-111 rysowań na klatkę, 22-342 tys. trójkątów, w sali plenarnej PE ok. 900 tys. Pamięć nie rośnie po trzech rundach przez 14 miejsc. Tura silnika 32-73 ms. Płynności na prawdziwej karcie graficznej jeszcze nie zmierzono.

Nowe w 3.2: miejsca z listy gracza (`app/ui/scena3d/urzedy.ts`, panele w `app/ui/ekrany/Urzedy.tsx`). Według zdjęć: Pałac Prezydencki (sień, sala z zielonymi kolumnami, gabinet), kancelaria premiera (hol z flagami, sala Rady Ministrów) i Parlament Europejski z salą szczytów. Wymyślone: korytarz 19 ministerstw, gabinet premiera, urząd marszałkowski z sejmikiem (16 województw) i ambasada z flagami Polski i Unii przed wejściem. Zbliżająca się wizyta pokazuje na pulpicie kartę „Jedź do ambasady”, a w ambasadzie wybiera się program wizyty (`ulozProgram`).

Nowe w 3.1: wejście do Senatu jest na dole po prawej, a stołówka za portalem na schodach. Hol Senatu z flagami, mównicą i gabinetem marszałka, Sala Kolumnowa z przedsionkiem i stołówka są według zdjęć gracza. Konferencje marszałków (`wystepuje`, `KonferencjaMarszalka`) odbywają się przy każdym posiedzeniu izby i w części pozostałych tur, a odpowiedzi biorą się z porządku obrad i prognoz. Biblioteka Sejmowa, Pałac Prezydencki i centrala partii są z wyobraźni. Audiencja u prezydenta: prośba o podpis albo weto (`engine/src/gra/audiencja.ts`), dostępna w Pałacu i w dziale o Trybunale. Kod nowych sal: `app/ui/scena3d/miejsca.ts`.

Nowe w 3.0: spacer po Sejmie z pierwszej osoby. Zwykłe menu zostaje, a po załatwieniu spraw z biurka gra pyta „Czy chcesz iść do Sejmu?” albo, gdy są głosowania, proponuje „Przejdź do Sejmu”. Strefy: gmach (hol ze schodami, galeria, miejsce na konferencje, reporterzy na żywo, media na kanapach, korytarz klubów i kół, biuro, gabinety marszałków; układ i wygląd według zdjęć od gracza), Sala Kolumnowa, stołówka, sale Sejmu, Senatu i komisji, galeria, plac, kancelaria premiera, 19 ministerstw. Kod: `app/ui/scena3d/teren.ts` (kolizje), `budynki.ts` (układ), `silnik.ts` (chodzenie), `app/ui/ekrany/Swiat.tsx` i `Pokoje.tsx` (działania). Test `tests/app/swiat.test.ts` sprawdza, że wszędzie da się dojść. Gabinety, Sala Kolumnowa, stołówka, kancelaria i ministerstwa są urządzone z wyobraźni, bez zdjęć. Rozmowy w stołówce liczy `engine/src/gra/stolowka.ts` (test `tests/engine/stolowka.test.ts`). Szybkości na prawdziwym telefonie nie zmierzono.

2.2.1: po pierwszych wyborach partia bez mandatów w Sejmie i Senacie nie trafia sama na obrady (`prowadziNaObrady`). Salę może otworzyć przyciskiem.

Nowe w 2.2: jeden przycisk „Dalej”, a gra sama dobiera długość tury (`dlugoscTury`, `turaGracza`); sztab odsiewa sprawy i zostawia raport ze skutkami (`engine/src/gra/sztab.ts`); po decyzji zostaje na ekranie panel „Co się zmieniło”; przegląd prasy z wieściami bez decyzji (`wiesci.ts`, `wiesci.json`). Nowa treść: 195 wydarzeń, 138 wieści, 24 działania, 15 spraw zarządu, 12 spotkań z rywalami, 16 większych kryzysów. Naprawione: komisja nie wyznacza już głosowania poza posiedzeniem.

2.1.3: ławy rządu i kancelarii stoją na podeście tej samej wysokości co prezydium.

2.1.2: układ Sejmu według zdjęcia sali: „pociąg” rządu równolegle do ław, bokiem do posłów i twarzą do marszałka, naprzeciwko kancelaria prezydenta, prezydent w loży na galerii, zielone fotele, prezydium we wnęce.

2.1.1: marszałek odczytuje formułę głosowania i ogłasza wynik (`app/ui/formula.ts`), sala głosuje kolejno za, przeciw i wstrzymuje się; prezydium stoi na wyższym podeście; przysięga z rękami wzdłuż ciała.

Nowe w 2.1: sale Sejmu, Senatu i komisji w 3D z widokiem 360 stopni oczami posła w ławie, mówcy, marszałka, rządu albo z galerii, także podczas debat i głosowań; politycy w kolorach partii; zaprzysiężenie prezydenta i rządu jako sceny po wyborach, z powtórką w Kronice. Dawny widok sali jest pod przyciskiem „Schemat”. Kod: `app/ui/scena3d/`, `app/ui/Sala3D.tsx`, `engine/src/gra/uroczystosci.ts`.

Nowe w 2.0: siedem działów zamiast 19 pozycji menu, dolny pasek na telefonie, skrzynka decyzji, ilustracje, raporty z roku, Sejmu, partii i kadencji z eksportem do PDF, dokumenty partii i odręczne podpisy, film z roku, nowe profile polityków, fabuły, więzi i urazy, epoki, strategia (bastion, celownik, kanał, wspólne koło, szyld), plany rywali, sala narad, następca, komisja śledcza na punkty, budżet na suwakach, scenariusze, osiągnięcia, samouczek, dźwięki, mapa żywa i wędrówka głosów. Silnik: pamięć afer, koszt przegranych wyborów, realna liczba członków i struktur, krótszy skutek kampanii.

1.5.1: poprawione słupki głosowań i próg większości.

Nowe w 1.5: długie kryzysy zaufania, 50 nagłych zdarzeń, budowy w miastach i województwach, zadania delegacji w Brukseli, praca rzecznika, tydzień i forma lidera, cele kwartału, archiwum partii, 31 wydarzeń, 5 działań, animacje zmian w sondażach.

- **Model, źródła liczb i raport błędu: `docs/MODEL.md`**
- **Balans i wyniki symulacji: `docs/BALANS.md`**
- **Audyt realizmu: `docs/REALIZM.md`**
- Pomysły na dalsze wersje: `docs/POMYSLY.md`, propozycja wersji 2.0: `docs/WERSJA_2.md`
- Plan i ryzyka: `docs/PLAN.md`
- Źródła: `docs/DATA_SOURCES.md`; jakość i pochodzenie danych: `docs/DATA_QUALITY.md`
- Prawo, ustawy w toku: `docs/LAW.md`
- Decyzje: `DECISIONS.md`

## Uruchomienie
Windows: zainstaluj Node.js 22.18 lub nowszy i kliknij dwukrotnie `Graj.cmd`. Pierwszy start pobiera biblioteki (kilkaset MB). To samo z terminala:
```bash
npm install
npm start
```
Bez instalacji: `dist/PPGP-proba.html` otwarty w przeglądarce (tworzy go `npm run web:plik`). Zapisy z przeglądarki i z aplikacji są osobne.

Narzędzia i testy:
```bash
npm run gra
npm run wybory
npm run wybory -- sejm2023
npm run wybory -- sejm2023 --zmien sejm.prog.koalicja=15
npm run model -- poparcie
npm run model -- sondaze --ziarno abc
npm run model -- dzis
npm run model -- dlaczego --partia ko
npm run balans -- --gier 200
npm test
```
Dane (potrzebne tylko do ich przebudowy; wymagany też program `pdftotext`):
```bash
python3 -m venv .venv && .venv/bin/pip install -r data-pipeline/requirements.txt
.venv/bin/python data-pipeline/ppgp_data/build_all.py
.venv/bin/python -m pytest -q data-pipeline/tests
```

## Gdzie co jest
- `engine/src`: silnik. Nie zna Polski, dysku, zegara ani okna gry.
- `engine/node`: wczytywanie danych, polecenia `npm run wybory`, `model` i `gra`.
- `app/ui`: ekrany; `app/glowny`: okno aplikacji i zapisy; `app/wspolne`: jedyne przejście między oknem a silnikiem.
- `content/pl`: paczka kraju: reguły wyborcze, dni wolne, parametry; `content/pl/gra`: wydarzenia, problemy, programy, linie ideowe, media.
- `tests/engine`, `tests/app`: testy silnika, zapisów i sesji.

## Test prognozy 2023 → 2024
Średni błąd w powiecie w punktach procentowych, przy znanym wyniku krajowym (warianty z samych sondaży: `docs/MODEL.md`):

| Wybory | Równe przesunięcie | Model |
|---|---|---|
| PE 2024 | 1,96 | 1,77 |
| Sejmiki 2024 | 3,42 | 2,86 |

## Zgodność z PKW
| Wybory | Mandaty | Wynik |
|---|---|---|
| Sejm 2019, 2023 | 460, 460 | zgodne w każdym okręgu, te same osoby z list |
| Senat 2019, 2023 | 100, 100 | zgodne |
| PE 2019, 2024 | 52, 53 | zgodne w każdym okręgu, te same osoby z list |
| Prezydent RP 2020, 2025 | | zgodni finaliści i zwycięzca |
| Sejmiki 2018, 2024 | 552, 552 | zgodne |
| Rady powiatów 2018, 2024 | 6244, 6170 | zgodne |
| Rady 66 miast 2018, 2024 | 1711, 1685 | zgodne poza 1 okręgiem z luką w danych i 2 okręgami z remisem (`docs/DATA_QUALITY.md`) |
| Prezydenci 66 miast 2018, 2024 | 66, 66 | zgodni |

## Wersja 1.4.0
- Tura trwa do następnego posiedzenia, zwykle trzy tygodnie. Głosowania nad ustawami zapadają na posiedzeniach.
- Nowa partia może wyjść z dna. Karta „Dokąd zmierzamy” pokazuje kierunek i to, co ją hamuje.
- Ceny działań zależą od wielkości partii, a dług małej partii nie rośnie sam.
- Wydarzenia nie wracają przez cztery lata. Doszło 37 nowych, razem jest ich 298.
- Zapis można pobrać do pliku i wczytać z pliku.
- Poprawiona plakietka „Sztab” w raporcie.

## Wersja 1.3.0
- Upadki, wybicia i żelazny elektorat dopasowane do danych: 2622 polskie sondaże z lat 1997-2026 i wybory w 31 krajach od 1990 r.
- Rządzenie zużywa partie dwa razy szybciej niż opozycja, tak jak w danych.
- Małe partie tracą przez strach przed zmarnowanym głosem, więc scena się nie rozpada.
- Ludzie przyzwyczajają się do stanu kraju i do przywilejów, a partie komputerowe raz w roku poprawiają program.
- Część każdej passy zostaje na stałe.

## Wersja 1.2.0
- Upadki dużych partii po serii afer, wpadek i słabych rządów. Spadek trwa lata i zatrzymuje się na żelaznym elektoracie.
- Rywalizacja: lepiej prowadzona partia, także nowa, odbiera wyborców podobnym.
- Niezdecydowani: odsetek na ekranach Biuro i Sondaże, przepływy skąd i dokąd, dwa nowe działania i sześć wydarzeń.
- Trwała zmiana poglądów na ekranie Społeczeństwo.
- Wybór widoku nocy wyborczej: sztaby na żywo, słupki z liderami albo od razu liczenie głosów.

## Wersja 1.1.0
- **Szybkość:** tydzień liczy się ok. trzy razy szybciej (262 → 82 ms), a widok ponad cztery razy (64 → 14 ms). Rozpęd i media dołożyły potem trochę pracy.
- **Rozpęd, wybicia, zapaści i mody na idee**, dobrane do ruchliwości prawdziwych sondaży.
- **Policzone skutki** przy każdej decyzji i dziennik decyzji.
- **Biuro** z telewizorem, tablicą sondaży i kaflami zamiast pulpitu. Menu w pięciu działach i wyszukiwarka pod Ctrl+K.
- **Media:** stosunki z redakcjami, serwisy z prawdziwych zdarzeń, briefing, wyłączność, rozmowa, sprostowanie.
- **Noc wyborcza jako program specjalny:** odliczanie, wyniki ogłaszane po kolei na podzielonym ekranie ze sztabami, słupki z liderami albo kandydatami, wystąpienia liderów.
- 24 nowe wydarzenia i 9 działań, w tym tanie dla małych partii.

## Poprawki po zgłoszeniu gracza (1.0.1)
- Ekran „Wybory” nie otwierał się, gdy w kampanii samorządowej albo europejskiej startowała jakakolwiek koalicja wyborcza.
- Nowa partia wchodzi na wspólną listę gracza tylko za jego zgodą.
- Rząd i kluby pamiętają o wetach i przegranych głosowaniach, więc nie składają w kółko tych samych ustaw.
- Awaria jednego ekranu pokazuje treść błędu zamiast wiecznego „Wczytuję…”.

## Etap 9 (1.0.0)
- Partie siedzą na każdej sali od lewicy do prawicy, według swoich poglądów.
- Słaba partia spoza Sejmu dołącza do większej albo się rozwiązuje. Gracz decyduje, czy przyjąć ją do siebie.
- Strojenie na 204 pełnych grach (plan: tysiąc; przerwane na życzenie gracza): członkowie, pieniądze, struktury, oceny, problemy państwa, koalicje, budżet, kryzysy.
- Naprawione: podwójne wybory prezydenckie po reelekcji, koalicjanci głosujący przeciw własnemu budżetowi, partia z długiem bez możliwości zbierania pieniędzy.
- Usunięty nieużywany kod.

## Dogrywka po etapie 8 (0.9.0)
| Moduł | Gdzie w grze | Treść |
|---|---|---|
| Odprawa klubu przed posiedzeniem | sala obrad | rada, powody i rachunek głosów w każdej sprawie |
| Poprawki i targi w komisji | „Sejm i Senat”, projekty w toku | 20 rodzajów poprawek |
| Referenda ogólnokrajowe | „Wybory”, Referendum | 34 pytania, 3 drogi |
| Kongres i prawybory | „Moja partia”, „Wybory” | sześć tygodni, delegaci, debaty; gra toczy się dalej z nowym liderem |
| Komisja śledcza na żywo | „Sejm i Senat”, Komisja śledcza | 5 rodzajów pytań, 4 sposoby obrony |
| Spółki państwowe | „Rząd” | 21 spółek |
| Organizacje | „Organizacje” | 28 organizacji z żądaniami i protestami |
| Długie kryzysy | pulpit, „Rząd” | 12 kryzysów z etapami |
| Bilans kadencji | „Kronika” | wykresy, obietnice, ocena od 1 do 6 |
| Ambasadorowie, wizyty, podpisy | „Rząd”, Dyplomacja | 50 placówek, 18 próśb gości, 9 dokumentów |
| Najważniejsi politycy | „Politycy” | urzędujący, byli, liderzy, szefowie klubów |
| Kandydat opozycji do Trybunału | „Trybunał i sądy” | zgłasza klub, który zbierze 50 podpisów |

Każdy moduł działa sam, gdy gracz go nie rusza. W próbach PiS i KO na 220 tygodni przypadało 0,5-0,7 decyzji i 0,7-1,1 wydarzenia tygodniowo.

## Etap 8 w liczbach
| Treść | Było | Jest |
|---|---|---|
| Projekty ustaw | 173 | 345 |
| Wydarzenia | 121 | 231 |
| Sprawy między partiami | 17 | 37 |
| Linie ideowe | 33 | 45 |
| Posiedzenia zarządu | 18 | 27 |
| Działania | 17 | 29 |
| Dylematy | 21 | 33 |

- Nowe: ekran „Wybory” z archiwum 2018-2025, wspólne listy i podział miejsc, wieczory wyborcze i kampanie wszystkich szczebli, rozmowy koalicyjne, Trybunał, sądy, frakcje, zaplecze, namawianie przeciw ustawie.
- Naprawione przy okazji: wiarygodność wszystkich partii rosła do 100, a test trzech poziomów liczy teraz średnią z ośmiu par światów (przy trzech decydował przypadek).

## Co sprawdzono w etapie 7
- Jedna zmiana Konstytucji zmienia pieniądze z Unii, dochody i oceny samorządów oraz ocenę rządu i poparcie jego partii (`docs/MODEL.md`, sekcja 12).
- Większość w Radzie, mniejszość blokująca, jednomyślność, próg własnej grupy, 53 mandaty w 13 okręgach, postępowanie naruszeniowe i odejścia do Brukseli mają testy.
- Głosowanie obejrzane na żywo daje ten sam wynik co bez oglądania.
- Najwolniejszy zmierzony tydzień trwa około 0,3 s, przeciętny 0,03 s.
- Etap 6b: głosowania na żywo, sala, budżet, exposé, mównica, kancelaria prezydenta, mniejszy błąd sondaży.

## Co sprawdzono w etapie 6
- Skład rad na starcie zgadza się z PKW: 552 mandaty w sejmikach, 6170 w powiatach, 1685 w miastach, 66 prezydentów miast.
- Na starcie samorząd nie przesuwa poparcia w kraju. Zaczyna działać dopiero, gdy oceny mieszkańców odejdą od 50.
- W 6 próbach wybory w 2029 r. wygrywało 79% prezydentów miast w pierwszej kadencji (przed ostatnią poprawką koalicji). W 2024 r. wygrało 30 z 41 (73%).
- Etap 5b: sztab i lider działają bez poleceń, widać salę, głosowania, komisje i podpisy, są kluby, zarząd partii, debaty i sprawy między partiami.

### Czy mała partia może dojść do 20%?
Zmierzone prostym programem grającym Lewicą przez 3-4 kadencje: wynik w wyborach do 12% (49 mandatów), chwilowe poparcie do 16-20%, ale część gier kończy się na 2-7%. Program był uproszczony: nie prowadził rozmów w Sejmie, a cechy jego lidera rosły z czasem. 20% w wyborach nie padło w żadnej próbie. Pomiar pochodzi sprzed strojenia i nie był powtórzony z aktywnym graczem; gry bez gracza opisuje `docs/BALANS.md`.

## Czego brakuje
- Poprawki wybiera się z listy 20 wzorów, nie pisze własnym tekstem. Zgłasza się je tylko w komisji, nie w drugim czytaniu.
- Które placówki mają dziś ambasadora, jest losowane; prawdziwa jest tylko proporcja (41 z 95).
- Ratyfikacja umów pomija ustawę o zgodzie na ratyfikację (Konstytucja art. 89). Dokument trafia od razu do prezydenta.
- Prezydent przyjmuje albo odrzuca całą paczkę nominacji ambasadorskich, nie pojedyncze osoby.
- Samorząd: gminy są poza grą (decyzja gracza). Nie ma sesji rady miasta głosowanie po głosowaniu ani własnych uchwał gracza; rządzi się kierunkiem wydatków i decyzjami w sporach.
- Przejścia radnych z PiS do Rozwoju Plus po rozłamie nie są znane, więc radni zostali w PiS. Podział radnych Trzeciej Drogi na PSL i Polskę 2050 jest szacunkowy.
- Dług samorządów na starcie to założenie: brakuje danych o długu poszczególnych jednostek.
- Unia: pozostałe 26 państw jest uproszczone (jeden rząd, jedna pozycja, bez nazwisk). Nie ma komisji Parlamentu Europejskiego posiedzenie po posiedzeniu ani Trybunału Sprawiedliwości jako osobnego miejsca.
- Kwota funduszy (70 mld zł rocznie) i ich udział w dochodach samorządów to założenia.
- Koszty i skutki 172 nowych projektów ustaw to szacunki do balansu gry.
- Instalator dla Windows. Aplikację sprawdzono na Linuksie, na Windows jeszcze nie.
- Siła lidera, rządu, gospodarki i kampanii to założenia, dostrojone w symulacjach, a nie zmierzone na danych.
- Regulamin Sejmu sprawdzono w tekście z obwieszczenia MP 2026 poz. 573; późniejszych zmian z 2026 r. (poz. 665, 901, 925, 1175, 1215) jeszcze nie.
- Zmiana mandatów według druku 2704: jest wzór na mandaty okręgów, reguła dojdzie, gdy ustawa zostanie podpisana.

## Otwarte
- Docelowy system operacyjny (zakładamy Windows).
- Druki 2704, 2705, 2080 czekają na podpis prezydenta (sprawdzone 25.12.2026); do gry liczy się stan na 1.01.2027.
- Sondaże i dane miesięczne odświeżyć po 1.01.2027, żeby start odpowiadał zamrożonej dacie.

## Następny krok
Granie. Kolejne pomysły: `docs/POMYSLY.md`. Najważniejsza luka modelu: podział elektoratu między podobne partie (`docs/REALIZM.md`).
