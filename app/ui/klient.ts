/** Połączenie z silnikiem: w aplikacji przez proces główny, w przeglądarce bezpośrednio. */
import type { Argument, Metoda, Wynik } from '../wspolne/sesja.ts';

type Wywolaj = NonNullable<Window['gra']>['wywolaj'];
let gotowe: Promise<Wywolaj> | undefined;
async function polacz(): Promise<Wywolaj> {
  if (window.gra) return window.gra.wywolaj;
  if (__PRZEGLADARKA__) return (await import('./przegladarka.ts')).wywolaj;
  throw new Error('Brak połączenia z silnikiem gry.');
}
export async function wolaj<M extends Metoda>(metoda: M, ...dane: Argument<M> extends undefined ? [] : [Argument<M>]): Promise<Wynik<M>> {
  const x = await (await (gotowe ??= polacz()))(metoda, dane[0]);
  if (!x.ok) throw new Error(x.blad);
  return x.wynik as Wynik<M>;
}
