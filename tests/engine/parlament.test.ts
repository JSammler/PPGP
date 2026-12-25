import { describe, expect, test } from 'vitest';
import {
  checKoalicji, katalogProjektow, KONCOWE, mandaty, nieufnoscMinistra, nowaGra, obowiazuje, ocenaPakietu, partia, partiaResortu, podajSieDoDymisji, prognozaRzadu, przebiegTury, przekonaj, przemow, przeszkodaNieufnosci, przeszkodaProjektu,
  rozpocznijTworzenie, rozstrzygnijSprawe, samorozwiazanie, Swiat, szefRzadu, widok, widokLudzi, widokOsoby, widokParlamentu, widokRzadu, widokUstroju, wniesProjekt, wotumNieufnosci, wotumZaufania, wszyscy, wyjdzZKoalicji, zaprosDoRzadu, zapleczeRzadu, znajdz,
  type Druk, type StanGry,
} from '../../engine/src/index.ts';
import { graj, wczytajTresc } from '../../engine/node/gra.ts';

const w = new Swiat(wczytajTresc());
const gra = (id: string, ziarno = 'parlament'): StanGry => nowaGra(w, ziarno, { rodzaj: 'istniejaca', partia: id });
/** Ustawia skład pierwszej izby: posłowie zmieniają barwy, dopóki kluby nie mają podanej liczby miejsc. Reszta zostaje niezrzeszona. */
function sklad(s: StanGry, chce: Record<string, number>, izba: 0 | 1 = 0): void {
  for (const p of s.partie) if (p.lider.izba === izba && !chce[p.id]) p.lider.izba = null;
  const brak = Object.fromEntries(Object.entries(chce).map(([p, n]) => [p, n - (partia(s, p).lider.izba === izba ? 1 : 0)]));
  const wolni = Object.keys(brak);
  // Miejsca po szefach innych partii zajmują ludzie z zaplecza
  const zapas = s.osoby.filter((o) => o.izba === null);
  while (s.osoby.filter((o) => o.izba === izba).length < Object.values(brak).reduce((a, b) => a + b, 0)) zapas.pop()!.izba = izba;
  for (const o of s.osoby) if (o.izba === izba) { const p = wolni.find((x) => brak[x]! > 0); if (p) { o.partia = p; brak[p]!--; } else o.partia = w.t.kraj.zbiorcza; }
  expect(mandaty(s, izba)).toMatchObject(chce);
}
const sprzyja = (s: StanGry, a: string, b: string, ile: number): void => { partia(s, a).relacje[b] = ile; partia(s, b).relacje[a] = ile; };
/** Prowadzi czas, aż druk dojdzie do końca drogi. Zgodę klubów daje umowa, tak jak po udanych rozmowach. */
function doKonca(s: StanGry, d: Druk, tygodni = 80): string[] {
  const droga: string[] = [d.etap];
  for (let i = 0; i < tygodni && !KONCOWE.has(d.etap); i++) {
    for (const p of s.partie) if (p.id !== w.t.kraj.zbiorcza) d.umowy[p.id] = 'za';
    przebiegTury(w, s);
    if (droga.at(-1) !== d.etap) droga.push(d.etap);
  }
  return droga;
}

describe('treść etapu 5', () => {
  test('ustaw, linii, komisji i zmian ustroju jest tyle, ile obiecuje plan', () => {
    expect(w.t.programy.filter((p) => p.tryb === 'ustawa').length).toBeGreaterThanOrEqual(120);
    expect(w.t.linie.length).toBeGreaterThanOrEqual(30);
    expect(w.t.komisje.filter((k) => k.izba === 0).length).toBeGreaterThanOrEqual(25);
    expect(w.t.komisje.filter((k) => k.izba === 1).length).toBeGreaterThanOrEqual(10);
    expect(w.t.ustroj.length).toBeGreaterThanOrEqual(40);
    expect(w.t.wydarzenia.length).toBeGreaterThanOrEqual(80);
    for (const p of w.t.problemy) expect(w.t.programy.filter((x) => x.problem === p.id).length, p.id).toBeGreaterThanOrEqual(5);
  });
  test('gra zaczyna się z pełnym parlamentem, marszałkami, rządem i życiorysem każdej osoby', () => {
    const s = gra('lewica');
    expect(s.parlament.marszalkowie.every(Boolean)).toBe(true);
    for (const i of [0, 1] as const) { expect(Object.values(mandaty(s, i)).reduce((a, b) => a + b, 0)).toBe(s.parlament.pelnySklad[i]); expect(s.parlament.wicemarszalkowie[i].length).toBeGreaterThan(1); }
    for (const r of w.t.resorty) expect(partiaResortu(s, r.id), r.id).not.toBe('');
    for (const x of wszyscy(s)) { const o = widokOsoby(w, s, x.o.id)!; expect(o.etapy.length, o.nazwa).toBeGreaterThan(1); expect(o.mocne.length + o.slabe.length).toBeGreaterThan(0); }
    expect(new Set(wszyscy(s).map((x) => x.o.id)).size).toBe(wszyscy(s).length);
  });
});

describe('droga do rządu', () => {
  test('krok 1: gracz zbiera koalicję i dostaje wotum zaufania', () => {
    const s = gra('ko');
    sklad(s, { ko: 200, psl: 50, pis: 150, konfederacja: 60 });
    sprzyja(s, 'ko', 'psl', 70);
    rozpocznijTworzenie(w, s, 'Próba.');
    expect(s.rzad.proces).toMatchObject({ krok: 1, kandydat: 'ko' });
    const v = widokRzadu(w, s).proces!;
    const x = v.partnerzy.find((p) => p.partia === 'psl')!;
    expect(zaprosDoRzadu(w, s, 'psl', x.prosi).ok).toBe(true);
    expect(wotumZaufania(w, s).ok).toBe(true);
    expect(Object.keys(s.rzad.udzial).sort()).toEqual(['ko', 'psl']);
    expect(szefRzadu(s)).toBe('ko');
    for (const t of x.prosi.teki) expect(partiaResortu(s, t), t).toBe('psl');
    expect(s.rzad.postulaty.filter((p) => p.partia === 'psl').map((p) => p.program)).toEqual(x.prosi.postulaty);
    expect(s.rzad.ustepuje).toBe(false);
  });
  test('partner bez ministerstw i bez wspólnych poglądów odmawia, a po trzech odmowach zrywa rozmowy', () => {
    const s = gra('ko');
    sklad(s, { ko: 200, konfederacja: 120, pis: 140 });
    sprzyja(s, 'ko', 'konfederacja', -60);
    rozpocznijTworzenie(w, s, 'Próba.');
    Object.assign(s.rzad.proces!, { kandydat: 'ko', oferty: {}, odpowiedzi: {} });
    for (let i = 0; i < 3; i++) expect(zaprosDoRzadu(w, s, 'konfederacja', { teki: [], postulaty: [] }).ok).toBe(false);
    expect(zaprosDoRzadu(w, s, 'konfederacja', { teki: w.t.resorty.map((r) => r.id), postulaty: [] })).toMatchObject({ ok: false, powod: expect.stringContaining('Zerwali') });
  });
  test('krok 2: po porażce kandydata głowy państwa rząd wybiera sama izba', () => {
    const s = gra('ko');
    sklad(s, { pis: 200, ko: 215, psl: 45 });
    sprzyja(s, 'ko', 'psl', 80); sprzyja(s, 'pis', 'psl', -80);
    rozpocznijTworzenie(w, s, 'Próba.');
    Object.assign(s.rzad.proces!, { kandydat: 'pis', oferty: {}, odpowiedzi: {} });
    expect(wotumZaufania(w, s).ok).toBe(false);
    expect(s.rzad.proces).toMatchObject({ krok: 2, kandydat: 'ko' });
    expect(zaprosDoRzadu(w, s, 'psl', widokRzadu(w, s).proces!.partnerzy.find((p) => p.partia === 'psl')!.prosi).ok).toBe(true);
    expect(wotumZaufania(w, s).ok).toBe(true);
    expect(szefRzadu(s)).toBe('ko');
  });
  test('krok 3: wystarcza zwykła większość, więc może powstać rząd mniejszościowy', () => {
    const s = gra('ko');
    sklad(s, { ko: 215, pis: 205, psl: 40 });
    rozpocznijTworzenie(w, s, 'Próba.');
    Object.assign(s.rzad.proces!, { krok: 3, kandydat: 'pis', oferty: {}, odpowiedzi: {} });
    const zwykla = prognozaRzadu(w, s, ['pis'], w.ustroj(s, 'glosowania.zaufanieOstatnie'));
    const bezwzgledna = prognozaRzadu(w, s, ['pis'], w.ustroj(s, 'glosowania.zaufanie'));
    expect(zwykla.potrzeba).toBeLessThanOrEqual(bezwzgledna.potrzeba);
    s.parlament.stanowiska['rzad'] = 'wstrzymuje';
    expect(wotumZaufania(w, s).ok).toBe(true);
    expect(szefRzadu(s)).toBe('pis');
    expect(zapleczeRzadu(s)).toBeLessThan(231);
  });
  test('trzy porażki oznaczają nowe wybory, a potem nową kadencję', () => {
    const s = gra('ko', 'trzy');
    sklad(s, { ko: 150, pis: 155, konfederacja: 155 });
    for (const [a, b] of [['ko', 'pis'], ['ko', 'konfederacja'], ['pis', 'konfederacja']] as const) sprzyja(s, a, b, -100);
    rozpocznijTworzenie(w, s, 'Próba.');
    for (const krok of [1, 2, 3] as const) { Object.assign(s.rzad.proces!, { krok, kandydat: 'konfederacja', oferty: {}, odpowiedzi: {} }); s.parlament.stanowiska['rzad'] = 'przeciw'; expect(wotumZaufania(w, s).ok).toBe(false); }
    expect(s.rzad.proces).toBeNull();
    expect(s.wybory.przedterminowe).toBe(true);
    const numer = s.parlament.kadencja;
    for (let i = 0; i < 90 && s.parlament.kadencja === numer; i++) przebiegTury(w, s);
    expect(s.parlament.kadencja).toBe(numer + 1);
    expect(s.data < '2027-09-01').toBe(true);
  });
  test('konstruktywne wotum nieufności od razu wskazuje następcę', () => {
    const s = gra('pis');
    sklad(s, { pis: 200, konfederacja: 60, ko: 150, psl: 50 });
    sprzyja(s, 'pis', 'konfederacja', 90);
    expect(przeszkodaNieufnosci(w, s, 'pis')).toBeNull();
    expect(wotumNieufnosci(w, s, 'pis', 'pis').ok).toBe(true);
    expect(szefRzadu(s)).toBe('pis');
    expect(s.rzad.proces).toBeNull();
  });
  test('nieudany wniosek nie zmienia rządu i nie można go od razu powtórzyć', () => {
    const s = gra('pis');
    sklad(s, { pis: 100, ko: 300, konfederacja: 60 });
    expect(wotumNieufnosci(w, s, 'pis', 'pis').ok).toBe(false);
    expect(szefRzadu(s)).toBe('ko');
    sklad(s, { pis: 60, ko: 400 });
    expect(przeszkodaNieufnosci(w, s, 'pis')).toMatch(/miesiącach/);
  });
  test('dymisja, wyjście z koalicji i odwołanie ministra', () => {
    const s = gra('lewica');
    const przed = zapleczeRzadu(s);
    expect(wyjdzZKoalicji(w, s, 'lewica').ok).toBe(true);
    expect(zapleczeRzadu(s)).toBeLessThan(przed);
    expect(w.t.resorty.some((r) => partiaResortu(s, r.id) === 'lewica')).toBe(false);
    expect(podajSieDoDymisji(w, s, 'lewica').ok).toBe(false);
    const k = gra('ko');
    expect(podajSieDoDymisji(w, k, 'ko').ok).toBe(true);
    expect(k.rzad.ustepuje).toBe(true);
    const o = gra('pis');
    sklad(o, { pis: 300, ko: 160 });
    const resort = w.t.resorty.find((r) => partiaResortu(o, r.id) === 'ko')!.id;
    const kto = o.rzad.ministrowie[resort];
    expect(nieufnoscMinistra(w, o, 'pis', resort).ok).toBe(true);
    expect(o.rzad.ministrowie[resort]).not.toBe(kto);
  });
  test('Sejm skraca kadencję tylko większością dwóch trzecich', () => {
    const s = gra('pis');
    sklad(s, { pis: 250, ko: 210 });
    expect(samorozwiazanie(w, s, 'pis').ok).toBe(false);
    const t = gra('pis');
    sklad(t, { pis: 340, ko: 120 });
    expect(samorozwiazanie(w, t, 'pis').ok).toBe(true);
  });
});

describe('ustawy', () => {
  test('projekt przechodzi obie izby i podpis, a uchylenie go usuwa', () => {
    const s = gra('ko', 'ustawa');
    const p = katalogProjektow(w, s, 'program').find((x) => x.przeszkody.poselski === null && x.za > x.potrzeba)!;
    expect(wniesProjekt(w, s, 'ko', { rodzaj: 'program', tresc: [p.id], tryb: 'poselski' }).ok).toBe(true);
    const d = s.parlament.druki.at(-1)!;
    s.glowa.partia = 'ko';
    const droga = doKonca(s, d);
    expect(droga).toEqual(expect.arrayContaining(['komisja', 'druga', 'obowiazuje']));
    expect(s.rzad.programy.some((x) => x.id === p.id)).toBe(true);
    expect(d.glosowania.length).toBeGreaterThanOrEqual(2);
    for (const g of d.glosowania) expect(g.przyjete).toBe(g.za >= g.potrzeba);
    expect(wniesProjekt(w, s, 'ko', { rodzaj: 'uchylenie', tresc: [p.id], tryb: 'poselski' }).ok).toBe(true);
    doKonca(s, s.parlament.druki.at(-1)!);
    expect(s.rzad.programy.some((x) => x.id === p.id)).toBe(false);
  });
  test('kluby głosują różnie i każdy podaje powód', () => {
    const s = gra('lewica');
    const glosy = new Set<string>();
    for (const p of w.t.programy.filter((x) => x.tryb === 'ustawa').slice(0, 40)) {
      const o = ocenaPakietu(w, s, { rodzaj: 'program', tresc: [p.id], tryb: 'poselski' });
      for (const k of o.kluby) { glosy.add(k.glos); expect(k.powody.length, `${p.id}/${k.partia}`).toBeGreaterThan(0); }
      expect(new Set(o.kluby.map((k) => k.glos)).size).toBeGreaterThan(0);
    }
    expect([...glosy].sort()).toEqual(['przeciw', 'wstrzymuje', 'za']);
  });
  test('mała partia bez podpisów nie złoży projektu poselskiego sama, a umowa z klubem trwa do głosowania', () => {
    const s = gra('lewica');
    const wejdzie = s.parlament.druki.length;
    const p = w.t.programy.find((x) => x.tryb === 'ustawa' && przeszkodaProjektu(w, s, 'lewica', { rodzaj: 'program', tresc: [x.id], tryb: 'poselski' }) === null)!;
    wniesProjekt(w, s, 'lewica', { rodzaj: 'program', tresc: [p.id], tryb: 'poselski' });
    expect(s.parlament.druki.length).toBe(wejdzie + 1);
    const d = s.parlament.druki.at(-1)!;
    sprzyja(s, 'ko', 'lewica', 100);
    const klub = 'ko';
    const r = przekonaj(w, s, 'lewica', d.id, klub, 'przysluga');
    expect(d.rozmowy).toContain(klub);
    expect(d.umowy[klub] !== undefined).toBe(r.ok);
    expect(przekonaj(w, s, 'lewica', d.id, klub, 'rozmowa').ok).toBe(false);
    sklad(s, { ko: 300, pis: 157 });
    expect(przeszkodaProjektu(w, s, 'lewica', { rodzaj: 'program', tresc: [w.t.programy.find((x) => x.tryb === 'ustawa' && x.id !== p.id)!.id], tryb: 'poselski' })).not.toBeNull();
  });
});

describe('ustrój i Konstytucja', () => {
  const doUchwalenia = (tresc: string[], nowa = false, rodzaj: Druk['rodzaj'] = 'konstytucja') => {
    const s = gra('ko', 'ustroj');
    sklad(s, { ko: 340, psl: 120 });
    s.glowa.partia = 'ko';
    const r = wniesProjekt(w, s, 'ko', { rodzaj, tresc, tryb: 'poselski', ...(nowa ? { nowa } : {}) });
    expect(r, JSON.stringify(r)).toMatchObject({ ok: true });
    const d = s.parlament.druki.at(-1)!;
    return { s, d, droga: doKonca(s, d) };
  };
  test('zwykła zmiana ordynacji: niższy próg działa po ciszy ustawodawczej', () => {
    const { s, droga } = doUchwalenia(['prog_3'], false, 'ustroj');
    expect(droga.at(-1)).toBe('obowiazuje');
    // Ostatnie pół roku przed wyborami to cisza ustawodawcza, więc zmiana czeka na następną kadencję
    expect(w.ordynacjaList(s).prog.komitet).toBe(5);
    graj(w, s, { kadencje: 1 });
    expect(s.wybory.wynik!.data < '2028').toBe(true);
    expect(w.ordynacjaList({ ...s, data: '2028-06-01' }).prog.komitet).toBe(3);
  }, 30_000);
  test('zmiana Konstytucji przechodzi całą drogę i nie ma przy niej weta', () => {
    const z = w.t.ustroj.find((x) => x.droga === 'konstytucja' && !['I', 'II', 'XII'].includes(x.rozdzial) && x.zmiany.some((q) => q.regula === 'sejm.metoda'))!;
    const s0 = gra('ko', 'ustroj');
    const przed = w.ordynacjaList(s0).metoda;
    const { s, d, droga } = doUchwalenia([z.id]);
    expect(droga).toEqual(expect.arrayContaining(['komisja', 'druga', 'obowiazuje']));
    expect(droga).not.toContain('weto');
    const g = d.glosowania.find((x) => x.izba === 0)!;
    expect(g.za).toBeGreaterThanOrEqual((2 / 3) * (g.za + g.przeciw + g.wstrzymalo));
    expect(obowiazuje(w, s, z)).toBe(true);
    expect(w.ordynacjaList(s).metoda).not.toBe(przed);
    expect(widokUstroju(w, s).zmiany.find((x) => x.id === z.id)!.obowiazuje).toBe(true);
  });
  test('bez dwóch trzecich zmiana Konstytucji przepada', () => {
    const s = gra('ko', 'ustroj');
    sklad(s, { ko: 250, pis: 210 });
    const z = w.t.ustroj.find((x) => x.droga === 'konstytucja')!;
    wniesProjekt(w, s, 'ko', { rodzaj: 'konstytucja', tresc: [z.id], tryb: 'poselski' });
    const d = s.parlament.druki.at(-1)!;
    for (let i = 0; i < 80 && !KONCOWE.has(d.etap); i++) { d.umowy = { ko: 'za', pis: 'przeciw' }; przebiegTury(w, s); }
    expect(d.etap).toBe('odrzucony');
    expect(obowiazuje(w, s, z)).toBe(false);
  });
  test.each(w.t.ustroj.filter((z) => z.zmiany.some((x) => x.zbior === 'wybory')).map((z) => z.id))('wybory po zmianie %s kończą się pełnym podziałem mandatów', (id) => {
    const s = gra('ko', 'zmiana');
    for (const x of znajdz(w.t.ustroj, id, 'zmiana').zmiany) s.zmianyRegul.push({ zbior: x.zbior, regula: x.regula, od: s.data, wartosc: x.wartosc, podstawa: 'próba' });
    graj(w, s, { bierny: true });
    const r = s.wybory.wynik!;
    expect(r.komitety.reduce((a, k) => a + k.mandaty, 0)).toBe([...w.okregi(s).values()].reduce((a, b) => a + b, 0));
    expect(r.komitety.filter((k) => k.mandaty).length).toBeGreaterThan(1);
    const druga = w.ordynacjaDrugiej(s).sklad;
    expect(r.jednomandatowe.length).toBe(druga.typ === 'stala' ? druga.liczba : 100);
  }, 20_000);
  test('nowa Konstytucja: od projektu przez głosowania i możliwe referendum do ogłoszenia, a wybory liczy się po nowemu', () => {
    const grupy = new Set<string>();
    const s0 = gra('ko', 'ustroj');
    const tresc = w.t.ustroj.filter((x) => x.zmiany.length && !obowiazuje(w, s0, x) && (!x.grupa || (!grupy.has(x.grupa) && grupy.add(x.grupa)))).slice(0, 9).map((x) => x.id);
    expect(przeszkodaProjektu(w, s0, 'ko', { rodzaj: 'konstytucja', tresc: tresc.slice(0, 3), tryb: 'poselski', nowa: true })).not.toBeNull();
    const { s, d, droga } = doUchwalenia(tresc, true);
    expect(droga.at(-1), droga.join()).toBe('obowiazuje');
    for (const id of tresc) expect(obowiazuje(w, s, znajdz(w.t.ustroj, id, 'zmiana')), id).toBe(true);
    expect(s.kronika.some((x) => x.tekst === 'Ogłoszono nową Konstytucję.')).toBe(true);
    expect(d.nowa).toBe(true);
    // Następne wybory rozgrywają się według nowych zasad
    graj(w, s);
    const razem = [...w.okregi(s).values()].reduce((a, b) => a + b, 0);
    expect(s.wybory.wynik!.komitety.reduce((a, k) => a + k.mandaty, 0)).toBe(razem);
  }, 20_000);
  test('referendum na wniosek decyduje o losie zmiany w chronionym rozdziale', () => {
    const wyniki = new Set<string>();
    for (let i = 0; i < 14 && !wyniki.has('referendum'); i++) {
      const s = gra('ko', `referendum${i}`);
      sklad(s, { ko: 320, pis: 140 }); s.glowa.partia = 'pis';
      const z = w.t.ustroj.find((x) => ['I', 'II', 'XII'].includes(x.rozdzial))!;
      wniesProjekt(w, s, 'ko', { rodzaj: 'konstytucja', tresc: [z.id], tryb: 'poselski' });
      const d = s.parlament.druki.at(-1)!;
      const droga: string[] = [];
      for (let t = 0; t < 80 && !KONCOWE.has(d.etap); t++) { d.umowy = { ko: 'za', pis: 'przeciw' }; przebiegTury(w, s); droga.push(d.etap); }
      if (droga.includes('referendum')) { wyniki.add('referendum'); expect(d.referendum).toBeDefined(); expect(d.etap).toBe(d.referendum!.tak > 50 ? 'obowiazuje' : 'odrzucony'); }
    }
    expect([...wyniki]).toEqual(['referendum']);
  }, 30_000);
});

describe('kolejne kadencje', () => {
  test('gra w opozycji trwa dwie kadencje: są ustawy, głosowania, rząd i nowe wybory', () => {
    const s = gra('konfederacja', 'opozycja');
    let wOpozycji = 0;
    graj(w, s, { kadencje: 2, naTydzien: (x) => {
      if (!x.rzad.udzial['konfederacja']) wOpozycji++;
      const [a, b] = [mandaty(x, 0), mandaty(x, 1)];
      expect(Object.values(a).reduce((p, q) => p + q, 0)).toBeLessThanOrEqual(x.parlament.pelnySklad[0]);
      expect(Object.values(b).reduce((p, q) => p + q, 0)).toBeLessThanOrEqual(x.parlament.pelnySklad[1]);
    } });
    expect(wOpozycji).toBeGreaterThan(30);
    expect(s.archiwum.length + (s.wybory.wynik ? 1 : 0)).toBeGreaterThanOrEqual(2);
    expect(s.parlament.druki.some((d) => d.etap === 'obowiazuje')).toBe(true);
    expect(s.parlament.druki.some((d) => d.etap === 'odrzucony' || d.etap === 'wygasl')).toBe(true);
    // Zapis nie rośnie bez końca
    expect(JSON.stringify(s).length).toBeLessThan(6_000_000);
    const t = JSON.parse(JSON.stringify(s)) as StanGry;
    przebiegTury(w, s); przebiegTury(w, t);
    expect(t).toEqual(JSON.parse(JSON.stringify(s)));
  }, 60_000);
  test('przemówienie w noc wyborczą można wygłosić raz i ma skutki', () => {
    const s = gra('psl', 'mowa');
    expect(przemow(w, s, 'pokora').ok).toBe(false);
    graj(w, s, { bierny: true });
    const przed = JSON.stringify(s.nastroje) + JSON.stringify(s.partie.map((p) => p.relacje));
    expect(przemow(w, s, 'reka').ok).toBe(true);
    expect(JSON.stringify(s.nastroje) + JSON.stringify(s.partie.map((p) => p.relacje))).not.toBe(przed);
    expect(przemow(w, s, 'reka').ok).toBe(false);
  }, 20_000);
  test('każda sprawa ma domyślny skutek, gdy gracz nie odpowie', () => {
    const s = gra('lewica', 'sprawy');
    let ile = 0;
    for (let i = 0; i < 60; i++) { przebiegTury(w, s); for (const x of [...s.sprawy]) { const t = JSON.parse(JSON.stringify(s)) as StanGry; expect(rozstrzygnijSprawe(w, t, x.klucz, x.domyslna).ok, `${x.typ}/${x.domyslna}`).toBe(true); rozstrzygnijSprawe(w, s, x.klucz, x.opcje[(i + ile++) % x.opcje.length]!.id); } }
    expect(ile).toBeGreaterThan(3);
  }, 20_000);
});

test('widoki parlamentu, rządu i ludzi nie zdradzają prawdziwego poparcia', () => {
  const s = gra('lewica');
  for (let i = 0; i < 12; i++) przebiegTury(w, s);
  const x = JSON.stringify([widok(w, s), widokParlamentu(w, s), widokRzadu(w, s), widokUstroju(w, s), widokLudzi(w, s)]);
  expect(x).not.toMatch(/"ukryte":\{|"nastroje":|"branza"/);
  expect(checKoalicji(w, s, 'psl', ['ko', 'psl']).powody.length).toBeGreaterThan(0);
});
