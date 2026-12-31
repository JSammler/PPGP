import { beforeAll, describe, expect, it } from 'vitest';
import { wczytajTresc } from '../../engine/node/gra.ts';
import { audiencja, nowaGra, Swiat, tura, widokAudiencji, wToku, type Druk, type StanGry } from '../../engine/src/index.ts';

let w: Swiat;
beforeAll(() => { w = new Swiat(wczytajTresc()); });
/** Gra z ustawą, która właśnie leży u głowy państwa. */
function gra(ziarno: string, relacja: number): { s: StanGry; d: Druk } {
  let s = nowaGra(w, ziarno, { rodzaj: 'istniejaca', partia: 'lewica' });
  for (let i = 0; i < 40 && !wToku(s).some((x) => x.rodzaj === 'program'); i++) s = tura(w, s);
  const d = wToku(s).find((x) => x.rodzaj === 'program')!;
  d.etap = 'glowa'; d.termin = s.tydzien + 2;
  const ja = s.partie.find((p) => p.id === s.gracz)!;
  ja.dni = 3; ja.lider.cechy.negocjacje = 70;
  s.partie.find((p) => p.id === s.glowa.partia)!.relacje[ja.id] = relacja;
  return { s, d };
}
describe('audiencja', () => {
  it('kosztuje dzień lidera i w jednej sprawie zdarza się raz', () => {
    const { s, d } = gra('audiencja', 40);
    const ja = s.partie.find((p) => p.id === s.gracz)!;
    expect(widokAudiencji(w, s).druki.find((x) => x.id === d.id)?.odbyta).toBeNull();
    expect(audiencja(w, s, d.id, 'podpis').ok).toBe(true);
    expect(ja.dni).toBe(2);
    expect(audiencja(w, s, d.id, 'weto').ok).toBe(false);
    expect(ja.dni).toBe(2);
    expect(widokAudiencji(w, s).druki.find((x) => x.id === d.id)?.odbyta?.cel).toBe('podpis');
  });
  it('dobre stosunki pomagają, a prośba działa w stronę, o którą chodziło', () => {
    const sila = (relacja: number, cel: 'podpis' | 'weto'): number => { const { s, d } = gra('audiencja', relacja); audiencja(w, s, d.id, cel); return d.audiencja!.sila; };
    expect(sila(100, 'podpis')).toBeGreaterThanOrEqual(sila(-100, 'podpis'));
    expect(sila(100, 'podpis')).toBeGreaterThanOrEqual(0);
    expect(sila(100, 'weto')).toBeLessThanOrEqual(0);
    expect(sila(-100, 'podpis')).toBe(0);
  });
  it('budżetu i zmiany konstytucji nie da się tak załatwić, a bez wolnego dnia nikt nie jedzie', () => {
    const { s, d } = gra('audiencja', 40);
    s.partie.find((p) => p.id === s.gracz)!.dni = 0;
    expect(audiencja(w, s, d.id, 'podpis').ok).toBe(false);
    s.partie.find((p) => p.id === s.gracz)!.dni = 3;
    for (const r of ['budzet', 'konstytucja'] as const) { d.rodzaj = r; expect(audiencja(w, s, d.id, 'podpis').ok).toBe(false); }
  });
});
