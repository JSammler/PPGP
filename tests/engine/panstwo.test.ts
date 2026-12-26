/** Moduły wersji 0.9: odprawa, poprawki, dyplomacja, kandydaci do Trybunału i referenda. */
import { describe, expect, test } from 'vitest';
import { wczytajTresc } from '../../engine/node/gra.ts';
import {
  ktoMozeJechac, frekwencjaReferendum, komisjaDruku, mianujAmbasadora, mozliweAkty, nowaGra, odprawa, orzekajacy, procentTak, przebiegTury, przeszkodaKandydata, przeszkodaReferendum, rozstrzygnijSprawe, Swiat, szansaPodpisu, targujPoprawke, widokPoprawek, widokReferendow, widokDyplomacji, wniesProjekt, wniesReferendum, wyslijAkt, zaplanujWizyte, zglosPoprawke, zglosSedziego, type Referendum, type Sprawa, type StanGry,
} from '../../engine/src/index.ts';

const w = new Swiat(wczytajTresc());
const gra = (partia: string, ziarno = 'panstwo'): StanGry => nowaGra(w, ziarno, { rodzaj: 'istniejaca', partia });
const dodaj = (s: StanGry) => (x: Sprawa): void => { s.sprawy.push(x); };
/** Gra, w której na wszystko pada odpowiedź domyślna. */
const graj = (s: StanGry, tygodni: number, co?: (s: StanGry) => void): StanGry => { for (let i = 0; i < tygodni; i++) { co?.(s); for (const x of [...s.sprawy]) rozstrzygnijSprawe(w, s, x.klucz, x.domyslna); przebiegTury(w, s); } return s; };
const wlasny = (s: StanGry, partia: string): number => { const p = w.t.programy.find((x) => x.tryb !== 'rozporzadzenie' && wniesProjekt(w, s, partia, { rodzaj: 'program', tresc: [x.id], tryb: 'poselski' }).ok)!; return s.parlament.druki.find((d) => d.tresc[0] === p.id)!.id; };

describe('odprawa klubu', () => {
  test('szef klubu radzi w każdej sprawie z porządku, podaje powody i rachunek', () => {
    const s = gra('pis', 'odprawa');
    let spraw = 0;
    graj(s, 30, () => {
      const o = odprawa(w, s);
      expect(s.osoby.concat(s.partie.map((p) => p.lider) as never).some((x) => x.id === o.szef.id)).toBe(true);
      for (const p of o.punkty) { spraw++; expect(['za', 'przeciw', 'wstrzymuje', 'wolne']).toContain(p.rada); expect(p.zdanie.length).toBeGreaterThan(10); expect(p.rachunek.length).toBeGreaterThan(5); if (!p.nasz) expect(p.powody.length).toBeGreaterThan(0); }
    });
    expect(spraw).toBeGreaterThan(5);
  });
  test('klub bez decyzji lidera głosuje tak, jak radził jego szef', () => {
    // Trzy gry: poprawka z tego samego tygodnia czasem zmienia zdanie klubu, więc jedna gra to za mała próba
    let zgodne = 0, wszystkie = 0;
    for (const s of ['rada', 'a', 'b'].map((z) => gra('pis', z)))
    graj(s, 35, () => {
      const rady = odprawa(w, s).punkty.filter((p) => !p.nasz && p.moje === null);
      const kopia = structuredClone(s);
      for (const x of [...kopia.sprawy]) rozstrzygnijSprawe(w, kopia, x.klucz, x.domyslna);
      przebiegTury(w, kopia);
      for (const p of rady) { const g = kopia.parlament.druki.find((d) => d.nazwa === p.tytul)?.glosowania.slice(s.parlament.druki.find((d) => d.nazwa === p.tytul)!.glosowania.length).at(-1); const k = g?.kluby['pis']; if (!k) continue; wszystkie++; if (k.stanowisko === p.rada) zgodne++; }
    });
    expect(wszystkie).toBeGreaterThan(4);
    expect(zgodne / wszystkie).toBeGreaterThan(0.9);
  }, 90_000);
});

describe('poprawki', () => {
  test('klub zgłasza poprawkę, targuje się o nią, a komisja ją głosuje', () => {
    const s = gra('ko', 'poprawki');
    const nr = wlasny(s, 'pis');
    const wzor = widokPoprawek(w, s, nr)!.mozliwe.find((x) => !x.przeszkoda)!;
    expect(zglosPoprawke(w, s, 'ko', nr, wzor.id).ok).toBe(true);
    expect(zglosPoprawke(w, s, 'ko', nr, wzor.id).ok).toBe(false);
    const x = widokPoprawek(w, s, nr)!.zgloszone.find((q) => q.nasza)!;
    const klub = x.kluby.find((k) => k.rozmowa)!;
    const przed = s.partie.find((p) => p.id === 'ko')!.dni;
    expect(targujPoprawke(w, s, nr, x.nr, klub.partia, 'rozmowa').ok).toBeTypeOf('boolean');
    expect(s.partie.find((p) => p.id === 'ko')!.dni).toBe(przed - 1);
    graj(s, 40);
    const d = s.parlament.druki.find((q) => q.id === nr);
    if (d && d.etap !== 'komisja') expect(d.wnioski.every((q) => q.stan !== 'zgloszona')).toBe(true);
  });
  test('poprawka po wyjściu projektu z komisji jest niemożliwa', () => {
    const s = gra('ko', 'po-komisji');
    const nr = wlasny(s, 'ko');
    const d = s.parlament.druki.find((x) => x.id === nr)!;
    expect(komisjaDruku(w, d)).toBeTruthy();
    d.etap = 'czytanie';
    expect(zglosPoprawke(w, s, 'ko', nr, w.t.poprawki[0]!.id).ok).toBe(false);
  });
});

describe('dyplomacja', () => {
  test('na starcie obsadzonych jest tyle placówek, ile w rzeczywistości: 41 z 95', () => {
    const udzialy = Array.from({ length: 12 }, (_, i) => `placowki-${i}`).map((z) => { const v = widokDyplomacji(w, gra('ko', z)); return v.obsadzone / v.placowki.length; });
    expect(udzialy.reduce((a, b) => a + b, 0) / 12).toBeCloseTo(41 / 95, 1);
  });
  test('ambasadora zgłasza resort, a bez podpisu prezydenta nikt nie wyjeżdża', () => {
    let zgoda = 0, odmowa = 0;
    for (let i = 0; i < 16; i++) {
      const s = gra('ko', `amb-${i}`);
      const puste = widokDyplomacji(w, s).placowki.find((p) => !p.ambasador && !p.wniosek)!.id;
      const o = mianujAmbasadora(w, s, puste, 0, dodaj(s));
      expect(o.ok).toBe(true);
      expect(s.dyplomacja.ambasadorowie[puste]).toBeNull();
      const nr = s.dyplomacja.akty.at(-1)!.nr;
      graj(s, 9);
      const a = s.dyplomacja.akty.find((x) => x.nr === nr)!;
      expect(a.stan).not.toBe('czeka');
      if (a.stan === 'zgoda') { zgoda++; expect(s.dyplomacja.ambasadorowie[puste]).not.toBeNull(); } else odmowa++;
    }
    expect(zgoda).toBeGreaterThan(0);
    expect(odmowa).toBeGreaterThan(0);
    // Opozycja nie mianuje nikogo
    const s = gra('pis');
    expect(mianujAmbasadora(w, s, w.t.dyplomacja.placowki[0]!.id, 0, dodaj(s)).ok).toBe(false);
  }, 30_000);
  test('akt prezydenta trafia do premiera, a akt rządu do prezydenta', () => {
    // Prezydent z PiS, premier z KO: gracz w roli premiera dostaje prośbę o kontrasygnatę
    const s = gra('pis', 'kontra');
    s.partie.find((p) => p.id === 'pis')!.dni = 5;
    const akt = mozliweAkty(w, s).find((x) => x.od === 'glowa' && !x.przeszkoda)!;
    expect(wyslijAkt(w, s, akt.id, dodaj(s)).ok).toBe(true);
    expect(mozliweAkty(w, s).some((x) => x.od === 'rzad')).toBe(false);
    s.gracz = 'ko';
    s.dyplomacja.akty = [];
    const rzad = mozliweAkty(w, s).find((x) => x.od === 'rzad' && !x.przeszkoda)!;
    expect(wyslijAkt(w, s, rzad.id, dodaj(s)).ok).toBe(true);
    const a = s.dyplomacja.akty.at(-1)!;
    const wrogi = szansaPodpisu(s, a);
    // Gdy obie strony są z jednego obozu, podpis to formalność
    s.glowa.partia = 'ko';
    expect(szansaPodpisu(s, a)).toBeGreaterThan(0.9);
    expect(wrogi).toBeLessThan(0.8);
  });
  test('premier dostaje do decyzji kontrasygnatę aktu prezydenta i każda odpowiedź działa', () => {
    for (const opcja of ['zgoda', 'warunek', 'odmowa']) {
      const s = gra('ko', 'premier');
      let x: Sprawa | undefined;
      graj(s, 80, () => { x ??= structuredClone(s.sprawy.find((q) => q.typ === 'kontrasygnata')); if (x && s.sprawy.some((q) => q.klucz === x!.klucz)) { expect(rozstrzygnijSprawe(w, s, x.klucz, opcja).ok).toBe(true); } });
      expect(x, opcja).toBeDefined();
      expect(x!.opcje.map((o) => o.id)).toEqual(expect.arrayContaining(['zgoda', 'odmowa']));
    }
  }, 30_000);
  test('wizyta w obie strony zmienia stosunki i zostawia ślad', () => {
    const s = gra('ko', 'wizyty');
    const kto = ktoMozeJechac(w, s)[0]!;
    expect(zaplanujWizyte(w, s, w.t.dyplomacja.placowki[0]!.id, kto.id, w.t.dyplomacja.tematy[0]!.id).ok).toBe(true);
    graj(s, 60);
    const odbyte = s.dyplomacja.wizyty.filter((v) => v.stan === 'odbyta');
    expect(odbyte.some((v) => v.kierunek === 'tam')).toBe(true);
    expect(odbyte.some((v) => v.kierunek === 'tu')).toBe(true);
    for (const v of odbyte) expect(v.wynik!.length).toBeGreaterThan(5);
  });
});

describe('kandydaci do Trybunału', () => {
  test('opozycja z pięćdziesięcioma posłami zgłasza kandydata, mały klub nie', () => {
    const s = gra('pis', 'tk');
    while (!s.trybunal.wybor) przebiegTury(w, s);
    s.trybunal.wybor.kandydaci = s.trybunal.wybor.kandydaci.filter((k) => k.kto !== 'pis');
    expect(przeszkodaKandydata(w, s, 'razem')).toMatch(/podpisać/);
    expect(zglosSedziego(w, s, 'pis', w.t.sady.trybunal.profile[1]!.id).ok).toBe(true);
    expect(zglosSedziego(w, s, 'pis', w.t.sady.trybunal.profile[1]!.id).ok).toBe(false);
    const przed = s.parlament.glosowania.length;
    graj(s, 8);
    expect(s.trybunal.wybor).toBeNull();
    expect(s.parlament.glosowania.length).toBeGreaterThan(przed);
    expect(orzekajacy(s).length).toBeLessThanOrEqual(15);
  });
});

describe('referenda', () => {
  const wzor = (stan: Partial<Referendum>): Referendum => ({ pytanie: 'azyl', kto: 'ko', droga: 'izba', etap: 'kampania', od: 0, termin: 10, data: '2027-06-06', stanowiska: {}, sila: {}, poziom: 0, podpisy: 0, sondaze: [], ...stan } as Referendum);
  const wszyscy = (s: StanGry, z: 'tak' | 'nie' | 'bojkot' | 'milczy'): Record<string, 'tak' | 'nie' | 'bojkot' | 'milczy'> => Object.fromEntries(s.partie.map((p) => [p.id, z]));
  test('frekwencja mieści się w tym, co widziano od 1996 roku (od 7,8% do 58,9%)', () => {
    const s = gra('ko');
    // Nikt nie agituje, jak w 2015 roku
    expect(frekwencjaReferendum(w, s, wzor({ stanowiska: wszyscy(s, 'milczy') }))).toBeLessThan(30);
    // Wszyscy agitują pełną parą, jak w 2003 roku
    const pelna = frekwencjaReferendum(w, s, wzor({ stanowiska: wszyscy(s, 'tak'), sila: Object.fromEntries(s.partie.map((p) => [p.id, 6])) }));
    expect(pelna).toBeGreaterThan(45);
    expect(pelna).toBeLessThan(72);
    // Bojkot przy urnach w dniu wyborów, jak w 2023 roku
    const bojkot = frekwencjaReferendum(w, s, wzor({ razem: 'wybory', stanowiska: { ...wszyscy(s, 'bojkot'), pis: 'tak', konfederacja: 'tak', kkp: 'tak' } }));
    expect(bojkot).toBeGreaterThan(30);
    expect(bojkot).toBeLessThan(52);
  });
  test('apel partii przesuwa odpowiedzi', () => {
    const s = gra('ko');
    for (const q of w.t.referenda) expect(procentTak(w, s, q.id, wszyscy(s, 'tak'), {})).toBeGreaterThan(procentTak(w, s, q.id, wszyscy(s, 'nie'), {}));
  });
  test('obywatele nie pytają o finanse, a referendum przechodzi od podpisów do wyniku', () => {
    const s = gra('ko', 'ref');
    const v = widokReferendow(w, s);
    expect(v.pytania.some((q) => q.drogi.find((d) => d.id === 'obywatele')!.przeszkoda)).toBe(true);
    const q = v.pytania.find((x) => !przeszkodaReferendum(w, s, 'ko', x.id, 'izba'))!;
    expect(wniesReferendum(w, s, 'ko', q.id, 'izba').ok).toBe(true);
    expect(wniesReferendum(w, s, 'ko', q.id, 'izba').ok).toBe(false);
    graj(s, 45);
    expect(s.referenda.trwa?.pytanie).not.toBe(q.id);
    for (const a of s.referenda.archiwum) { expect(a.wiazace).toBe(a.frekwencja > 50); expect(a.tak).toBeGreaterThan(0); expect(a.tak).toBeLessThan(100); }
  });
});

