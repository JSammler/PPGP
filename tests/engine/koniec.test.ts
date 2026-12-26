/** Wersja 1.0: miejsca na sali, koniec słabych partii i zmęczenie powtarzaną prośbą. */
import { describe, expect, test } from 'vitest';
import { wczytajTresc } from '../../engine/node/gra.ts';
import { grajace, koniecPartii, mandaty, nowaGra, partia, prawdziwePoparcie, przebiegTury, rozstrzygnijSprawe, samPolityk, stronaSali, Swiat, tydzienUpadkow, udzialy, widok, widokParlamentu, wykonaj, type StanGry } from '../../engine/src/index.ts';

const w = new Swiat(wczytajTresc());
const gra = (id = 'ko', ziarno = 'koniec'): StanGry => nowaGra(w, ziarno, { rodzaj: 'istniejaca', partia: id });
const poparcie = (s: StanGry): Record<string, number> => { const m = w.model(s); const u = udzialy(m, prawdziwePoparcie(w, s).glosy); return Object.fromEntries(m.partie.map((p, i) => [p, u[i]!])); };
/** Partia traci posłów, a za sobą ma wybory, w których nie weszła do izby. */
function przegrana(s: StanGry, id: string): void {
  for (const p of s.partie) if (p.id === id && p.lider.izba === 0) p.lider.izba = null;
  s.osoby = s.osoby.filter((o) => o.partia !== id || o.izba !== 0);
  s.archiwum.push({ data: s.data, partie: Object.fromEntries(s.partie.map((p) => [p.id, { procent: 1, mandaty: mandaty(s, 0)[p.id] ?? 0 }])) } as unknown as StanGry['archiwum'][number]);
}

describe('miejsca na sali', () => {
  test('kluby siedzą od lewicy do prawicy, a kolejność wynika tylko z poglądów', () => {
    const s = gra();
    for (const izba of widokParlamentu(w, s).izby) {
      const strony = izba.sala.map((x) => stronaSali(w, s, x.partia));
      expect(strony).toEqual([...strony].sort((a, b) => a - b));
    }
    expect(stronaSali(w, s, 'lewica')).toBeLessThan(stronaSali(w, s, 'ko'));
    expect(stronaSali(w, s, 'ko')).toBeLessThan(stronaSali(w, s, 'pis'));
    expect(stronaSali(w, s, 'pis')).toBeLessThan(stronaSali(w, s, 'konfederacja'));
    // Partia, która zmieni program, przesiądzie się razem z nim
    s.nastroje = { ...s.nastroje, pozycje: { ...s.nastroje.pozycje, lewica: [7, 7, 7, 7, 7, 7].slice(0, w.t.model.osie.length) } };
    expect(stronaSali(w, s, 'lewica')).toBeGreaterThan(stronaSali(w, s, 'konfederacja'));
  });
});

describe('koniec słabej partii', () => {
  test('większa partia o zbliżonych poglądach przejmuje ludzi, biura i radnych', () => {
    const s = gra('pis');
    przegrana(s, 'pl2050');
    const p = partia(s, 'pl2050');
    const przed = { u: poparcie(s), radni: Object.values(s.samorzad.jednostki).reduce((a, j) => a + (j.sklad['pl2050'] ?? 0), 0), lider: p.lider.id, wszyscy: Object.values(s.samorzad.jednostki).reduce((a, j) => a + Object.values(j.sklad).reduce((b, n) => b + n, 0), 0) };
    koniecPartii(w, s, p);
    expect(p.wycofana).toMatch(/dołączyła do/);
    const dom = s.partie.find((q) => p.wycofana!.endsWith(q.nazwa))!;
    expect(dom.id).not.toBe('pis');
    const po = poparcie(s);
    expect(po[dom.id]!).toBeGreaterThan(przed.u[dom.id]! + 0.4 * przed.u['pl2050']!);
    expect(po['pl2050']!).toBeLessThan(0.0005);
    expect(Object.values(s.samorzad.jednostki).some((j) => j.sklad['pl2050'] || j.zarzad.includes('pl2050') || j.szef?.partia === 'pl2050')).toBe(false);
    expect(Object.values(s.samorzad.jednostki).reduce((a, j) => a + Object.values(j.sklad).reduce((b, n) => b + n, 0), 0)).toBe(przed.wszyscy);
    expect(s.osoby.filter((o) => o.partia === 'pl2050')).toHaveLength(0);
    expect(s.osoby.find((o) => o.id === przed.lider)?.partia).toBe(dom.id);
    for (let i = 0; i < 12; i++) przebiegTury(w, s);
    s.archiwum = [];
    expect(() => widok(w, s)).not.toThrow();
  });
  test('gdy nikt jej nie chce, rozwiązuje się', () => {
    const s = gra('pis');
    przegrana(s, 'pl2050');
    for (const q of grajace(w, s)) partia(s, 'pl2050').relacje[q.id] = -100;
    s.nastroje = { ...s.nastroje, pozycje: { ...s.nastroje.pozycje, pl2050: w.t.model.osie.map((_, i) => (i % 2 ? 1 : 7)) } };
    koniecPartii(w, s, partia(s, 'pl2050'));
    expect(partia(s, 'pl2050').wycofana).toBe('rozwiązana');
    for (let i = 0; i < 6; i++) przebiegTury(w, s);
  });
  test('gracz sam decyduje, czy przyjąć słabszą partię i jej długi', () => {
    for (const [opcja, kasa] of [['calosc', -2_000_000], ['ludzie', 0], ['odmowa', 0]] as const) {
      const s = gra('ko');
      przegrana(s, 'pl2050');
      const p = partia(s, 'pl2050');
      p.kasa = -2_000_000;
      p.kredyt = 0;
      p.relacje['ko'] = 100;
      const [stan, ludzi] = [partia(s, 'ko').kasa, partia(s, 'ko').czlonkowie];
      koniecPartii(w, s, p);
      expect(p.wycofana).toBeUndefined();
      expect(rozstrzygnijSprawe(w, s, 'przejecie/pl2050', opcja).ok).toBe(true);
      expect(p.wycofana).toBeDefined();
      expect(partia(s, 'ko').kasa - stan).toBe(kasa);
      expect(partia(s, 'ko').czlonkowie > ludzi).toBe(opcja !== 'odmowa');
    }
  });
  test('znika dopiero po miesiącach kłopotów, a partia z posłami i partia gracza nigdy', () => {
    const s = gra('razem');
    for (const id of ['pl2050', 'razem']) przegrana(s, id);
    // Koalicjant ma się czego trzymać, więc liczy się dopiero partia poza rządem
    const { pl2050: _, ...rzad } = s.rzad.udzial;
    s.rzad.udzial = rzad;
    let miesiac = 0;
    for (; miesiac < 60 && partia(s, 'pl2050').wycofana === undefined && !s.sprawy.some((x) => x.typ === 'przejecie'); miesiac++) { s.tydzien = 4 * miesiac + 1; tydzienUpadkow(w, s); }
    expect(miesiac).toBeGreaterThanOrEqual(5);
    expect(miesiac).toBeLessThan(60);
    for (let i = 0; i < 40; i++) { s.tydzien += 4; tydzienUpadkow(w, s); }
    expect(partia(s, 'razem').wycofana).toBeUndefined();
    expect(partia(s, 'lewica').wycofana).toBeUndefined();
  });
});

describe('strojenie', () => {
  test('kolejna zbiórka z rzędu daje mniej, a po przerwie znów działa', () => {
    const s = gra('ko');
    const p = partia(s, 'ko');
    p.sztab = 99;
    const zbierz = (): number => { const stan = p.kasa; delete p.ostatnio['darowizny']; expect(wykonaj(w, s, 'ko', 'darowizny')).toMatchObject({ ok: true }); return p.kasa - stan; };
    const zysk = [1, 2, 3, 4, 5, 6].map(zbierz);
    expect(zysk[5]!).toBeLessThan(0.75 * zysk[0]!);
    p.wysilek = {};
    expect(zbierz()).toBeGreaterThan(1.3 * zysk[5]!);
  });
  test('prezydent wybrany ponownie nie wnosi do nowej kadencji poprzednich wyborów', () => {
    const s = gra();
    const kopia = samPolityk({ ...s.glowa, wybory: { data: '2030-05-12' }, elekt: { id: 'x' } } as never) as unknown as Record<string, unknown>;
    expect(kopia['id']).toBe(s.glowa.id);
    expect(kopia['wybory']).toBeUndefined();
    expect(kopia['elekt']).toBeUndefined();
    expect(kopia['partia']).toBeUndefined();
  });
});
