import type { OrdynacjaTypu } from './reguly.ts';

export interface GlosyReferendum {
  uprawnieni: number;
  glosujacy: number;
  tak: number;
  nie: number;
  /** Ilu głosowało w wyborach organu, o którego odwołanie chodzi. */
  glosujacyWWyborach?: number;
}
export interface WynikReferendum {
  /** Udział wystarczył, by wynik obowiązywał. */
  wazne: boolean;
  wymaganyUdzial: number;
  /** null: remis albo nieważne. */
  odpowiedz: 'tak' | 'nie' | null;
}

export function rozstrzygnijReferendum(o: OrdynacjaTypu<'referendum'>, g: GlosyReferendum): WynikReferendum {
  const { czego, czesc: [l, m], wiecejNiz } = o.frekwencja;
  const podstawa = czego === 'uprawnieni' ? g.uprawnieni : g.glosujacyWWyborach;
  if (podstawa === undefined) throw new Error('Brak liczby głosujących w wyborach organu');
  // Najmniejsza liczba osób, która wystarcza.
  const wymaganyUdzial = wiecejNiz ? Math.floor((podstawa * l) / m) + 1 : Math.ceil((podstawa * l) / m);
  const wazne = g.glosujacy >= wymaganyUdzial;
  return { wazne, wymaganyUdzial, odpowiedz: !wazne || g.tak === g.nie ? null : g.tak > g.nie ? 'tak' : 'nie' };
}
