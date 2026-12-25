import { beforeAll, describe, expect, test } from 'vitest';
import {
  FUNKCJE_ZARZADU, glosyNaSali, inicjatywa, najblizszaDebata, nowaGra, odwolajMarszalka, partia, powolajDoZarzadu, przebiegTury, przeszkodaInicjatywy, przygotujDebate, rozstrzygnijSprawe, Swiat, tura, widok, widokParlamentu, wplywZarzadu, wyznaczSzefaKlubu,
  type StanGry,
} from '../../engine/src/index.ts';
import { graj, wczytajTresc } from '../../engine/node/gra.ts';

const w = new Swiat(wczytajTresc());
const nowa = (id = 'lewica', ziarno = 'zycie'): StanGry => nowaGra(w, ziarno, { rodzaj: 'istniejaca', partia: id });
const naprzod = (s: StanGry, n: number): StanGry => { for (let i = 0; i < n; i++) { for (const x of [...s.sprawy]) rozstrzygnijSprawe(w, s, x.klucz, x.domyslna); przebiegTury(w, s); } return s; };

describe('praca bez gracza', () => {
  test('sztab i lider działają sami i zostawiają raport', () => {
    const s = naprzod(nowa(), 12);
    expect(s.raporty.length).toBe(12);
    const wpisy = s.raporty.flatMap((r) => r.wpisy);
    expect(wpisy.length).toBeGreaterThan(20);
    for (const id of ['objazd', 'wywiad', 'szkolenie', 'internet']) expect(wpisy.some((x) => x.akcja === id), id).toBe(true);
    expect(wpisy.some((x) => x.kto === 'lider')).toBe(true);
  });
  test('w ciągu roku lider robi konwencję, a sztab spot', () => {
    const s = nowa('ko');
    const widziane = new Set<string>();
    graj(w, s, { bierny: true, naTydzien: (x) => x.raporty.at(-1)?.wpisy.forEach((q) => widziane.add(q.akcja)) });
    for (const id of ['konwencja', 'spot', 'szkolenie', 'badanie']) expect(widziane.has(id), id).toBe(true);
  });
  test('plan „wszystko ręcznie” i wyłączony lider są respektowane', () => {
    const s = nowa(); s.plan = { id: 'brak', budzet: null, lider: true };
    expect(naprzod(s, 5).raporty).toHaveLength(0);
    const x = nowa(); x.plan.lider = false;
    expect(naprzod(x, 6).raporty.flatMap((r) => r.wpisy).every((q) => q.kto === 'sztab')).toBe(true);
  });
  test('własny limit wydatków nie jest przekraczany', () => {
    const s = nowa(); s.plan.budzet = 100_000;
    for (const r of naprzod(s, 8).raporty) expect(r.wpisy.filter((x) => !['spot', 'konwencja', 'internet', 'mobilizacja', 'atak'].includes(x.akcja)).reduce((a, x) => a + x.koszt, 0)).toBeLessThanOrEqual(100_000);
  });
});

describe('widoczny parlament', () => {
  let s: StanGry;
  beforeAll(() => { s = naprzod(nowa(), 26); });
  test('głosy na sali zgadzają się z protokołem', () => {
    const v = widokParlamentu(w, s);
    expect(v.glosowania.length).toBeGreaterThan(3);
    const g = v.glosowania.find((x) => !x.komisja && !x.kandydaci )!;
    const licz = Object.values(glosyNaSali(w, s, g.id));
    // Po głosowaniu ktoś mógł stracić albo dostać mandat
    expect(Math.abs(licz.filter((k) => k === 'z').length - g.za)).toBeLessThanOrEqual(3);
    expect(Math.abs(licz.filter((k) => k === 'p').length - g.przeciw)).toBeLessThanOrEqual(3);
  });
  test('komisja głosuje swoim składem, a druk ma zapisany przebieg', () => {
    const k = widokParlamentu(w, s).glosowania.find((x) => x.komisja)!;
    const r = k.za + k.przeciw + k.wstrzymalo + k.nieobecni;
    expect(r).toBeGreaterThan(5); expect(r).toBeLessThan(40);
    expect(s.parlament.druki.every((d) => d.przebieg.length > 0)).toBe(true);
    for (const d of s.parlament.druki.filter((x) => x.decyzja)) expect(d.decyzja!.nazwa).toMatch(/\S+ \S+/);
  });
  test('kluby i koła zgadzają się z progami regulaminów', () => {
    const v = widokParlamentu(w, s);
    v.izby.forEach((iz, i) => { for (const k of iz.kluby) if (k.partia !== w.t.kraj.zbiorcza) expect(k.grupa).toBe(k.ile >= (i ? 7 : 15) ? 'klub' : k.ile >= 3 ? 'koło' : null); expect(iz.sala).toHaveLength(iz.kluby.reduce((a, k) => a + k.ile, 0)); });
  });
  test('gracz wybiera szefa klubu tylko spośród swoich', () => {
    const x = structuredClone(s);
    const kto = widokParlamentu(w, x).wKlubie[0]!.find((o) => o.id !== x.parlament.przewodniczacy['0/lewica'])!;
    expect(wyznaczSzefaKlubu(x, 0, kto.id).ok).toBe(true);
    expect(x.parlament.przewodniczacy['0/lewica']).toBe(kto.id);
    expect(wyznaczSzefaKlubu(x, 0, partia(x, 'pis').lider.id).ok).toBe(false);
  });
  test('zmiana marszałka to zapisane głosowanie', () => {
    const x = nowa('ko');
    const bylo = x.parlament.glosowania.length;
    const kto = x.osoby.find((o) => o.partia === 'ko' && o.izba === 0 && !x.parlament.marszalkowie.includes(o.id))!;
    const o = odwolajMarszalka(w, x, 'ko', kto.id);
    expect(x.parlament.glosowania.length > bylo || !o.ok).toBe(true);
  });
});

describe('zarząd', () => {
  test('każda partia ma pełny zarząd, a funkcje działają', () => {
    const s = naprzod(nowa(), 3);
    for (const p of s.partie.filter((q) => q.czlonkowie > 1000 && q.wycofana === undefined && q.id !== w.t.kraj.zbiorcza)) expect(Object.keys(p.zarzad), p.id).toHaveLength(FUNKCJE_ZARZADU.length);
    const p = partia(s, 'lewica');
    s.osoby.find((o) => o.id === p.zarzad['skarbnik'])!.cechy.uczciwosc = 95;
    expect(wplywZarzadu(s, p, 'skarbnik')).toBeGreaterThan(1.3);
    p.zarzad = {};
    expect(wplywZarzadu(s, p, 'skarbnik')).toBe(0.8);
  });
  test('zmiana składu kosztuje lojalność odwołanej osoby', () => {
    const s = nowa();
    const p = partia(s, 'lewica');
    const stary = s.osoby.find((o) => o.id === p.zarzad['rzecznik'])!;
    const przed = stary.lojalnosc;
    const nowy = s.osoby.find((o) => o.partia === 'lewica' && !Object.values(p.zarzad).includes(o.id))!;
    expect(powolajDoZarzadu(s, 'lewica', 'rzecznik', nowy.id).ok).toBe(true);
    expect(stary.lojalnosc).toBeLessThan(przed);
    expect(powolajDoZarzadu(s, 'lewica', 'rzecznik', p.lider.id).ok).toBe(false);
  });
  test('posiedzenia odbywają się regularnie i dają wybór', () => {
    let s = nowa(); let ile = 0;
    for (let i = 0; i < 30; i++) { s = tura(w, s); const z = s.sprawy.find((x) => x.typ === 'zarzad'); if (z) { ile++; expect(z.opcje.length).toBeGreaterThan(1); } for (const x of [...s.sprawy]) expect(rozstrzygnijSprawe(w, s, x.klucz, x.opcje.at(-1)!.id)).toHaveProperty('ok'); }
    expect(ile).toBeGreaterThanOrEqual(3);
  });
});

describe('partie i debaty', () => {
  test('inicjatywa zajmuje dzień, zmienia relacje i nie da się jej od razu powtórzyć', () => {
    const s = nowa();
    const d = w.t.interakcje.find((x) => x.gracz && przeszkodaInicjatywy(w, s, x, 'razem') === null)!;
    const [dni, r] = [partia(s, 'lewica').dni, partia(s, 'razem').relacje['lewica']];
    expect(inicjatywa(w, s, d.id, 'razem').ok).toBe(true);
    expect(partia(s, 'lewica').dni).toBe(dni - 1);
    expect(partia(s, 'razem').relacje['lewica']).not.toBe(r);
    expect(inicjatywa(w, s, d.id, 'razem').ok).toBe(false);
  });
  test('przed wyborami odbywają się debaty z notami, a próba pomaga się przygotować', () => {
    let s = nowa('ko', 'debaty'); let proba = false;
    s.plan.lider = false;
    for (let i = 0; i < 120 && !s.wybory.wynik; i++) {
      for (const x of [...s.sprawy]) rozstrzygnijSprawe(w, s, x.klucz, x.domyslna);
      if (!proba && najblizszaDebata(s)) { partia(s, 'ko').dni = 3; proba = przygotujDebate(s, 'ko').ok; expect(najblizszaDebata(s)!.uczestnicy['ko']!.przygotowanie).toBe(1); }
      s = tura(w, s);
    }
    expect(proba).toBe(true);
    const odbyte = widok(w, s).debaty.filter((d) => d.odbyta);
    expect(odbyte).toHaveLength(3);
    for (const d of odbyte) { expect(d.rundy).toHaveLength(4); for (const u of d.uczestnicy) if (!u.nieobecny) { expect(u.nota).toBeGreaterThanOrEqual(1); expect(u.nota).toBeLessThanOrEqual(10); } }
    // Debata publiczna: każdy zarejestrowany komitet ma jedną osobę
    expect(odbyte.find((d) => d.id.startsWith('publiczna'))!.uczestnicy.length).toBe(s.wybory.komitety.filter((k) => k.czlonkowie.some((x) => x !== w.t.kraj.zbiorcza)).length);
  });
});
