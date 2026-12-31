import { beforeAll, describe, expect, it } from 'vitest';
import { wczytajTresc } from '../../engine/node/gra.ts';
import { dlugoscTury, ileNaBiurku, nowaGra, rozstrzygnijSprawe, Swiat, turaDzienna, turaGracza, zdecyduj, zawszeDlaLidera, type StanGry, type Tempo } from '../../engine/src/index.ts';

let w: Swiat;
beforeAll(() => { w = new Swiat(wczytajTresc()); });
const gra = (tempo: Tempo, p = 'lewica'): StanGry => ({ ...nowaGra(w, 'wersja22', { rodzaj: 'istniejaca', partia: p }), tempo });
const zalatw = (s: StanGry): void => { for (const x of [...s.aktywne]) zdecyduj(w, s, x.klucz, 0); for (const x of [...s.sprawy]) rozstrzygnijSprawe(w, s, x.klucz, x.domyslna); };

describe('sztab odsiewa sprawy', () => {
  it('na biurko trafia najwyżej tyle spraw, ile wybrał gracz, a reszta ma raport ze skutkami', { timeout: 60_000 }, () => {
    let s = gra('zwykle'), raportow = 0, zmian = 0;
    for (let i = 0; i < 14 && !turaDzienna(w, s); i++) {
      zalatw(s);
      const [t, znane] = [s.tydzien, new Set((s.zalatwione ?? []).map((x) => `${x.tydzien}/${x.tytul}`))];
      const { stan, krokow } = turaGracza(w, s);
      s = stan;
      if (!turaDzienna(w, s)) expect(krokow).toBe(s.tydzien - t);
      const drobne = [...s.aktywne, ...s.sprawy.filter((x) => !zawszeDlaLidera(x))];
      expect(drobne.length).toBeLessThanOrEqual(ileNaBiurku(s));
      for (const x of (s.zalatwione ?? []).filter((y) => !znane.has(`${y.tydzien}/${y.tytul}`))) { raportow++; zmian += x.zmiany.length; expect(x.wybor).not.toBe(''); expect(x.opis).not.toBe(''); }
    }
    expect(raportow).toBeGreaterThan(5);
    expect(zmian).toBeGreaterThan(raportow);
  });
  it('przy tempie „wszystko” sztab niczego nie rozstrzyga', () => {
    let s = gra('wszystko');
    for (let i = 0; i < 5; i++) { zalatw(s); s = turaGracza(w, s).stan; }
    expect(s.zalatwione ?? []).toHaveLength(0);
  });
  it('mniej spraw na biurku to dłuższa tura, a stary zapis z szybką kadencją działa dalej', () => {
    const [a, b, c] = (['wazne', 'zwykle', 'wszystko'] as const).map((t) => dlugoscTury(w, gra(t)).ile) as [number, number, number];
    expect(a).toBeGreaterThan(b); expect(b).toBeGreaterThan(c);
    const { tempo: _, ...stary } = gra('zwykle');
    expect(dlugoscTury(w, { ...stary, szybko: true } as StanGry).ile).toBe(a);
    expect(dlugoscTury(w, stary as StanGry).ile).toBe(b);
  });
});

describe('dużo treści', () => {
  it('jest z czego losować', () => {
    expect(w.t.wydarzenia.length).toBeGreaterThan(500);
    expect(w.t.wiesci.length).toBeGreaterThan(130);
    for (const x of w.t.wydarzenia) for (const o of x.opcje) for (const y of o.wyniki) expect(y.opis.trim(), x.id).not.toBe('');
  });
  it('wieści z kraju pojawiają się co tydzień i nie wracają w ciągu roku', { timeout: 60_000 }, () => {
    let s = gra('wazne', 'razem');
    const widziane = new Map<string, number>();
    while (s.tydzien < 40 && !turaDzienna(w, s)) {
      zalatw(s);
      const t = s.tydzien;
      s = turaGracza(w, s).stan;
      for (const x of (s.prasa ?? []).filter((y) => y.tydzien > t)) { expect(widziane.has(x.tytul), x.tytul).toBe(false); widziane.set(x.tytul, x.tydzien); }
    }
    expect(widziane.size).toBeGreaterThan(20);
  });
});
