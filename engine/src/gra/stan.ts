/** Pełny stan gry: zwykłe dane, które można zapisać do pliku i odtworzyć co do bitu. */
import { polePrzestrzenne } from '../prognoza.ts';
import { zbudujModel, type Model } from '../elektorat.ts';
import type { Nastroje } from '../nastroje.ts';
import type { Los } from '../losowosc.ts';
import type { Sondaz } from '../sondaze.ts';
import type { PrzyczynaPelna } from '../nastroje.ts';
import type { Cecha } from './cechy.ts';
import type { Linia, Tresc } from './tresc.ts';

export const WERSJA_STANU = 1;
export { CECHY, type Cecha } from './cechy.ts';
export interface Polityk { imie: string; nazwisko: string; plec: 'k' | 'm'; wiek: number; cechy: Record<Cecha, number>; przeszlosc: string }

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
  obietnice: { program: string; tydzien: number }[];
  relacje: Record<string, number>;
  wycofana?: string;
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
  antysystem: number;
  polaryzacja: number;
  makro: Record<string, number>;
}
export interface Ludnosc { wiek: number[][]; uprawnieni: number[]; sklad: number[][]; zgony: number; dorosli: number }
export interface ProgramTrwajacy { id: string; od: number; kto: string }
export interface WydarzenieAktywne { klucz: string; id: string; partia: string; tydzien: number; termin: number }
export interface Naglowek { medium: string; tekst: string; ton: -1 | 0 | 1; partia?: string; problem?: string }
export type RodzajWpisu = 'wydarzenie' | 'decyzja' | 'partie' | 'spoleczenstwo' | 'rzad' | 'wybory';
export interface Wpis { tydzien: number; data: string; rodzaj: RodzajWpisu; tekst: string; partia?: string; wazne?: boolean }
export interface KomitetWyborczy { id: string; nazwa: string; rodzaj: 'komitet' | 'koalicja'; czlonkowie: string[]; kolor: string }
export interface Porozumienie { forma: 'koalicja' | 'lista'; czlonkowie: string[]; gospodarz: string; nazwa: string }
export interface Oferta { od: string; forma: 'koalicja' | 'lista'; termin: number }

export interface WynikWyborow {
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
export interface Wybory { data: string | null; komitety: KomitetWyborczy[]; niezarejestrowane: string[]; bloki: string[][]; /** Czy gracz zgadza się na wspólnych kandydatów w okręgach jednomandatowych. */ pakt: boolean; wynik: WynikWyborow | null }

export interface StanGry {
  wersja: number; ziarno: string; data: string; tydzien: number;
  /** Dzień tygodnia tury dziennej, 0-6; poza kampanią zawsze 0. */
  dzien: number;
  gracz: string; tytulStartu: 'istniejaca' | 'nowa';
  partie: Partia[];
  nastroje: Nastroje; branza: Record<string, number>;
  spoleczenstwo: Spoleczenstwo; ludnosc: Ludnosc;
  rzad: { udzial: Record<string, number>; programy: ProgramTrwajacy[]; odmowa: string | null };
  sondaze: Sondaz[]; wewnetrzne: Sondaz[];
  aktywne: WydarzenieAktywne[]; kolejka: { id: string; partia: string; tydzien: number; szansa: number }[]; ostatnieWydarzenia: Record<string, number>;
  opoznione: { skutek: import('./tresc.ts').Skutek; tydzien: number; partia: string }[];
  /** Ile dobrego i złego napisano o partii w tym tygodniu. */
  rozglos: Record<string, number>;
  debata: { tydzien: number; uczestnicy: Record<string, number> } | null;
  media: { temat: string; naglowki: Naglowek[] };
  kronika: Wpis[];
  porozumienia: Porozumienie[]; oferty: Oferta[];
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
  readonly okregi: ReadonlyMap<string, number>;
  /** Udział grupy w komórce [grupa][komórka] i cecha terenu [grupa][jednostka]. */
  readonly udzialGrupy: ReadonlyMap<string, readonly number[]>;
  readonly terenGrupy: ReadonlyMap<string, readonly number[] | null>;
  private pole_: ((los: Los) => Float64Array) | undefined;
  private modele: { klucz: string; wiek: unknown; m: Model } | undefined;

  constructor(t: Tresc) {
    this.t = t;
    this.wieki = [...new Set(t.model.komorki.map((k) => k.split('|')[0]!))];
    this.uczniowie = t.model.komorki.length / this.wieki.length;
    this.jednostkiWoj = new Map(t.swiat.wojewodztwa.map((w) => [w.id, t.model.jednostki.flatMap((j, d) => (j.woj === w.id ? [d] : []))]));
    this.okregi = new Map(Object.entries(t.kraj.okregi).map(([id, o]) => [id, o.mandaty]));
    this.udzialGrupy = new Map(t.grupy.map((g) => [g.id, t.model.komorki.map((_, c) => Math.min(1, g.wiek[Math.floor(c / this.uczniowie)]! * g.wyksztalcenie[c % this.uczniowie]!))]));
    this.terenGrupy = new Map(t.grupy.map((g) => [g.id, g.cecha ? t.swiat.cechy[g.cecha]! : g.wojewodztwa ? t.model.jednostki.map((j) => g.wojewodztwa![j.woj] ?? g.wojewodztwa!['inne'] ?? 1) : null]));
  }
  get pole(): (los: Los) => Float64Array { return (this.pole_ ??= polePrzestrzenne(zbudujModel(this.t.model, this.t.parametryModelu))); }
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
export const nazwaOsoby = (p: Polityk): string => `${p.imie} ${p.nazwisko}`;
export const ogranicz = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));
export const wielkoscStruktur = (p: Partia): number => { const v = Object.values(p.struktury); return v.reduce((a, b) => a + b, 0) / (v.length || 1); };
/** Partie, które może prowadzić człowiek albo komputer: bez zbiorczej kategorii i bez wycofanych. */
export const grajace = (w: Swiat, s: StanGry): Partia[] => s.partie.filter((p) => p.id !== w.t.kraj.zbiorcza && p.wycofana === undefined);
export function zapisz(s: StanGry, rodzaj: RodzajWpisu, tekst: string, partiaId?: string, wazne = false): void {
  s.kronika.push({ tydzien: s.tydzien, data: s.data, rodzaj, tekst, ...(partiaId ? { partia: partiaId } : {}), ...(wazne ? { wazne } : {}) });
}
/** Połowa zaniku w tygodniach -> mnożnik na tydzień. */
export const naTydzien = (polowa: number): number => 0.5 ** (1 / polowa);
export const szansaTygodniowa = (roczna: number): number => 1 - (1 - Math.min(0.999, roczna)) ** (1 / 52);
