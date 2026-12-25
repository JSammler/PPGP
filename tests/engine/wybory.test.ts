import { describe, expect, test } from 'vitest';
import {
  drugaTura, kandydatZarejestrowany, nastepca, obsadzMandaty, ordynacjaTypu, pierwszaTura, podzielKrajowo, podzielWOkregach,
  radaRozwiazana, rejestrujListy, rozstrzygnijReferendum, skladRady, strumien, wiekszosciowo, wycofanieFinalisty,
  type Kandydat, type Komitet, type Rozstrzyganie, type WynikOkregu,
} from '../../engine/src/index.ts';
import { csv, grupuj, krajoweListy, paczkaKraju } from '../../engine/node/dane.ts';

const { reguly } = paczkaKraju('pl');
const DZIEN = '2027-01-01';
const los = () => strumien(1, 'test');
const nowe = (): Rozstrzyganie => ({ los: los(), protokol: [] });
const sejm = ordynacjaTypu(reguly, 'sejm', DZIEN, 'listy-w-okregach');
const k = (id: string, rodzaj: Komitet['rodzaj'] = 'komitet'): Komitet => ({ id, rodzaj });
const okreg = (id: string, mandaty: number, glosy: Record<string, number>): WynikOkregu => ({ id, mandaty, listy: Object.entries(glosy).map(([i, g]) => ({ id: i, glosy: g })) });
const osoby = (g: Record<string, number>): Kandydat[] => Object.entries(g).map(([id, glosy]) => ({ id, glosy }));
const mandaty = (w: { komitety: { id: string; mandaty: number }[] }) => Object.fromEntries(w.komitety.map((x) => [x.id, x.mandaty]));

describe('progi', () => {
  const licz = (b: number, rodzaj: Komitet['rodzaj'], reszta = 1000 - b) =>
    podzielWOkregach(sejm, [k('a'), k('c'), k('b', rodzaj)], [okreg('1', 40, { a: reszta - 300, c: 300, b })], los()).komitety.find((x) => x.id === 'b')!.dopuszczony;
  test('dokładnie 5% wystarcza, jeden głos mniej już nie', () => {
    expect(licz(50, 'komitet')).toBe(true);
    expect(licz(49, 'komitet', 951)).toBe(false);
  });
  test('koalicja potrzebuje 8%', () => {
    expect(licz(80, 'koalicja')).toBe(true);
    expect(licz(79, 'koalicja', 921)).toBe(false);
  });
  test('mniejszość z oświadczeniem nie ma progu', () => expect(licz(10, 'mniejszosc')).toBe(true));
  test('próg liczy się od wszystkich głosów, także na listy bez mandatów', () => {
    const w = podzielWOkregach(sejm, [k('a'), k('b'), k('c')], [okreg('1', 10, { a: 500, b: 460 }), okreg('2', 10, { a: 0, c: 40 })], los());
    expect(w.komitety.find((x) => x.id === 'c')).toMatchObject({ procent: 4, dopuszczony: false });
    expect(w.okregi.get('2')!.get('c') ?? 0).toBe(0);
  });
  test('gdy próg przekroczy najwyżej jeden komitet, progi spadają do 3% i 5%', () => {
    const komitety = [k('a'), ...'bcdefghijklmnopqrstuvwxyz'.split('').map((x) => k(x))];
    const glosy = Object.fromEntries(komitety.map(({ id }, i) => [id, i === 0 ? 215 : i <= 10 ? 35 : 29]));
    const w = podzielWOkregach(sejm, komitety, [okreg('1', 20, glosy)], los());
    expect(w.uzytoProguZapasowego).toBe(true);
    expect(w.komitety.filter((x) => x.dopuszczony)).toHaveLength(11);
    const rada = ordynacjaTypu(reguly, 'sejmik', DZIEN, 'listy-w-okregach');
    expect(podzielWOkregach(rada, komitety, [okreg('1', 20, glosy)], los()).uzytoProguZapasowego).toBe(false);
  });
  test('koalicja w PE i samorządzie ma próg 5%', () => {
    for (const [typ, system] of [['pe', 'listy-krajowe'], ['sejmik', 'listy-w-okregach'], ['rada-powiatu', 'listy-w-okregach'], ['rada-miasta', 'listy-w-okregach']] as const) {
      expect(ordynacjaTypu(reguly, typ, DZIEN, system).prog.koalicja).toBe(5);
    }
  });
  test('błędne dane są odrzucane', () => {
    expect(() => podzielWOkregach(sejm, [k('a')], [okreg('1', 5, { a: 10, x: 5 })], los())).toThrow('nieznanego');
    expect(() => podzielWOkregach(sejm, [k('a')], [okreg('1', 5, { a: 10.5 })], los())).toThrow('liczba głosów');
  });
});

test('neutralność: po zamianie nazw partii wyniki zamieniają się tak samo', () => {
  const dane = krajoweListy('sejm2023');
  const nazwy = dane.komitety.map((x) => x.id);
  const nowa = new Map(nazwy.map((n, i) => [n, nazwy[(i + 5) % nazwy.length]!]));
  const a = podzielWOkregach(sejm, dane.komitety, dane.okregi, los());
  const b = podzielWOkregach(sejm, dane.komitety.map((x) => ({ ...x, id: nowa.get(x.id)! })),
    dane.okregi.map((o) => ({ ...o, listy: o.listy.map((l) => ({ ...l, id: nowa.get(l.id)! })) })), los());
  for (const x of a.komitety) expect(b.komitety.find((y) => y.id === nowa.get(x.id))!.mandaty).toBe(x.mandaty);
});

describe('podział krajowy', () => {
  const pe = ordynacjaTypu(reguly, 'pe', DZIEN, 'listy-krajowe');
  test('mandaty idą tam, gdzie były głosy, a nie do okręgów z góry', () => {
    const w = podzielKrajowo(pe, 5, [k('a'), k('b')], [{ id: '1', listy: osoby({ a: 900, b: 100 }) }, { id: '2', listy: osoby({ a: 100, b: 300 }) }], los());
    expect(mandaty(w)).toEqual({ a: 4, b: 1 });
    expect(Object.fromEntries(w.okregi.get('1')!)).toEqual({ a: 4, b: 0 });
    expect(Object.fromEntries(w.okregi.get('2')!)).toEqual({ a: 0, b: 1 });
  });
  test('przy równych głosach krajowych decyduje liczba wygranych okręgów', () => {
    const w = podzielKrajowo(pe, 1, [k('a'), k('b')], [{ id: '1', listy: osoby({ a: 100, b: 10 }) }, { id: '2', listy: osoby({ a: 10, b: 50 }) }, { id: '3', listy: osoby({ a: 10, b: 60 }) }], los());
    expect(mandaty(w)).toEqual({ a: 0, b: 1 });
    expect(w.remisy[0]!.kryterium).toBe('okregi');
  });
});

describe('kandydaci', () => {
  test('mandat daje liczba głosów, nie miejsce na liście', () => {
    expect(obsadzMandaty(osoby({ jedynka: 100, dwojka: 50, ostatni: 300 }), 2, nowe()).wybrani).toEqual(['ostatni', 'jedynka']);
  });
  test('remis: obwody, potem los', () => {
    const r = nowe();
    expect(obsadzMandaty([{ id: 'a', glosy: 9, obwody: 1 }, { id: 'b', glosy: 9, obwody: 2 }], 1, r).wybrani).toEqual(['b']);
    obsadzMandaty(osoby({ a: 9, b: 9 }), 1, r);
    expect(r.protokol.map((x) => x.kryterium)).toEqual(['obwody', 'losowanie']);
  });
  test('za krótka lista zostawia mandaty nieobsadzone', () => {
    expect(obsadzMandaty(osoby({ a: 5 }), 3, nowe())).toEqual({ wybrani: ['a'], nieobsadzone: 2 });
  });
  test('zwolnione miejsce: następny z listy; w PE także z innych list komitetu', () => {
    const l1 = { id: 'l1', kandydaci: osoby({ a: 9, b: 5, c: 7 }) };
    const l2 = { id: 'l2', kandydaci: osoby({ x: 50, y: 40 }) };
    expect(nastepca('ta-sama-lista', l1, [l2], new Set(['a']), nowe())).toEqual({ lista: 'l1', kandydat: 'c' });
    expect(nastepca('ta-sama-lista', l1, [l2], new Set(['a', 'b', 'c']), nowe())).toBeNull();
    expect(nastepca('ta-sama-lista-potem-inne', l1, [l2], new Set(['a', 'b', 'c', 'x']), nowe())).toEqual({ lista: 'l2', kandydat: 'y' });
    expect(nastepca('ta-sama-lista-potem-inne', l1, [], new Set(['a', 'b', 'c']), nowe())).toBeNull();
  });
  test('rada rozwiązuje się po ubytku ponad 2/5 składu', () => {
    const rada = ordynacjaTypu(reguly, 'rada-powiatu', DZIEN, 'listy-w-okregach');
    expect(radaRozwiazana(rada, 15, 9)).toBe(false);
    expect(radaRozwiazana(rada, 15, 8)).toBe(true);
    expect(radaRozwiazana(sejm, 460, 100)).toBe(false);
  });
});

describe('większość i dwie tury', () => {
  const prezydent = ordynacjaTypu(reguly, 'prezydent', DZIEN, 'dwie-tury');
  const miasto = ordynacjaTypu(reguly, 'prezydent-miasta', DZIEN, 'dwie-tury');
  test('okręg jednomandatowy: zwykła większość, jedyny kandydat musi mieć ponad połowę', () => {
    expect(wiekszosciowo(osoby({ a: 40, b: 35, c: 25 }), nowe())).toEqual({ wybrany: 'a' });
    expect(wiekszosciowo(osoby({ a: 50 }), nowe(), 50)).toMatchObject({ wybrany: null });
    expect(wiekszosciowo(osoby({ a: 51 }), nowe(), 50)).toEqual({ wybrany: 'a' });
    expect(wiekszosciowo([], nowe())).toMatchObject({ powod: 'brak-kandydatow' });
  });
  test('pakt: wycofanie rywala z tego samego obozu może zmienić zwycięzcę', () => {
    expect(wiekszosciowo(osoby({ a: 40, b: 35, c: 25 }), nowe())).toEqual({ wybrany: 'a' });
    expect(wiekszosciowo(osoby({ a: 40, b: 35 + 25 }), nowe())).toEqual({ wybrany: 'b' });
  });
  test('dokładnie połowa głosów to za mało na pierwszą turę', () => {
    expect(pierwszaTura(prezydent, osoby({ a: 50, b: 30, c: 20 }), nowe())).toEqual({ typ: 'druga-tura', finalisci: ['a', 'b'], zaDni: 14 });
    expect(pierwszaTura(prezydent, osoby({ a: 51, b: 30, c: 20 }), nowe())).toEqual({ typ: 'wybrany', kto: 'a' });
  });
  test('remis o wejście do drugiej tury trafia do protokołu', () => {
    const r = nowe();
    pierwszaTura(prezydent, osoby({ a: 40, b: 30, c: 30 }), r);
    expect(r.protokol[0]).toMatchObject({ miedzy: ['b', 'c'], kryterium: 'losowanie' });
  });
  test('wycofanie finalisty: w wyborach prezydenta RP wchodzi trzeci i jest 14 dni więcej, w mieście zostaje jeden', () => {
    const g = osoby({ a: 40, b: 30, c: 20, d: 10 });
    expect(wycofanieFinalisty(prezydent, g, ['a', 'b'], 'a', nowe())).toEqual({ finalisci: ['b', 'c'], zaDni: 28 });
    expect(wycofanieFinalisty(miasto, g, ['a', 'b'], 'a', nowe())).toEqual({ finalisci: ['b'], zaDni: 14 });
    expect(() => wycofanieFinalisty(miasto, g, ['a', 'b'], 'c', nowe())).toThrow();
  });
  test('jedyny kandydat: prezydent RP - nowe wybory; miasto - tak/nie, a po porażce wybiera rada', () => {
    expect(pierwszaTura(prezydent, osoby({ a: 100 }), nowe())).toEqual({ typ: 'nowe-wybory' });
    expect(pierwszaTura(miasto, osoby({ a: 60 }), nowe(), 40)).toEqual({ typ: 'wybrany', kto: 'a' });
    expect(pierwszaTura(miasto, osoby({ a: 40 }), nowe(), 60)).toEqual({ typ: 'wybiera-rada' });
  });
  test('druga tura', () => expect(drugaTura(osoby({ a: 49, b: 51 }), nowe())).toEqual({ typ: 'wybrany', kto: 'b' }));
});

describe('rejestracja list', () => {
  const okregi = new Map(Array.from({ length: 41 }, (_, i) => [`${i + 1}`, 10]));
  const z = (i: number, podpisy: number, kobiety = 7, mezczyzni = 13) => ({ okreg: `${i}`, podpisy, kobiety, mezczyzni });
  const zgloszenia = (zPodpisami: number) => Array.from({ length: 41 }, (_, i) => z(i + 1, i < zPodpisami ? 5000 : 0));
  const przyjete = (w: Map<string, string[]>) => [...w.values()].filter((x) => !x.length).length;
  test('podpisy w 21 z 41 okręgów otwierają pozostałe, w 20 jeszcze nie', () => {
    expect(przyjete(rejestrujListy(sejm, okregi, zgloszenia(20)))).toBe(20);
    expect(przyjete(rejestrujListy(sejm, okregi, zgloszenia(21)))).toBe(41);
  });
  test('liczba kandydatów i udział płci', () => {
    const jedna = (kob: number, m: number) => rejestrujListy(sejm, okregi, [z(1, 5000, kob, m)]).get('1');
    expect(jedna(7, 13)).toEqual([]);
    expect(jedna(6, 14)).toEqual(['za-malo-kobiet']);
    expect(jedna(14, 6)).toEqual(['za-malo-mezczyzn']);
    expect(jedna(4, 5)).toEqual(['za-malo-kandydatow']);
    expect(jedna(10, 11)).toEqual(['za-duzo-kandydatow']);
    expect(() => rejestrujListy(sejm, okregi, [z(1, 5000), z(1, 5000)])).toThrow('dwie listy');
  });
  test('rada powiatu: lista z trzema osobami potrzebuje tylko jednej osoby każdej płci', () => {
    const rada = ordynacjaTypu(reguly, 'rada-powiatu', DZIEN, 'listy-w-okregach');
    const lista = (kob: number, m: number) => rejestrujListy(rada, new Map([['1', 5]]), [z(1, 200, kob, m)]).get('1');
    expect(lista(1, 2)).toEqual([]);
    expect(lista(0, 3)).toEqual(['za-malo-kobiet']);
    expect(lista(1, 3)).toEqual(['za-malo-kobiet']);
  });
  test('kandydaci na urzędy i do Senatu', () => {
    const senat = ordynacjaTypu(reguly, 'senat', DZIEN, 'okregi-jednomandatowe');
    const miasto = ordynacjaTypu(reguly, 'prezydent-miasta', DZIEN, 'dwie-tury');
    expect([1999, 2000].map((podpisy) => kandydatZarejestrowany(senat, { podpisy }))).toEqual([false, true]);
    expect(kandydatZarejestrowany(miasto, { podpisy: 0, okregiZListami: [3, 5] })).toBe(true);
    expect(kandydatZarejestrowany(miasto, { podpisy: 9999, okregiZListami: [2, 5] })).toBe(false);
    expect(kandydatZarejestrowany(miasto, { podpisy: 2999, przedterminoweWMiescie: 300_000 })).toBe(false);
    expect(kandydatZarejestrowany(miasto, { podpisy: 2000, przedterminoweWMiescie: 100_000 })).toBe(true);
  });
  test('prawdziwe listy z 2023 i 2024 r. spełniają zapisane reguły liczby kandydatów i płci', () => {
    for (const [wybory, typ, system] of [['sejm2023', 'sejm', 'listy-w-okregach'], ['pe2024', 'pe', 'listy-krajowe'], ['sejmik2024', 'sejmik', 'listy-w-okregach'], ['rada_powiatu2024', 'rada-powiatu', 'listy-w-okregach'], ['rada_miasta2024', 'rada-miasta', 'listy-w-okregach']] as const) {
      const o = ordynacjaTypu(reguly, typ, '2024-04-07', system);
      const mandatyOkregu = new Map(csv('wybory/okregi').filter((x) => x['wybory'] === wybory).map((x) => [`${x['jednostka']} ${x['okreg']}`, Number(x['mandaty'])]));
      const listy = grupuj(csv('wybory/kandydaci').filter((x) => x['wybory'] === wybory), (x) => `${x['jednostka']} ${x['okreg']}|${x['komitet']}`);
      const powody = new Map<string, number>();
      for (const [nazwa, w] of listy) {
        const id = nazwa.split('|')[0]!;
        const kobiety = w.filter((x) => x['plec'] === 'K').length;
        const zgl = { okreg: id, podpisy: o.podpisy.liczba, kobiety, mezczyzni: w.length - kobiety };
        for (const p of rejestrujListy(o, new Map([[id, mandatyOkregu.get(id)!]]), [zgl]).get(id)!) powody.set(p, (powody.get(p) ?? 0) + 1);
      }
      // Po rejestracji listy tracą pojedyncze osoby (śmierć, skreślenie), więc dopuszczamy do 2% list.
      const razem = [...powody.values()].reduce((a, b) => a + b, 0);
      expect(powody.get('za-duzo-kandydatow') ?? 0, wybory).toBe(0);
      expect(razem / listy.size, `${wybory} ${JSON.stringify([...powody])}`).toBeLessThan(0.02);
    }
  });
});

describe('skład rad według ludności', () => {
  test('progi z ustaw', () => {
    const s = (typ: 'sejmik' | 'rada-powiatu' | 'rada-miasta', n: number) => skladRady(ordynacjaTypu(reguly, typ, DZIEN, 'listy-w-okregach').sklad, n);
    expect([2_000_000, 2_000_001, 5_400_000].map((n) => s('sejmik', n))).toEqual([30, 33, 51]);
    expect([40_000, 40_001, 60_001, 900_000].map((n) => s('rada-powiatu', n))).toEqual([15, 17, 19, 29]);
    expect([50_000, 100_000, 200_000, 200_001, 760_000, 5_000_000].map((n) => s('rada-miasta', n))).toEqual([21, 23, 25, 28, 43, 45]);
  });
  test.each([['sejmik2024', 'sejmik', 16], ['rada_powiatu2024', 'rada-powiatu', 314], ['rada_miasta2024', 'rada-miasta', 66]] as const)('%s: reguła daje prawdziwą liczbę radnych', (wybory, typ, ile) => {
    const o = ordynacjaTypu(reguly, typ, '2024-04-07', 'listy-w-okregach');
    const rady = grupuj(csv('wybory/okregi').filter((x) => x['wybory'] === wybory), (x) => x['jednostka']!);
    expect(rady.size).toBe(ile);
    const zle: string[] = [];
    let naProgu = 0;
    for (const [j, w] of rady) {
      const [n, m] = ['mieszkancy', 'mandaty'].map((p) => w.reduce((a, x) => a + Number(x[p]), 0)) as [number, number];
      const nasze = o.wyjatkiSkladu[j] ?? skladRady(o.sklad, n);
      if (nasze === m) continue;
      // Liczbę radnych ustalono na innym stanie ludności niż ten w pliku PKW, więc przy samym progu może wyjść inaczej.
      const przyProgu = [0.99, 1.01].map((x) => skladRady(o.sklad, n * x)).includes(m);
      if (przyProgu) naProgu++;
      else zle.push(`${j}: ${n} mieszk., reguła ${nasze}, było ${m}`);
    }
    expect(zle).toEqual([]);
    expect(naProgu).toBeLessThanOrEqual(4);
  });
});

describe('referenda', () => {
  const o = (typ: string) => ordynacjaTypu(reguly, typ, DZIEN, 'referendum');
  test('ogólnokrajowe wiąże dopiero powyżej połowy uprawnionych', () => {
    const g = { uprawnieni: 1000, tak: 400, nie: 90 };
    expect(rozstrzygnijReferendum(o('referendum-krajowe'), { ...g, glosujacy: 500 })).toEqual({ wazne: false, wymaganyUdzial: 501, odpowiedz: null });
    expect(rozstrzygnijReferendum(o('referendum-krajowe'), { ...g, glosujacy: 501 })).toMatchObject({ wazne: true, odpowiedz: 'tak' });
  });
  test('lokalne: 30% uprawnionych wystarcza', () => {
    expect(rozstrzygnijReferendum(o('referendum-lokalne'), { uprawnieni: 1000, glosujacy: 300, tak: 100, nie: 200 })).toMatchObject({ wazne: true, odpowiedz: 'nie' });
  });
  test('odwołanie: 3/5 głosujących w wyborach organu, a nie część uprawnionych', () => {
    const g = { uprawnieni: 100_000, glosujacyWWyborach: 50_001, tak: 29_000, nie: 500 };
    expect(rozstrzygnijReferendum(o('referendum-odwolawcze'), { ...g, glosujacy: 30_000 })).toMatchObject({ wazne: false, wymaganyUdzial: 30_001 });
    expect(rozstrzygnijReferendum(o('referendum-odwolawcze'), { ...g, glosujacy: 30_001 })).toMatchObject({ wazne: true, odpowiedz: 'tak' });
    expect(() => rozstrzygnijReferendum(o('referendum-odwolawcze'), { uprawnieni: 1, glosujacy: 1, tak: 1, nie: 0 })).toThrow();
  });
});
