import { beforeAll, describe, expect, it } from 'vitest';
import { wczytajTresc } from '../../engine/node/gra.ts';
import {
  bladBudzetu, budzetRoku, drukBudzetu, glosujTeraz, mandaty, nowaGra, osoba, partia, porzadekObradTygodnia, przewin, propozycjaBudzetu, przeszkodaMowy, skutekBudzetu, Swiat, transmisja, tura, tydzienBudzetu,
  widok, widokOsoby, widokPosiedzenia, wniesProjekt, wotumZaufania, wyglosExpose, wystap, zlozBudzet, type StanGry,
} from '../../engine/src/index.ts';

let w: Swiat;
beforeAll(() => { w = new Swiat(wczytajTresc()); });
const gra = (p = 'lewica', z = 'posiedzenie'): StanGry => nowaGra(w, z, { rodzaj: 'istniejaca', partia: p });

describe('głosowania na żywo', () => {
  it('pierwszy tydzień: Senat głosuje nad budżetem, a relacja zgadza się z protokołem', () => {
    const s = gra();
    const [p] = porzadekObradTygodnia(w, s);
    expect(p).toMatchObject({ rodzaj: 'druk', izba: 1, wazny: true });
    expect(widokPosiedzenia(w, s)[0]!.debata.length).toBeGreaterThan(3);
    const przed = s.parlament.numer;
    expect(glosujTeraz(w, s, p!.klucz).ok).toBe(true);
    expect(s.tydzien).toBe(0);
    // Komisja i izba: każde głosowanie da się odtworzyć osoba po osobie
    expect(s.parlament.numer - przed).toBe(2);
    for (let id = przed + 1; id <= s.parlament.numer; id++) {
      const t = transmisja(w, s, id)!;
      const ile = (k: string): number => Object.values(t.glosy).filter((x) => x === k).length;
      expect([ile('z'), ile('p'), ile('w')]).toEqual([t.g.za, t.g.przeciw, t.g.wstrzymalo]);
      if (t.g.komisja) expect(t.sala.length).toBeLessThan(40); else expect(t.sala.length).toBe(100);
    }
    // Ten sam projekt nie przejdzie dwóch etapów w jednym tygodniu
    expect(porzadekObradTygodnia(w, s)).toHaveLength(0);
    expect(glosujTeraz(w, s, p!.klucz).ok).toBe(false);
  });
  it('udział w obradach nie zmienia terminów: ustawa idzie tak samo szybko jak bez gracza na sali', () => {
    const [a, b] = [gra(), gra()];
    glosujTeraz(w, a, 'druk/1');
    const [a1, b1] = [tura(w, a), tura(w, b)];
    expect(a1.parlament.druki[0]!.etap).toBe(b1.parlament.druki[0]!.etap);
    expect(a1.parlament.druki[0]!.termin).toBe(b1.parlament.druki[0]!.termin);
    expect(a1.parlament.druki[0]!.glosowania.map((g) => g.za)).toEqual(b1.parlament.druki[0]!.glosowania.map((g) => g.za));
  });
  it('przewijanie zatrzymuje się przed ważnym głosowaniem', () => {
    let s = tura(w, gra());
    const id = w.t.programy.find((p) => wniesProjekt(w, s, 'lewica', { rodzaj: 'program', tresc: [p.id], tryb: 'poselski' }).ok)!.id;
    const druk = s.parlament.druki.find((d) => d.tresc[0] === id)!.id;
    for (let i = 0; i < 40; i++) {
      const czeka = porzadekObradTygodnia(w, s).find((p) => p.druk === druk);
      if (czeka) { expect(czeka.wazny).toBe(true); return; }
      const x = przewin(w, s);
      s = x.stan;
      const etap = s.parlament.druki.find((d) => d.id === druk)!;
      expect(etap.glosowania).toHaveLength(0);
    }
    expect.fail('projekt gracza nigdy nie trafił pod głosowanie');
  });
});

describe('budżet', () => {
  it('co roku powstaje, jest głosowany i podpisany bez weta', () => {
    let s = gra('psl', 'budzet-rok');
    while (s.data < '2028-07-30') { s = tura(w, s); for (const d of s.parlament.druki) if (d.budzet) expect(['weto', 'zawetowany']).not.toContain(d.etap); }
    const lata = new Set(s.parlament.druki.filter((d) => d.budzet && d.etap === 'obowiazuje').map((d) => d.budzet!.rok));
    expect(lata.has(2027)).toBe(true);
    expect(s.parlament.druki.some((d) => d.budzet?.rok === 2028 && d.glosowania.length >= 2)).toBe(true);
    expect(s.kronika.some((k) => /absolutorium/.test(k.tekst))).toBe(true);
  }, 30_000);
  it('projekt składa tylko szef rządu, a zasady wymuszają wybór', () => {
    const s = gra('ko');
    s.data = '2027-09-03';
    expect(zlozBudzet(w, gra('pis'), { deficyt: 0, wiecej: [], mniej: ['praca'] }).ok).toBe(false);
    expect(bladBudzetu(w, { deficyt: 0, wiecej: ['zdrowie', 'edukacja', 'mieszkania'], mniej: ['praca'] })).toMatch(/pieniędzy/);
    expect(bladBudzetu(w, { deficyt: -1, wiecej: ['zdrowie'], mniej: ['praca'] })).toMatch(/przyciąć/);
    for (const d of [-1, 0, 1] as const) expect(bladBudzetu(w, propozycjaBudzetu(w, s, 2028, ['ko', 'lewica', 'psl'], d))).toBeNull();
    expect(zlozBudzet(w, s, { deficyt: 1, wiecej: ['zdrowie', 'edukacja'], mniej: [] }).ok).toBe(true);
    expect(drukBudzetu(s, 2028)!.budzet.wiecej).toEqual(['zdrowie', 'edukacja']);
    expect(zlozBudzet(w, s, { deficyt: 1, wiecej: ['zdrowie'], mniej: [] }).ok).toBe(false);
    // Do końca roku działa stary budżet, potem nowy, choćby jako projekt
    expect(budzetRoku(s)!.b.rok).toBe(2027);
    s.data = '2028-01-07';
    expect(budzetRoku(s)).toMatchObject({ ustawa: false, b: { rok: 2028 } });
    expect(skutekBudzetu(s, 'edukacja')).toBeLessThan(0);
  });
  it('gracz na czele rządu dostaje trzy wersje projektu, a bez decyzji składa go minister', () => {
    const s = gra('ko');
    s.data = '2027-09-03'; s.tydzien = 35;
    tydzienBudzetu(w, s);
    expect(s.sprawy.find((x) => x.typ === 'budzet')!.opcje).toHaveLength(4);
    s.sprawy = []; s.data = '2027-09-29'; s.tydzien = 39;
    tydzienBudzetu(w, s);
    expect(drukBudzetu(s, 2028)?.kto).toBe('ko');
  });
});

describe('mównica i exposé', () => {
  it('wystąpienie działa, a powtarzane słabnie i ma przerwy z regulaminu', () => {
    const s = gra('konfederacja');
    const x = wystap(w, s, 'konfederacja', { okazja: 'informacja', ton: 'historie', temat: 'zdrowie' });
    expect(x.ok).toBe(true);
    expect(s.mowy.at(-1)!.partia).toBe('konfederacja');
    expect(przeszkodaMowy(w, s, 'konfederacja', 'informacja')).toMatch(/Następny raz/);
    expect(przeszkodaMowy(w, s, 'konfederacja', 'premier')).toMatch(/szef rządu/);
    const wplyw = (powtorki: number): number => { const q = gra('konfederacja', 'mowca'); for (let i = 0; i < powtorki; i++) q.mowy.push({ ...x.mowa!, tydzien: 0 }); wystap(w, q, 'konfederacja', { okazja: 'pytania', ton: 'historie', temat: 'zdrowie' }); return Math.abs(q.nastroje.wplywy.findLast((y) => y.partia === 'konfederacja' && y.przyczyna === 'wydarzenie')!.sila); };
    expect(wplyw(4)).toBeLessThan(wplyw(0) * 0.6);
  });
  it('partie komputerowe też przemawiają', () => {
    let s = gra('lewica', 'mowy');
    for (let i = 0; i < 25; i++) s = tura(w, s);
    expect(new Set(s.mowy.map((m) => m.partia)).size).toBeGreaterThan(3);
  });
  it('exposé poprzedza wotum i zostaje z rządem', () => {
    const s = gra('ko');
    s.rzad.proces = { krok: 1, kandydat: 'ko', termin: 2, probowali: [], oferty: [{ partia: 'lewica', teki: [], postulaty: [], zgoda: true }, { partia: 'psl', teki: [], postulaty: [], zgoda: true }], odpowiedzi: {} } as unknown as StanGry['rzad']['proces'];
    expect(porzadekObradTygodnia(w, s)[0]).toMatchObject({ klucz: 'wotum' });
    expect(wyglosExpose(w, s, ['zdrowie', 'mieszkania', 'edukacja'], 'liczby').ok).toBe(true);
    expect(wyglosExpose(w, s, ['zdrowie'], 'liczby').ok).toBe(false);
    if (wotumZaufania(w, s).ok) expect(s.rzad.expose!.priorytety).toEqual(['zdrowie', 'mieszkania', 'edukacja']);
  });
});

describe('kto kieruje państwem', () => {
  it('od pierwszego dnia widać prezydenta i jego kancelarię', () => {
    const s = gra();
    const v = widok(w, s).panstwo;
    expect(v.glowa.nazwa).not.toBe('');
    expect(v.kancelaria).toHaveLength(w.t.kraj.ustroj.kancelaria.length);
    for (const x of [v.glowa, ...v.kancelaria]) expect(widokOsoby(w, s, x.id)!.etapy.length).toBeGreaterThan(0);
    expect(osoba(s, v.szef!.id)!.partia).toBe('ko');
    expect(new Set([v.glowa.id, ...v.kancelaria.map((k) => k.id)]).size).toBe(v.kancelaria.length + 1);
    expect(s.kronika.some((k) => k.tekst.includes(v.glowa.nazwa) && k.tekst.includes("prezydenta"))).toBe(true);
    expect(mandaty(s, 0)[partia(s, 'ko').id]).toBeGreaterThan(0);
  });
});
