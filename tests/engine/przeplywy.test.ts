import { describe, expect, test } from 'vitest';
import { dodajZuzycie, grajace, jakoscPartii, niezdecydowani, nowaGra, podobienstwo, pozyskajNiezdecydowanych, PROG_ODPLYWU, przebiegTury, przeniesZapis, rozstrzygnijSprawe, srednia, Swiat, tydzienPrzeplywow, widok, WERSJA_STANU, zelaznyElektorat, zmianaPokolen, zmienOcene, type StanGry } from '../../engine/src/index.ts';
import { startNowej, wczytajTresc } from '../../engine/node/gra.ts';

const w = new Swiat(wczytajTresc());
const gra = (id = 'psl', ziarno = 'p'): StanGry => nowaGra(w, ziarno, { rodzaj: 'istniejaca', partia: id });
const kopia = (s: StanGry): StanGry => JSON.parse(JSON.stringify(s)) as StanGry;
const nic = (): void => {};
const tygodnie = (s: StanGry, n: number, co: (s: StanGry) => void = nic): void => { for (let i = 0; i < n; i++) { co(s); tydzienPrzeplywow(w, s, nic); s.tydzien++; } };
const stale = (s: StanGry, id: string): number => s.przeplywy.stale[id] ?? 0;

describe('upadki', () => {
  test('jedna wpadka mija, a seria uruchamia odpływ do niezdecydowanych', () => {
    const [raz, seria] = [gra(), gra()];
    zmienOcene(raz, 'ko', 'wiarygodnosc', -5);
    tygodnie(raz, 30);
    expect(raz.przeplywy.zuzycie['ko']!).toBeLessThan(PROG_ODPLYWU / 2);
    expect(raz.przeplywy.wahajacy['ko']).toBeUndefined();
    tygodnie(seria, 30, (s) => zmienOcene(s, 'ko', 'wiarygodnosc', -5));
    expect(seria.przeplywy.zuzycie['ko']!).toBeGreaterThan(PROG_ODPLYWU);
    expect(seria.przeplywy.wahajacy['ko']!).toBeGreaterThan(0.005);
    expect(stale(seria, 'ko')).toBeLessThan(stale(raz, 'ko') - 0.1);
    expect(niezdecydowani(seria)).toBeGreaterThan(niezdecydowani(raz));
  });
  test('próg i siła odpływu są takie same dla każdej partii', () => {
    const wynik = ['ko', 'pis', 'lewica'].map((id) => { const s = gra(); dodajZuzycie(s, id, 100); tydzienPrzeplywow(w, s, nic); return Object.entries(s.przeplywy.wahajacy).map(([k]) => k); });
    expect(wynik).toEqual([['ko'], ['pis'], ['lewica']]);
  });
  test('gracz dostaje kartę z trzema wyjściami, a rozliczenie odbudowuje zaufanie', () => {
    const s = gra('ko');
    dodajZuzycie(s, 'ko', 80);
    przebiegTury(w, s);
    const karta = s.sprawy.find((x) => x.typ === 'odplyw')!;
    expect(karta.opcje.map((o) => o.id)).toEqual(['rozliczenie', 'otwarcie', 'zaprzeczaj']);
    const bylo = s.przeplywy.zuzycie['ko']!;
    expect(rozstrzygnijSprawe(w, s, karta.klucz, 'rozliczenie').ok).toBe(true);
    expect(s.przeplywy.zuzycie['ko']!).toBeLessThan(0.75 * bylo);
  });
});

describe('żelazny elektorat', () => {
  test('spadek jest stopniowy i zatrzymuje się na wiernych wyborcach', () => {
    const s = gra('psl');
    const ile = (): number => srednia(w, s)['ko']!;
    const [start, x] = [ile(), [] as number[]];
    for (let i = 0; i < 200; i++) { s.przeplywy.zuzycie['ko'] = 100; przebiegTury(w, s); if (i % 25 === 24) x.push(ile()); }
    expect(x[0]!).toBeGreaterThan(0.6 * start); // po pół roku wciąż duża partia
    expect(x.at(-1)!).toBeLessThan(0.6 * start);
    expect(x.at(-1)!).toBeGreaterThan(0.08 * start);
    expect(zelaznyElektorat(s, 'ko')).toBeGreaterThan(0.03);
  }, 60_000);
  test('nowa partia zaczyna bez wiernych i dorabia się ich latami', () => {
    const s = nowaGra(w, 'w', startNowej(w, 'próba'));
    tydzienPrzeplywow(w, s, nic);
    expect(zelaznyElektorat(s, s.gracz)).toBe(0);
    expect(zelaznyElektorat(s, 'ko')).toBeGreaterThan(zelaznyElektorat(s, 'psl'));
  });
});

describe('rywalizacja', () => {
  test('lepiej prowadzona partia odbiera wyborców podobnej bez żadnej afery', () => {
    const s = gra('lewica');
    s.nastroje.oceny['razem']!.lider = 30; s.nastroje.oceny['razem']!.wiarygodnosc = 25;
    expect(jakoscPartii(w, s).get('razem')!).toBeGreaterThan(jakoscPartii(w, s).get('lewica')!);
    tygodnie(s, 52);
    expect(Object.keys(s.przeplywy.wahajacy)).toEqual([]);
    expect(stale(s, 'razem')).toBeGreaterThan(0.1);
    expect(s.przeplywy.strumienie['lewica>razem']!).toBeGreaterThan(s.przeplywy.strumienie['pis>razem'] ?? 0);
  });
  test('podobieństwo jest symetryczne i największe dla tej samej partii', () => {
    const s = gra();
    expect(podobienstwo(w, s, 'ko', 'ko')).toBe(1);
    expect(podobienstwo(w, s, 'ko', 'pis')).toBeCloseTo(podobienstwo(w, s, 'pis', 'ko'), 10);
    expect(podobienstwo(w, s, 'lewica', 'razem')).toBeGreaterThan(podobienstwo(w, s, 'lewica', 'konfederacja'));
  });
});

describe('niezdecydowani', () => {
  test('rozmowa z nimi daje więcej, gdy sypie się ktoś podobny', () => {
    const [a, b] = [gra('razem'), gra('razem')];
    b.przeplywy.wahajacy['lewica'] = 0.05;
    pozyskajNiezdecydowanych(w, a, 'razem', 0.06); pozyskajNiezdecydowanych(w, b, 'razem', 0.06);
    expect(stale(a, 'razem')).toBeGreaterThan(0);
    expect(stale(b, 'razem')).toBeGreaterThan(1.5 * stale(a, 'razem'));
    expect(b.przeplywy.wahajacy['lewica']!).toBeLessThan(0.05);
  });
  test('odsetek zmienia się w czasie i trzyma się granic', () => {
    const s = gra();
    const x: number[] = [];
    for (let i = 0; i < 40; i++) { przebiegTury(w, s); x.push(niezdecydowani(s)); }
    expect(Math.min(...x)).toBeGreaterThan(0.03);
    expect(Math.max(...x)).toBeLessThan(0.3);
    expect(Math.max(...x) - Math.min(...x)).toBeGreaterThan(0.01);
  });
});

describe('społeczeństwo i zapis', () => {
  test('poglądy przesuwają się trwale, powoli i w granicach', () => {
    const s = gra();
    for (let i = 0; i < 520; i++) { zmianaPokolen(w, s); s.tydzien++; }
    const t = s.spoleczenstwo.trwale!.flat().map(Math.abs);
    expect(Math.max(...t)).toBeGreaterThan(0.05);
    expect(Math.max(...t)).toBeLessThanOrEqual(1.6);
  });
  test('zapis z wersji 1.1 wczytuje się i gra dalej', () => {
    const stary = kopia(gra()) as unknown as Record<string, unknown>;
    delete stary['przeplywy']; stary['wersja'] = 9;
    const s = stary as unknown as StanGry; przeniesZapis(s);
    expect(s.wersja).toBe(WERSJA_STANU);
    przebiegTury(w, s);
    expect(Number.isFinite(niezdecydowani(s))).toBe(true);
  });
  test('widok podaje przepływy bez prawdziwego poparcia i bez wewnętrznych liczników', () => {
    const s = nowaGra(w, 'w', startNowej(w, 'próba'));
    for (let i = 0; i < 6; i++) przebiegTury(w, s);
    const v = widok(w, s).przeplywy;
    expect(Object.keys(v).sort()).toEqual(['niezdecydowani', 'odplyw', 'pokolenia', 'prog', 'skad', 'strumienie', 'zuzycie'].sort());
    expect(Object.keys(v.zuzycie).sort()).toEqual(grajace(w, s).map((p) => p.id).sort());
    expect(JSON.stringify(v)).not.toMatch(/stale|wpadki/);
  });
});
