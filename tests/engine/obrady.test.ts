import { beforeAll, describe, expect, it } from 'vitest';
import { wczytajTresc } from '../../engine/node/gra.ts';
import { mandaty, nowaGra, porzadekObradTygodnia, powodPauzy, prowadziNaObrady, Swiat, widok, type StanGry } from '../../engine/src/index.ts';

let w: Swiat;
beforeAll(() => { w = new Swiat(wczytajTresc()); });
const gra = (p: string): StanGry => nowaGra(w, 'obrady', { rodzaj: 'istniejaca', partia: p });
const maMandaty = (s: StanGry): boolean => ([0, 1] as const).some((i) => (mandaty(s, i)[s.gracz] ?? 0) > 0);
const bezMandatow = (s: StanGry): StanGry => { for (const o of s.osoby) if (o.partia === s.gracz) o.izba = null; const l = s.partie.find((p) => p.id === s.gracz)!.lider; l.izba = null; return s; };
const poWyborach = (s: StanGry): StanGry => { s.archiwum.push({ kadencja: 11, data: '2027-10-17', frekwencja: 60, partie: {}, premier: '', przed: undefined as never }); return s; };

describe('kiedy gra prowadzi na obrady', () => {
  it('do pierwszych wyborów zawsze, także bez mandatów', () => {
    const s = bezMandatow(gra('lewica'));
    expect(maMandaty(s)).toBe(false);
    expect(prowadziNaObrady(s)).toBe(true);
    expect(widok(w, s).naObrady).toBe(true);
  });
  it('po wyborach tylko z mandatem w Sejmie albo w Senacie', () => {
    const s = poWyborach(gra('lewica'));
    expect(maMandaty(s)).toBe(true);
    expect(prowadziNaObrady(s)).toBe(true);
    bezMandatow(s);
    expect(widok(w, s).naObrady).toBe(false);
    s.osoby.find((o) => o.partia === s.gracz)!.izba = 1;
    expect(prowadziNaObrady(s)).toBe(true);
  });
  it('bez mandatów cudze głosowanie nie jest powodem przerwania czasu', () => {
    const s = bezMandatow(gra('lewica'));
    s.parlament.absolutorium = { rok: 2026, termin: s.tydzien + 1, partie: Object.keys(s.rzad.udzial) };
    expect(porzadekObradTygodnia(w, s).some((p) => p.klucz === 'absolutorium' && p.wazny)).toBe(true);
    s.aktywne = []; s.sprawy = [];
    expect(powodPauzy(w, s, s)).toMatch(/Zaczyna się posiedzenie/);
    expect(powodPauzy(w, poWyborach(s), s) ?? '').not.toMatch(/Zaczyna się posiedzenie/);
  });
});
