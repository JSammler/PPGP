/** Pełny stan gry: zwykłe dane, które można zapisać do pliku i odtworzyć co do bitu. */
import { zDatami } from '../kalendarz.ts';
import type { EpokiGry, FabulyGry, KanalGry, LudzieGry, OcenaReformy, OsiagniecieGry, Rocznik, RolaWatku, Slowo, StrategiaGry, WspolneKolo } from './stanOpowiesci.ts';
import type { Automat, BilansKadencji, Dyplomacja, Kryzys, KryzysMiniony, Obietnica, OrganizacjaGry, PoprawkaDruku, Referendum, Sledcza, SpolkiGry, ReferendumMinione, Wyscig } from './stanPanstwa.ts';
import { polePrzestrzenne } from '../prognoza.ts';
import { zbudujModel, type Model } from '../elektorat.ts';
import type { Nastroje } from '../nastroje.ts';
import type { Los } from '../losowosc.ts';
import type { Sondaz } from '../sondaze.ts';
import type { PrzyczynaPelna } from '../nastroje.ts';
import type { Cecha } from './cechy.ts';
import type { Linia, Tresc } from './tresc.ts';
import { ordynacjaTypu, regula, zmienRegule, type OrdynacjaTypu, type ZbiorRegul } from '../reguly.ts';
import { hareNiemeyer } from '../podzial.ts';
import { strumien } from '../losowosc.ts';

export const WERSJA_STANU = 12;
/** Zapis z poprzedniej wersji dostaje pola, których wtedy nie było. Nieznanych wersji nie rusza. */
export function przeniesZapis(s: StanGry): void {
  if (![8, 9, 10, 11].includes(s.wersja)) return;
  s.rozped ??= {}; s.boomy ??= []; s.boomyMinione ??= []; s.slady ??= []; s.relacjeMediow ??= {}; s.wiadomosci ??= [];
  s.przeplywy ??= { zuzycie: {}, wpadki: {}, stale: {}, wahajacy: {}, tlo: 0.11, strumienie: {}, liderzy: {}, odplywy: {}, szczyty: {} };
  // Wersja 1.3 karała małe nowe partie za sam rozmiar i ta strata rosła bez końca. Zdejmujemy ją, żeby gracz nie musiał jej odrabiać
  for (const p of s.partie) if (p.nowa) s.przeplywy.stale[p.id] = Math.max(-0.5, s.przeplywy.stale[p.id] ?? 0);
  // Dawne wpisy miały daty techniczne
  for (const k of s.kronika) k.tekst = zDatami(k.tekst);
  s.wersja = WERSJA_STANU;
}

export { CECHY, type Cecha } from './cechy.ts';
/** Tyle o liderze podaje gracz przy zakładaniu partii. */
export interface DaneLidera { imie: string; nazwisko: string; plec: 'k' | 'm'; wiek: number; cechy: Record<Cecha, number>; przeszlosc: string }
export interface Etap { od: string; do: string | null; funkcja: string }
export type Izba = 0 | 1;
export interface Polityk extends DaneLidera {
  id: string; region: string;
  /** Mandat w pierwszej (0) albo drugiej (1) izbie. */
  izba: Izba | null;
  lojalnosc: number; ambicja: number;
  /** Funkcje zdobyte w trakcie gry; wcześniejsze życie dopisuje życiorys. */
  kariera: Etap[];
}
export interface GoscUroczystosci { id: string; nazwa: string; plec: 'k' | 'm'; wiek: number; partia: string; urzad: string }
export interface Uroczystosc { numer: number; rodzaj: 'glowa' | 'rzad'; data: string; glowa: GoscUroczystosci; marszalek: GoscUroczystosci | null; /** Przy rządzie: szef i ministrowie. */ osoby: GoscUroczystosci[]; widziana: boolean }
export interface Osoba extends Polityk { partia: string; /** Niezrzeszony, który głosuje z rządem. */ zaRzadem?: boolean }

/** Skrzydło partii. `sila`: część partii, 0-1; `lider`: id osoby; `kierunek`: gdzie chce ją przesunąć na osi `os`. */
export interface Frakcja { id: string; os: string | null; kierunek: number | null; sila: number; zadowolenie: number; lider: string; postulat: string | null }
export interface Partia {
  id: string; nazwa: string; skrot: string; kolor: string; linia: string; styl: string; lider: Polityk;
  /** Nazwa znaku graficznego; interfejs rysuje go sam. */
  logo?: string;
  /** Powstała w trakcie gry albo tuż przed nią: nie ma historii w danych. */
  nowa: boolean;
  zarejestrowana: boolean;
  /** Tydzień złożenia wniosku o rejestrację. */
  wniosek: number | null;
  podpisyPartii: number;
  /** okręg -> zebrane podpisy pod listą */
  podpisy: Record<string, number>;
  /** 0-100, ilu wyborców w ogóle słyszało o partii. */
  znajomosc: number;
  czlonkowie: number;
  /** województwo -> 0-100 */
  struktury: Record<string, number>;
  kasa: number; kredyt: number; subwencja: number;
  wydatkiKampanii: number;
  dni: number; sztab: number;
  ostatnio: Record<string, number>;
  /** Zmęczenie odbiorców powtarzanym działaniem: rośnie z każdym użyciem, spada z tygodnia na tydzień. */ wysilek?: Record<string, number>;
  obietnice: { program: string; tydzien: number }[];
  relacje: Record<string, number>;
  /** Funkcja w zarządzie -> id osoby. */
  zarzad: Record<string, string>;
  frakcje: Frakcja[];
  /** Poziomy 0-3. */
  zaplecze: Record<'mlodziez' | 'prasa' | 'eksperci', number>;
  wycofana?: string;
  /** Od ilu miesięcy partia spoza izb sobie nie radzi. */ zleMiesiace?: number;
}
export interface FalaTrwajaca { id: string; od: number; tygodni: number; ruchPowstal: boolean }
export interface Spoleczenstwo {
  problemy: Record<string, { poziom: number; uwaga: number; regiony: number[] }>;
  fale: FalaTrwajaca[];
  minione: Record<string, number>;
  grupy: Record<string, number>;
  /** [typ][oś], zmiana wobec startu */
  opinie: number[][];
  typy: number[];
  /** [typ][oś], część zmiany poglądów, która została na stałe wraz z nowymi pokoleniami. */
  trwale?: number[][];
  /** Do czego ludzie przywykli: poziom problemów, a pod kluczem `grupa/…` ile przywilejów grupa uważa już za oczywiste. */
  oczekiwania?: Record<string, number>;
  antysystem: number;
  polaryzacja: number;
  makro: Record<string, number>;
}
export interface Ludnosc { wiek: number[][]; uprawnieni: number[]; sklad: number[][]; zgony: number; dorosli: number }
interface ProgramTrwajacy { id: string; od: number; kto: string; /** 1 = pełna wersja, 0,5 = złagodzona w parlamencie. */ skala?: number }

export type Glos = 'za' | 'przeciw' | 'wstrzymuje';
/** Jaka większość jest potrzebna. „Ustawowa” liczy się od pełnego składu izby, pozostałe od głosujących. */
export interface Wiekszosc { typ: 'zwykla' | 'bezwzgledna' | 'kwalifikowana' | 'ustawowa'; czesc?: [number, number] }
interface WynikKlubu { stanowisko: Glos | 'wolne'; za: number; przeciw: number; wstrzymalo: number; nieobecni: number }
/** z = za, p = przeciw, w = wstrzymuje się, n = nieobecny; cyfra = numer kandydata w wyborze osoby. */
export type KodGlosu = string;
export interface Glosowanie {
  id: number; izba: Izba; data: string; sprawa: string; wiekszosc: Wiekszosc; potrzeba: number; za: number; przeciw: number; wstrzymalo: number; nieobecni: number; przyjete: boolean; kluby: Record<string, WynikKlubu>; wylamani: string[];
  /** Głosy inne niż stanowisko klubu: id osoby -> kod. Reszta głosowała tak jak klub, więc zapis pozostaje mały. */
  odstepstwa: Record<string, KodGlosu>;
  /** Głosowanie w komisji: jej id i skład. */
  komisja?: string; sklad?: string[];
  /** Wybór osoby: kandydaci z liczbą głosów i wybór klubów (numer kandydata). */
  kandydaci?: { id: string; nazwa: string; partia: string; glosy: number }[]; wybor?: Record<string, number>; runda?: number;
}
type EtapDruku = 'podpisy' | 'komisja' | 'czytanie' | 'druga' | 'ponownie' | 'glowa' | 'trybunal' | 'weto' | 'wniosek' | 'referendum' | 'obowiazuje' | 'odrzucony' | 'wycofany' | 'zawetowany' | 'niekonstytucyjny' | 'wygasl';
/** Dziedziny to problemy społeczne: na te pierwsze idzie więcej, na drugie mniej. */
export interface Budzet { rok: number; deficyt: -1 | 0 | 1; wiecej: string[]; mniej: string[]; /** Dziedzina -> od −2 (duże cięcie) do 2 (duże pieniądze). Gdy są, z nich wynikają obie listy. */ suwaki?: Record<string, number>; /** Data złożenia w pierwszej izbie: od niej biegną cztery miesiące. */ przedlozony: string; /** Głowa państwa już rozważyła skrócenie kadencji. */ poTerminie?: boolean }
export interface Druk {
  id: number; rodzaj: 'program' | 'uchylenie' | 'ustroj' | 'konstytucja' | 'budzet'; /** Treść ustawy budżetowej. */ budzet?: Budzet;
  /** Program albo zmiany ustroju, których dotyczy projekt. */
  tresc: string[]; nazwa: string; nowa?: boolean;
  skala: number; kto: string; tryb: 'rzadowy' | 'poselski' | 'obywatelski' | 'drugiej-izby';
  etap: EtapDruku; od: number; termin: number; data: string;
  /** Uzgodnione głosy klubów: wynik rozmów, a nie linii. */
  umowy: Record<string, Glos>; rozmowy: string[];
  glosowania: Glosowanie[]; poprawki?: boolean; /** Poprawki klubów zgłoszone w komisji. */ wnioski: PoprawkaDruku[]; referendum?: { tak: number; frekwencja: number };
  /** Kolejne kroki projektu z datami. */
  przebieg: { data: string; krok: string; tekst: string; dobrze?: boolean }[];
  /** Poseł, który prowadzi projekt i odpowiada za niego nazwiskiem. */ sprawozdawca?: string; /** Nastawienie izby po ruchach w komisji: dodatnie pomaga projektowi. */ grunt?: number;
  /** Co zrobiła głowa państwa i kto nią wtedy był. */
  decyzja?: { data: string; co: 'podpis' | 'weto' | 'trybunal'; kto: string; nazwa: string };
  /** Rozmowa lidera gracza z głową państwa. Dodatnia siła skłania do podpisu, ujemna do weta. */
  audiencja?: { cel: 'podpis' | 'weto'; sila: number };
}
export interface Porazka { etap: EtapDruku; tydzien: number; glowa: string; kadencja: number; ile: number }
export * from './stanPanstwa.ts';
export * from './stanOpowiesci.ts';
export interface Parlament {
  kadencja: number; od: string; koniec: string;
  /** Marszałkowie: id osoby. */
  marszalkowie: [string | null, string | null]; wicemarszalkowie: [string[], string[]];
  komisje: Record<string, string>; /** Szefowie klubów i kół: „izba/partia” -> id osoby. */ przewodniczacy: Record<string, string>; grupy: Record<string, 'klub' | 'koło'>; druki: Druk[]; numerDruku: number; /** Kolejny numer głosowania. */ numer: number; /** Pełny skład izb wybranych na tę kadencję. */ pelnySklad: [number, number]; sledcza: Sledcza | null;
  /** Decyzja lidera, jak głosuje klub gracza; bez wpisu obowiązuje rekomendacja szefa klubu. */
  stanowiska: Record<string, Glos | 'wolne'>;
  /** Jak ostro partia karze za wyłamanie się: 0 swoboda, 1 zwykła, 2 ostra. */
  dyscyplina: 0 | 1 | 2;
  glosowania: Glosowanie[];
  /** Ostatni wniosek danego rodzaju: tydzień. */
  wnioski: Record<string, number>;
  /** Punkty wpływu w komisjach: ile ruchów w pracach nad projektami może jeszcze zrobić partia gracza. */ wplywy?: number; ruchy?: { druk: number; ruch: string; data: string; tekst: string }[];
  /** Projekty, które przepadły: pamięć na lata, żeby rząd i kluby nie wracały w kółko z tym samym. */
  porazki?: Record<string, Porazka>;
  /** Głosowanie nad absolutorium dla rządu, który wykonywał budżet. */
  absolutorium: { rok: number; termin: number; partie: string[] } | null;
}
/** Co partia dostaje w umowie koalicyjnej. */
export interface Przydzial { teki: string[]; postulaty: string[]; marszalek?: boolean; /** Wolne głosowania w sprawach światopoglądowych. */ sumienie?: boolean; /** Programy, których rząd na jej życzenie nie ruszy. */ rezygnacje?: string[] }
interface RozmowyRzadu { runda: number; cierpliwosc: number; /** Ostatnie słowo drugiej strony. */ propozycja: Przydzial; /** Najwyższy koszt, na jaki zgodzi się premier. */ limit?: number; historia: { kto: string; tekst: string }[] }
export interface Proces { krok: 1 | 2 | 3; kandydat: string | null; termin: number; probowali: string[]; oferty: Record<string, Przydzial>; odpowiedzi: Record<string, boolean>; rozmowy?: Record<string, RozmowyRzadu>; /** Konstruktywne wotum nieufności zamiast zwykłego trybu. */ nieufnosc?: boolean; expose?: Expose }
/** Program działania przedstawiony przed wotum zaufania i to, jak wyglądały wtedy wybrane sprawy. */
export interface Expose { data: string; tydzien: number; premier: string; partia: string; priorytety: string[]; ton: string; opis: string; poziomy: Record<string, number>; /** Rozliczenie po roku: ile priorytetów się poprawiło. */ rozliczone?: number }
export interface Rzad {
  /** Partia -> waga: 1 partia premiera, 0,5 pozostałe. */
  udzial: Record<string, number>; programy: ProgramTrwajacy[];
  premier: string; ministrowie: Record<string, string>; priorytety: Record<string, string>;
  postulaty: { partia: string; program: string; spelniony: boolean }[]; /** Podpisana umowa: partia -> co dostała. */ umowa: Record<string, Przydzial>;
  zadowolenie: Record<string, number>; od: number; /** Podał się do dymisji i tylko administruje. */ ustepuje: boolean;
  proces: Proces | null; expose: Expose | null; /** Kto rządził na koniec roku budżetowego. */ wykonawcy: { rok: number; partie: string[] } | null;
}
/** Sprawa parlamentarna albo rządowa, w której gracz ma podjąć decyzję. */
/** Sędzia trybunału. `kto`: partia, która go zgłosiła; `slubowanie`: tydzień, od którego może orzekać. */
export interface Sedzia { id: string; imie: string; nazwisko: string; plec: 'k' | 'm'; wiek: number; kto: string; od: string; do: string; niezaleznosc: number; spor?: string; slubowanie?: number }
export interface SprawaTrybunalu { id: number; tryb: 'przed-podpisem' | 'skarga'; druk?: number; program?: string; nazwa: string; /** Partia albo 'glowa'. */ kto: string; od: number; data: string; termin: number; czeka?: boolean }
export interface WyrokTrybunalu extends SprawaTrybunalu { dataWyroku: string; wynik: 'zgodna' | 'czesciowo' | 'niezgodna'; glosy: { id: string; nazwa: string; kto: string; zgodna: boolean }[]; ogloszony: boolean }
interface TrybunalGry {
  sedziowie: Sedzia[]; prezes: { id: string; do: string } | null; sprawy: SprawaTrybunalu[]; wyroki: WyrokTrybunalu[]; odroczone: { program: string; tydzien: number; wynik: 'czesciowo' | 'niezgodna' }[]; numer: number;
  /** Ustawy, o których już orzeczono. */ badane: string[]; /** druk -> partia, która prosi o pytanie. */ prosby: Record<string, string>; /** Trwa zgłaszanie kandydatów na wolne miejsce. */ wybor: { termin: number; kandydaci: { kto: string; profil: string }[] } | null;
}
type RodzajSprawySadowej = 'wyborcza' | 'dobra' | 'karna' | 'finanse' | 'administracyjna' | 'protest';
export interface SprawaSadowa {
  id: number; rodzaj: RodzajSprawySadowej; tytul: string; opis: string; /** Kto wnosi sprawę i przeciw komu; null: państwo. */ powod: string | null; pozwany: string | null; osoba?: string; osobaNazwa?: string;
  /** 0: czeka na zgodę izby. */ instancja: 0 | 1 | 2; sad: string; od: string; termin: number; /** Szansa, że wygra wnoszący. */ szansa: number; stan: 'toczy' | 'wygrana' | 'przegrana' | 'umorzona'; historia: { data: string; tekst: string }[]; dane: Record<string, string | number>;
}
interface SadyGry { numer: number; sprawy: SprawaSadowa[]; archiwum: SprawaSadowa[]; /** partia -> do kiedy bez subwencji i ile jej było. */ bezSubwencji: Record<string, { do: string; ile: number }>; /** partia -> 0-100, nieporządek w finansach. */ uchybienia: Record<string, number> }
export interface Sprawa { klucz: string; typ: string; tytul: string; tekst: string; termin: number; opcje: { id: string; tekst: string; opis: string }[]; domyslna: string; dane: Record<string, string | number | string[]>; /** Ilustracja do karty i ludzie, których widać. */ obraz?: string; postacie?: RolaWatku[]; watek?: string }
interface ZmianaReguly { zbior: 'wybory' | 'ustroj'; regula: string; od: string; wartosc: unknown; podstawa: string }
export interface WydarzenieAktywne { klucz: string; id: string; partia: string; tydzien: number; termin: number }
export interface Naglowek { medium: string; tekst: string; ton: -1 | 0 | 1; partia?: string; problem?: string }
export type RodzajWpisu = 'parlament' | 'wydarzenie' | 'decyzja' | 'partie' | 'spoleczenstwo' | 'rzad' | 'wybory' | 'samorzad' | 'unia';
export interface Wpis { tydzien: number; data: string; rodzaj: RodzajWpisu; tekst: string; partia?: string; wazne?: boolean }
export interface KomitetWyborczy { id: string; nazwa: string; /** Do wykresów i wąskich tabel. */ skrot: string; rodzaj: 'komitet' | 'koalicja'; czlonkowie: string[]; kolor: string }
/** Wybory, w których startuje się z list. */
export type Arena = 'parlament' | 'samorzad' | 'unia';
/** Ile dostaje druga strona, w procentach: miejsca na listach, pierwsze miejsca i pieniądze po wyborach. */
export interface WarunkiListy { udzial: number; jedynki: number; subwencja: number; nazwa: string }
/** Podpisana wspólna lista. Udziały sumują się do jedności. */
export interface Porozumienie { forma: 'koalicja' | 'lista'; czlonkowie: string[]; gospodarz: string; nazwa: string; /** Nazwa nadana koalicji przez strony. */ wlasna?: string; udzialy: Record<string, number>; jedynki: Record<string, number>; subwencja: Record<string, number> }
export interface RozmowyListy { arena: Arena; partner: string; forma: 'koalicja' | 'lista'; runda: number; cierpliwosc: number; propozycja: WarunkiListy | null; termin: number; historia: { kto: string; tekst: string }[] }
interface GlowaPanstwa extends Polityk {
  partia: string; do: string; kadencja: number;
  /** Partia -> osoba, którą wystawia; partia -> partia, której kandydata popiera. */
  wybory?: {
    data: string; kandydaci: Record<string, string>; poparcia: Record<string, string>; podpisy: Record<string, number>; /** Partie, których kandydat nie zebrał podpisów. */ odpadli: string[]; zamkniete: boolean; /** Pieniądze gracza na kandydata. */ poziom: number;
    pierwsza?: Record<string, number>; druga?: { data: string; finalisci: [string, string]; /** Kogo wskazuje partia; null: nikogo. */ poparcia: Record<string, string | null>; proszeni: string[]; dlugi: string[] };
  };
  /** Zwycięzca wyborów czekający na początek kadencji. */
  /** Urząd zwolniła śmierć, a nie koniec kadencji. */ zmarla?: boolean;
  elekt?: { osoba: Polityk; partia: string; ostatnie: NonNullable<GlowaPanstwa['ostatnie']> };
  ostatnie?: { data: string; tury: Record<string, number>[]; kandydaci: Record<string, string> };
  /** Współpracownicy: stanowisko -> osoba. */
  kancelaria: Record<string, Polityk>;
}
/** Wystąpienie na sali. */
export interface Mowa { data: string; tydzien: number; okazja: string; ton: string; osoba: string; nazwa: string; partia: string; temat: string; ocena: number; opis: string }
export interface WpisRaportu { akcja: string; nazwa: string; kto: 'lider' | 'sztab'; dni: number; koszt: number; opis: string; cel?: string }
/** Co partia zrobiła w tygodniu bez pytania gracza. */
export interface Raport { tydzien: number; data: string; wpisy: WpisRaportu[]; kasa: number; czlonkowie: number; struktury: number }
export type TaktykaDebaty = 'rzeczowa' | 'ofensywna' | 'spokojna';
export interface Debata {
  id: string; data: string; nazwa: string; opis: string; rodzaj: 'listy' | 'czolowka' | 'dwoje'; ile: number;
  /** Partia -> kto występuje i jak. Puste, dopóki organizator nie zaprosi. */
  uczestnicy: Record<string, { osoba: string; taktyka: TaktykaDebaty; przygotowanie: number; nieobecny?: boolean }>;
  rundy?: { temat: string; problem: string | null; oceny: Record<string, number>; komentarz: string }[];
  /** Średnia not 1-10 z całej debaty. */
  noty?: Record<string, number>;
}
export interface Oferta { od: string; arena: Arena; forma: 'koalicja' | 'lista'; termin: number; warunki: WarunkiListy }

export interface WynikWyborow {
  /** Ostatnia średnia sondaży i nastroje w dniu głosowania, w procentach: żeby po wyborach wyjaśnić rozjazd. */
  przed: Record<string, { sondaz: number; nastroje: number }>;
  data: string;
  uprawnieni: number; glosyWazne: number;
  komitety: { id: string; glosy: number; procent: number; prog: number; mandaty: number; dopuszczony: boolean; drugaIzba: number }[];
  exitPoll: Record<string, number>;
  /** [jednostka][komitet] */
  glosy: number[][];
  /** Kolejność spływania wyników: indeksy jednostek. */
  kolejnosc: number[];
  /** okręg -> komitet -> mandaty */
  okregi: Record<string, Record<string, number>>;
  jednomandatowe: { okreg: string; zwyciezca: string; blok: string; procent: number }[];
  partie: Record<string, { mandaty: number; drugaIzba: number; subwencja: number; zwrot: number; procentSzacowany: number }>;
}
export interface Wybory { data: string | null; komitety: KomitetWyborczy[]; niezarejestrowane: string[]; bloki: string[][]; /** Czy gracz zgadza się na wspólnych kandydatów w okręgach jednomandatowych. */ pakt: boolean; wynik: WynikWyborow | null; przedterminowe?: boolean; /** Słowa lidera wieczorem po wyborach. */ przemowienie?: string }

/** Samorząd: rady, zarządy i ludzie, którzy nimi kierują. */
export interface SzefJednostki { imie: string; nazwisko: string; plec: 'k' | 'm'; wiek: number; partia: string; kadencje: number; kompetencje: number; /** Znana osoba z partii, jeśli to ona objęła urząd. */ osoba?: string }
export interface JednostkaGry {
  sklad: Record<string, number>; /** Partie rządzące; przy szefie z wyboru: jego zaplecze w radzie. */ zarzad: string[]; szef: SzefJednostki | null;
  kierunek: string; ocena: number; /** % rocznych dochodów */ dlug: number; /** Tydzień, do którego trwa program naprawczy. */ naprawczy: number; /** Budżet ustaliła izba obrachunkowa, bo rada go nie uchwaliła. */ izba: boolean; glosowalo: number; /** Udziały w ostatnich wyborach do rady. */ udzialy: Record<string, number>; odTygodnia: number;
}
export interface TerminSamorzadu { typ: 'odwolanie' | 'referendum' | 'szef' | 'druga-tura' | 'rada'; id: string; data: string; kto?: string; sposob?: 'rada' | 'podpisy'; kandydaci?: { partia: string; szef: SzefJednostki; glosy: number }[]; /** Druga tura po wyborach w całym kraju. */ powszechne?: boolean }
export interface WynikiSamorzadu { data: string; frekwencja: number; partie: Record<string, { procent: number; region: number; powiat: number; miasto: number; szefowie: number }>; przed: Record<string, { region: number; powiat: number; miasto: number; szefowie: number }> }
export interface Samorzad {
  koniec: string; data: string | null; jednostki: Record<string, JednostkaGry>; namiestnicy: Record<string, { nazwa: string; plec: 'k' | 'm'; partia: string; osoba?: string }>; szefRzadu: string;
  /** Jednostki, którymi gracz kieruje osobiście. */ opieka: string[]; kandydaci: Record<string, string>; /** Partie, z którymi ludzie gracza nie wchodzą w lokalne koalicje. */ bezKoalicji: string[];
  kampania: number; terminy: TerminSamorzadu[]; wyniki: WynikiSamorzadu | null; /** Dochody wobec dnia startu. */ indeks: number; historia: Record<string, { data: string; tekst: string }[]>;
  /** Popularni szefowie miast, którzy kandydują do parlamentu albo na głowę państwa. */ naListy: string[]; doGlowy: string | null;
  /** Rozstrzygnięte dogrywki z trwającej drugiej tury i wskazanie gracza dla jego wyborców. */ dogrywki: { id: string; glosy: Record<string, number>; kto: string }[]; wskazanie?: string;
}
/** Projekt aktu unijnego w drodze przez Parlament i Radę. `sprawozdawca: '-'` = dostał je ktoś z innego kraju. */
export interface AktUnii {
  nr: number; wzor: string; etap: 'parlament' | 'rada' | 'przyjety' | 'odrzucony'; /** Tydzień głosowania, a po nim tydzień rozstrzygnięcia. */ termin: number; data: string;
  /** Zmiana treści przez sprawozdawcę i siła, jaka została po ustępstwach. */ przesuniecie: number; skala: number; sprawozdawca: string | null;
  /** Państwa, z którymi uzgodniliśmy głos. */ umowy: Record<string, Glos>; /** Instrukcja szefa rządu i instrukcja dla posłów gracza. */ stanowisko: Glos | null; poslowie: Glos | null;
  pe: WynikPE | null; rada: WynikRady | null;
}
export interface WynikPE { data: string; grupy: Record<string, Record<Glos, number>>; nasi: Record<string, Glos>; za: number; przeciw: number; wstrzymalo: number; przyjete: boolean }
export interface WynikRady { data: string; glosy: Record<string, Glos>; przyjete: boolean; za: number; /** % ludności państw „za”. */ ludnosc: number; powod: string }
/** Dyrektywa, którą trzeba wdrożyć ustawą. `krok`: 0 w terminie, 1 wezwanie, 2 opinia, 3 skarga, 4 kary. */
interface Wdrozenie { nr: number; akt: string; program: string; termin: number; od: number; krok: number; /** mln zł */ kary: number }
interface PanstwoUE { nazwa: string; ludnosc: number; grupa: string; pozycje: number[]; wybory: string; poslowie: Record<string, number>; /** Stosunki z naszym krajem, od -100 do 100. */ relacje: number }
export interface Unia {
  numer: number; akty: AktUnii[]; wdrozenia: Wdrozenie[]; panstwa: Record<string, PanstwoUE>;
  /** Nasi posłowie w Parlamencie: partia -> grupa -> liczba. */ nasi: Record<string, Record<string, number>>; wplyw: Record<string, number>; stanowiska: { id: string; partia: string }[]; zmianyGrup: Record<string, number>;
  wlasna: { nazwa: string; partia: string } | null; /** „państwo/grupa” */ zaproszone: string[];
  /** Znani politycy, którzy wyjechali. */ osoby: Record<string, 'posel' | 'komisarz'>;
  obietnice: { kraj: string; nr: number; glos: Glos }[]; rozmowy: number; glosowania: { nr: number; gdzie: 'parlament' | 'rada'; tydzien: number }[];
  /** `nowy`: poziom z następnego wieloletniego budżetu. */
  fundusze: { poziom: number; nowy: number | null; uzgodnione: boolean; zamrozone: number; podzial: 'rowno' | 'slabsze' | 'swoje' }; karyRazem: number;
  prawoBaza: number; /** Tydzień głosowania nad zamrożeniem. */ warunkowosc: number | null; deficyt: { trwa: boolean; ostatni: number };
  koniec: string; /** Data najbliższego podziału stanowisk. */ podzial: string | null; dataWyborow: string | null; listy: string[]; kampania: number;
  wynik: { data: string; frekwencja: number; partie: Record<string, { procent: number; mandaty: number; przed: number; lista: string | null; sondaz: number }>; okregi: Record<string, Record<string, number>> } | null;
  szczyt: { id: string; data: string; cel: string | null; runda: number; wynik: number; napiecie: number; sytuacja: string; przebieg: string[] } | null;
  szczyty: { id: string; data: string; cel: string; wynik: number; weto: boolean; kto: string }[];
  komisarz: { nazwa: string; partia: string; teka: string; do: string; osoba?: string }; nominacja: boolean; odrzuceni: string[];
}
export type RodzajWyborow = Arena | 'glowa';
export type RodzajKampanii = 'samorzad' | 'unia' | 'glowa';
export interface PlanKampanii { temat: string | null; regiony: string[]; /** Rozpęd z wydarzeń kampanii, w logarytmie szans. */ impet: number; wyjazdy: Record<string, number> }
export interface Kampania { data: string; od: number; partie: Record<string, PlanKampanii>; sondaze: { data: string; procent: Record<string, number> }[]; /** Karty, które już były. */ zdarzenia: string[]; nastepne: number; dziennik: { data: string; tekst: string }[] }
export interface ListaWyniku { id: string; nazwa: string; skrot: string; czlonkowie: string[]; forma: 'komitet' | 'lista' | 'koalicja'; kolor: string; procent: number; mandaty: number | null; /** Partia -> mandaty z tej listy. */ podzial: Record<string, number>; /** Kandydat na urząd jednoosobowy. */ osoba?: { nazwa: string; plec: 'k' | 'm'; wiek: number } }
/** Pełny wynik wyborów każdego rodzaju. Głosy są w kolejności list. */
export interface WynikArchiwalny {
  id: string; rodzaj: RodzajWyborow; tura: 1 | 2 | null; tytul: string; data: string; frekwencja: number; listy: ListaWyniku[]; zwyciezca: string | null; opis: string;
  jednostki?: number[][]; regiony: Record<string, number[]>; exit: number[]; kolejnosc: number[]; /** Inne urzędy i mandaty z tego samego dnia: nazwa -> lista -> liczba. */ dodatkowe: { nazwa: string; ile: Record<string, number> }[];
}
/** Trwałe przepływy wyborców. Udziały liczone wśród wszystkich wyborców, `stale` w logarytmie szans. */
export interface Przeplywy {
  /** Głośne wpadki, do których ktoś może wrócić. */ afery?: { partia: string; tydzien: number; data: string; sila: number; odslona: number }[];
  /** Żelazny elektorat: udział wyborców, którzy zostają przy partii mimo wszystko. */ rdzen?: Record<string, number>;
  /** 0-100, utracone zaufanie. */ zuzycie: Record<string, number>; /** Suma złych ocen z bieżącego tygodnia. */ wpadki: Record<string, number>; stale: Record<string, number>;
  /** Niezdecydowani według partii, z której odeszli. */ wahajacy: Record<string, number>; /** Niezdecydowani bez dawnej partii. */ tlo: number;
  /** „skąd>dokąd”, wygasająca suma. */ strumienie: Record<string, number>; liderzy: Record<string, string>;
  /** Trwała część zużycia: mija latami. */ uraz?: Record<string, number>; /** Tygodnie u władzy bez dłuższej przerwy. */ wladza?: Record<string, number>; /** Z czego bierze się zużycie, wygasająca suma. */ powody?: Record<string, Partial<Record<string, number>>>;
  odplywy: Record<string, { od: number; zPoparcia: number; polowa?: boolean }>; /** Najwyższy próg, który nowa partia już przekroczyła. */ szczyty: Record<string, number>; /** Kto ostatnio prowadził w sondażach. */ pierwsza?: string;
}
/** Passa partii. `impet` od -100 do 100 szybko gaśnie; `baza` to elektorat, który został po dawnych passach (logarytm szans). */
export interface RozpedPartii { impet: number; baza: number; zrodla: { opis: string; ile: number; tydzien: number }[]; /** Jak dużo z passy zostaje na stałe; brak = zwykle. */ trwalosc?: number }
/** Wybicie albo zapaść partii, moda na ideę. Do `szczyt` siła działa, potem opada do `koniec`. */
export interface Boom { klucz: string; rodzaj: 'partia' | 'idea'; partia?: string; os?: string; znak: 1 | -1; od: number; szczyt: number; koniec: number; sila: number; zPoparcia: number; naj?: number; tytul: string; wybor?: string }
export interface ZmianaSladu { co: string; ile: number; jedn: string; /** 0: ani dobrze, ani źle. */ dobrze: -1 | 0 | 1 }
/** Co się zmieniło po decyzji gracza; `sondaz`: średnia sondaży w tamtej chwili. */
export interface SladDecyzji { tydzien: number; data: string; co: string; opis: string; zmiany: ZmianaSladu[]; sondaz: number }
/** Wiadomość z prawdziwego zdarzenia w grze i to, jak pokazały ją redakcje. */
interface Wiadomosc { tekst: string; rodzaj: RodzajWpisu; partia?: string; ujecia: { medium: string; ton: -1 | 0 | 1; pasek: string; komentarz: string }[] }
/** Nieprzewidziane zdarzenie w toku. `partia: null`: dotyczy całego kraju. */
export interface Wstrzas { klucz: string; id: string; partia: string | null; miejsce?: string; od: number; do: number; data: string; /** Co zrobił ten, kogo to dotyczy. */ reakcja?: string }
/** Duża inwestycja samorządowa. `kto`: partia, która ją zaczęła. */
export interface Projekt { nr: number; wzor: string; miejsce: string; kto: string; od: number; data: string; postep: number; /** Ile tygodni opóźnienia już doszło. */ opoznienie: number; unia: boolean; stan: 'trwa' | 'gotowy' | 'przerwany'; koniec?: string; ryzyko: number; /** Partie bez władzy w tym miejscu, które publicznie poparły budowę albo ją krytykują. */ glosy?: Record<string, 'za' | 'przeciw'> }
export type ZadanieUE = 'pieniadze' | 'wizerunek' | 'kontrola' | 'sojusze';
export interface DelegacjaGry { zadanie: ZadanieUE; /** Zebrane na dotację, 0-100. */ dotacja: number; raport: { data: string; tekst: string }[]; dotacje: number }
export type LiniaRzecznika = 'otwarta' | 'bojowa' | 'ostrozna';
export interface WpisRzecznika { tydzien: number; data: string; co: 'briefing' | 'wylacznosc' | 'sprostowanie'; medium?: string; udane: boolean; opis: string }
export type BlokCzasu = 'teren' | 'media' | 'izba' | 'partia' | 'gminy' | 'europa' | 'zbiorki' | 'odpoczynek';
export type Grafik = Record<BlokCzasu, number>;
export interface CelKwartalu { id: 'sondaze' | 'czlonkowie' | 'struktury' | 'kasa' | 'znajomosc' | 'jednosc'; od: number; do: number; start: number; cel: number }
export interface StanGry {
  /** Od wersji 2.0, tak samo opcjonalne. */
  ludzie?: LudzieGry; fabuly?: FabulyGry; epoki?: EpokiGry; slowa?: Slowo[]; reformy?: OcenaReformy[]; kanal?: KanalGry; strategia?: StrategiaGry; wspolneKolo?: WspolneKolo | null;
  /** Podpisy złożone przez gracza: dokument -> rysunek, data i osoba. */ podpisy?: Record<string, { kreski: string; data: string; kto: string }>;
  roczniki?: Rocznik[]; osiagniecia?: OsiagniecieGry[]; scenariusz?: string; /** Krok samouczka albo null, gdy gracz go zamknął. */ samouczek?: number | null; /** Ile spraw trafia do lidera. */ tempo?: 'wazne' | 'zwykle' | 'wszystko'; /** Dawna nazwa trybu „wazne” w zapisach sprzed wersji 2.2. */ szybko?: boolean;
  /** Drobne sprawy, które sztab rozstrzygnął sam. */ zalatwione?: { tydzien: number; data: string; tytul: string; wybor: string; opis: string; zmiany: ZmianaSladu[] }[];
  /** Wieści z kraju do przeglądu prasy. */ prasa?: { tydzien: number; data: string; dzial: string; tytul: string; tekst: string }[];
  /** Od wersji 2.1: zaprzysiężenia głowy państwa i rządów. */ uroczystosci?: Uroczystosc[];
  /** Od wersji 1.5. Starsze zapisy nie mają tych pól: moduły zakładają je przy pierwszym tygodniu. */
  wstrzasy?: { aktywne: Wstrzas[]; minione: (Wstrzas & { koniec: string })[] };
  projekty?: { numer: number; lista: Projekt[] };
  delegacje?: Record<string, DelegacjaGry>;
  rzecznicy?: { linia: LiniaRzecznika; raport: WpisRzecznika[] };
  /** Grafik lidera gracza i forma liderów wszystkich partii. */
  grafik?: Grafik; forma?: Record<string, number>;
  cele?: Record<string, CelKwartalu>; celeMinione?: { id: CelKwartalu['id']; data: string; udany: boolean }[];
  przeplywy: Przeplywy;
  /** redakcja -> partia -> stosunek od -100 do 100. */ relacjeMediow: Record<string, Record<string, number>>; wiadomosci: Wiadomosc[];
  rozped: Record<string, RozpedPartii>; boomy: Boom[]; boomyMinione: Boom[]; slady: SladDecyzji[];
  /** Kongresy i prawybory w partiach. */
  wyscigi: Record<string, Wyscig>; referenda: { trwa: Referendum | null; archiwum: ReferendumMinione[]; ostatnie: number }; spolki: SpolkiGry; organizacje: Record<string, OrganizacjaGry>;
  kryzys: Kryzys | null; kryzysy: KryzysMiniony[]; dyplomacja: Dyplomacja; bilans: { obietnice: Obietnica[]; kadencje: BilansKadencji[] }; /** Dawni prezydenci i premierzy bez mandatu. */ seniorzy: Osoba[];
  /** Co robią same klub, komisja i ministrowie, gdy szef partii się nie wtrąca. */ automat: Record<Automat, boolean>;
  kampanie: Partial<Record<RodzajKampanii, Kampania>>; wyniki: WynikArchiwalny[]; /** Wieczory wyborcze, których gracz jeszcze nie obejrzał. */ wieczory: string[];
  unia: Unia;
  samorzad: Samorzad;
  trybunal: TrybunalGry; sady: SadyGry;
  wersja: number; ziarno: string; data: string; tydzien: number;
  /** Dzień tygodnia tury dziennej, 0-6; poza kampanią zawsze 0. */
  dzien: number;
  gracz: string;
  partie: Partia[];
  nastroje: Nastroje; branza: Record<string, number>;
  spoleczenstwo: Spoleczenstwo; ludnosc: Ludnosc;
  rzad: Rzad; parlament: Parlament; glowa: GlowaPanstwa;
  /** Wszyscy politycy poza liderami partii (ci są w partiach). */
  osoby: Osoba[]; sprawy: Sprawa[]; zmianyRegul: ZmianaReguly[];
  /** Stałe zlecenie dla sztabu. `budzet: null` = sztab sam ustala wydatki; `lider`: także czas lidera planuje sztab. */
  plan: { id: string; budzet: number | null; lider: boolean };
  raporty: Raport[];
  archiwum: { kadencja: number; data: string; frekwencja: number; partie: Record<string, { procent: number; mandaty: number; drugaIzba: number }>; premier: string; przed: WynikWyborow['przed'] }[];
  sondaze: Sondaz[]; wewnetrzne: Sondaz[];
  aktywne: WydarzenieAktywne[]; kolejka: { id: string; partia: string; tydzien: number; szansa: number }[]; ostatnieWydarzenia: Record<string, number>;
  opoznione: { skutek: import('./tresc.ts').Skutek; tydzien: number; partia: string }[];
  /** Ile dobrego i złego napisano o partii w tym tygodniu. */
  rozglos: Record<string, number>;
  debaty: Debata[];
  media: { temat: string; naglowki: Naglowek[] };
  mowy: Mowa[];
  kronika: Wpis[];
  porozumienia: Record<Arena, Porozumienie[]>; oferty: Oferta[]; /** Trwające rozmowy gracza o wspólnych listach. */ rozmowy: RozmowyListy[];
  wybory: Wybory;
  historia: { tydzien: number; data: string; sondaze: Record<string, number>; problemy: Record<string, number>; antysystem: number; ocenaRzadu: number }[];
  /** Szacowany wpływ przyczyn na zmianę poparcia gracza w ostatnim tygodniu, punkty procentowe. */
  wyjasnienie: { przyczyna: PrzyczynaPelna; punkty: number }[];
}

/** Stałe dane i pamięć podręczna. Nie jest częścią zapisu gry. */
export class Swiat {
  readonly t: Tresc;
  readonly wieki: readonly string[];
  readonly uczniowie: number;
  readonly jednostkiWoj: ReadonlyMap<string, readonly number[]>;
  private readonly okregiStart: ReadonlyMap<string, number>;
  /** Udział grupy w komórce [grupa][komórka] i cecha terenu [grupa][jednostka]. */
  readonly udzialGrupy: ReadonlyMap<string, readonly number[]>;
  readonly terenGrupy: ReadonlyMap<string, readonly number[] | null>;
  private pole_: ((los: Los) => Float64Array) | undefined;
  private modele: { klucz: string; wiek: unknown; m: Model } | undefined;

  readonly samorzady: ReadonlyMap<string, Tresc['samorzad']['jednostki'][number]>;
  readonly nrJednostki: ReadonlyMap<string, number>;

  constructor(t: Tresc) {
    this.t = t;
    this.samorzady = new Map(t.samorzad.jednostki.map((j) => [j.id, j]));
    this.nrJednostki = new Map(t.model.jednostki.map((j, d) => [j.id, d]));
    this.wieki = [...new Set(t.model.komorki.map((k) => k.split('|')[0]!))];
    this.uczniowie = t.model.komorki.length / this.wieki.length;
    this.jednostkiWoj = new Map(t.swiat.wojewodztwa.map((w) => [w.id, t.model.jednostki.flatMap((j, d) => (j.woj === w.id ? [d] : []))]));
    this.okregiStart = new Map(Object.entries(t.kraj.okregi).map(([id, o]) => [id, o.mandaty]));
    this.udzialGrupy = new Map(t.grupy.map((g) => [g.id, t.model.komorki.map((_, c) => Math.min(1, g.wiek[Math.floor(c / this.uczniowie)]! * g.wyksztalcenie[c % this.uczniowie]!))]));
    this.terenGrupy = new Map(t.grupy.map((g) => [g.id, g.cecha ? t.swiat.cechy[g.cecha]! : g.wojewodztwa ? t.model.jednostki.map((j) => g.wojewodztwa![j.woj] ?? g.wojewodztwa!['inne'] ?? 1) : null]));
  }
  get pole(): (los: Los) => Float64Array { return (this.pole_ ??= polePrzestrzenne(zbudujModel(this.t.model, this.t.parametryModelu))); }
  private zbiory: { klucz: string; x: { wybory: ZbiorRegul; ustroj: ZbiorRegul } } | undefined;
  /** Reguły z treści razem ze zmianami uchwalonymi w tej grze. */
  reguly(s: Pick<StanGry, 'zmianyRegul'>): { wybory: ZbiorRegul; ustroj: ZbiorRegul } {
    if (!s.zmianyRegul.length) return (this.bazowe ??= { wybory: this.t.reguly, ustroj: this.t.regulyUstroju });
    const klucz = JSON.stringify(s.zmianyRegul);
    if (this.zbiory?.klucz !== klucz) {
      const x = { wybory: this.t.reguly, ustroj: this.t.regulyUstroju };
      for (const z of s.zmianyRegul) x[z.zbior] = zmienRegule(x[z.zbior], z.regula, z.od, z.wartosc, z.podstawa);
      this.zbiory = { klucz, x };
    }
    return this.zbiory.x;
  }
  /** Programy, które można teraz uchwalić: ustawy wdrażające dyrektywy tylko wtedy, gdy jest co wdrażać. */
  programy(s: Pick<StanGry, 'unia'>): Tresc['programy'] { return this.t.programy.filter((p) => !p.ue || s.unia.wdrozenia.some((x) => x.program === p.id)); }
  private bazowe: { wybory: ZbiorRegul; ustroj: ZbiorRegul } | undefined;
  ustroj<T>(s: Pick<StanGry, 'zmianyRegul' | 'data'>, id: string): T { return regula(this.reguly(s).ustroj, id, s.data).wartosc as T; }
  ordynacjaList(s: Pick<StanGry, 'zmianyRegul' | 'data'>): OrdynacjaTypu<'listy-w-okregach'> { return ordynacjaTypu(this.reguly(s).wybory, this.t.kraj.listy, s.data, 'listy-w-okregach'); }
  ordynacjaDrugiej(s: Pick<StanGry, 'zmianyRegul' | 'data'>): OrdynacjaTypu<'okregi-jednomandatowe'> { return ordynacjaTypu(this.reguly(s).wybory, this.t.kraj.jednomandatowe, s.data, 'okregi-jednomandatowe'); }
  /** Okręg jednomandatowy po zmianie liczby mandatów: sąsiednie numery łączą się w większe. */
  okregJednomandatowy(s: Pick<StanGry, 'zmianyRegul' | 'data'>, okreg: string): string {
    const x = this.ordynacjaDrugiej(s).sklad;
    const razem = (this.ileJednomandatowych ??= new Set([...Object.entries(this.t.swiat.okregJednomandatowy).flatMap(([j, o]) => (this.t.swiat.podzieloneJednostki[j] ? [] : [o])), ...Object.values(this.t.swiat.podzieloneJednostki).flatMap((y) => Object.keys(y))]).size);
    return x.typ !== 'stala' || x.liczba >= razem ? okreg : String(Math.floor(((Number(okreg) - 1) * x.liczba) / razem) + 1);
  }
  private ileJednomandatowych: number | undefined;
  private okregiNowe = new Map<number, ReadonlyMap<string, number>>();
  /** Mandaty w okręgach. Gdy ustrój zmienia liczbę mandatów, dzielą się proporcjonalnie do obecnych. */
  okregi(s: Pick<StanGry, 'zmianyRegul' | 'data'>): ReadonlyMap<string, number> {
    const x = this.ordynacjaList(s).sklad;
    const razem = [...this.okregiStart.values()].reduce((a, b) => a + b, 0);
    if (x.typ !== 'stala' || x.liczba === razem) return this.okregiStart;
    let o = this.okregiNowe.get(x.liczba);
    if (!o) this.okregiNowe.set(x.liczba, (o = hareNiemeyer([...this.okregiStart].map(([id, m]) => ({ id, glosy: m })), x.liczba, { los: strumien('okregi', `${x.liczba}`), protokol: [] })));
    return o;
  }
  private sklonnosci_ = new Map<string, Record<string, number>>();
  /** Ile razy częściej niż przeciętny wyborca głosuje na partię członek grupy, na początku gry. Nowa partia nie ma jeszcze stałych wyborców. */
  sklonnosci(id: string): Record<string, number> {
    let x = this.sklonnosci_.get(id);
    if (x) return x;
    const { model: m, grupy } = this.t;
    const p = m.partie.indexOf(id);
    if (p < 0) return {};
    const baza = (this.baza_ ??= zbudujModel(m, this.t.parametryModelu));
    x = {};
    for (const g of grupy) {
      const [u, t] = [this.udzialGrupy.get(g.id)!, this.terenGrupy.get(g.id)];
      let [moi, grupa, glosy, wszyscy] = [0, 0, 0, 0];
      for (let d = 0; d < baza.D; d++) for (let c = 0; c < baza.C; c++) {
        const n = m.uprawnieni[d]! * m.sklad[d]![c]!;
        const wGrupie = n * u[c]! * (t?.[d] ?? 1);
        const udzial = baza.p0[(d * baza.C + c) * m.partie.length + p]!;
        moi += wGrupie * udzial; grupa += wGrupie; glosy += n * udzial; wszyscy += n;
      }
      x[g.id] = moi / grupa / (glosy / wszyscy);
    }
    this.sklonnosci_.set(id, x);
    return x;
  }
  private baza_: Model | undefined;
  private programy_: ReadonlyMap<string, Tresc['programy'][number]> | undefined;
  /** Program po identyfikatorze: ustawy oceniane są tysiące razy na tydzień. */
  program(id: string): Tresc['programy'][number] {
    const p = (this.programy_ ??= new Map(this.t.programy.map((x) => [x.id, x]))).get(id);
    if (!p) throw new Error(`Nieznane: program ${id}`);
    return p;
  }
  linia(id: string): Linia { return znajdz(this.t.linie, id, 'linia'); }

  /** Model z aktualną ludnością i partiami. Budowany ponownie tylko wtedy, gdy coś się w nich zmieni. */
  model(s: Pick<StanGry, 'partie' | 'ludnosc' | 'nastroje'>): Model {
    const nowe = s.partie.filter((p) => p.nowa);
    const klucz = nowe.map((p) => `${p.id}:${p.linia}`).join();
    if (this.modele?.klucz !== klucz || this.modele.wiek !== s.ludnosc.uprawnieni) {
      const m = zbudujModel(this.t.model, this.t.parametryModelu, nowe.map((p) => ({ id: p.id, pozycje: this.linia(p.linia).pozycje, rozpoznawalnosc: this.t.parametry.rozpoznawalnoscMin })));
      this.modele = { klucz, wiek: s.ludnosc.uprawnieni, m: { ...m, dane: { ...m.dane, uprawnieni: s.ludnosc.uprawnieni, sklad: s.ludnosc.sklad } } };
    }
    return this.modele.m;
  }
}

export function znajdz<T extends { id: string }>(lista: readonly T[], id: string, co: string): T {
  const x = lista.find((y) => y.id === id);
  if (!x) throw new Error(`Nieznane: ${co} ${id}`);
  return x;
}
export const partia = (s: StanGry, id: string): Partia => znajdz(s.partie, id, 'partia');
export const nazwaOsoby = (p: Pick<Polityk, 'imie' | 'nazwisko'>): string => `${p.imie} ${p.nazwisko}`;
/** Liczba do tekstu dla gracza, z przecinkiem dziesiętnym. */
export const mld = (x: number): string => String(Math.round(x * 10) / 10).replace('.', ',');
export const ogranicz = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));
export const wielkoscStruktur = (p: Partia): number => { const v = Object.values(p.struktury); return v.reduce((a, b) => a + b, 0) / (v.length || 1); };
/** Partie, które może prowadzić człowiek albo komputer: bez zbiorczej kategorii i bez wycofanych. */
export const grajace = (w: Swiat, s: StanGry): Partia[] => s.partie.filter((p) => p.id !== w.t.kraj.zbiorcza && p.wycofana === undefined);
export function zapisz(s: StanGry, rodzaj: RodzajWpisu, tekst: string, partiaId?: string, wazne = false): void {
  s.kronika.push({ tydzien: s.tydzien, data: s.data, rodzaj, tekst: zDatami(tekst), ...(partiaId ? { partia: partiaId } : {}), ...(wazne ? { wazne } : {}) });
}
/** Połowa zaniku w tygodniach -> mnożnik na tydzień. */
export const naTydzien = (polowa: number): number => 0.5 ** (1 / polowa);
export const szansaTygodniowa = (roczna: number): number => 1 - (1 - Math.min(0.999, roczna)) ** (1 / 52);
