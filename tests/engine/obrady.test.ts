import { beforeAll, describe, expect, it } from 'vitest';
import { wczytajTresc } from '../../engine/node/gra.ts';
import { mandaty, nowaGra, porzadekObradTygodnia, powodPauzy, prowadziNaObrady, Swiat, tura, widok, wynikiGlosowan, type StanGry } from '../../engine/src/index.ts';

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
describe('lista głosowań', () => {
  it('przy każdym ważnym głosowaniu podaje powód, a wyniki zgadzają się z protokołem', () => {
    let s: StanGry = nowaGra(w, 'lista', { rodzaj: 'istniejaca', partia: 'lewica' });
    let ile = 0;
    for (let i = 0; i < 24; i++) {
      for (const p of porzadekObradTygodnia(w, s)) { if (p.rodzaj !== 'wotum') expect(p.wazny).toBe(p.waga !== null); if (p.druk !== null && s.parlament.druki.find((d) => d.id === p.druk)!.kto === s.gracz) expect(p.waga).toBe('nasz projekt'); }
      const przed = s.parlament.numer;
      s = tura(w, s);
      const l = wynikiGlosowan(s, przed);
      ile += l.length;
      for (const x of l) { expect(x.id).toBeGreaterThan(przed); if (x.komisja) expect(x.waga).toBeNull(); if (x.ludzie) expect(x.waga).not.toBeNull(); }
      expect(wynikiGlosowan(s, s.parlament.numer)).toEqual([]);
    }
    expect(ile).toBeGreaterThan(5);
  });
});
describe('plany rywali', () => {
  it('sztab sam przeszkadza w planie wymierzonym w gracza, nie zabiera liderowi dni i zostawia raport', () => {
    let s: StanGry = nowaGra(w, 'sztab-rywale', { rodzaj: 'istniejaca', partia: 'lewica' });
    s = tura(w, s);
    s.ludzie!.plany = { ko: { id: 'wojna', cel: 'lewica', od: s.tydzien - 5, do: s.tydzien + 60, postep: 10, odkryty: true } };
    s = tura(w, s);
    expect(s.ludzie!.plany['ko']!.skontrowany).toBe(true);
    expect(s.zalatwione!.filter((x) => x.wybor === 'Sztab im przeszkadza')).toHaveLength(1);
    s = tura(w, s);
    expect(s.zalatwione!.filter((x) => x.wybor === 'Sztab im przeszkadza')).toHaveLength(1);
  });
});
