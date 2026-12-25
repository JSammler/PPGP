import { describe, expect, test } from 'vitest';
import { dhondt, hareNiemeyer, losZeStanu, mandatyWedlugNormy, strumien, type GlosyListy, type Rozstrzyganie } from '../../engine/src/index.ts';

const nowe = (ziarno: string | number = 1): Rozstrzyganie => ({ los: strumien(ziarno, 'test'), protokol: [] });
const lista = (id: string, glosy: number, obwody?: number): GlosyListy => (obwody === undefined ? { id, glosy } : { id, glosy, obwody });
const suma = (m: Map<string, number>): number => [...m.values()].reduce((a, b) => a + b, 0);

describe("d'Hondt", () => {
  test('przykład ręczny', () => {
    // ilorazy: 100, 60, 50, 33,3, a potem 30 (b) i 30 (c)
    expect(Object.fromEntries(dhondt([lista('a', 100), lista('b', 60), lista('c', 30)], 5, nowe()))).toEqual({ a: 3, b: 2, c: 0 });
  });
  test('równe ilorazy: pierwszeństwo ma lista z większą liczbą głosów', () => {
    const r = nowe();
    expect(Object.fromEntries(dhondt([lista('b', 50), lista('a', 100)], 2, r))).toEqual({ a: 2, b: 0 });
    expect(r.protokol).toMatchObject([{ kryterium: 'glosy', miedzy: ['a', 'b'] }]);
  });
  test('równe głosy: decyduje liczba wygranych obwodów', () => {
    const r = nowe();
    expect(dhondt([lista('a', 100, 3), lista('b', 100, 7)], 1, r).get('b')).toBe(1);
    expect(r.protokol[0]!.kryterium).toBe('obwody');
  });
  test('wszystko równe: losowanie, powtarzalne dla ziarna i niezależne od kolejności list', () => {
    const wygrany = (z: number, odwrotnie = false): string => {
      const l = [lista('a', 100), lista('b', 100)];
      const r = nowe(z);
      const w = [...dhondt(odwrotnie ? l.reverse() : l, 1, r)].find(([, n]) => n)![0];
      expect(r.protokol[0]!.kryterium).toBe('losowanie');
      return w;
    };
    const wyniki = Array.from({ length: 200 }, (_, z) => wygrany(z));
    expect(Array.from({ length: 200 }, (_, z) => wygrany(z, true))).toEqual(wyniki);
    const a = wyniki.filter((w) => w === 'a').length;
    expect(a).toBeGreaterThan(70);
    expect(a).toBeLessThan(130);
  });
  test('bez remisu nie ma losowania, a gdy mandatów starcza dla wszystkich, nie ma sporu', () => {
    const r = nowe();
    const przed = r.los.stan();
    dhondt([lista('a', 100), lista('b', 100)], 2, r);
    dhondt([lista('a', 100), lista('b', 99)], 3, r);
    expect(r.protokol).toEqual([]);
    expect(r.los.stan()).toEqual(przed);
  });
  test('lista bez głosów nie dostaje mandatu, brak głosów zostawia mandaty wolne', () => {
    expect(Object.fromEntries(dhondt([lista('a', 1), lista('b', 0)], 5, nowe()))).toEqual({ a: 5, b: 0 });
    expect(suma(dhondt([lista('a', 0)], 5, nowe()))).toBe(0);
  });
  test('zgodność z niezależnym liczeniem przez sortowanie ilorazów', () => {
    const los = strumien(7, 'losowe głosy');
    for (let i = 0; i < 500; i++) {
      const listy = Array.from({ length: 2 + los.calkowita(7) }, (_, k) => lista(`l${k}`, 1 + los.calkowita(2_000_000)));
      const mandaty = 1 + los.calkowita(20);
      const r = nowe();
      const ilorazy = listy.flatMap((l) => Array.from({ length: mandaty }, (_, d) => ({ id: l.id, q: l.glosy / (d + 1) }))).sort((a, b) => b.q - a.q).slice(0, mandaty);
      const nasze = dhondt(listy, mandaty, r);
      if (!r.protokol.length) for (const l of listy) expect(nasze.get(l.id)).toBe(ilorazy.filter((x) => x.id === l.id).length);
    }
  });
});

describe('Hare-Niemeyer', () => {
  test('przykład ręczny', () => {
    // 10 mandatów: 4,7 / 3,6 / 1,7 -> 4 / 3 / 1, reszty dają po jednym pierwszej i trzeciej
    expect(Object.fromEntries(hareNiemeyer([lista('a', 47), lista('b', 36), lista('c', 17)], 10, nowe()))).toEqual({ a: 5, b: 3, c: 2 });
  });
  test('równe reszty: więcej głosów, potem los; suma zawsze pełna', () => {
    const r = nowe();
    expect(Object.fromEntries(hareNiemeyer([lista('a', 30), lista('b', 10)], 2, r))).toEqual({ a: 2, b: 0 });
    expect(r.protokol[0]!.kryterium).toBe('glosy');
    hareNiemeyer([lista('a', 10), lista('b', 10)], 1, r);
    expect(r.protokol[1]!.kryterium).toBe('losowanie');
    const los = strumien(3, 'hn');
    for (let i = 0; i < 300; i++) {
      const listy = Array.from({ length: 13 }, (_, k) => lista(`o${k}`, los.calkowita(400_000) + 1));
      expect(suma(hareNiemeyer(listy, los.calkowita(54), r))).toBeLessThanOrEqual(53);
    }
  });
});

describe('norma przedstawicielstwa', () => {
  const o = (id: string, mieszkancy: number) => ({ id, mieszkancy });
  test('zaokrąglenie do najbliższej liczby', () => {
    // norma 10: 2,4 -> 2 i 7,6 -> 8
    expect(Object.fromEntries(mandatyWedlugNormy([o('a', 24), o('b', 76)], 10))).toEqual({ a: 2, b: 8 });
  });
  test('nadwyżkę oddaje okręg z najmniejszą normą', () => {
    // 2,5 / 3,5 / 4 z 10 -> 3 / 4 / 4 = 11; normy 8,3 / 8,75 / 10 -> traci pierwszy
    expect(Object.fromEntries(mandatyWedlugNormy([o('a', 25), o('b', 35), o('c', 40)], 10))).toEqual({ a: 2, b: 4, c: 4 });
  });
  test('brakujący mandat dostaje okręg z największą normą', () => {
    // po 3,33 z 10 -> 3 / 3 / 3 = 9; największą normę ma okręg z największą ludnością
    expect(Object.fromEntries(mandatyWedlugNormy([o('a', 332), o('b', 333), o('c', 335)], 10))).toEqual({ a: 3, b: 3, c: 4 });
  });
});

describe('losowość', () => {
  test('to samo ziarno daje ten sam ciąg, a stan da się zapisać i odtworzyć', () => {
    const a = strumien('gra', 'x');
    const b = strumien('gra', 'x');
    const ciag = Array.from({ length: 5 }, () => a.ulamek());
    expect(Array.from({ length: 5 }, () => b.ulamek())).toEqual(ciag);
    const c = losZeStanu(JSON.parse(JSON.stringify(a.stan())));
    expect(c.ulamek()).toBe(b.ulamek());
  });
  test('strumienie są niezależne, a rozkład równomierny', () => {
    expect(strumien('gra', 'x').ulamek()).not.toBe(strumien('gra', 'y').ulamek());
    const los = strumien(1, 'rozkład');
    const kosze = Array<number>(10).fill(0);
    for (let i = 0; i < 100_000; i++) kosze[los.calkowita(10)]!++;
    for (const k of kosze) expect(Math.abs(k - 10_000)).toBeLessThan(500);
  });
});
