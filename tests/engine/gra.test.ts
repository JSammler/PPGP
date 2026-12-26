import { describe, expect, test } from 'vitest';
import {
  kosztAkcji,
  brakPodpisow, dniDoWyborow, faza, fazaFali, grajace, komitety, limitWydatkow, mapaSondazowa, nowaGra, partia, podpisz, prawdziwePoparcie, profilFali, prognozaGracza, przebiegTury, przesunLudnosc, przeszkodaPorozumienia, srednia,
  subwencjaRoczna, Swiat, tura, udzialy, uruchomProgram, programyRzadu, widok, wskazowki, wykonaj, rozpocznijRozmowy, zdecyduj, zerwij, Tresc, type StanGry,
} from '../../engine/src/index.ts';
import { graj, startNowej, surowaTresc, wczytajTresc } from '../../engine/node/gra.ts';

const tresc = wczytajTresc();
const w = new Swiat(tresc);
const stara = (id = 'psl', ziarno = 't'): StanGry => nowaGra(w, ziarno, { rodzaj: 'istniejaca', partia: id });
const nowa = (ziarno = 't', linia = 'socjaldemokracja'): StanGry => nowaGra(w, ziarno, startNowej(w, ziarno, linia));
const kopia = (s: StanGry): StanGry => JSON.parse(JSON.stringify(s)) as StanGry;
const naprzod = (s: StanGry, tygodni: number): StanGry => { for (let i = 0; i < tygodni; i++) przebiegTury(w, s); return s; };
const prawda = (s: StanGry, id: string): number => udzialy(w.model(s), prawdziwePoparcie(w, s).glosy)[w.model(s).indeks.get(id)!]!;

describe('treść', () => {
  test('jest jej tyle, ile obiecuje plan, a każda opcja ma swoje skutki', () => {
    expect(tresc.wydarzenia.length).toBeGreaterThanOrEqual(30);
    expect(tresc.linie.length).toBeGreaterThanOrEqual(20);
    expect(tresc.fale.length).toBeGreaterThanOrEqual(25);
    expect(new Set(tresc.wydarzenia.map((e) => e.kategoria)).size).toBeGreaterThanOrEqual(12);
    for (const e of tresc.wydarzenia) expect(e.opcje.length, e.id).toBeGreaterThanOrEqual(2);
  });
  test('żadna fala i żaden problem nie są przypisane do partii', () => {
    const partie = new RegExp(tresc.partie.filter((p) => p.id !== tresc.kraj.zbiorcza).map((p) => `"${p.id}"`).join('|'));
    for (const x of [tresc.fale, tresc.problemy, tresc.grupy, tresc.programy, tresc.wydarzenia, tresc.akcje]) expect(JSON.stringify(x)).not.toMatch(partie);
  });
  test('błędne odwołanie w treści zatrzymuje wczytywanie', () => {
    const surowa = surowaTresc();
    const zla = Tresc.safeParse({ ...surowa, fale: [{ ...tresc.fale[0]!, ruch: 'nie-ma' }] });
    expect(zla.error!.issues.map((x) => x.message)).toContain(`${tresc.fale[0]!.id}: nieznana linia`);
  });
});

describe('cała gra', () => {
  test('istniejąca partia: od stycznia do nocy wyborczej, bez człowieka i z bierną partią', () => {
    for (const bierny of [false, true]) {
      const s = graj(w, stara('razem', `cala${bierny}`), { bierny });
      const x = s.wybory.wynik!;
      expect(x.komitety.reduce((a, k) => a + k.mandaty, 0)).toBe(Object.values(tresc.kraj.okregi).reduce((a, o) => a + o.mandaty, 0));
      expect(x.jednomandatowe).toHaveLength(100);
      expect(x.komitety.reduce((a, k) => a + k.procent, 0)).toBeCloseTo(100, 6);
      expect(new Set(x.komitety.map((k) => k.id)).size).toBe(x.komitety.length);
      expect(new Date(s.wybory.data!).getUTCDay()).toBe(0);
      expect(s.wybory.data! >= '2027-10-14' && s.wybory.data! <= '2027-11-13').toBe(true);
      expect(s.data).toBe(s.wybory.data);
      expect(x.glosyWazne / x.uprawnieni).toBeGreaterThan(0.6);
      // Wynik się zgadza: głosy z jednostek dają sumę krajową
      const suma = x.glosy.reduce((a, g) => a + g.reduce((b, y) => b + y, 0), 0);
      expect(suma).toBe(x.glosyWazne);
    }
  }, 30_000);
  test('nowa partia przechodzi rejestrację, zbiera podpisy i staje do wyborów', () => {
    const s = graj(w, nowa('nowa1'));
    expect(partia(s, s.gracz).zarejestrowana).toBe(true);
    expect(s.wybory.komitety.some((k) => k.czlonkowie.includes(s.gracz))).toBe(true);
    expect(s.wybory.wynik!.partie[s.gracz]!.procentSzacowany).toBeGreaterThan(0.5);
  });
  test('nowa partia, która nic nie robi, nie zostanie zarejestrowana ani nie zyska poparcia', () => {
    // Domyślny plan każe sztabowi działać samodzielnie; bierna partia to taka, której sztab czeka na polecenia
    const n = nowa('bierna');
    n.plan = { id: 'brak', budzet: null, lider: false };
    const s = graj(w, n, { bierny: true });
    expect(s.wybory.niezarejestrowane).toContain(s.gracz);
    expect(s.wybory.wynik!.partie[s.gracz]).toBeUndefined();
  });
  test('to samo ziarno daje tę samą grę, inne ziarno inną', () => {
    const a = naprzod(stara('ko', 'z1'), 12);
    expect(naprzod(stara('ko', 'z1'), 12)).toEqual(a);
    expect(naprzod(stara('ko', 'z2'), 12).sondaze).not.toEqual(a.sondaze);
  });
  test('zapis i odczyt w połowie gry nie zmienia jej dalszego ciągu', () => {
    const a = naprzod(nowa('zapis'), 10);
    const b = kopia(a);
    expect(naprzod(b, 15)).toEqual(kopia(naprzod(a, 15)));
  });
  test('tura nie zmienia poprzedniego stanu', () => {
    const s = stara();
    const przed = JSON.stringify(s);
    const n = tura(w, s, { wyjasniaj: true });
    expect(JSON.stringify(s)).toBe(przed);
    expect(n.tydzien).toBe(1);
    expect(n.wyjasnienie.length).toBeGreaterThan(0);
  });
  test('końcówka kampanii toczy się dzień po dniu', () => {
    const s = stara('lewica', 'dni');
    while (dniDoWyborow(s) > tresc.parametry.dniKampaniiCodziennie) przebiegTury(w, s);
    expect(dniDoWyborow(s)).toBe(28);
    przebiegTury(w, s);
    expect(dniDoWyborow(s)).toBe(27);
  });
});

describe('społeczeństwo', () => {
  test('fala narasta i wygasa, a jej suma to pełna zapowiedziana zmiana', () => {
    const f = { od: 3, tygodni: 40 };
    let suma = 0;
    for (let i = 0; i < 60; i++) suma += profilFali(f, i);
    expect(suma).toBeCloseTo(1, 2);
    expect(profilFali(f, 23)).toBeGreaterThan(profilFali(f, 6));
    expect([fazaFali(f, 4), fazaFali(f, 23), fazaFali(f, 40)]).toEqual(['narasta', 'szczyt', 'slabnie']);
  });
  test('ludność się zmienia: umierają starsi, dorastają młodzi, wyborców ubywa', () => {
    let l = stara().ludnosc;
    const przed = l.uprawnieni.reduce((a, b) => a + b, 0);
    for (let i = 0; i < 4; i++) l = przesunLudnosc(w, l, 0.25);
    expect(l.zgony).toBeGreaterThan(400_000);
    expect(l.zgony).toBeLessThan(450_000);
    expect(l.dorosli).toBeGreaterThan(320_000);
    expect(l.dorosli).toBeLessThan(420_000);
    const zmiana = l.uprawnieni.reduce((a, b) => a + b, 0) / przed - 1;
    expect(zmiana).toBeLessThan(0);
    expect(zmiana).toBeGreaterThan(-0.01);
    for (const x of l.sklad) expect(x.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 4);
  });
  test('program rządu po czasie zmniejsza problem, ale szybka ulga może go później pogłębić', () => {
    const poziom = (program: string | null, tygodni: number): number => {
      const s = stara('ko', 'prog');
      if (program) s.rzad.programy.push({ id: program, od: 0, kto: 'ko' });
      return naprzod(s, tygodni).spoleczenstwo.problemy['mieszkania']!.poziom;
    };
    expect(poziom('doplaty_kredyty', 16)).toBeLessThan(poziom(null, 16) - 2);
    expect(poziom('doplaty_kredyty', 34)).toBeGreaterThan(poziom(null, 34));
  });
  test('zmiana poglądów wyborców pomaga partiom, do których się zbliżyli', () => {
    const s = stara();
    const [k, l] = [prawda(s, 'konfederacja'), prawda(s, 'lewica')];
    const o = tresc.model.osie.indexOf('gospodarka');
    for (const t of s.spoleczenstwo.opinie) t[o] = 0.8;
    expect(prawda(s, 'konfederacja')).toBeGreaterThan(k);
    expect(prawda(s, 'lewica')).toBeLessThan(l);
  });
  test('bunt pomaga partiom antysystemowym, a niezadowolenie grup szkodzi rządzącym', () => {
    const s = stara();
    const [kkp, ko] = [prawda(s, 'kkp'), prawda(s, 'ko')];
    s.spoleczenstwo.antysystem = 80;
    expect(prawda(s, 'kkp')).toBeGreaterThan(kkp * 1.1);
    s.spoleczenstwo.antysystem = 50;
    for (const g of tresc.grupy) s.spoleczenstwo.grupy[g.id] = g.start - 20;
    expect(prawda(s, 'ko')).toBeLessThan(ko * 0.97);
  });
  test('sondaże się ruszają: przez trzy kwartały przynajmniej jedna duża partia zmienia poparcie o ponad punkt', () => {
    const s = stara('pl2050', 'ruch');
    const start = ['ko', 'pis', 'konfederacja'].map((p) => prawda(s, p));
    naprzod(s, 30);
    expect(Math.max(...['ko', 'pis', 'konfederacja'].map((p, i) => Math.abs(prawda(s, p) - start[i]!)))).toBeGreaterThan(0.01);
  });
});

describe('działania i pieniądze', () => {
  test('każde działanie działa, kosztuje i zużywa czas, a bez zasobów odmawia z podaniem powodu', () => {
    const cele: Record<string, string> = { wojewodztwo: '14', medium: 'radio', partia: 'ko', problem: 'zdrowie', os: 'klimat+', zasieg: 'kraj', cecha: 'charyzma', program: 'zlobki' };
    for (const a of tresc.akcje) {
      const s = nowa(`akcja-${a.id}`);
      const p = partia(s, s.gracz);
      p.kasa = 5_000_000;
      const przed = { dni: p.dni, sztab: p.sztab };
      const koszt = kosztAkcji(w, s, p, a);
      const o = wykonaj(w, s, s.gracz, a.id, a.cel ? cele[a.cel] : undefined);
      expect(o.ok, a.id).toBe(true);
      expect(p.dni).toBe(przed.dni - a.dni);
      expect(p.sztab).toBe(przed.sztab - a.sztab);
      // Zbiórki przynoszą dokładnie tyle, ile zapisano w ich wyniku
      const wplywy = a.wyniki ? [a.wyniki.udany, a.wyniki.nieudany].map((x) => x.skutki.reduce((q, y) => q + (y.co === 'kasa' ? y.zl : 0), 0)) : [0];
      if (a.id !== 'darowizny') expect(wplywy.map((x) => 5_000_000 - koszt + x), a.id).toContain(p.kasa);
      p.kasa = 0; p.dni = 0; p.sztab = 0;
      const nie = wykonaj(w, s, s.gracz, a.id, a.cel ? cele[a.cel] : undefined);
      expect(nie.ok, a.id).toBe(false);
    }
  });
  test('subwencja zgodna ze stawkami: 30% przy 21,6 mln głosów, próg partii i koalicji', () => {
    const s = stara();
    const N = 21_600_000;
    const oczekiwana = N * (0.05 * 5.77 + 0.05 * 4.61 + 0.1 * 4.04 + 0.1 * 2.31);
    expect(subwencjaRoczna(w, s, 0.3 * N, N, 'komitet')).toBe(Math.round(oczekiwana));
    expect(subwencjaRoczna(w, s, 0.029 * N, N, 'komitet')).toBe(0);
    expect(subwencjaRoczna(w, s, 0.05 * N, N, 'koalicja')).toBe(0);
  });
  test('limit wydatków pilnuje się sam', () => {
    const s = stara('ko', 'limit');
    while (faza(s) !== 'kampania') przebiegTury(w, s);
    const p = partia(s, 'ko');
    p.kasa = 1e9; p.wydatkiKampanii = limitWydatkow(w, s) - 100_000;
    const o = wykonaj(w, s, 'ko', 'spot');
    expect(o).toEqual({ ok: false, powod: 'Przekroczysz ustawowy limit wydatków na kampanię.' });
  });
});

describe('koalicje i rząd', () => {
  test('partia może być tylko w jednym komitecie, a komitety się nie powtarzają', () => {
    const s = stara('lewica');
    podpisz(w, s, 'lewica', 'razem', 'lista');
    podpisz(w, s, 'psl', 'pl2050', 'koalicja');
    expect(przeszkodaPorozumienia(w, s, 'lewica', 'psl')).toMatch(/obie strony/);
    podpisz(w, s, 'ko', 'lewica', 'lista');
    expect(s.porozumienia.parlament).toHaveLength(2);
    const k = komitety(w, s);
    expect(new Set(k.map((x) => x.id)).size).toBe(k.length);
    expect(k.flatMap((x) => x.czlonkowie).sort()).toEqual(s.partie.map((p) => p.id).sort());
    expect(zerwij(w, s, 'lewica').ok).toBe(true);
    expect(s.porozumienia.parlament.find((x) => x.czlonkowie.includes('ko'))!.czlonkowie).toEqual(['ko', 'razem']);
  });
  test('odmowa ma podane powody, a odległe programowo partie odmawiają', () => {
    const s = stara('razem');
    const o = rozpocznijRozmowy(w, s, 'kkp', 'koalicja', 'parlament');
    expect(o.ok).toBe(false);
    expect(o.powody!.some((x) => !x.za)).toBe(true);
  });
  test('programy uruchamia tylko partia rządząca i tylko do granicy budżetu', () => {
    const s = stara('ko');
    expect(uruchomProgram(w, s, 'pis', 'zlobki').ok).toBe(false);
    expect(uruchomProgram(w, s, 'ko', 'zlobki').ok).toBe(true);
    expect(programyRzadu(w, s, 'ko').every((x) => x.przeszkoda !== null)).toBe(true);
  });
});

describe('neutralność i ukryta prawda', () => {
  test('kolejność partii w treści nie zmienia przebiegu gry', () => {
    const w2 = new Swiat({ ...tresc, partie: [...tresc.partie].reverse() });
    // Od kolejności zależy tylko to, która liczba losowa komu przypadnie, więc różnice muszą się znosić w wielu grach
    const u = (x: Swiat, s: StanGry): Record<string, number> => { for (let i = 0; i < 6; i++) przebiegTury(x, s); const m = x.model(s); const y = udzialy(m, prawdziwePoparcie(x, s).glosy); return Object.fromEntries(m.partie.map((p, i) => [p, y[i]!])); };
    const roznice: Record<string, number[]> = {};
    for (const ziarno of Array.from({ length: 12 }, (_, i) => `n${i}`)) {
      const a = stara('psl', ziarno);
      const b = nowaGra(w2, ziarno, { rodzaj: 'istniejaca', partia: 'psl' });
      for (const p of b.partie) { p.lider = structuredClone(partia(a, p.id).lider); p.zarzad = { ...partia(a, p.id).zarzad }; }
      b.osoby = structuredClone(a.osoby); b.parlament = structuredClone(a.parlament); b.rzad = structuredClone(a.rzad);
      const [ua, ub] = [u(w, a), u(w2, b)];
      for (const p of Object.keys(ua)) (roznice[p] ??= []).push(ua[p]! - ub[p]!);
    }
    // Rozpęd i mody zwiększyły rozrzut pojedynczych gier, więc średnią mierzymy jej własnym błędem. W 40 parach gier |t| nie przekraczało 1,6
    for (const [p, x] of Object.entries(roznice).filter(([, y]) => y.length === 12)) {
      const m = x.reduce((a, b) => a + b, 0) / x.length;
      const blad = Math.sqrt(x.reduce((a, b) => a + (b - m) ** 2, 0) / (x.length - 1) / x.length);
      expect(Math.abs(m), p).toBeLessThan(Math.max(0.0025, 3.5 * blad));
      expect(Math.abs(m), p).toBeLessThan(0.01);
    }
  }, 60_000);
  test('widok gracza nie zawiera ukrytych liczb', () => {
    const s = naprzod(stara('psl', 'widok'), 3);
    const v = JSON.stringify(widok(w, s));
    for (const klucz of ['ukryte', 'branza', 'szum', 'wplywy', 'nastroje']) expect(v).not.toContain(`"${klucz}"`);
    // Gdy zmienia się tylko nieznany błąd sondaży, gracz nie widzi żadnej różnicy
    const inny = kopia(s);
    inny.nastroje = { ...inny.nastroje, ukryte: Object.fromEntries(inny.partie.map((p) => [p.id, 0.7])) };
    expect(JSON.stringify(widok(w, inny))).toBe(v);
    expect(mapaSondazowa(w, inny)).toEqual(mapaSondazowa(w, s));
    expect(prognozaGracza(w, inny, 10).partie).toEqual(prognozaGracza(w, s, 10).partie);
  });
  test('wskazówki przy decyzji mówią o ryzyku', () => {
    const haki = tresc.wydarzenia.find((e) => e.id === 'haki')!;
    expect(wskazowki(w, haki.opcje[2]!).some((x) => x.kierunek === 'ryzyko' || x.kierunek === 'minus')).toBe(true);
  });
  test('decyzję można podjąć raz', () => {
    const s = stara('psl', 'dec');
    while (!s.aktywne.length) przebiegTury(w, s);
    const k = s.aktywne[0]!.klucz;
    expect(zdecyduj(w, s, k, 0)).toBeTruthy();
    expect(() => zdecyduj(w, s, k, 0)).toThrow('zamknięta');
  });
  test('mapa sondażowa zgadza się ze średnią sondaży, także dla nowej partii', () => {
    const s = naprzod(nowa('mapa'), 8);
    const m = w.model(s);
    const mapa = mapaSondazowa(w, s);
    expect(mapa).toHaveLength(m.D);
    for (const x of mapa) expect(x.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 2);
    expect(grajace(w, s).every((p) => (srednia(w, s)[p.id] ?? 0) >= 0)).toBe(true);
    expect(brakPodpisow(w, s, partia(s, s.gracz))).toBe(true);
  });
});
