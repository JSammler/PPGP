import { rozstrzygnij, type Klucz, type Rozstrzyganie } from './remisy.ts';

export interface GlosyListy {
  id: string;
  glosy: number;
  /** W ilu obwodach lista miała więcej głosów od rywala. Potrzebne tylko przy remisie. */
  obwody?: number;
}

export const KLUCZE_LISTY: readonly Klucz<GlosyListy>[] = [
  ['glosy', (l) => l.glosy],
  ['obwody', (l) => l.obwody ?? 0],
];

/** Metody największych ilorazów. Ilorazy porównujemy mnożeniem liczb całkowitych, bez zaokrągleń. */
export function dhondt<T extends GlosyListy>(
  listy: readonly T[], mandaty: number, r: Rozstrzyganie, czego = 'mandat',
  klucze: readonly Klucz<T>[] = KLUCZE_LISTY,
  /** 1: kolejne liczby (D'Hondt), 2: liczby nieparzyste (Sainte-Laguë). */
  krok = 1,
): Map<string, number> {
  const wynik = new Map(listy.map((l) => [l.id, 0]));
  const zGlosami = listy.filter((l) => l.glosy > 0);
  let zostalo = zGlosami.length ? mandaty : 0;
  while (zostalo > 0) {
    let najlepsze: T[] = [];
    let licznik = 0;
    let mianownik = 1;
    for (const l of zGlosami) {
      const d = krok * wynik.get(l.id)! + 1;
      const roznica = l.glosy * mianownik - licznik * d;
      if (roznica > 0) {
        najlepsze = [l];
        licznik = l.glosy;
        mianownik = d;
      } else if (roznica === 0) najlepsze.push(l);
    }
    if (najlepsze.length > zostalo) najlepsze = rozstrzygnij(czego, najlepsze, zostalo, klucze, r).slice(0, zostalo);
    for (const l of najlepsze) wynik.set(l.id, wynik.get(l.id)! + 1);
    zostalo -= najlepsze.length;
  }
  return wynik;
}

/** Metoda Hare'a-Niemeyera: część całkowita, a reszta mandatów według największych ułamków. */
export function hareNiemeyer(listy: readonly GlosyListy[], mandaty: number, r: Rozstrzyganie, czego = 'mandat'): Map<string, number> {
  const suma = listy.reduce((s, l) => s + l.glosy, 0);
  if (suma === 0) return new Map(listy.map((l) => [l.id, 0]));
  const wynik = new Map(listy.map((l) => [l.id, Math.floor((l.glosy * mandaty) / suma)]));
  const reszta = new Map(listy.map((l) => [l.id, (l.glosy * mandaty) % suma]));
  let zostalo = mandaty - [...wynik.values()].reduce((a, b) => a + b, 0);
  const wartosci = [...new Set(reszta.values())].sort((a, b) => b - a);
  for (const w of wartosci) {
    if (zostalo <= 0) break;
    let grupa = listy.filter((l) => reszta.get(l.id) === w);
    if (grupa.length > zostalo) grupa = rozstrzygnij(czego, grupa, zostalo, KLUCZE_LISTY, r).slice(0, zostalo);
    for (const l of grupa) wynik.set(l.id, wynik.get(l.id)! + 1);
    zostalo -= grupa.length;
  }
  return wynik;
}

export interface OkregLudnosci {
  id: string;
  mieszkancy: number;
}

/**
 * Mandaty okręgów według jednolitej normy przedstawicielstwa: zaokrąglenie od 1/2 w górę,
 * nadwyżkę zabiera się okręgom z najmniejszą normą, brak uzupełnia w okręgach z największą.
 */
export function mandatyWedlugNormy(okregi: readonly OkregLudnosci[], mandaty: number, minimum = 1): Map<string, number> {
  const ludnosc = okregi.reduce((s, o) => s + o.mieszkancy, 0);
  const wynik = new Map(okregi.map((o) => [o.id, Math.max(minimum, Math.floor((2 * o.mieszkancy * mandaty + ludnosc) / (2 * ludnosc)))]));
  const norma = (o: OkregLudnosci): number => o.mieszkancy / wynik.get(o.id)!;
  let roznica = mandaty - [...wynik.values()].reduce((a, b) => a + b, 0);
  while (roznica !== 0) {
    const znak = Math.sign(roznica);
    const dostepne = okregi.filter((o) => znak > 0 || wynik.get(o.id)! > minimum);
    if (!dostepne.length) throw new Error('Minimum mandatów w okręgach przekracza liczbę mandatów');
    const wybrany = dostepne.reduce((a, b) => (znak * (norma(b) - norma(a)) > 0 ? b : a));
    wynik.set(wybrany.id, wynik.get(wybrany.id)! + znak);
    roznica -= znak;
  }
  return wynik;
}
