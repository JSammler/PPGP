import { describe, expect, test } from 'vitest';
import { nowaGra, partia, pchnij, prawdziwePoparcie, przebiegTury, przeniesZapis, rozpedPartii, ruchMedialny, skutekRozpedu, stosunekRedakcji, Swiat, udzialy, widok, WERSJA_STANU, wykonaj, zmianyPoDecyzji, type StanGry } from '../../engine/src/index.ts';
import { startNowej, wczytajTresc } from '../../engine/node/gra.ts';

const w = new Swiat(wczytajTresc());
const gra = (id = 'psl', ziarno = 'r'): StanGry => nowaGra(w, ziarno, { rodzaj: 'istniejaca', partia: id });
const kopia = (s: StanGry): StanGry => JSON.parse(JSON.stringify(s)) as StanGry;
const prawda = (s: StanGry, id: string): number => { const m = w.model(s); return udzialy(m, prawdziwePoparcie(w, s).glosy)[m.indeks.get(id)!]!; };

describe('rozpęd', () => {
  test('dodaje poparcia, mieści się w granicach i gaśnie bez nowych powodów', () => {
    const a = gra();
    const b = kopia(a);
    for (let i = 0; i < 40; i++) pchnij(b, 'psl', 10, 'próba');
    expect(rozpedPartii(b, 'psl').impet).toBeLessThanOrEqual(100);
    const start = rozpedPartii(b, 'psl').impet;
    expect(start).toBeGreaterThan(40);
    for (let i = 0; i < 3; i++) { przebiegTury(w, a); przebiegTury(w, b); }
    expect(prawda(b, 'psl')).toBeGreaterThan(prawda(a, 'psl'));
    for (let i = 0; i < 25; i++) przebiegTury(w, b);
    expect(rozpedPartii(b, 'psl').impet).toBeLessThan(start / 2);
  });
  test('ta sama passa mocniej porusza małą partię niż dużą', () => {
    const s = gra();
    rozpedPartii(s, 'psl').impet = 50;
    expect(skutekRozpedu(w, s, 'psl', 0.03)).toBeGreaterThan(1.8 * skutekRozpedu(w, s, 'psl', 0.35));
  });
  test('wybicia i mody zdarzają się, ale rzadko, i nie wyróżniają żadnej partii', () => {
    let [boomy, tygodnie] = [0, 0];
    const kto = new Set<string>();
    for (const z of ['a', 'b', 'c', 'd']) {
      const s = gra('psl', `fale-${z}`);
      for (let i = 0; i < 104; i++) { przebiegTury(w, s); tygodnie++; }
      const l = [...s.boomy, ...s.boomyMinione];
      boomy += l.length;
      for (const b of l) { if (b.partia) kto.add(b.partia); expect(Math.abs(b.znak)).toBe(1); }
    }
    expect(boomy / (tygodnie / 52)).toBeGreaterThan(0.3);
    expect(boomy / (tygodnie / 52)).toBeLessThan(6);
    expect(kto.size).toBeGreaterThan(1);
  }, 60_000);
});

describe('decyzje i media', () => {
  test('działanie zostawia policzony ślad, a brak zmian nie jest udawany', () => {
    const a = gra();
    expect(zmianyPoDecyzji(w, a, kopia(a))).toEqual([]);
    const b = kopia(a);
    expect(wykonaj(w, b, 'psl', 'internet').ok).toBe(true);
    const z = zmianyPoDecyzji(w, a, b);
    expect(z.find((x) => x.jedn === 'zł')!.ile).toBe(partia(b, 'psl').kasa - partia(a, 'psl').kasa);
  });
  test('ruchy medialne poprawiają stosunki, mają odstęp i cenę u konkurencji', () => {
    const s = gra();
    const [m, inny] = [w.t.media[0]!.id, w.t.media[1]!.id];
    expect(ruchMedialny(w, s, 'wylacznosc').ok).toBe(false);
    expect(ruchMedialny(w, s, 'wylacznosc', m).ok).toBe(true);
    expect(stosunekRedakcji(s, m, 'psl')).toBeGreaterThan(5);
    expect(stosunekRedakcji(s, inny, 'psl')).toBeLessThan(0);
    expect(ruchMedialny(w, s, 'wylacznosc', m).ok).toBe(false);
    expect(ruchMedialny(w, gra(), 'sprostowanie', m).ok).toBe(false);
  });
  test('serwisy pokazują prawdziwe zdarzenia z kroniki', () => {
    const s = gra();
    for (let i = 0; i < 4; i++) przebiegTury(w, s);
    expect(s.wiadomosci.length).toBeGreaterThan(0);
    for (const x of s.wiadomosci) { expect(s.kronika.some((k) => k.tekst === x.tekst)).toBe(true); expect(x.ujecia.length).toBeGreaterThan(0); }
  });
  test('zapis z wersji 1.0 gra dalej', () => {
    const s = kopia(nowaGra(w, 'stary', startNowej(w, 'stary', 'socjaldemokracja'))) as unknown as Record<string, unknown>;
    for (const k of ['rozped', 'boomy', 'boomyMinione', 'slady', 'relacjeMediow', 'wiadomosci']) delete s[k];
    s['wersja'] = 8;
    const g = s as unknown as StanGry;
    przeniesZapis(g);
    expect(g.wersja).toBe(WERSJA_STANU);
    przebiegTury(w, g);
    expect(widok(w, g).rozped.partie).toBeTruthy();
  });
});
