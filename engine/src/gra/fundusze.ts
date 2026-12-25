/** Unijne pieniądze: ile z nich dociera do kraju i do samorządów. Osobny plik, bo korzystają z niego oba poziomy. */
import type { StanGry, Swiat } from './stan.ts';

/** Część wypłat zatrzymana za niewdrożone przepisy: każda sprawa przed trybunałem to kilka procent mniej. */
export const potraceniaZaZwloke = (s: StanGry): number => Math.min(0.3, s.unia.wdrozenia.reduce((a, x) => a + (x.krok >= 4 ? 0.05 : x.krok === 3 ? 0.02 : 0), 0));
/** Wypłaty wobec dnia startu gry: 1 to tyle, ile na początku. */
export const wyplatyFunduszy = (s: StanGry): number => Math.max(0, s.unia.fundusze.poziom * (1 - s.unia.fundusze.zamrozone) - potraceniaZaZwloke(s));
/** O ile procentowo zmieniają się dochody samorządów z powodu funduszy. */
export const funduszeWDochodach = (w: Swiat, s: StanGry): number => w.t.unia.fundusze.udzialDochodow * (wyplatyFunduszy(s) - 1);
export type PodzialFunduszy = 'rowno' | 'slabsze' | 'swoje';
export const PODZIALY: Record<PodzialFunduszy, { nazwa: string; opis: string }> = {
  rowno: { nazwa: 'Według liczby mieszkańców', opis: 'Każdy dostaje swoją część. Nikt nie ma powodu do skarg.' },
  slabsze: { nazwa: 'Najpierw słabsze powiaty', opis: 'Najgorzej oceniane samorządy szybciej się podnoszą, duże miasta czekają.' },
  swoje: { nazwa: 'Najpierw swoi', opis: 'Samorządy koalicji zyskują. Reszta mówi o partyjnym dzieleniu, a wiarygodność partii szefa rządu powoli spada.' },
};
/** Ile punktów oceny daje jednostce inwestycja z funduszy. Na starcie zero. */
export function funduszeWOcenie(s: StanGry, id: string): number {
  const j = s.samorzad.jednostki[id]!;
  const p = s.unia.fundusze.podzial;
  const swoi = !!j.szef && !!s.rzad.udzial[j.szef.partia];
  return 22 * (wyplatyFunduszy(s) - 1) + (p === 'slabsze' ? (j.ocena < 48 ? 5 : -2) : p === 'swoje' ? (swoi ? 4 : -4) : 0);
}
