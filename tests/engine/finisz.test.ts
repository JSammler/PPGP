/** Finisz kampanii: partia gracza nie dostaje więcej niż inne tylko dlatego, że czas płynie dniami. */
import { describe, expect, it } from 'vitest';
import { nowaGra, partia, przebiegTury, rozpedPartii, Swiat, turaDzienna, wykonaj, type StanGry } from '../../engine/src/index.ts';
import { wczytajTresc } from '../../engine/node/gra.ts';

const w = new Swiat(wczytajTresc());
const naFiniszu = (): StanGry => {
  const s = nowaGra(w, 'finisz', { rodzaj: 'istniejaca', partia: 'lewica' });
  s.plan = { ...s.plan, lider: false };
  for (let i = 0; i < 80 && !(turaDzienna(w, s) && s.wybory.data && s.dzien === 0); i++) przebiegTury(w, s);
  return s;
};
describe('finisz kampanii', () => {
  it('lider ma w tygodniu kampanii tyle samo dni, ile liderzy innych partii', () => {
    const s = naFiniszu();
    expect(turaDzienna(w, s)).toBe(true);
    let razem = partia(s, s.gracz).dni = 2;
    for (let d = 0; d < 6; d++) { partia(s, s.gracz).dni = 0; przebiegTury(w, s); razem += partia(s, s.gracz).dni; }
    expect(razem).toBe(w.t.parametry.dniLidera);
  });
  it('kolejny udany wywiad w tym samym tygodniu daje mniej niż pierwszy', () => {
    const s = naFiniszu();
    const medium = w.t.media[0]!.id;
    const zyski: number[] = [];
    for (let i = 0; i < 12; i++) {
      partia(s, s.gracz).dni = 1; rozpedPartii(s, s.gracz).impet = 0;
      wykonaj(w, s, s.gracz, 'wywiad', medium);
      const x = rozpedPartii(s, s.gracz).impet;
      if (x > 0) zyski.push(x);
    }
    expect(zyski.length).toBeGreaterThan(2);
    for (let i = 1; i < zyski.length; i++) expect(zyski[i]!).toBeLessThanOrEqual(zyski[i - 1]!);
    expect(zyski.at(-1)!).toBeLessThan(0.5 * zyski[0]!);
  });
});
