import type { Los } from './losowosc.ts';

export type Kryterium = 'glosy' | 'okregi' | 'obwody' | 'losowanie';

/** Wpis do protokołu: kto remisował i co rozstrzygnęło. */
export interface Remis {
  czego: string;
  miedzy: string[];
  kryterium: Kryterium;
  kolejnosc: string[];
}

export interface Rozstrzyganie {
  los: Los;
  protokol: Remis[];
}

export type Klucz<T> = readonly [Kryterium, (t: T) => number];

/**
 * Wybiera kolejność remisujących, z których tylko `miejsc` pierwszych coś dostaje.
 * Decydują kolejne kryteria (więcej = wyżej), na końcu losowanie. Kolejność podania nie ma znaczenia.
 */
export function rozstrzygnij<T extends { id: string }>(
  czego: string, remisujacy: readonly T[], miejsc: number, klucze: readonly Klucz<T>[], r: Rozstrzyganie,
): T[] {
  const poId = [...remisujacy].sort((a, b) => (a.id < b.id ? -1 : 1));
  const roznica = (a: T, b: T): number => klucze.findIndex(([, f]) => f(a) !== f(b));
  const porownaj = (a: T, b: T): number => {
    const i = roznica(a, b);
    return i < 0 ? 0 : klucze[i]![1](b) - klucze[i]![1](a);
  };
  let wynik = [...poId].sort(porownaj);
  // Losujemy tylko wtedy, gdy na granicy miejsc stoją kandydaci nie do odróżnienia.
  const kryterium: Kryterium = klucze[roznica(wynik[miejsc - 1]!, wynik[miejsc]!)]?.[0] ?? 'losowanie';
  if (kryterium === 'losowanie') {
    const los = new Map(poId.map((t) => [t.id, r.los.ulamek()]));
    wynik = wynik.sort((a, b) => porownaj(a, b) || los.get(b.id)! - los.get(a.id)!);
  }
  r.protokol.push({ czego, miedzy: poId.map((t) => t.id), kryterium, kolejnosc: wynik.map((t) => t.id) });
  return wynik;
}
