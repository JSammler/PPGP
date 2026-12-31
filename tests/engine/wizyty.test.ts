import { beforeAll, describe, expect, it } from 'vitest';
import { wczytajTresc } from '../../engine/node/gra.ts';
import { nowaGra, Swiat, tura, ulozProgram, widokDyplomacji, zaplanujWizyte, type ProgramWizyty, type StanGry } from '../../engine/src/index.ts';

let w: Swiat;
beforeAll(() => { w = new Swiat(wczytajTresc()); });
function gra(ziarno: string): { s: StanGry; nr: number } {
  const s = nowaGra(w, ziarno, { rodzaj: 'istniejaca', partia: 'lewica' });
  const o = zaplanujWizyte(w, s, 'DE', 'lider', w.t.dyplomacja.tematy[0]!.id);
  expect(o.ok).toBe(true);
  return { s, nr: s.dyplomacja.wizyty.find((x) => x.stan === 'plan' && x.kto === 'lider')!.nr };
}
describe('program wizyty', () => {
  it('jest darmowy, można go zmienić, a po powrocie już nie', () => {
    let { s, nr } = gra('program');
    const dni = s.partie.find((p) => p.id === s.gracz)!.dni;
    expect(ulozProgram(w, s, nr, 'kamery').ok).toBe(true);
    expect(ulozProgram(w, s, nr, 'rozmowy').ok).toBe(true);
    expect(s.partie.find((p) => p.id === s.gracz)!.dni).toBe(dni);
    expect(widokDyplomacji(w, s).wizyty.find((x) => x.nr === nr)?.program).toBe('rozmowy');
    for (let i = 0; i < 4 && s.dyplomacja.wizyty.find((x) => x.nr === nr)?.stan === 'plan'; i++) s = tura(w, s);
    expect(s.dyplomacja.wizyty.find((x) => x.nr === nr)?.stan).toBe('odbyta');
    expect(ulozProgram(w, s, nr, 'kamery').ok).toBe(false);
  });
  it('nie dotyczy wyjazdów innych partii', () => {
    const { s, nr } = gra('program');
    s.dyplomacja.wizyty.find((x) => x.nr === nr)!.kto = 'glowa';
    expect(s.glowa.partia).not.toBe(s.gracz);
    expect(ulozProgram(w, s, nr, 'kamery').ok).toBe(false);
  });
  it('długie rozmowy dają mniej skrajnych wyników niż kamery', () => {
    const skrajne = (p: ProgramWizyty): number => { let n = 0; for (let i = 0; i < 24; i++) { let { s, nr } = gra(`w${i}`); ulozProgram(w, s, nr, p); for (let k = 0; k < 4 && s.dyplomacja.wizyty.find((x) => x.nr === nr)?.stan === 'plan'; k++) s = tura(w, s); const o = s.dyplomacja.wizyty.find((x) => x.nr === nr)?.ocena; if (o === 0 || o === 3) n++; } return n; };
    expect(skrajne('rozmowy')).toBeLessThan(skrajne('kamery'));
  });
});
