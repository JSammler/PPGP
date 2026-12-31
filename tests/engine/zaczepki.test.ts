import { describe, expect, it } from 'vitest';
import { wczytajTresc } from '../../engine/node/gra.ts';
import { nowaGra, odpowiedzNaZaczepke, Swiat, tura, widokProtestow, widokZaczepki, wToku, type StanGry } from '../../engine/src/index.ts';

const w = new Swiat(wczytajTresc());
/** Rok gry: co tydzień zapisujemy, kto podchodzi, i od razu odpowiadamy. */
function rok(partia: string, odpowiadaj: boolean) {
  let s: StanGry = nowaGra(w, `zaczepki-${partia}`, { rodzaj: 'istniejaca', partia });
  const l: { tydzien: number; klucz: string; rodzaj: string; opis: string }[] = [];
  for (let i = 0; i < 40; i++) {
    s = tura(w, s);
    const z = widokZaczepki(w, s);
    for (const p of widokProtestow(w, s)) expect(wToku(s).some((d) => p.haslo.includes(d.nazwa)) || Object.values(s.organizacje).some((o) => o.protest !== null), 'protest bez powodu').toBe(true);
    if (!z) continue;
    expect(z.opcje.length).toBeGreaterThan(1);
    let opis = '';
    if (odpowiadaj) {
      const o = odpowiedzNaZaczepke(w, s, z.klucz, z.opcje[i % z.opcje.length]!.id);
      expect(o.ok).toBe(true); opis = o.ok ? o.opis : '';
      // Ta sama osoba nie wraca i nikt inny nie staje w kolejce
      expect(widokZaczepki(w, s)).toBeNull();
      expect(odpowiedzNaZaczepke(w, s, z.klucz, z.opcje[0]!.id).ok).toBe(false);
    }
    l.push({ tydzien: s.tydzien, klucz: z.klucz, rodzaj: z.rodzaj, opis });
  }
  return l;
}
describe('ludzie, którzy sami podchodzą', () => {
  it.each(['lewica', 'konfederacja'])('%s: rozmowy są rzadkie i każda ma skutek', (p) => {
    const l = rok(p, true);
    expect(l.length).toBeGreaterThan(0); expect(l.length).toBeLessThan(14);
    for (const [i, x] of l.entries()) { expect(x.opis).not.toBe(''); if (i) expect(x.tydzien - l[i - 1]!.tydzien).toBeGreaterThanOrEqual(3); }
  });
  it('podglądanie nie zmienia stanu gry', () => {
    let s: StanGry = nowaGra(w, 'cisza', { rodzaj: 'istniejaca', partia: 'psl' });
    for (let i = 0; i < 5; i++) { s = tura(w, s); const przed = JSON.stringify(s); widokZaczepki(w, s); widokProtestow(w, s); expect(JSON.stringify(s)).toBe(przed); }
  });
  it('zły klucz niczego nie robi', () => { const s = nowaGra(w, 'x', { rodzaj: 'istniejaca', partia: 'psl' }); const przed = JSON.stringify(s); expect(odpowiedzNaZaczepke(w, s, 'rada/nie-ma', 'zmiana').ok).toBe(false); expect(JSON.stringify(s)).toBe(przed); });
});
