import { describe, expect, test } from 'vitest';
import { graj, wczytajTresc } from '../../engine/node/gra.ts';
import { frakcjaOsoby, nowaGra, partia, przebiegTury, przyjmijPostulat, rozmowaZFrakcja, rozstrzygnijSprawe, Swiat, wykonaj, zmienZaplecze, type StanGry } from '../../engine/src/index.ts';

const w = new Swiat(wczytajTresc());
const gra = (p: string, z = 'frakcje'): StanGry => nowaGra(w, z, { rodzaj: 'istniejaca', partia: p });

describe('frakcje', () => {
  test('każda większa partia ma od dwóch do czterech frakcji z liderem, postulatem i siłą dającą razem całość', () => {
    const s = gra('ko');
    for (const p of s.partie.filter((x) => s.osoby.filter((o) => o.partia === x.id).length >= 4 && x.id !== w.t.kraj.zbiorcza)) {
      expect(p.frakcje.length, p.id).toBeGreaterThanOrEqual(2);
      expect(p.frakcje.length).toBeLessThanOrEqual(4);
      expect(p.frakcje.reduce((a, f) => a + f.sila, 0)).toBeCloseTo(1, 9);
      for (const f of p.frakcje) { expect(s.osoby.some((o) => o.id === f.lider && o.partia === p.id), `${p.id}/${f.id}`).toBe(true); expect(f.postulat).not.toBeNull(); }
    }
  });
  test('przyjęty postulat trafia do programu i cieszy frakcję, a rozmowa wymaga czasu i przerwy', () => {
    const s = gra('pis');
    const p = partia(s, 'pis');
    const f = p.frakcje[0]!;
    const [przed, postulat] = [f.zadowolenie, f.postulat!];
    expect(przyjmijPostulat(w, s, f.id).ok).toBe(true);
    expect(p.obietnice.some((x) => x.program === postulat)).toBe(true);
    expect(f.zadowolenie).toBeGreaterThan(przed);
    const dni = p.dni;
    expect(rozmowaZFrakcja(w, s, p.frakcje[1]!.id).ok).toBe(true);
    expect(p.dni).toBe(dni - 1);
    expect(rozmowaZFrakcja(w, s, p.frakcje[1]!.id).ok).toBe(false);
  });
  test('wściekła frakcja stawia ultimatum, a twarda odpowiedź może skończyć się rozłamem', () => {
    let rozlamy = 0;
    for (let i = 0; i < 6; i++) {
      const s = gra('ko', `bunt/${i}`);
      const p = partia(s, 'ko');
      const f = p.frakcje[0]!;
      s.sprawy = []; f.zadowolenie = 3;
      przebiegTury(w, s);
      const x = s.sprawy.find((y) => y.typ === 'frakcja');
      if (!x) continue;
      const ile = s.osoby.filter((o) => o.partia === 'ko').length;
      const [naszych, partii] = [s.osoby.filter((o) => o.partia === 'ko' && frakcjaOsoby(p, o.id)?.id === x.dane['frakcja']).length, s.partie.length];
      expect(naszych).toBeGreaterThan(0);
      expect(rozstrzygnijSprawe(w, s, x.klucz, 'twardo').ok).toBe(true);
      if (s.partie.length > partii) { rozlamy++; expect(s.osoby.filter((o) => o.partia === 'ko').length).toBeLessThan(ile); }
    }
    expect(rozlamy).toBeGreaterThan(0);
  }, 30_000);
});

describe('zaplecze i nowe działania', () => {
  test('rozbudowa kosztuje, wymaga przerwy i zwiększa stałe wydatki', () => {
    const s = gra('ko');
    const p = partia(s, 'ko');
    const [poziom, kasa] = [p.zaplecze.mlodziez, p.kasa];
    expect(zmienZaplecze(w, s, 'ko', 'mlodziez', 1).ok).toBe(true);
    expect(p.zaplecze.mlodziez).toBe(poziom + 1);
    expect(p.kasa).toBeLessThan(kasa);
    expect(zmienZaplecze(w, s, 'ko', 'mlodziez', 1).ok).toBe(false);
    expect(zmienZaplecze(w, s, 'ko', 'mlodziez', -1).ok).toBe(true);
  });
  test('każde działanie opisane danymi ma dwa możliwe wyniki i zużywa zasoby', () => {
    const bazy = [0, 1, 2, 3].map((i) => gra('ko', `akcja/${i}`));
    for (const a of w.t.akcje.filter((x) => x.wyniki)) {
      const opisy = new Set<string>();
      for (let i = 0; i < 40 && opisy.size < 2; i++) {
        const { ludnosc, ...reszta } = bazy[i % 4]!;
        const s: StanGry = { ...(JSON.parse(JSON.stringify(reszta)) as StanGry), ludnosc };
        const p = partia(s, 'ko');
        s.tydzien = i; p.lider.cechy = { ...p.lider.cechy, ...Object.fromEntries(Object.keys(p.lider.cechy).map((c) => [c, i % 2 ? 20 : 80])) };
        const kasa = p.kasa;
        const o = wykonaj(w, s, 'ko', a.id);
        expect(o.ok, a.id).toBe(true);
        if (o.ok) opisy.add(o.opis);
        // Zbiórka może się opłacić, reszta tylko kosztuje
        expect(p.kasa).toBeLessThanOrEqual(kasa - a.koszt + Math.max(0, ...[a.wyniki!.udany, a.wyniki!.nieudany].flatMap((x) => x.skutki.map((y) => (y.co === 'kasa' ? y.zl : 0)))));
      }
      expect(opisy.size, a.id).toBe(2);
    }
  }, 60_000);
  test('przez cztery lata wpływy na nastroje pozostają liczbami, a stan zapisuje się bez strat', () => {
    const s = graj(w, gra('psl', 'liczby'), { kadencje: 1 });
    expect(JSON.parse(JSON.stringify(s))).toEqual(s);
    expect(s.nastroje.wplywy.every((x) => Number.isFinite(x.sila))).toBe(true);
  }, 30_000);
});
