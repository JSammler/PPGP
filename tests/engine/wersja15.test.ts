import { describe, expect, test } from 'vitest';
import { BLOKOW, delegacja, forma, glosWSprawieBudowy, GOTOWE_GRAFIKI, grafikPartii, KRYZYS_NAJKROCEJ, mnoznikGrafiku, nowaGra, partia, przebiegTury, przeszkodaInwestycji, rozstrzygnijSprawe, rozstrzygnijWstrzas, Swiat, tydzienCelow, tydzienDelegacji, tydzienGrafiku, tydzienProjektow, tydzienPrzeplywow, tydzienWstrzasow, ustawGrafik, widok, wzorWstrzasu, zacznijInwestycje, zacznijWstrzas, dodajZuzycie, type Sprawa, type StanGry } from '../../engine/src/index.ts';
import { wczytajTresc } from '../../engine/node/gra.ts';

const w = new Swiat(wczytajTresc());
const gra = (id = 'ko', ziarno = 'v15'): StanGry => nowaGra(w, ziarno, { rodzaj: 'istniejaca', partia: id });
const nic = (): void => {};

describe('wstrząsy', () => {
  test('zdarzają się w różnych obszarach i nie wracają od razu', () => {
    const s = gra();
    const byly: string[] = [];
    for (let i = 0; i < 100; i++) { const l = new Set(s.wstrzasy?.aktywne.map((x) => x.klucz)); tydzienWstrzasow(w, s, nic); byly.push(...s.wstrzasy!.aktywne.filter((x) => !l.has(x.klucz)).map((x) => x.id)); s.tydzien++; }
    expect(byly.length).toBeGreaterThan(12);
    expect(new Set(byly).size).toBe(byly.length);
    expect(new Set(byly.map((id) => wzorWstrzasu(w, id).obszar)).size).toBeGreaterThanOrEqual(5);
  });
  test('własny kłopot to karta, a dobra odpowiedź go skraca', () => {
    const s = gra();
    const karty: Sprawa[] = [];
    const a = zacznijWstrzas(w, s, 'szpieg', { partia: 'ko' }, (x) => karty.push(x));
    expect(karty).toHaveLength(1);
    const przed = a.do;
    expect(rozstrzygnijWstrzas(w, s, karty[0]!, 'pokazac').ok).toBe(true);
    expect(a.do).toBeLessThan(przed);
    expect(a.reakcja).toBeTruthy();
  });
  test('partia komputera odpowiada sama', () => {
    const s = gra();
    expect(zacznijWstrzas(w, s, 'szpieg', { partia: 'pis' }, nic).reakcja).toBeTruthy();
  });
  test('każdy tekst ma wypełnione wszystkie znaczniki', () => {
    for (const z of w.t.wstrzasy.lista) {
      const s = gra();
      const miejsce = Object.keys(s.samorzad.jednostki).find((id) => s.samorzad.jednostki[id]!.szef?.partia === 'ko')!;
      const karty: Sprawa[] = [];
      zacznijWstrzas(w, s, z.id, z.obszar === 'zagranica' || z.obszar === 'unia' ? { partia: null } : z.obszar === 'samorzad' ? { partia: 'ko', miejsce } : { partia: 'ko' }, (x) => karty.push(x));
      expect(JSON.stringify(karty)).not.toMatch(/\{(partia|lider|miejsce|szef)\}/);
      // O sprawach, które nas nie dotyczą, karta przychodzi tylko czasem
      if (z.obszar !== 'zagranica' && z.obszar !== 'unia') expect(karty).toHaveLength(1);
      for (const k of karty) for (const o of k.opcje) expect(rozstrzygnijWstrzas(w, s, k, o.id).ok).toBe(true);
    }
  });
});
describe('budowy', () => {
  test('gracz zaczyna budowę tam, gdzie rządzi, i nie dwie naraz', () => {
    const s = gra();
    const [id] = Object.entries(s.samorzad.jednostki).find(([k, j]) => j.szef?.partia === 'ko' && w.t.projekty.some((z) => przeszkodaInwestycji(w, s, k, z.id, 'ko') === null))!;
    const z = w.t.projekty.find((x) => przeszkodaInwestycji(w, s, id, x.id, 'ko') === null)!;
    expect(zacznijInwestycje(w, s, id, z.id, 'pis').ok).toBe(false);
    expect(zacznijInwestycje(w, s, id, z.id, 'ko').ok).toBe(true);
    expect(zacznijInwestycje(w, s, id, z.id, 'ko').ok).toBe(false);
    const dlug = s.samorzad.jednostki[id]!.dlug;
    for (let i = 0; i < 260 && s.projekty!.lista[0]!.stan === 'trwa'; i++) { s.sprawy = []; tydzienProjektow(w, s, nic); s.tydzien++; }
    expect(s.projekty!.lista[0]!.stan).toBe('gotowy');
    expect(s.samorzad.jednostki[id]!.dlug).toBeGreaterThan(dlug);
  });
  test('wstęgę przecina ten, kto rządzi w dniu otwarcia', () => {
    const s = gra();
    const [id, j] = Object.entries(s.samorzad.jednostki).find(([k, x]) => x.szef?.partia === 'ko' && w.t.projekty.some((z) => przeszkodaInwestycji(w, s, k, z.id, 'ko') === null))!;
    zacznijInwestycje(w, s, id, w.t.projekty.find((x) => przeszkodaInwestycji(w, s, id, x.id, 'ko') === null)!.id, 'ko');
    s.projekty!.lista[0]!.postep = 0.9999; s.projekty!.lista[0]!.ryzyko = 0;
    j.szef = { ...j.szef!, partia: 'pis' };
    tydzienProjektow(w, s, nic);
    expect(s.nastroje.wplywy.some((x) => x.partia === 'pis' && x.opis.includes(w.t.projekty.find((z) => z.id === s.projekty!.lista[0]!.wzor)!.nazwa))).toBe(true);
    expect(s.nastroje.wplywy.some((x) => x.partia === 'ko' && x.opis.includes(': '))).toBe(false);
  });
});
test('na starcie część budów już trwa, a zapis bez nowych pól też je dostaje', () => {
  const s = gra();
  expect(s.projekty).toBeUndefined();
  przebiegTury(w, s);
  expect(s.projekty!.lista.length).toBeGreaterThan(5);
  expect(new Set(s.projekty!.lista.map((p) => p.miejsce)).size).toBe(s.projekty!.lista.length);
});
test('głos w sprawie cudzej budowy rozlicza otwarcie i opóźnienie', () => {
  for (const [glos, racja] of [['za', true], ['przeciw', false]] as const) {
    const s = gra('psl');
    const [id] = Object.entries(s.samorzad.jednostki).find(([k, x]) => x.szef?.partia === 'ko' && w.t.projekty.some((z) => przeszkodaInwestycji(w, s, k, z.id, 'ko') === null))!;
    zacznijInwestycje(w, s, id, w.t.projekty.find((x) => przeszkodaInwestycji(w, s, id, x.id, 'ko') === null)!.id, 'ko');
    const p = s.projekty!.lista[0]!;
    expect(glosWSprawieBudowy(w, s, p.nr, glos).ok).toBe(true);
    expect(glosWSprawieBudowy(w, s, p.nr, glos).ok).toBe(false);
    const przed = s.nastroje.oceny['psl']!.wiarygodnosc;
    p.postep = 0.9999; p.ryzyko = 0;
    tydzienProjektow(w, s, nic);
    expect(s.nastroje.oceny['psl']!.wiarygodnosc > przed).toBe(racja);
  }
});
test('delegacja zbiera na dotację i oddaje ją na budowę', () => {
  const s = gra();
  delegacja(s, 'ko').zadanie = 'pieniadze';
  for (let i = 0; i < 60; i++) { tydzienDelegacji(w, s); s.tydzien++; }
  expect(delegacja(s, 'ko').dotacje).toBeGreaterThan(0);
  expect(delegacja(s, 'ko').raport.length).toBeGreaterThan(3);
  expect(delegacja(s, 'pis').dotacja + delegacja(s, 'pis').dotacje + (s.unia.wplyw['pis'] ?? 0)).toBeGreaterThan(0);
});
describe('grafik lidera', () => {
  test('ma zawsze sześć bloków', () => {
    const s = gra();
    for (const g of GOTOWE_GRAFIKI) { expect(Object.values(g.grafik).reduce((a, b) => a + b, 0)).toBe(BLOKOW); expect(ustawGrafik(s, g.grafik).ok).toBe(true); }
    expect(ustawGrafik(s, { ...GOTOWE_GRAFIKI[0]!.grafik, teren: 9 }).ok).toBe(false);
    for (const p of s.partie) if (p.id !== 'ko') expect(Object.values(grafikPartii(s, p)).reduce((a, b) => a + b, 0)).toBe(BLOKOW);
  });
  test('bez odpoczynku forma spada, z odpoczynkiem wraca', () => {
    const [a, b] = [gra(), gra()];
    ustawGrafik(a, { ...GOTOWE_GRAFIKI[0]!.grafik, teren: 3, odpoczynek: 0 });
    ustawGrafik(b, GOTOWE_GRAFIKI.find((x) => x.id === 'oddech')!.grafik);
    for (let i = 0; i < 30; i++) for (const s of [a, b]) { tydzienGrafiku(w, s); s.tydzien++; }
    expect(forma(a, 'ko')).toBeLessThan(40);
    expect(forma(b, 'ko')).toBeGreaterThan(60);
    expect(mnoznikGrafiku(a.grafik!, 'objazd')).toBeGreaterThan(mnoznikGrafiku(b.grafik!, 'objazd'));
  });
});
test('cel kwartału: gracz wybiera, rywale mają swoje, a wynik jest rozliczany', () => {
  const s = gra();
  const karty: Sprawa[] = [];
  s.tydzien = 2;
  for (let i = 0; i < 14; i++) { tydzienCelow(w, s, (x) => karty.push(x)); if (i === 0) { expect(karty).toHaveLength(1); s.sprawy.push(karty[0]!); expect(rozstrzygnijSprawe(w, s, karty[0]!.klucz, karty[0]!.opcje[0]!.id).ok).toBe(true); } s.tydzien++; }
  expect(s.celeMinione).toHaveLength(1);
  expect(Object.keys(s.cele!).length).toBeGreaterThan(3);
});
describe('zaufanie', () => {
  test('kryzys trwa miesiącami, a nie chwilę', () => {
    const s = gra();
    dodajZuzycie(s, 'pis', 70);
    let tygodni = 0;
    for (let i = 0; i < 150; i++) { tydzienPrzeplywow(w, s, nic); s.tydzien++; if (s.przeplywy.odplywy['pis']) tygodni++; }
    expect(tygodni).toBeGreaterThanOrEqual(KRYZYS_NAJKROCEJ - 1);
  });
  test('lata u władzy same dochodzą w okolice progu', () => {
    const [s, op] = [gra(), gra()];
    op.rzad = { ...op.rzad, udzial: { pis: 1 } };
    for (let i = 0; i < 260; i++) for (const x of [s, op]) { x.nastroje = { ...x.nastroje, ocenaRzadu: 0 }; tydzienPrzeplywow(w, x, nic); x.tydzien++; }
    expect(s.przeplywy.zuzycie['ko']!).toBeGreaterThan(op.przeplywy.zuzycie['ko']! + 15);
  });
});
test('partia, która zniknęła, trafia do archiwum', () => {
  const s = gra();
  for (let i = 0; i < 2; i++) przebiegTury(w, s);
  expect(widok(w, s).archiwumPartii).toEqual([]);
  partia(s, 'psl').wycofana = 'rozwiązanie partii';
  const [x] = widok(w, s).archiwumPartii;
  expect(x!.id).toBe('psl');
  expect(x!.szczyt).toBeGreaterThan(0);
});
