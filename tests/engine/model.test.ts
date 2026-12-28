import { describe, expect, test } from 'vitest';
import {
  bladBranzy, DaneModelu, nastepnyTydzien, nastrojeStartowe, oddajGlosy, odleglosc, ordynacjaTypu, Parametry, podzielWOkregach, polePrzestrzenne, policzPoparcie,
  prognozuj, przeprowadzSondaz, pusteSkutki, skutkiLacznie, sredniaSondazy, strumien, udzialy, wOkregach, wyjasnijZmiane, zbudujModel,
  type Model, type Nastroje, type Taktyka, type Wplyw,
} from '../../engine/src/index.ts';
import { csv, paczkaKraju } from '../../engine/node/dane.ts';
import { okregiKrajowe, wczytajModel, ZBIORCZA } from '../../engine/node/model.ts';

const { model: m, pracownie, rzad, start } = wczytajModel();
const n0 = nastrojeStartowe(m, rzad);
const kraj = (n: Nastroje, model: Model = m, t?: Taktyka): number[] => udzialy(model, policzPoparcie(model, skutkiLacznie(model, n, t), 'sejm').glosy);
const p = (id: string, model: Model = m): number => model.indeks.get(id)!;
const wplyw = (w: Partial<Wplyw> & Pick<Wplyw, 'partia' | 'sila'>): Wplyw => ({ przyczyna: 'kampania', opis: 'test', zasieg: {}, tydzien: 0, ...w });
const z = (...w: Wplyw[]): Nastroje => ({ ...n0, wplywy: w });
const pole = polePrzestrzenne(m);
const bezBledu = m.partie.map(() => 0);
const baza = policzPoparcie(m, pusteSkutki(m), 'sejm');

describe('stan startowy', () => {
  test('silnik i potok danych dają te same udziały w każdym powiecie', () => {
    for (const [d, w] of csv('model/poparcie_start_powiaty').entries()) {
      const u = udzialy(m, baza.glosy, [d]);
      m.partie.forEach((id, i) => expect(Math.abs(u[i]! * 100 - Number(w[id]))).toBeLessThan(0.01));
    }
  });
  test('kraj zgadza się ze średnią sondaży, a frekwencja z rokiem 2023', () => {
    kraj(n0).forEach((u, i) => expect(Math.abs(u - m.dane.start[m.partie[i]!]!)).toBeLessThan(1e-4));
    const f = baza.glosy.reduce((a, b) => a + b, 0) / m.dane.uprawnieni.reduce((a, b) => a + b, 0);
    expect(f).toBeGreaterThan(0.72);
    expect(f).toBeLessThan(0.75);
  });
  test('każdy uprawniony jest policzony raz i nikt nie głosuje dwa razy', () => {
    const z_ = baza.zwolennicy;
    m.dane.uprawnieni.forEach((u, d) => {
      let [s, g] = [0, 0];
      for (let i = 0; i < m.P; i++) { s += z_[d * m.P + i]!; g += baza.glosy[d * m.P + i]!; }
      expect(Math.abs(s / u - 1)).toBeLessThan(1e-3);
      expect(g).toBeLessThan(s);
    });
  });
  test('do Parlamentu Europejskiego i sejmików idzie mniej ludzi niż do Sejmu', () => {
    const suma = (r: string): number => policzPoparcie(m, pusteSkutki(m), r).glosy.reduce((a, b) => a + b, 0);
    expect(suma('pe')).toBeLessThan(suma('sejmik'));
    expect(suma('sejmik')).toBeLessThan(suma('sejm'));
    expect(() => policzPoparcie(m, pusteSkutki(m), 'brak')).toThrow('Brak frekwencji');
  });
});

describe('neutralność', () => {
  test('zmiana kolejności partii w danych nie zmienia niczyjego wyniku', () => {
    const kol = [...m.partie.keys()].reverse();
    const t = (x: number[][]): number[][] => x.map((w) => kol.map((i) => w[i]!));
    const dane: DaneModelu = {
      ...m.dane, partie: kol.map((i) => m.partie[i]!), powinowactwo: t(m.dane.powinowactwo), lokalny: t(m.dane.lokalny), klasyPartii: t(m.dane.klasyPartii),
      odchylkiRodzaju: Object.fromEntries(Object.entries(m.dane.odchylkiRodzaju).map(([k, x]) => [k, t(x)])),
    };
    const m2 = zbudujModel(dane, m.par);
    const w = [wplyw({ partia: 'pis', sila: 0.05 }), wplyw({ partia: 'ko', sila: -0.05, zasieg: { typy: ['centrysci'] } })];
    const krok = (x: Model): number[] => kraj(nastepnyTydzien(x, { ...nastrojeStartowe(x, rzad), wplywy: w }, 'a'), x);
    const [a, b] = [krok(m), krok(m2)];
    kol.forEach((i, j) => expect(b[j]!).toBeCloseTo(a[i]!, 10));
  });
  test('zamiana etykiet dwóch partii zamienia ich wyniki, nic więcej', () => {
    const [a, b] = [p('ko'), p('pis')];
    const zam = <T>(w: readonly T[]): T[] => w.map((x, i) => (i === a ? w[b]! : i === b ? w[a]! : x));
    const dane = { ...m.dane, powinowactwo: m.dane.powinowactwo.map(zam), lokalny: m.dane.lokalny.map(zam), klasyPartii: m.dane.klasyPartii.map(zam) };
    const u1 = kraj(z(wplyw({ partia: 'ko', sila: 0.1 })));
    const m2 = zbudujModel(dane, m.par);
    const u2 = kraj(z(wplyw({ partia: 'pis', sila: 0.1 })), m2);
    zam(u1).forEach((u, i) => expect(u2[i]!).toBeCloseTo(u, 10));
  });
});

describe('skutki działań', () => {
  test('typowa akcja daje dziesiąte części punktu procentowego', () => {
    for (const id of ['ko', 'pis', 'konfederacja']) {
      const dz = (kraj(z(wplyw({ partia: id, sila: m.par.typowaAkcja })))[p(id)]! - kraj(n0)[p(id)]!) * 100;
      expect(dz).toBeGreaterThan(0.05);
      expect(dz).toBeLessThan(0.5);
    }
  });
  test('kolejne akcje dają coraz mniej, a z czasem słabną', () => {
    const zysk = (ile: number, tydzien = 0): number => kraj({ ...z(...Array.from({ length: ile }, () => wplyw({ partia: 'ko', sila: 0.015 }))), tydzien })[p('ko')]! - kraj(n0)[p('ko')]!;
    expect(zysk(10)).toBeLessThan(10 * zysk(1) * 0.75);
    expect(zysk(1000)).toBeLessThan(0.05);
    expect(zysk(1, m.par.polowaZaniku.kampania) / zysk(1)).toBeCloseTo(0.5, 1);
    let n = z(wplyw({ partia: 'ko', sila: 0.015 }));
    for (let i = 0; i < 60; i++) n = nastepnyTydzien(m, n, 1);
    expect(n.wplywy).toHaveLength(0);
  });
  test('akcja w powiecie działa tylko w nim', () => {
    const s = policzPoparcie(m, skutkiLacznie(m, z(wplyw({ partia: 'psl', sila: 0.2, zasieg: { jednostki: ['1465'] } }))), 'sejm').glosy;
    m.dane.jednostki.forEach((j, d) => {
      if (j.id === '1465') expect(s[d * m.P + p('psl')]!).toBeGreaterThan(baza.glosy[d * m.P + p('psl')]! * 1.1);
      else expect(s[d * m.P + p('psl')]!).toBeCloseTo(baza.glosy[d * m.P + p('psl')]!, 6);
    });
  });
  test('demobilizacja zabiera głosy, ale nie zwolenników, i nie daje ich nikomu', () => {
    const x = policzPoparcie(m, skutkiLacznie(m, z(wplyw({ partia: 'pis', przyczyna: 'mobilizacja', sila: -0.3 }))), 'sejm');
    const suma = (t: Float64Array, id: string): number => { let s = 0; for (let d = 0; d < m.D; d++) s += t[d * m.P + p(id)]!; return s; };
    expect(suma(x.zwolennicy, 'pis')).toBeCloseTo(suma(baza.zwolennicy, 'pis'), 3);
    expect(suma(x.glosy, 'ko')).toBeCloseTo(suma(baza.glosy, 'ko'), 3);
    // utrata własnych wyborców przez zniechęcenie kosztuje tyle, co wyraźny odpływ do rywali
    const strata = kraj(n0)[p('pis')]! - udzialy(m, x.glosy)[p('pis')]!;
    expect(strata).toBeGreaterThan(0.005);
    expect(strata).toBeLessThan(0.02);
  });
  test('partia tracąca wyborców oddaje ich najpierw partiom drugiego wyboru', () => {
    const u = kraj(z(wplyw({ partia: 'kkp', sila: -0.2, przyczyna: 'wydarzenie' })));
    const wzrost = (id: string): number => (u[p(id)]! - kraj(n0)[p(id)]!) / kraj(n0)[p(id)]!;
    expect(wzrost('konfederacja')).toBeGreaterThan(4 * wzrost('ko'));
  });
  test('stanowisko bliższe wyborcom pomaga u nich, a szkodzi u tych, od których partia się oddala', () => {
    const os = m.dane.osie.indexOf('swiatopoglad');
    const nowe = [...m.dane.pozycje['ko']!];
    nowe[os]! = 6.5;
    const n = { ...n0, pozycje: { ...n0.pozycje, ko: nowe } };
    const s = skutkiLacznie(m, n).klasa;
    const klasa = (typ: string): number => s[m.dane.typKlasy.indexOf(m.dane.typy.indexOf(typ)) * m.P + p('ko')]!;
    expect(klasa('konserwatysci')).toBeGreaterThan(0);
    expect(klasa('progresywisci')).toBeLessThan(0);
    expect(kraj(n)[p('ko')]!).toBeLessThan(kraj(n0)[p('ko')]!);
  });
  test('temat, który zyskuje na znaczeniu, pomaga partii bliskiej wyborcom w tej sprawie', () => {
    const os = m.dane.osie.indexOf('klimat');
    const u = kraj({ ...n0, waznosc: m.dane.osie.map((_, i) => (i === os ? 1 : 0)) });
    expect(Math.max(...u.map((x, i) => Math.abs(x - kraj(n0)[i]!)))).toBeGreaterThan(0.002);
    // pozycja identyczna z wyborcami nie traci nic, gdy waga rośnie
    expect(odleglosc(m.dane, 0, m.dane.poglady[0]!)).toBe(0);
  });
  test('gorsza gospodarka i ocena rządu szkodzą rządzącym, premierowi najbardziej', () => {
    const u = kraj({ ...n0, gospodarka: -20, ocenaRzadu: -20 });
    expect(u[p('ko')]!).toBeLessThan(kraj(n0)[p('ko')]!);
    expect(u[p('pis')]!).toBeGreaterThan(kraj(n0)[p('pis')]!);
    const s = skutkiLacznie(m, { ...n0, gospodarka: -20 }).komorka;
    expect(s[p('ko')]!).toBeLessThan(s[p('psl')]!);
  });
  test('głosowanie taktyczne uderza w partię pod progiem dopiero przed wyborami', () => {
    const t = (tygodniDoWyborow: number): Taktyka => ({ sondaze: m.dane.start, progi: Object.fromEntries(m.partie.map((x) => [x, 0.05])), tygodniDoWyborow });
    expect(kraj(n0, m, t(30))).toEqual(kraj(n0));
    const u = kraj(n0, m, t(0));
    expect(u[p('pl2050')]!).toBeLessThan(kraj(n0)[p('pl2050')]! * 0.88);
    expect(u[p('ko')]!).toBeGreaterThan(kraj(n0)[p('ko')]!);
  });
  test('nieznany zasięg i partia to błąd, a nie cisza', () => {
    expect(() => skutkiLacznie(m, z(wplyw({ partia: 'ko', sila: 1, zasieg: { jednostki: ['9999'] } })))).toThrow('Nieznany zasięg');
    expect(() => skutkiLacznie(m, z(wplyw({ partia: 'xyz', sila: 1 })))).toThrow('Nieznana partia');
  });
});

describe('wyjaśnienie zmiany', () => {
  const b: Nastroje = {
    ...nastepnyTydzien(m, z(wplyw({ partia: 'ko', sila: 0.1 }), wplyw({ partia: 'pis', sila: -0.2, przyczyna: 'mobilizacja' })), 5),
    gospodarka: -10, ocenaRzadu: 5, oceny: { ...n0.oceny, ko: { lider: 10, wiarygodnosc: -5 } },
  };
  test('wkłady przyczyn sumują się dokładnie do zmiany', () => {
    const w = wyjasnijZmiane(m, n0, b, 'sejm');
    const naprawde = kraj(b);
    for (let i = 0; i < m.P; i++) {
      const suma = [...w.wklady.values()].reduce((s, x) => s + x[i]!, 0);
      expect(suma).toBeCloseTo(w.po[i]! - w.przed[i]!, 12);
      expect(w.po[i]!).toBeCloseTo(naprawde[i]!, 10);
    }
    expect([...w.wklady.keys()].sort()).toEqual(['gospodarka', 'kampania', 'lider', 'mobilizacja', 'rzad', 'wahania', 'wiarygodnosc']);
  });
  test('nie zdradza różnicy między sondażami a prawdą', () => {
    const x = nastrojeStartowe(m, rzad, bladBranzy(m, 1, 'start'));
    expect([...wyjasnijZmiane(m, x, nastepnyTydzien(m, x, 1), 'sejm').wklady.keys()]).toEqual(['wahania']);
  });
});

describe('sondaże', () => {
  const branza = bladBranzy(m, 7, 'start');
  test('na starcie sondaże pokazują to, co prawdziwe sondaże, a prawda jest inna', () => {
    const n = nastrojeStartowe(m, rzad, branza);
    const u = kraj(n);
    const widac = u.map((x, i) => x * Math.exp(branza[i]!));
    const s = widac.reduce((a, b) => a + b, 0);
    widac.forEach((x, i) => expect(x / s).toBeCloseTo(m.dane.start[m.partie[i]!]!, 3));
    expect(Math.max(...u.map((x, i) => Math.abs(x - m.dane.start[m.partie[i]!]!)))).toBeGreaterThan(0.005);
  });
  test('błąd próby ma właściwą wielkość, a średnia wielu sondaży trafia w prawdę, gdy nie ma odchyleń', () => {
    const wyniki = Array.from({ length: 300 }, (_, i) => przeprowadzSondaz(m, baza, { ...pracownie[0]!, odchylenie: {} }, { ziarno: i, tydzien: 0, branza: bezBledu }).wyniki['ko']!);
    const sr = wyniki.reduce((a, b) => a + b, 0) / 300;
    const sd = Math.sqrt(wyniki.reduce((a, b) => a + (b - sr) ** 2, 0) / 300);
    expect(Math.abs(sr - m.dane.start['ko']!)).toBeLessThan(0.004);
    expect(sd).toBeGreaterThan(0.013);
    expect(sd).toBeLessThan(0.019);
  });
  test('odchylenie pracowni widać w jej wynikach', () => {
    const sr = (o: Record<string, number>): number => Array.from({ length: 100 }, (_, i) => przeprowadzSondaz(m, baza, { ...pracownie[0]!, odchylenie: o }, { ziarno: i, tydzien: 0, branza: bezBledu }).wyniki['pis']!).reduce((a, b) => a + b, 0);
    expect(sr({ pis: 3 }) - sr({})).toBeGreaterThan(2);
  });
  test('sondaż wewnętrzny w jednym powiecie i średnia pomijająca sondaże lokalne', () => {
    const lok = przeprowadzSondaz(m, baza, pracownie[0]!, { ziarno: 1, tydzien: 3, branza, jednostki: ['1465'], proba: 500 });
    expect(lok.wyniki['ko']!).toBeGreaterThan(0.3);
    expect(lok.blad['ko']!).toBeGreaterThan(0.04);
    expect(sredniaSondazy(m, [lok], 3)).toBeNull();
    const [s1, s2] = [0, 3].map((tydzien) => przeprowadzSondaz(m, baza, pracownie[0]!, { ziarno: 1, tydzien, branza }));
    expect(sredniaSondazy(m, [s1!, s2!, lok], 3)).toEqual(s2!.wyniki);
  });
});

describe('wybory i prognoza', () => {
  const o = ordynacjaTypu(paczkaKraju('pl').reguly, 'sejm', start, 'listy-w-okregach');
  const okregi = okregiKrajowe();
  const komitety = m.partie.filter((x) => x !== ZBIORCZA).map((id) => ({ id, rodzaj: 'komitet' as const }));
  const startuja = new Set(komitety.map((k) => k.id));

  test('wieczór wyborczy: wszystkie głosy i mandaty rozdane, w czasie poniżej 3 s', () => {
    const t = performance.now();
    const pole2 = polePrzestrzenne(m);
    const g = oddajGlosy(m, baza, pole2, 'x', 'sejm-1');
    const w = podzielWOkregach(o, komitety, wOkregach(m, g, okregi, startuja), strumien('x', 'remisy'));
    expect(performance.now() - t).toBeLessThan(3000);
    expect(g.every((x) => Number.isSafeInteger(x) && x >= 0)).toBe(true);
    expect(Math.abs(g.reduce((a, b) => a + b, 0) - baza.glosy.reduce((a, b) => a + b, 0))).toBeLessThan(m.D);
    expect(w.komitety.reduce((s, k) => s + k.mandaty, 0)).toBe([...okregi.values()].reduce((a, b) => a + b, 0));
    expect(oddajGlosy(m, baza, pole2, 'x', 'sejm-1')).toEqual(g);
    expect(oddajGlosy(m, baza, pole2, 'y', 'sejm-1')).not.toEqual(g);
  });
  test('błędy sąsiednich powiatów są podobne, odległych nie', () => {
    const j = m.dane.jednostki;
    const N = 300;
    const pr = Array.from({ length: N }, (_, i) => pole(strumien(i, 'pole')));
    const kor = (a: number, b: number): number => pr.reduce((s, x) => s + x[a]! * x[b]!, 0) / N;
    const i = (id: string): number => j.findIndex((x) => x.id === id);
    expect(kor(i('1465'), i('1421'))).toBeGreaterThan(0.6);   // Warszawa i powiat pruszkowski
    expect(Math.abs(kor(i('1465'), i('3262')))).toBeLessThan(0.2);   // Warszawa i Szczecin
  });
  test('prognoza: z tych samych sondaży i ziarna wychodzi to samo, przedziały obejmują sondaż', () => {
    const licz = () => prognozuj(m, m.dane.start, { ordynacja: o, okregi, komitety, rodzaj: 'sejm', pole, ziarno: 3, losowania: 200 });
    const a = licz();
    expect(licz().partie).toEqual(a.partie);
    for (const x of a.partie) {
      const u = m.dane.start[x.id]! * 100;
      expect(x.glosy[1]).toBeLessThan(u);
      expect(x.glosy[2]).toBeGreaterThan(u);
    }
    expect(a.partie.find((x) => x.id === 'ko')!.szansaNaProg).toBe(1);
    expect(a.partie.find((x) => x.id === 'pl2050')!.szansaNaProg).toBeLessThan(0.05);
    expect(a.szansaWiekszosci(m.partie.filter((x) => x !== ZBIORCZA), 460)).toBe(1);
  });
});

describe('nowa partia', () => {
  const nowa = { id: 'nowa', pozycje: m.dane.poglady[m.dane.typy.indexOf('centrysci')]!, rozpoznawalnosc: -2.5 };
  const m2 = zbudujModel(m.dane, m.par, [nowa]);
  test('nierozpoznawalna nie zmienia sceny, znana bierze głosy tam, gdzie jest blisko wyborców', () => {
    const cicha = zbudujModel(m.dane, m.par, [{ ...nowa, rozpoznawalnosc: -20 }]);
    kraj(nastrojeStartowe(cicha, rzad), cicha).slice(0, -1).forEach((u, i) => expect(u).toBeCloseTo(kraj(n0)[i]!, 6));
    const u = kraj(nastrojeStartowe(m2, rzad), m2);
    expect(u.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10);
    expect(u[p('nowa', m2)]!).toBeGreaterThan(0.005);
    expect(u[p('nowa', m2)]!).toBeLessThan(0.15);
    const daleka = zbudujModel(m.dane, m.par, [{ ...nowa, pozycje: [7, 1, 7, 1, 1, 7] }]);
    expect(kraj(nastrojeStartowe(daleka, rzad), daleka).at(-1)!).toBeLessThan(u.at(-1)!);
  });
  test('powtórzona nazwa i zła liczba osi są odrzucane', () => {
    expect(() => zbudujModel(m.dane, m.par, [{ ...nowa, id: 'ko' }])).toThrow('Powtórzony');
    expect(() => zbudujModel(m.dane, m.par, [{ ...nowa, pozycje: [1] }])).toThrow('liczba osi');
  });
});

test('powtarzalność: rok gry z tego samego ziarna jest identyczny', () => {
  const rok = (ziarno: number): number[] => {
    let n = n0;
    for (let t = 0; t < 52; t++) n = nastepnyTydzien(m, { ...n, wplywy: [...n.wplywy, wplyw({ partia: 'ko', sila: 0.01, tydzien: n.tydzien })] }, ziarno);
    return kraj(n);
  };
  expect(rok(1)).toEqual(rok(1));
  expect(rok(1)).not.toEqual(rok(2));
});

test('szybkość: tydzień z przeliczeniem poparcia zajmuje mniej niż 20 ms', () => {
  let n = z(...Array.from({ length: 300 }, (_, i) => wplyw({ partia: m.partie[i % 9]!, sila: 0.01, zasieg: { jednostki: [m.dane.jednostki[i]!.id] } })));
  const t = performance.now();
  for (let i = 0; i < 20; i++) { n = nastepnyTydzien(m, n, 1); policzPoparcie(m, skutkiLacznie(m, n), 'sejm'); }
  expect((performance.now() - t) / 20).toBeLessThan(20);
});

test('dane i parametry bez statusu są odrzucane', () => {
  expect(() => Parametry.parse({ ...m.par })).toThrow();
  expect(() => DaneModelu.parse({ ...m.dane, sklad: 'x' })).toThrow();
});
