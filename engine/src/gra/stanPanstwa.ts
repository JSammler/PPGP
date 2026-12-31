/** Stan modułów: poprawki, referenda, wyścigi w partii, komisja śledcza, spółki, organizacje, kryzysy, dyplomacja i bilans kadencji. */
export interface PoprawkaDruku { nr: number; wzor: string; kto: string; stan: 'zgloszona' | 'przyjeta' | 'odrzucona'; /** Kluby, z którymi już rozmawiano. */ rozmowy: string[]; /** Kluby, które obiecały głosy za poprawką. */ zgody: string[]; wynik?: { za: number; przeciw: number } }

export type ZdanieReferendum = 'tak' | 'nie' | 'bojkot' | 'milczy';
export interface Referendum {
  pytanie: string; kto: string; droga: 'izba' | 'glowa' | 'obywatele'; etap: 'podpisy' | 'wniosek' | 'kampania'; od: number; termin: number; data?: string; podpisy: number;
  stanowiska: Record<string, ZdanieReferendum>; /** Siła kampanii partii. */ sila: Record<string, number>; /** Poziom wydatków gracza, 0-3. */ poziom: number;
  sondaze: { tydzien: number; tak: number; frekwencja: number }[]; /** Wybory, z którymi referendum odbywa się tego samego dnia. */ razem?: string;
}
export interface ReferendumMinione { pytanie: string; data: string; kto: string; tak: number; frekwencja: number; wiazace: boolean; stanowiska: Record<string, ZdanieReferendum>; sondaz: number | null; ustawa?: 'wniesiona' | 'obowiazuje' }

export interface Wyscig {
  rodzaj: 'lider' | 'glowa'; powod: string; od: number; termin: number;
  kandydaci: { id: string; poparcie: number; frakcja: string | null }[]; /** Kogo popiera kierownictwo prowadzone przez gracza. */ wskazany: string | null; debata: boolean;
  historia: { tydzien: number; poparcie: Record<string, number> }[];
}

export type RodzajOdpowiedzi = 'szczera' | 'wymijajaca' | 'odmowa' | 'atak';
export interface Przesluchanie {
  nr: number; data: string; tydzien: number; rola: string; nazwa: string; osoba: string | null; partia: string | null; odpornosc: number; wie: number; obrona: string | null;
  rozmowa: { kto: string; partia: string; rodzaj: string; pytanie: string; odp: RodzajOdpowiedzi; odpowiedz: string; dowody: number }[]; koniec: boolean;
}
export interface Sledcza {
  problem: string; cel: string; kto: string; od: number; do: number; przewodniczy: string; sklad: string[]; /** 0-100, ile komisja ustaliła. */ dowody: number;
  /** Jak poważna jest sprawa, 0-1. Interfejs tego nie pokazuje. */ wina: number; przesluchania: Przesluchanie[];
}

export type RodzajZarzadu = 'swoi' | 'fachowcy' | 'konkurs';
export interface SpolkaGry { typ: RodzajZarzadu; partia: string; prezes: string; od: number; wynik: number; ryzyko: number; /** Trwa konkurs: tydzień rozstrzygnięcia. */ konkurs: number | null }
export interface SpolkiGry { polityka: RodzajZarzadu; /** Tydzień, w którym gracz wybrał zasadę: starsze zarządy innego typu odchodzą stopniowo. */ zasadaOd?: number; lista: Record<string, SpolkaGry>; afery: { data: string; spolka: string; tytul: string; partia: string }[] }

export interface OrganizacjaGry { /** Stosunek do partii, od -100 do 100. */ wobec: Record<string, number>; napiecie: number; zadanie: { program: string; termin: number } | null; protest: number | null; spotkanie: number; poparcie: string | null }

export interface Kryzys { id: string; od: number; data: string; etap: number; termin: number; opanowanie: number; regiony: string[]; historia: { etap: string; opcja: string; kto: 'rzad' | 'sztab' | 'gracz'; tekst: string }[]; opozycja: string | null; decyzja: boolean }
export interface KryzysMiniony { id: string; data: string; koniec: string; opanowanie: number; szef: string; historia: Kryzys['historia'] }

export interface Ambasador { nazwa: string; plec: 'k' | 'm'; rodzaj: 'zawodowy' | 'polityczny'; partia: string | null; od: string; klasa: number; osoba?: string }
interface WniosekAmbasadorski { nr: number; placowka: string; kandydat: Ambasador; etap: 'premier' | 'glowa'; termin: number }
export interface Wizyta { nr: number; panstwo: string; kierunek: 'tam' | 'tu'; kto: 'szef' | 'glowa' | 'minister' | 'lider'; temat: string; termin: number; stan: 'plan' | 'odbyta' | 'odwolana'; wynik?: string; data?: string; ocena?: number; /** Program ułożony z ambasadą. Bez wyboru wizyta jest zwyczajna. */ program?: ProgramWizyty }
/** Długie rozmowy są pewniejsze, kamery ryzykowne, a rodacy życzliwi, choć gospodarze mają wtedy mniej czasu. */
export type ProgramWizyty = 'rozmowy' | 'kamery' | 'rodacy'
export interface AktPanstwa { nr: number; wzor: string; od: 'rzad' | 'glowa'; data: string; termin: number; stan: 'czeka' | 'zgoda' | 'odmowa'; odpowiedz?: string; ambasadorowie?: number[] }
export interface Dyplomacja {
  relacje: Record<string, number>; ambasadorowie: Record<string, Ambasador | null>; nabor: 'zawodowi' | 'mieszani' | 'partyjni'; wnioski: WniosekAmbasadorski[]; wizyty: Wizyta[]; akty: AktPanstwa[]; numer: number; ostatnio: Record<string, number>;
}

export interface Obietnica { program: string; od: string; stan: 'otwarta' | 'spelniona' | 'przepadla'; data?: string; rzadzilismy: boolean }
export interface BilansKadencji {
  kadencja: number; od: string; do: string; punkty: { tydzien: number; data: string; sondaz: number; ocenaRzadu: number }[]; problemy: { id: string; przed: number; po: number }[]; obietnice: Obietnica[];
  ustawy: { nasze: number; wszystkie: number; upadly: number }; glosowania: number; lider: string; rzadzilismy: number; tygodni: number; wynik: { przed: number; po: number } | null; wydarzenia: string[]; ocena: number;
}
export type Automat = 'poprawki' | 'spolki' | 'dyplomacja';
