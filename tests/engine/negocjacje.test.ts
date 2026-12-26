import { describe, expect, test } from 'vitest';
import { wczytajTresc } from '../../engine/node/gra.ts';
import {
  czerwoneLinie, dodajDni, listyAreny, mandatyWLiscie, nazwaListy, negocjujZaproszenie, nowaGra, odpowiedzRzadowi, otworzRozmowy, porozumienie, przebiegTury, przyjmijWarunki, przyjmijZadania, rozpocznijRozmowy, rozpocznijTworzenie,
  skrotListy, Swiat, widokRzadu, widokWyborow, wieczorOgolny, wniesProjekt, wotumZaufania, wystawKandydata, zaproponujWarunki, zaprosDoRzadu, zbiorkaPodpisow, type StanGry,
} from '../../engine/src/index.ts';

const w = new Swiat(wczytajTresc());
const gra = (partia: string, ziarno = 'negocjacje'): StanGry => nowaGra(w, ziarno, { rodzaj: 'istniejaca', partia });
const sklad = (s: StanGry, m: Record<string, number>): void => {
  const poslowie = s.osoby.filter((o) => o.izba === 0);
  const kolejka = Object.entries(m).flatMap(([p, n]) => Array.from({ length: n - (s.partie.find((x) => x.id === p)!.lider.izba === 0 ? 1 : 0) }, () => p));
  poslowie.forEach((o, i) => { o.partia = kolejka[i] ?? w.t.kraj.zbiorcza; });
};
const sprzyja = (s: StanGry, a: string, b: string, x: number): void => { s.partie.find((p) => p.id === a)!.relacje[b] = x; s.partie.find((p) => p.id === b)!.relacje[a] = x; };
const doWieczoru = (s: StanGry, ile = 40): string[] => { for (let i = 0; i < ile; i++) { przebiegTury(w, s); if (s.wieczory.length) return [...s.wieczory]; } throw new Error('Nie było wieczoru wyborczego'); };

const ostatni = (s: StanGry, id: readonly string[]) => s.wyniki.find((q) => q.id === id[0])!;

describe('wspólne listy', () => {
  test('rozmowy: partner zaczyna z góry, zgadza się na uczciwy podział, a mandaty idą według umowy', () => {
    const s = gra('ko');
    sprzyja(s, 'ko', 'pl2050', 60);
    expect(rozpocznijRozmowy(w, s, 'pl2050', 'koalicja', 'parlament').ok).toBe(true);
    const r = widokWyborow(w, s).areny.find((a) => a.arena === 'parlament')!.rozmowy[0]!;
    expect(r.propozycja!.udzial).toBeGreaterThanOrEqual(r.uczciwie);
    // Za darmo nikt nie podpisze: partner odpowiada kontrpropozycją albo wstaje od stołu
    zaproponujWarunki(w, s, 'parlament', 'pl2050', { udzial: 0, jedynki: 0, subwencja: 0, nazwa: '' });
    expect(porozumienie(s, 'parlament', 'ko')).toBeUndefined();
    if (!s.rozmowy.length) { s.partie.find((p) => p.id === 'ko')!.ostatnio = {}; expect(rozpocznijRozmowy(w, s, 'pl2050', 'koalicja', 'parlament').ok).toBe(true); }
    expect(przyjmijWarunki(w, s, 'parlament', 'pl2050', 'Nowy Początek').ok).toBe(true);
    const k = porozumienie(s, 'parlament', 'ko')!;
    expect(k.udzialy['ko']! + k.udzialy['pl2050']!).toBeCloseTo(1);
    expect(nazwaListy(s, k)).toBe('Nowy Początek (KO, PL2050)');
    expect(skrotListy(s, k)).toBe('Nowy Początek');
    const m = mandatyWLiscie(w, k, k.czlonkowie, (p) => (p === 'ko' ? 0.97 : 0.03), 100, s.ziarno, 'proba');
    expect(m.get('ko')! + m.get('pl2050')!).toBe(100);
    // Umowa o miejscach chroni mniejszego partnera, nawet gdy dał mniej głosów
    expect(m.get('pl2050')!).toBeGreaterThanOrEqual(3);
  });
  test('wspólna lista na niższy próg nosi nazwę największej partii i ma członków w nawiasie', () => {
    const s = gra('ko');
    sprzyja(s, 'ko', 'pl2050', 60);
    expect(rozpocznijRozmowy(w, s, 'pl2050', 'lista', 'parlament').ok).toBe(true);
    expect(przyjmijWarunki(w, s, 'parlament', 'pl2050').ok).toBe(true);
    expect(porozumienie(s, 'unia', 'ko')).toBeUndefined();
    const b = listyAreny(s, 'parlament', ['ko', 'pl2050', 'pis']);
    expect(b).toHaveLength(2);
    expect(b.find((x) => x.czlonkowie.includes('ko'))).toMatchObject({ nazwa: 'Koalicja Obywatelska (KO, PL2050)', forma: 'lista' });
  });
});

describe('wybory głowy państwa', () => {
  test('podpisy, dwie tury, wieczór i objęcie urzędu dopiero po końcu kadencji', { timeout: 30_000 }, () => {
    const s = gra('pis', 'glowa-1');
    s.glowa.do = '2027-07-06';
    while (!s.glowa.wybory) przebiegTury(w, s);
    const dawna = s.glowa.id;
    const os = widokWyborow(w, s).glowa!.ludzie.find((o) => o.id !== dawna)!;
    expect(wystawKandydata(w, s, os.id).ok).toBe(true);
    const p0 = s.glowa.wybory!.podpisy['pis'] ?? 0;
    s.partie.find((p) => p.id === 'pis')!.dni = 3;
    expect(zbiorkaPodpisow(w, s).ok).toBe(true);
    expect(s.glowa.wybory!.podpisy['pis']).toBeGreaterThan(p0);
    const [pierwsza] = doWieczoru(s);
    const x = s.wyniki.find((y) => y.id === pierwsza)!;
    expect(x).toMatchObject({ rodzaj: 'glowa', tura: 1 });
    expect(x.listy.reduce((a, l) => a + l.procent, 0)).toBeCloseTo(100, 5);
    if (!x.zwyciezca) {
      const druga = s.glowa.wybory!.druga!;
      expect(druga.data).toBe(dodajDni(x.data, 14));
      const y = ostatni(s, doWieczoru(s));
      expect(y.tura).toBe(2);
      expect(y.listy).toHaveLength(2);
      expect(Math.max(...y.listy.map((l) => l.procent))).toBeGreaterThan(50);
    }
    // Zwycięzca czeka na koniec trwającej kadencji
    expect(s.glowa.elekt).toBeTruthy();
    expect(s.glowa.id).toBe(dawna);
    const nowa = s.glowa.elekt!.osoba.id;
    while (s.data <= '2027-07-07') przebiegTury(w, s);
    expect(s.glowa.id).toBe(nowa);
  });
});

describe('wieczory i archiwum', () => {
  test('wybory lokalne: liczenie kończy się oficjalnym wynikiem, a w kampanii pojawiają się zdarzenia', { timeout: 30_000 }, () => {
    const s = gra('lewica', 'lokalne-1');
    s.samorzad.koniec = '2027-05-20';
    const zdarzenia = new Set<string>();
    while (!s.wieczory.length) { przebiegTury(w, s); for (const x of s.sprawy) if (x.typ === 'kampania') zdarzenia.add(x.tytul); }
    expect(zdarzenia.size).toBeGreaterThan(2);
    const e = wieczorOgolny(w, s, s.wieczory[0]!);
    expect(e.klatki[0]!.policzono).toBe(0);
    expect(e.klatki.at(-1)!.procent).toEqual(e.wynik.listy.map((l) => l.procent));
    for (const l of e.wynik.listy) if (l.mandaty !== null) expect(Object.values(l.podzial).reduce((a, b) => a + b, 0)).toBe(l.mandaty);
    expect(widokWyborow(w, s).archiwum[0]!.id).toBe(e.wynik.id);
    // Najbliższa tura zamyka wieczór
    przebiegTury(w, s);
    expect(s.wieczory).toEqual([]);
  });
  test('historia sprzed gry zgadza się z PKW', () => {
    const h = w.t.historia.find((x) => x.id === 'sejm2023')!;
    expect(h.listy.map((l) => [l.id, l.mandaty])).toEqual([['pis', 194], ['ko', 157], ['td', 65], ['lewica', 26], ['konfederacja', 18], ['bs', 0], ['inne', 0]]);
    expect(h.listy[0]!.procent).toBeCloseTo(35.38, 2);
    expect(h.frekwencja).toBeCloseTo(74.38, 2);
  });
});

describe('negocjacje koalicyjne', () => {
  const misja = (): StanGry => { const s = gra('ko'); sklad(s, { ko: 200, psl: 50, pis: 150, konfederacja: 60 }); sprzyja(s, 'ko', 'psl', 40); rozpocznijTworzenie(w, s, 'Próba.'); return s; };
  test('odrzucona oferta kończy się kontrofertą, którą można podpisać', () => {
    const s = misja();
    expect(otworzRozmowy(w, s, 'psl').ok).toBe(true);
    const r = s.rzad.proces!.rozmowy!['psl']!;
    expect(zaprosDoRzadu(w, s, 'psl', { teki: [], postulaty: [] }).ok).toBe(false);
    expect(r.cierpliwosc).toBeLessThan(3);
    expect(r.propozycja.teki.length + r.propozycja.postulaty.length).toBeGreaterThan(0);
    expect(przyjmijZadania(w, s, 'psl').ok).toBe(true);
    const umowa = structuredClone(s.rzad.proces!.oferty['psl']!);
    expect(wotumZaufania(w, s).ok).toBe(true);
    expect(s.rzad.umowa['psl']).toEqual(umowa);
  });
  test('złamanie czerwonej linii z umowy obniża zadowolenie partnera', () => {
    const s = misja();
    const [linia] = czerwoneLinie(w, s, 'psl', 'ko');
    const zakazany = linia ?? w.t.programy.find((p) => p.tryb === 'ustawa' && !p.ue)!.id;
    expect(zaprosDoRzadu(w, s, 'psl', { ...widokRzadu(w, s).proces!.partnerzy.find((p) => p.partia === 'psl')!.prosi, marszalek: true, sumienie: true, rezygnacje: [zakazany] }).ok).toBe(true);
    expect(wotumZaufania(w, s).ok).toBe(true);
    const przed = s.rzad.zadowolenie['psl']!;
    expect(wniesProjekt(w, s, 'ko', { rodzaj: 'program', tresc: [zakazany], tryb: 'poselski' }).ok).toBe(true);
    expect(s.rzad.zadowolenie['psl']).toBeLessThan(przed - 15);
  });
  test('zaproszona partia może targować się z szefem rządu, ale nie bez końca', () => {
    const s = gra('psl');
    sklad(s, { ko: 200, psl: 50, pis: 150, konfederacja: 60 });
    sprzyja(s, 'ko', 'psl', 60); sprzyja(s, 'pis', 'psl', -80);
    rozpocznijTworzenie(w, s, 'Próba.');
    const p = s.rzad.proces!;
    if (p.kandydat !== 'ko') Object.assign(p, { kandydat: 'ko' });
    p.oferty = { psl: { teki: ['rolnictwo'].filter((x) => w.t.resorty.some((r) => r.id === x)), postulaty: [] } }; p.odpowiedzi = {}; delete p.rozmowy;
    const wszystko = { teki: w.t.resorty.map((r) => r.id), postulaty: [], marszalek: true, sumienie: true };
    for (let i = 0; i < 4 && p.odpowiedzi['psl'] === undefined; i++) negocjujZaproszenie(w, s, wszystko);
    expect(p.odpowiedzi['psl']).toBeUndefined();
    expect(p.oferty['psl']!.teki.length).toBeLessThan(w.t.resorty.length);
    expect(negocjujZaproszenie(w, s, wszystko).ok).toBe(false);
    expect(odpowiedzRzadowi(s, true).ok).toBe(true);
    expect(p.odpowiedzi['psl']).toBe(true);
  });
});
