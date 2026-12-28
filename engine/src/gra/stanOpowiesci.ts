/** Kształt stanu dla opowieści: więzi między ludźmi, wątki, epoki, słowa, roczniki. Wszystkie pola są nowe w 2.0 i opcjonalne w zapisie. */

/** Stosunek dwojga ludzi od -100 (uraz) do 100 (przyjaźń). Przechodzi przez zmiany partii. */
export interface Wiez { a: string; b: string; ile: number; powod: string; od: number }
export interface Wspomnienie { tydzien: number; data: string; tekst: string; ton: -1 | 0 | 1 }
/** Plan rywala na najbliższe miesiące. Gracz widzi ślady, a po rozpracowaniu całość. */
export interface PlanRywala { id: string; cel: string | null; od: number; do: number; postep: number; odkryty: boolean; skontrowany?: boolean }
export interface NastepcaGry { id: string; od: number; zadanie: string; przygotowanie: number }
export interface LudzieGry {
  wiezi: Wiez[]; pamiec: Record<string, Wspomnienie[]>;
  /** Rozpoznawalność nazwiska, 0-100. */
  slawa: Record<string, number>;
  plany: Record<string, PlanRywala>; planyMinione: { partia: string; plan: string; udany: boolean; data: string }[]; nastepca: NastepcaGry | null;
}
/** Kto gra rolę w wątku. `id`: osoba z gry; bez niego: postać spoza polityki. */
export interface RolaWatku { id?: string; nazwa: string; plec: 'k' | 'm'; wiek: number; partia?: string }
export interface Watek {
  nr: number; wzor: string; od: number; obsada: Record<string, RolaWatku>; flagi: string[];
  /** Scena, która czeka na decyzję albo dopiero nadejdzie. */
  scena: string; kiedy: number; czeka: boolean;
  przebieg: { data: string; scena: string; tytul: string; wybor: string }[];
}
export interface WatekMiniony { nr: number; wzor: string; nazwa: string; od: string; do: string; zakonczenie: string; tekst: string; ton: -1 | 0 | 1; obsada: Record<string, RolaWatku>; przebieg: Watek['przebieg'] }
export interface FabulyGry { numer: number; aktywne: Watek[]; minione: WatekMiniony[]; powroty: { wzor: string; tydzien: number; szansa: number; obsada: Record<string, RolaWatku> }[] }
export interface EpokaTrwajaca { id: string; od: number; data: string; etap: number; doEtapu: number; wybory: string[] }
export interface EpokiGry { trwa: EpokaTrwajaca | null; minione: { id: string; nazwa: string; od: string; do: string; tekst: string }[]; ostatnia: number }
/** Zdanie, które padło publicznie i do którego można wrócić. */
export interface Slowo { nr: number; tydzien: number; data: string; gdzie: string; tekst: string; rodzaj: 'program' | 'koalicja' | 'budzet' | 'obietnica'; /** Program, partia albo temat, którego dotyczy. */ czego: string; /** 1: za, -1: przeciw. */ znak: 1 | -1; wypomniane?: string }
/** Co wyszło z ustawy po latach. */
export interface OcenaReformy { program: string; nazwa: string; kto: string; od: string; data: string; problem: string; przed: number; po: number; /** Ile miała poprawić według zapowiedzi. */ zapowiedz: number; /** Ile zmieniły się w tym czasie inne sprawy kraju, dla porównania. */ tlo: number; werdykt: 'sukces' | 'czesciowo' | 'porazka' }
export interface KanalGry { poziom: 0 | 1 | 2 | 3; ton: string; widzowie: number; wpadki: number; historia: number[] }
export interface StrategiaGry {
  /** Województwo, w którym partia skupia siły. */
  bastion: { woj: string; od: number; sila: number } | null;
  /** Partia, której wyborców partia chce przejąć. */
  celownik: { partia: string; od: number; zabrane: number } | null;
  szyldy: { data: string; tydzien: number; nazwa: string; skrot: string; kolor: string }[];
}
/** Wspólne koło kilku małych partii z przewodnictwem na zmianę. */
export interface WspolneKolo { czlonkowie: string[]; przewodniczy: string; od: number; zmiana: number }
export interface UstawaRoku { nr: number; nazwa: string; kto: string; tryb: string; data: string; /** Wynik najważniejszego głosowania. */ za: number; przeciw: number; powod?: string }
/** Zdjęcie kraju i partii w jednym dniu. Różnica dwóch zdjęć to treść raportu. */
export interface MigawkaRoku { data: string; tydzien: number; sondaze: Record<string, number>; problemy: Record<string, number>; makro: Record<string, number>; grupy: Record<string, number>; ocenaRzadu: number; antysystem: number; polaryzacja: number; kasa: number; kredyt: number; czlonkowie: number; struktury: Record<string, number>; znajomosc: number; lider: number; wiarygodnosc: number; miasta: number; mandaty: Record<string, number>; premier: string; rzad: string[]; liderPartii: string }
/** Liczniki jednego roku, z których powstają raporty. */
export interface Rocznik {
  rok: number; od: MigawkaRoku; do: MigawkaRoku; zamkniety: boolean; ostatnieGlosowanie: number; ostatniDruk: number;
  izba: {
    posiedzen: number; glosowan: number; przyjetych: number; uchwalone: UstawaRoku[]; odrzucone: UstawaRoku[]; weta: UstawaRoku[]; zlozone: Record<string, number>;
    /** partia -> głosy zgodne z klubem, wszystkie oddane, nieobecności. */ dyscyplina: Record<string, [number, number, number]>;
    najblizsze: { sprawa: string; data: string; za: number; przeciw: number; przyjete: boolean }[];
    /** osoba -> nazwisko, partia, ile razy inaczej niż klub. */ buntownicy: Record<string, [string, string, number]>;
    /** partia -> ile razy jej klub głosował tak jak klub gracza i na ile głosowań. */ wspolnie: Record<string, [number, number]>;
  };
  /** Pozycje finansowe partii w złotych: dodatnie to wpływy, ujemne to wydatki. */ kasa: Record<string, number>;
  wydarzenia: { data: string; tekst: string; rodzaj: string; partia?: string }[]; decyzje: { data: string; tekst: string }[]; decyzji: number;
}
export interface OsiagniecieGry { id: string; data: string }
