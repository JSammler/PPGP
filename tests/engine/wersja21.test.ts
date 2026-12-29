import { describe, expect, test } from 'vitest';
import { nowaGra, obejrzanaUroczystosc, powodPauzy, przebiegTury, przeniesZapis, rozstrzygnijSprawe, Swiat, uroczystosc, widok, widokParlamentu, zaprzysiezenieGlowy, zaprzysiezenieRzadu, zdecyduj, type StanGry } from '../../engine/src/index.ts';
import { wczytajTresc } from '../../engine/node/gra.ts';

const w = new Swiat(wczytajTresc());
const gra = (ziarno = 'v21'): StanGry => nowaGra(w, ziarno, { rodzaj: 'istniejaca', partia: 'ko' });
const kopia = (s: StanGry): StanGry => JSON.parse(JSON.stringify(s)) as StanGry;

describe('zaprzysiężenia', () => {
  test('po wyborach nowy rząd i nowy prezydent sami dostają uroczystość', { timeout: 120_000 }, () => {
    const s = gra();
    expect(widok(w, s).uroczystosci).toEqual({ czeka: null, lista: [] });
    const rodzaje = new Set<string>();
    let pauzy = 0;
    while (s.tydzien < 240 && rodzaje.size < 2) {
      for (const a of [...s.aktywne]) zdecyduj(w, s, a.klucz, 0);
      for (const x of [...s.sprawy]) rozstrzygnijSprawe(w, s, x.klucz, x.domyslna);
      const przed = kopia(s);
      przebiegTury(w, s);
      for (const u of s.uroczystosci ?? []) if (!u.widziana) {
        rodzaje.add(u.rodzaj);
        if (/Zaprzysiężenie/.test(powodPauzy(w, przed, s) ?? '')) pauzy++;
        expect(uroczystosc(w, s, u.numer)).not.toBeNull();
        obejrzanaUroczystosc(s, u.numer);
      }
    }
    expect([...rodzaje].sort()).toEqual(['glowa', 'rzad']);
    expect(pauzy).toBeGreaterThan(0);
    // Uroczystości przechodzą przez zapis bez zmian
    const z = kopia(s); przeniesZapis(z);
    expect(z.uroczystosci).toEqual(s.uroczystosci);
  });

  test('prezydent ślubuje przed obiema izbami, a rota nie ma pustych pól', () => {
    const s = gra(); zaprzysiezenieGlowy(w, s);
    const u = uroczystosc(w, s, 1)!;
    expect(u.sala.length).toBeGreaterThan(540);
    expect(u.sala.some((x) => x.id === u.glowa.id || x.id === u.marszalek?.id)).toBe(false);
    expect(u.rota.length).toBeGreaterThan(100);
    expect(u.rota).not.toMatch(/[{}]|undefined/);
  });

  test('w rządzie pierwszy przysięga premier, a każdy minister tylko raz', () => {
    const s = gra(); zaprzysiezenieRzadu(w, s);
    const u = uroczystosc(w, s, 1)!;
    expect(u.osoby[0]!.id).toBe(s.rzad.premier);
    expect(new Set(u.osoby.map((x) => x.id)).size).toBe(u.osoby.length);
    expect(u.osoby.length).toBeGreaterThan(5);
    expect(u.rota).not.toMatch(/[{}]|undefined/);
  });

  test('obejrzana nie wraca, a stara nie otwiera się sama', () => {
    const s = gra(); zaprzysiezenieRzadu(w, s);
    expect(widok(w, s).uroczystosci.czeka).toBe(1);
    const stara = kopia(s); stara.data = '2029-01-01';
    expect(widok(w, stara).uroczystosci.czeka).toBeNull();
    obejrzanaUroczystosc(s, 1);
    expect(widok(w, s).uroczystosci.czeka).toBeNull();
    expect(widok(w, s).uroczystosci.lista).toHaveLength(1);
  });

  test('zapis z wersji 2.0, bez tego pola, działa dalej', () => {
    const s = gra(); delete s.uroczystosci;
    przeniesZapis(s);
    expect(widok(w, s).uroczystosci.lista).toEqual([]);
    expect(uroczystosc(w, s, 1)).toBeNull();
    expect(() => przebiegTury(w, s)).not.toThrow();
  });

  test('zapamiętuje najwyżej 16 uroczystości, a numery się nie powtarzają', () => {
    const s = gra(); for (let i = 0; i < 20; i++) zaprzysiezenieGlowy(w, s);
    expect(s.uroczystosci!.map((u) => u.numer)).toEqual(Array.from({ length: 16 }, (_, i) => i + 5));
  });
});

test('każda komisja ma swoich ludzi, a wszyscy są z właściwej izby', () => {
  const p = widokParlamentu(w, gra());
  for (const iz of p.izby) {
    const izba = new Set(iz.sala.map((x) => x.id));
    expect(iz.komisje.length).toBeGreaterThan(0);
    for (const k of iz.komisje) { expect(k.sala.length, k.id).toBeGreaterThan(5); expect(k.sala.every((x) => izba.has(x.id)), k.id).toBe(true); }
  }
});
