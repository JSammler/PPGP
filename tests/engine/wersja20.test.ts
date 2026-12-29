import { describe, expect, test } from 'vitest';
import { dataSlownie, filmKadencji, grajace, listaRaportow, nowaGra, partia, podpiszDokument, przebiegTury, przeniesZapis, przeplywyRegionow, raport, rozstrzygnijSprawe, srednia, Swiat, ustawBastion, ustawCelownik, widok, zdecyduj, zmienSzyld, type StanGry } from '../../engine/src/index.ts';
import { startNowej, wczytajTresc } from '../../engine/node/gra.ts';
import { rozstrzygnijDawnaSprawe, tydzienDawnychSpraw } from '../../engine/src/gra/dawneSprawy.ts';

const w = new Swiat(wczytajTresc());
const gra = (id = 'ko', ziarno = 'v20'): StanGry => nowaGra(w, ziarno, { rodzaj: 'istniejaca', partia: id });
/** Gra prowadzona odpowiedziami domyślnymi; bez odpowiedzi na wydarzenia, gdy `biernie`. */
function graj(s: StanGry, tygodni: number, biernie = false): StanGry {
  while (s.tydzien < tygodni) {
    if (!biernie) for (const a of [...s.aktywne]) zdecyduj(w, s, a.klucz, 0);
    for (const x of [...s.sprawy]) rozstrzygnijSprawe(w, s, x.klucz, x.domyslna);
    przebiegTury(w, s);
  }
  return s;
}
const dlugo = graj(gra(), 60);

describe('raporty', () => {
  test('po roku są trzy raporty roczne z treścią, bez technicznych dat', () => {
    const l = listaRaportow(w, dlugo);
    for (const rodzaj of ['rok', 'izba', 'partia'] as const) {
      const r = raport(w, dlugo, { rodzaj, numer: 2027 })!;
      expect(r, rodzaj).not.toBeNull();
      const tekst = JSON.stringify(r).replace(/"20\d\d-\d\d-\d\d"/g, '""'); // osie wykresów i data dokumentu są danymi, nie tekstem
      expect(tekst.length).toBeGreaterThan(1500);
      expect(tekst).not.toMatch(/NaN|undefined|\b20\d\d-\d\d-\d\d\b/);
    }
    expect(JSON.stringify(l)).toContain('2027');
  });
  test('raport z roku, którego nie było, nie powstaje', () => { expect(raport(w, dlugo, { rodzaj: 'rok', numer: 1999 })).toBeNull(); });
  test('film ma kadry', () => { expect(JSON.stringify(filmKadencji(w, dlugo, { rodzaj: 'rok', numer: 2027 })).length).toBeGreaterThan(300); });
  test('kronika pisze daty słowami, także w starym zapisie', () => {
    expect(dataSlownie('2028-02-11')).toBe('11 lutego 2028');
    const s = gra(); s.wersja = 11; s.kronika.push({ tydzien: 0, data: s.data, rodzaj: 'decyzja', tekst: 'Termin mija 2027-03-05.' });
    przeniesZapis(s);
    expect(s.kronika.at(-1)!.tekst).toContain('5 marca 2027');
  });
});

describe('pamięć afer', () => {
  test('duża wpadka zostaje w archiwum i po roku wraca jako karta', () => {
    const s = gra();
    s.przeplywy.wpadki['ko'] = 9;
    tydzienDawnychSpraw(w, s, grajace(w, s), () => { throw new Error('za wcześnie'); });
    expect(s.przeplywy.afery).toHaveLength(1);
    const karty: Parameters<typeof rozstrzygnijDawnaSprawe>[1][] = [];
    s.przeplywy.wpadki = {};
    for (let i = 0; i < 400 && !karty.length; i++) { s.tydzien++; tydzienDawnychSpraw(w, s, grajace(w, s), (x) => karty.push(x)); }
    expect(karty).toHaveLength(1);
    expect(s.tydzien).toBeGreaterThanOrEqual(26);
    const przed = s.przeplywy.zuzycie['ko'] ?? 0;
    expect(rozstrzygnijDawnaSprawe(s, karty[0]!, 'przeprosiny').ok).toBe(true);
    expect(s.przeplywy.zuzycie['ko']).toBeGreaterThan(przed);
    s.tydzien++;
    tydzienDawnychSpraw(w, s, grajace(w, s), () => {});
    expect(s.przeplywy.afery).toHaveLength(0);
  });
  test('zwykły zły tydzień nie jest aferą', () => {
    const s = gra(); s.przeplywy.wpadki['ko'] = 2;
    tydzienDawnychSpraw(w, s, grajace(w, s), () => {});
    expect(s.przeplywy.afery).toHaveLength(0);
  });
});

describe('realna wielkość partii', () => {
  test('członkowie i struktury nie rosną bez końca', () => {
    for (const p of grajace(w, dlugo)) expect(p.czlonkowie, p.id).toBeLessThan(120_000);
    const s = gra(); const p = partia(s, 'ko'); p.czlonkowie = 200_000;
    przebiegTury(w, s);
    expect(p.czlonkowie).toBeLessThan(195_000);
  });
  test('partia, której nikt nie prowadzi, nie wygrywa sama', () => {
    const s = graj(nowaGra(w, 'bierna', startNowej(w, 'bierna', 'centryzm')), 60, true);
    expect(srednia(w, s)[s.gracz] ?? 0).toBeLessThan(0.05);
  });
});

describe('podpisy', () => {
  test('gracz podpisuje raport, a podpis można wymazać', () => {
    const s = structuredClone(dlugo);
    const wez = () => raport(w, s, { rodzaj: 'partia', numer: 2027 })!;
    expect(wez().strony[0]!.podpis).toBeNull();
    expect(podpiszDokument(s, { id: wez().id, kreski: 'M10 20L30 40L50 20M60 60L90 70' }).ok).toBe(true);
    expect(wez().strony[0]!.podpis?.kreski).toContain('M60 60');
    expect(listaRaportow(w, s).podpisane).toContain('partia-2027');
    expect(podpiszDokument(s, { id: wez().id, kreski: null }).ok).toBe(true);
    expect(wez().strony[0]!.podpis).toBeNull();
  });
  test('śmieci zamiast rysunku nie trafiają do zapisu', () => {
    const s = structuredClone(dlugo);
    for (const kreski of ['', '<script>', 'M1 2 L', 'M1 2' + 'L3 4'.repeat(6000)]) expect(podpiszDokument(s, { id: 'rok-2027', kreski }).ok).toBe(false);
    expect(podpiszDokument(s, { id: '../x', kreski: 'M1 2L3 4' }).ok).toBe(false);
  });
  test('umowa koalicyjna ma podpisy partnerów, a pole gracza czeka', () => {
    const s = gra();
    const d = listaRaportow(w, s).dokumenty;
    expect(d.map((x) => x.rodzaj)).toEqual(['program', 'umowa']);
    for (const x of d) {
      const r = raport(w, s, x)!;
      expect(JSON.stringify(r)).not.toMatch(/NaN|undefined/);
      expect(r.strony[0]).toMatchObject({ nasza: true, podpis: null });
      expect(r.strony.slice(1).every((q) => q.podpis)).toBe(true);
      expect(podpiszDokument(s, { id: r.id, kreski: null, sam: true }).ok).toBe(true);
      expect(raport(w, s, x)!.strony[0]!.podpis).not.toBeNull();
    }
    expect(raport(w, s, d[1]!)!.strony.length).toBeGreaterThan(2);
    expect(listaRaportow(w, gra('pis')).dokumenty.map((x) => x.rodzaj)).toEqual(['program']);
  });
});

describe('strategia', () => {
  test('bastion, celownik i zmiana szyldu', () => {
    const s = gra('lewica');
    const woj = w.t.swiat.wojewodztwa[0]!.id;
    expect(ustawBastion(w, s, woj).ok).toBe(true);
    expect(s.strategia?.bastion?.woj).toBe(woj);
    expect(ustawCelownik(w, s, 'ko').ok).toBe(true);
    expect(ustawCelownik(w, s, 'lewica').ok).toBe(false);
    expect(zmienSzyld(w, s, { nazwa: 'Zupełnie Nowa Nazwa', skrot: 'ZNN', kolor: '#224466' }).ok).toBe(true);
    expect(partia(s, 'lewica').skrot).toBe('ZNN');
  });
  test('wędrówka głosów ma każdy region i nie zawiera głosów surowych', () => {
    const d = przeplywyRegionow(w, dlugo)!;
    expect(d).not.toBeNull();
    expect(Object.keys(d.listy).length).toBeGreaterThan(2);
    expect(d.regiony).toHaveLength(w.t.swiat.wojewodztwa.length);
    for (const r of d.regiony) for (const z of r.zmiany) expect(Math.abs(z.zmiana)).toBeLessThanOrEqual(100);
  });
  test('każdy scenariusz startuje i przeżywa kwartał', () => {
    for (const x of w.t.scenariusze) {
      const s = x.dla === 'nowa' ? nowaGra(w, 'sc', { ...startNowej(w, 'sc', 'centryzm'), scenariusz: x.id }) : nowaGra(w, 'sc', { rodzaj: 'istniejaca', partia: 'ko', scenariusz: x.id });
      graj(s, 13);
      expect(widok(w, s).scenariusz, x.id).toBeTruthy();
    }
  });
});
