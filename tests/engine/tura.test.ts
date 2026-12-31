import { describe, expect, test } from 'vitest';
import { bilansTygodnia, CO_ILE_POSIEDZENIE, dlugoscTury, kosztAkcji, nowaGra, partia, porzadekObradTygodnia, potencjal, udzialyPrawdziwe, przebiegTury, przeniesZapis, rozstrzygnijSprawe, Swiat, turaGracza, WERSJA_STANU, wniesProjekt, zdecyduj, type StanGry } from '../../engine/src/index.ts';
import { startNowej, wczytajTresc } from '../../engine/node/gra.ts';

const w = new Swiat(wczytajTresc());
const psl = { rodzaj: 'istniejaca' as const, partia: 'psl' };
const zalatw = (s: StanGry): void => {
  for (const x of [...s.aktywne]) zdecyduj(w, s, x.klucz, 0);
  for (const x of [...s.sprawy]) rozstrzygnijSprawe(w, s, x.klucz, x.domyslna);
};
const kopia = (s: StanGry): StanGry => ({ ...(JSON.parse(JSON.stringify(s)) as StanGry), ludnosc: s.ludnosc });

describe('tura trwa do następnego posiedzenia', () => {
  test('kończy się tuż przed głosowaniami, a głosowania nad drukami wypadają tylko na posiedzeniach', () => {
    let s = nowaGra(w, 'posiedzenia', psl);
    expect(wniesProjekt(w, s, 'psl', { rodzaj: 'program', tresc: [w.t.programy[0]!.id], tryb: 'poselski' }).ok).toBe(true);
    let pelne = 0;
    for (let i = 0; i < 12; i++) {
      zalatw(s);
      const { ile, dni } = dlugoscTury(w, s);
      const x = turaGracza(w, s);
      expect(x.krokow).toBeLessThanOrEqual(ile);
      if (!dni && x.krokow === ile && ile >= CO_ILE_POSIEDZENIE) expect((x.stan.tydzien + 1) % CO_ILE_POSIEDZENIE).toBe(0);
      if (!dni && (x.stan.tydzien + 1) % CO_ILE_POSIEDZENIE === 0) pelne++;
      s = x.stan;
      for (const d of s.parlament.druki) if (d.etap === 'komisja' || d.etap === 'druga') expect(d.termin % CO_ILE_POSIEDZENIE, `druk ${d.id}`).toBe(0);
      // Poza posiedzeniem nie ma głosowań nad drukami
      if ((s.tydzien + 1) % CO_ILE_POSIEDZENIE) expect(porzadekObradTygodnia(w, s).filter((p) => p.klucz.startsWith('druk'))).toEqual([]);
    }
    expect(pelne).toBeGreaterThan(3);
  });
  test('nowe wydarzenia i sprawy czekają na gracza co najmniej jedną turę', () => {
    let s = nowaGra(w, 'terminy', psl);
    for (let i = 0; i < 14; i++) {
      zalatw(s);
      s = turaGracza(w, s).stan;
      const { ile, dni } = dlugoscTury(w, s);
      if (!dni) for (const x of s.aktywne) expect(x.termin, x.klucz).toBeGreaterThan(s.tydzien + ile);
    }
  });
  test('gracz ma na turę tyle czasu lidera, ile trwa', () => {
    const s = turaGracza(w, nowaGra(w, 'czas', psl)).stan;
    expect(partia(s, 'psl').dni).toBeGreaterThan(w.t.parametry.dniLidera * (dlugoscTury(w, s).pewne - 1));
  });
  test('przez trzy lata żadne zwykłe wydarzenie nie wraca do gracza', { timeout: 60_000 }, () => {
    const s = nowaGra(w, 'powtorki', psl);
    const licznik = new Map<string, number>();
    let widziane = new Set<string>();
    for (let i = 0; i < 150; i++) {
      for (const x of s.aktywne) if (!widziane.has(x.klucz)) licznik.set(x.id, (licznik.get(x.id) ?? 0) + 1);
      widziane = new Set(s.aktywne.map((x) => x.klucz));
      zalatw(s);
      przebiegTury(w, s);
    }
    const zwykle = new Set(w.t.wydarzenia.filter((e) => !e.pewne && !e.tylkoZLancucha && e.kategoria !== 'kampania').map((e) => e.id));
    expect([...licznik].filter(([id, n]) => n > 1 && zwykle.has(id))).toEqual([]);
    expect(licznik.size).toBeGreaterThan(40);
  });
});

describe('mała partia ma z czego żyć i dokąd rosnąć', () => {
  test('ceny działań rosną z wielkością partii, a duża płaci pełną', () => {
    const s = nowaGra(w, 'ceny', startNowej(w, 'ceny'));
    const spot = w.t.akcje.find((a) => a.id === 'spot')!;
    expect(kosztAkcji(w, s, partia(s, s.gracz), spot)).toBeLessThan(0.3 * spot.koszt);
    expect(kosztAkcji(w, s, partia(s, 'ko'), spot)).toBe(spot.koszt);
  });
  test('bez zapasów i subwencji koszty stałe nie przekraczają wpłat, więc dług się spłaca', () => {
    const s = nowaGra(w, 'dlug', startNowej(w, 'dlug'));
    const p = partia(s, s.gracz);
    p.kasa = -14_000;
    for (const v of Object.keys(p.struktury)) p.struktury[v] = 25;
    p.czlonkowie = 3000;
    expect(bilansTygodnia(w, s, p).razem).toBeGreaterThan(0);
    for (let i = 0; i < 6; i++) przebiegTury(w, s);
    expect(p.kasa).toBeGreaterThan(-14_000);
  });
  test('potencjał rośnie z rozpoznawalnością, strukturami i oceną lidera', () => {
    const s = nowaGra(w, 'pot', startNowej(w, 'pot'));
    const ile = (zmien: (s: StanGry) => void): number => { const t = kopia(s); zmien(t); return potencjal(w, t, t.gracz).ile; };
    const baza = ile(() => {});
    expect(ile((t) => { partia(t, t.gracz).znajomosc = 90; })).toBeGreaterThan(baza);
    expect(ile((t) => { for (const v of Object.keys(partia(t, t.gracz).struktury)) partia(t, t.gracz).struktury[v] = 50; })).toBeGreaterThan(baza);
    expect(ile((t) => { t.nastroje.oceny[t.gracz]!.lider += 20; })).toBeGreaterThan(baza);
  });
  test('zapis z wersji 1.3 z partią na dnie daje się wczytać, a partia z niego wychodzi', { timeout: 60_000 }, () => {
    const s = nowaGra(w, 'dno', startNowej(w, 'dno'));
    for (let i = 0; i < 5; i++) przebiegTury(w, s);
    const p = partia(s, s.gracz);
    s.wersja = 10; s.przeplywy.stale[p.id] = -4; p.znajomosc = 80; p.kasa = -14_000;
    s.nastroje.oceny[p.id]!.lider = 15; s.nastroje.oceny[p.id]!.wiarygodnosc = 24;
    expect(udzialyPrawdziwe(w, s)[p.id]).toBeLessThan(0.002);
    przeniesZapis(s);
    expect(s.wersja).toBe(WERSJA_STANU);
    let g = s;
    while (g.tydzien < 45) { zalatw(g); g = turaGracza(w, g).stan; }
    expect(udzialyPrawdziwe(w, g)[p.id]).toBeGreaterThan(0.015);
  });
});
