import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { MagazynSqlite } from '../../app/glowny/sqlite.ts';
import { AUTOZAPIS, METODY, obsluga, Sesja, type Magazyn } from '../../app/wspolne/sesja.ts';
import { startNowej, wczytajTresc } from '../../engine/node/gra.ts';
import { graj } from '../../engine/node/gra.ts';
import { grajace, nowaGra, przebiegTury, PUNKTY_CECH, przewin, Swiat, turaGracza, wieczorWyborczy, type Start } from '../../engine/src/index.ts';

const w = new Swiat(wczytajTresc());
const psl: Start = { rodzaj: 'istniejaca', partia: 'psl' };
const katalog = mkdtempSync(join(tmpdir(), 'ppgp-'));
let baza: MagazynSqlite;
beforeAll(() => { baza = new MagazynSqlite(join(katalog, 'zapisy.sqlite')); });
afterAll(() => { baza.zamknij(); rmSync(katalog, { recursive: true }); });

describe('sesja', () => {
  test('zapis i odczyt z SQLite dają tę samą dalszą grę', async () => {
    const a = new Sesja(w, baza);
    await a.nowa({ ziarno: 'zapis', start: psl });
    await a.tura();
    const zapisy = await a.zapisz({ nazwa: '  Mój zapis ' });
    const { id, nazwa } = zapisy.find((z) => z.id !== AUTOZAPIS)!;
    expect(nazwa).toBe('Mój zapis');
    await a.tura();
    const dalej = await a.widok();

    const druga = new MagazynSqlite(join(katalog, 'zapisy.sqlite'));
    const b = new Sesja(w, druga);
    await b.wczytaj({ id });
    await b.tura();
    expect(await b.widok()).toEqual(dalej);
    expect((await b.usunZapis({ id })).some((z) => z.id === id)).toBe(false);
    druga.zamknij();
  });

  test('zapis przenosi się plikiem do innej przeglądarki, a obcy plik jest odrzucany słowami', async () => {
    const pamiec = (): Magazyn => { const m = new Map<string, string>(); return { lista: async () => [], zapisz: async (o, x) => { m.set(o.id, x); }, wczytaj: async (id) => m.get(id) ?? null, usun: async () => {} }; };
    const [a, b] = [new Sesja(w, pamiec()), new Sesja(w, pamiec())];
    await a.nowa({ ziarno: 'plik', start: psl });
    await a.tura();
    const dane = await a.doPliku({ id: AUTOZAPIS });
    expect((await b.zPliku({ dane })).widok).toEqual(await a.widok());
    await expect(b.zPliku({ dane: 'nie zapis' })).rejects.toThrow('To nie jest plik');
  });

  test('widok gracza nie zdradza prawdziwego poparcia ani ukrytych liczb', async () => {
    const a = new Sesja(w, baza);
    const klucze = new Set<string>();
    const zbierz = (x: unknown): void => {
      if (Array.isArray(x)) x.forEach(zbierz);
      else if (x && typeof x === 'object') for (const [k, y] of Object.entries(x)) { klucze.add(k); zbierz(y); }
    };
    zbierz(await a.nowa({ ziarno: 'sekret', start: psl }));
    zbierz(await a.tura());
    for (const k of ['ukryte', 'szum', 'branza', 'nastroje', 'wplywy', 'frekwencja', 'kolejka']) expect(klucze, k).not.toContain(k);
  });

  test('wejście z interfejsu odrzuca nieznane polecenia i zwraca błędy słowami', async () => {
    const pusty: Magazyn = { lista: async () => [], zapisz: async () => {}, wczytaj: async () => null, usun: async () => {} };
    const f = obsluga(new Sesja(w, pusty));
    for (const zla of ['constructor', 'utrwal', '__proto__', 'nieMa']) expect(await f(zla as never, undefined as never)).toMatchObject({ ok: false });
    expect(await f('tura', undefined as never)).toMatchObject({ ok: false, blad: expect.stringContaining('Najpierw') });
    expect(await f('wczytaj', { id: 'brak' } as never)).toMatchObject({ ok: false });
    expect(METODY.every((x) => typeof (Sesja.prototype as unknown as Record<string, unknown>)[x] === 'function')).toBe(true);
  });
});

describe('przebieg gry', () => {
  test('przewijanie zatrzymuje się na decyzji i daje ten sam stan co zwykłe tury', () => {
    const s = nowaGra(w, 'przewin', psl);
    // Pierwsza narada czeka od początku, więc odliczamy tury od stanu po przewinięciu
    const x = przewin(w, s, 5);
    let t = s;
    for (let i = 0; i < 5 && t.tydzien < x.stan.tydzien; i++) t = turaGracza(w, t).stan;
    expect(x.stan.tydzien).toBeGreaterThan(0);
    expect(t.sondaze).toEqual(x.stan.sondaze);
    expect(t.kronika).toEqual(x.stan.kronika);
    expect(x.tur).toBe(x.stan.tydzien);
  });

  test('wieczór wyborczy kończy się dokładnie oficjalnym wynikiem', { timeout: 30_000 }, () => {
    const s = nowaGra(w, 'wieczor', psl);
    graj(w, s);
    const { klatki } = wieczorWyborczy(w, s);
    const wynik = s.wybory.wynik!;
    const koniec = klatki.at(-1)!;
    expect(koniec.jednostek).toBe(381);
    for (const k of wynik.komitety) expect(koniec.komitety.find((x) => x.id === k.id)?.mandaty, k.id).toBe(k.mandaty);
    for (let i = 1; i < klatki.length; i++) expect(klatki[i]!.policzono).toBeGreaterThanOrEqual(klatki[i - 1]!.policzono);
  });

  test('frekwencja różni się między grami i trzyma się granic z wyborów od 2011 do 2023', () => {
    const f = ['a', 'b', 'c', 'd', 'e', 'f'].map((z) => { const s = nowaGra(w, `frekwencja-${z}`, psl); graj(w, s); const x = s.wybory.wynik!; return (100 * x.glosyWazne) / x.uprawnieni; });
    expect(Math.max(...f) - Math.min(...f)).toBeGreaterThan(2);
    for (const x of f) { expect(x).toBeGreaterThan(48); expect(x).toBeLessThan(83); }
  }, 30_000);

  test('nowa partia: za dużo punktów cech, zła cecha i zajęta nazwa są odrzucane', () => {
    const dobra = startNowej(w, 'nowa', 'liberalizm') as Extract<Start, { rodzaj: 'nowa' }>;
    expect(() => nowaGra(w, 'nowa', dobra)).not.toThrow();
    const cechy = Object.fromEntries(Object.keys(dobra.partia.lider.cechy).map((c) => [c, 80])) as typeof dobra.partia.lider.cechy;
    const ze = (x: object): Start => ({ ...dobra, partia: { ...dobra.partia, ...x } }) as Start;
    expect(() => nowaGra(w, 'nowa', ze({ lider: { ...dobra.partia.lider, cechy } }))).toThrow(String(PUNKTY_CECH));
    expect(() => nowaGra(w, 'nowa', ze({ lider: { ...dobra.partia.lider, cechy: { ...dobra.partia.lider.cechy, charyzma: 99 } } }))).toThrow();
    expect(() => nowaGra(w, 'nowa', ze({ nazwa: grajace(w, nowaGra(w, 'x', psl))[0]!.nazwa }))).toThrow();
  });
});

test('noc wyborcza: każdy kandydat na prezydenta ma twarz, a exit poll zgadza się z listami', () => {
  const s = nowaGra(w, 'noc', psl);
  for (let i = 0; i < 400 && !s.wyniki.some((x) => x.rodzaj === 'glowa'); i++) przebiegTury(w, s);
  const x = s.wyniki.find((y) => y.rodzaj === 'glowa')!;
  expect(x.listy.length).toBeGreaterThan(2);
  expect(x.exit).toHaveLength(x.listy.length);
  expect(100 * x.exit.reduce((a, b) => a + b, 0)).toBeCloseTo(100, 0);
  for (const l of x.listy) {
    expect(l.osoba!.nazwa.endsWith(l.skrot)).toBe(true);
    expect(['k', 'm']).toContain(l.osoba!.plec);
    expect(l.osoba!.wiek).toBeGreaterThanOrEqual(35); // Konstytucja art. 127 ust. 3
  }
}, 90_000);
