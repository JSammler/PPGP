import { describe, expect, test } from 'vitest';
import {
  chetneDelegacje, czyPrzechodzi, doGlosowaniaUE, dodajDni, glosKraju, glosujUE, grajace, grupaPartiiPE, izolowana, kampaniaPE, lokomotywy, naUrzedzieLokalnym, negocjujUE, nowaGra, opiniaPanstwa, osoba, policzPE, policzRade, poslowiePartii,
  praworzadnosc, przebiegTury, przeszkodaProjektu, rozdzielStanowiska, rozstrzygnijSprawe, sciagnij, skladPE, sprawozdanieUE, stanowiskoUE, stanWlasnej, Swiat, szansaRozmowy, szefRzadu, ustepstwoUE, widokAktu, widokUnii, wGrze, wniesProjekt,
  wyplatyFunduszy, zalozGrupe, zmienGrupe, udzialyPrawdziwe, type AktUnii, type Glos, type StanGry,
} from '../../engine/src/index.ts';
import { wczytajTresc } from '../../engine/node/gra.ts';

const w = new Swiat(wczytajTresc());
const gra = (id: string, ziarno = 'unia'): StanGry => nowaGra(w, ziarno, { rodzaj: 'istniejaca', partia: id });
const kopia = (s: StanGry): StanGry => structuredClone(s);
const tygodnie = (s: StanGry, n: number, przed?: (s: StanGry) => void): StanGry => { const cel = s.tydzien + n; while (s.tydzien < cel) { przed?.(s); przebiegTury(w, s); } return s; };
const doDaty = (s: StanGry, data: string): StanGry => { while (s.data < data) przebiegTury(w, s); return s; };
const wRadzie = (s: StanGry): AktUnii => s.unia.akty.find((a) => a.etap === 'rada')!;
const { kraj } = w.t.unia;

describe('Rada Unii', () => {
  const s = gra('ko');
  const wszystkie = Object.keys(s.unia.panstwa);
  const poLudnosci = [...wszystkie].sort((a, b) => s.unia.panstwa[b]!.ludnosc - s.unia.panstwa[a]!.ludnosc);
  const glosy = (przeciw: readonly string[]): Record<string, Glos> => Object.fromEntries(wszystkie.map((k) => [k, przeciw.includes(k) ? 'przeciw' : 'za']));
  test('27 państw, 55% państw i 65% ludności', () => {
    expect(wszystkie).toHaveLength(27);
    expect(czyPrzechodzi(w, s, 'kwalifikowana', glosy(poLudnosci.slice(-12))).przyjete).toBe(true);
    expect(czyPrzechodzi(w, s, 'kwalifikowana', glosy(poLudnosci.slice(-13))).przyjete).toBe(false);
  });
  test('mniejszość blokująca to co najmniej cztery państwa i ponad 35% ludności', () => {
    const trzy = czyPrzechodzi(w, s, 'kwalifikowana', glosy(poLudnosci.slice(0, 3)));
    expect(trzy.ludnosc).toBeLessThan(65);
    expect(trzy.przyjete).toBe(true);
    expect(czyPrzechodzi(w, s, 'kwalifikowana', glosy(poLudnosci.slice(0, 4))).przyjete).toBe(false);
  });
  test('jednomyślność: jedno weto wystarcza, wstrzymanie nie blokuje', () => {
    expect(czyPrzechodzi(w, s, 'jednomyslnosc', glosy(['MT'])).przyjete).toBe(false);
    expect(czyPrzechodzi(w, s, 'jednomyslnosc', { ...glosy([]), MT: 'wstrzymuje' }).przyjete).toBe(true);
  });
  test('głos kraju oddaje rząd: opozycja nie wydaje instrukcji ministrowi', () => {
    const o = gra('lewica');
    expect(szefRzadu(o)).not.toBe('lewica');
    expect(stanowiskoUE(w, o, wRadzie(o).nr, 'kraj', 'za').ok).toBe(false);
    expect(negocjujUE(w, o, wRadzie(o).nr, 'DE', 'presja').ok).toBe(false);
    const r = kopia(s);
    expect(stanowiskoUE(w, r, wRadzie(r).nr, 'kraj', 'przeciw').ok).toBe(true);
    expect(policzRade(w, r, wRadzie(r)).glosy[kraj]).toBe('przeciw');
  });
  test('inny rząd głosuje inaczej: skład koalicji zmienia pogląd kraju', () => {
    const a = kopia(s);
    const b = kopia(s);
    b.rzad.udzial = { konfederacja: 1 };
    const rozne = w.t.unia.akty.filter((t) => { const x = { ...wRadzie(a), wzor: t.id }; return glosKraju(w, a, x) !== glosKraju(w, b, x); });
    expect(rozne.length).toBeGreaterThan(4);
  });
  test('rozmowa zmienia głos państwa, a złamana obietnica psuje stosunki', () => {
    let sprawdzone = 0;
    for (let i = 0; i < 12 && sprawdzone < 1; i++) {
      const x = gra('ko', `rozmowy-${i}`);
      tygodnie(x, 8);
      const akty = x.unia.akty.filter(wGrze);
      for (const a of akty) for (const k of wszystkie) {
        if (k === kraj || opiniaPanstwa(w, x, a, k).glos === glosKraju(w, x, a) || x.unia.obietnice.length || x.unia.rozmowy >= 3) continue;
        expect(szansaRozmowy(w, x, a, k, 'glos')).toBeLessThanOrEqual(0.95);
        negocjujUE(w, x, a.nr, k, 'glos');
      }
      const o = x.unia.obietnice[0];
      if (!o) continue;
      expect(glosKraju(w, x, x.unia.akty.find((a) => a.nr === o.nr)!)).toBe(o.glos);
      const [dotrzymane, zlamane] = [kopia(x), kopia(x)];
      zlamane.unia.akty.find((a) => a.nr === o.nr)!.stanowisko = o.glos === 'za' ? 'przeciw' : 'za';
      for (const y of [dotrzymane, zlamane]) { const a = y.unia.akty.find((q) => q.nr === o.nr)!; a.etap = 'rada'; a.termin = y.tydzien; expect(glosujUE(w, y, a.nr).ok).toBe(true); expect(y.unia.obietnice).toHaveLength(0); }
      expect(zlamane.unia.panstwa[o.kraj]!.relacje).toBeLessThan(dotrzymane.unia.panstwa[o.kraj]!.relacje - 25);
      sprawdzone += 1;
    }
    expect(sprawdzone).toBe(1);
  });
  test('ustępstwo osłabia projekt i zbliża przeciwników', () => {
    const x = kopia(s);
    const a = wRadzie(x);
    a.wzor = w.t.unia.akty.filter((t) => t.tryb === 'kwalifikowana').sort((p, q) => Math.abs(q.kierunek - 3.6) - Math.abs(p.kierunek - 3.6))[0]!.id;
    const przed = policzRade(w, x, a);
    expect(ustepstwoUE(w, x, a.nr).ok && ustepstwoUE(w, x, a.nr).ok).toBe(true);
    expect(a.skala).toBeCloseTo(0.6);
    expect(policzRade(w, x, a).ludnosc).toBeGreaterThanOrEqual(przed.ludnosc);
  });
});

describe('Parlament Europejski', () => {
  test('skład zgadza się z danymi: 53 mandaty z kraju, reszta z innych państw', () => {
    const s = gra('pis');
    expect(Object.values(s.unia.nasi).reduce((a, x) => a + Object.values(x).reduce((p, q) => p + q, 0), 0)).toBe(53);
    const razem = Object.values(skladPE(w, s)).reduce((a, b) => a + b, 0);
    expect(razem).toBeGreaterThanOrEqual(710);
    expect(razem).toBeLessThanOrEqual(720);
  });
  test('głosy grup sumują się, a instrukcja gracza dotyczy tylko jego posłów', () => {
    const s = gra('pis');
    const a = s.unia.akty.find((x) => x.etap === 'parlament')!;
    stanowiskoUE(w, s, a.nr, 'poslowie', 'za');
    const x = policzPE(w, s, a);
    stanowiskoUE(w, s, a.nr, 'poslowie', 'przeciw');
    const y = policzPE(w, s, a);
    expect(x.za + x.przeciw + x.wstrzymalo).toBe(Object.values(skladPE(w, s)).reduce((p, q) => p + q, 0));
    expect(x.za - y.za).toBe(poslowiePartii(s, 'pis'));
  });
  test('stanowiska omijają grupy najdalsze od reszty, a liczba miejsc się zgadza', () => {
    const s = gra('ko');
    rozdzielStanowiska(w, s);
    for (const x of s.unia.stanowiska) expect(izolowana(w, s, grupaPartiiPE(s, x.partia)!)).toBe(false);
    for (const t of w.t.unia.stanowiska) expect(s.unia.stanowiska.filter((x) => x.id === t.id).length).toBeLessThanOrEqual(t.ile);
    expect(s.unia.stanowiska.length).toBeGreaterThan(0);
  });
  test('sprawozdanie kosztuje wpływy i przesuwa treść', () => {
    const s = gra('ko');
    s.unia.wplyw['ko'] = 90;
    const a = s.unia.akty.find((x) => x.etap === 'parlament')!;
    expect(sprawozdanieUE(w, s, a.nr, 1).ok).toBe(true);
    expect(s.unia.wplyw['ko']).toBeLessThan(90);
    expect(a.sprawozdawca === 'ko' ? a.przesuniecie > 0 : a.przesuniecie === 0).toBe(true);
    expect(sprawozdanieUE(w, s, a.nr, 1).ok).toBe(false);
  });
  test('własna grupa: 23 posłów z siedmiu państw', () => {
    const s = gra('konfederacja');
    expect(stanWlasnej(w, s)).toMatchObject({ trzebaPoslow: 23, trzebaPanstw: 7 });
    expect(zalozGrupe(w, s, 'Nowa Europa').ok).toBe(false);
    s.unia.zaproszone = chetneDelegacje(w, s).slice(0, 14).map((x) => `${x.kraj}/${x.grupa}`);
    const x = stanWlasnej(w, s);
    expect(x.poslowie).toBeGreaterThanOrEqual(23);
    const przed = Object.values(skladPE(w, s)).reduce((p, q) => p + q, 0);
    expect(zalozGrupe(w, s, 'Nowa Europa').ok).toBe(true);
    expect(Object.values(skladPE(w, s)).reduce((p, q) => p + q, 0)).toBe(przed);
    expect(skladPE(w, s)['wlasna']).toBe(x.poslowie);
    expect(widokUnii(w, s).pe.grupy.some((g) => g.nazwa === 'Nowa Europa')).toBe(true);
  });
  test('zmiana grupy działa też w kraju, a dalekie grupy odmawiają', () => {
    const s = gra('pis');
    const cel = widokUnii(w, s).pe.grupy;
    const zamkniete = cel.find((g) => g.przeszkoda?.startsWith('Za daleko'))!;
    expect(zmienGrupe(w, s, zamkniete.id).ok).toBe(false);
    const otwarte = cel.find((g) => !g.przeszkoda)!;
    const n = s.nastroje.wplywy.length;
    expect(zmienGrupe(w, s, otwarte.id).ok).toBe(true);
    expect(s.nastroje.wplywy.length).toBeGreaterThan(n);
    expect(zmienGrupe(w, s, 'NI').ok).toBe(true);
  });
});

describe('Wdrażanie i fundusze', () => {
  test('ustawę wdrażającą można złożyć tylko wtedy, gdy jest dyrektywa', () => {
    const s = gra('ko');
    const [jest, brak] = [s.unia.wdrozenia[0]!.program, w.t.programy.find((p) => p.ue && !s.unia.wdrozenia.some((x) => x.program === p.id))!.id];
    expect(przeszkodaProjektu(w, s, 'ko', { rodzaj: 'program', tresc: [jest], tryb: 'rzadowy' })).toBeNull();
    expect(przeszkodaProjektu(w, s, 'ko', { rodzaj: 'program', tresc: [brak], tryb: 'rzadowy' })).toContain('dyrektyw');
  });
  test('zwłoka: wezwanie, opinia, skarga, kary i mniejsze wypłaty', () => {
    const s = gra('lewica');
    const x = s.unia.wdrozenia[0]!;
    x.termin = -70;
    const bez = kopia(s);
    bez.unia.wdrozenia = [];
    // Rząd nie składa ustawy: usuwamy ją z obrad co tydzień
    const blokuj = (y: StanGry): void => { y.parlament.druki = y.parlament.druki.filter((d) => !d.tresc.includes(x.program)); };
    tygodnie(s, 6, blokuj);
    const y = s.unia.wdrozenia.find((q) => q.nr === x.nr)!;
    expect(y.krok).toBe(4);
    expect(y.kary).toBeGreaterThan(0);
    expect(wyplatyFunduszy(s)).toBeLessThan(wyplatyFunduszy(bez));
    s.rzad.programy.push({ id: x.program, od: s.tydzien, kto: szefRzadu(s) });
    tygodnie(s, 1);
    expect(s.unia.wdrozenia.some((q) => q.nr === x.nr)).toBe(false);
  });
});

describe('Szczyty, komisarz i wybory', () => {
  test('szczyt szefa rządu: cel, trzy rundy, słowa do kamer', () => {
    const s = gra('ko');
    while (!s.sprawy.some((x) => x.dane['co'] === 'szczyt') && s.tydzien < 40) przebiegTury(w, s);
    let kroki = 0;
    for (let x = s.sprawy.find((y) => y.dane['co'] === 'szczyt'); x && kroki < 9; x = s.sprawy.find((y) => y.dane['co'] === 'szczyt')) { expect(rozstrzygnijSprawe(w, s, x.klucz, x.opcje[0]!.id).ok).toBe(true); kroki += 1; }
    expect(kroki).toBe(5);
    expect(s.unia.szczyt).toBeNull();
    expect(s.unia.szczyty).toHaveLength(1);
  });
  test('wybory do Parlamentu: 53 mandaty, próg, lokomotywa oddaje mandat w kraju', () => {
    const s = gra('ko', 'wybory-pe');
    // Tuż przed otwarciem list, bez rozgrywania dwóch lat
    s.unia.koniec = dodajDni(s.data, 100);
    tygodnie(s, 2);
    expect(s.unia.dataWyborow).toBe(s.unia.koniec);
    const kto = s.osoby.find((o) => o.partia === 'ko' && o.izba === 0 && !naUrzedzieLokalnym(s, o.id) && s.rzad.premier !== o.id)!.id;
    expect(lokomotywy(s, kto, true).ok).toBe(true);
    expect(kampaniaPE(s, 2).ok).toBe(true);
    const miejsca = (y: StanGry): number => [...grajace(w, y)].reduce((a) => a, 0) + y.osoby.filter((o) => o.izba === 0).length + y.partie.filter((p) => p.lider.izba === 0).length;
    const przed = miejsca(s);
    doDaty(s, dodajDni(s.unia.koniec, 1));
    const { wynik } = s.unia;
    expect(Object.values(wynik!.partie).reduce((a, p) => a + p.mandaty, 0)).toBe(53);
    expect(Object.values(wynik!.okregi).reduce((a, o) => a + Object.values(o).reduce((p, q) => p + q, 0), 0)).toBe(53);
    expect(Object.keys(wynik!.okregi)).toHaveLength(13);
    for (const [, p] of Object.entries(wynik!.partie)) if (!p.lista && p.procent < 4.9) expect(p.mandaty).toBe(0);
    expect(s.unia.osoby[kto]).toBe('posel');
    expect(osoba(s, kto)!.o.izba).toBeNull();
    expect(miejsca(s)).toBe(przed);
    expect(sciagnij(w, s, kto).ok).toBe(true);
    expect(naUrzedzieLokalnym(s, kto)).toBe(false);
  });
});

test('głosowanie obejrzane na żywo daje ten sam wynik co głosowanie przy końcu tygodnia', () => {
  const s = gra('lewica');
  while (!doGlosowaniaUE(s).length) przebiegTury(w, s);
  const nr = doGlosowaniaUE(s)[0]!.nr;
  const b = kopia(s);
  expect(glosujUE(w, s, nr).ok).toBe(true);
  przebiegTury(w, b);
  const [x, y] = [s, b].map((q) => { const a = q.unia.akty.find((z) => z.nr === nr)!; return (a.rada ?? a.pe)!; });
  expect(x!.za).toBe(y!.za);
  expect(widokAktu(w, s, nr)!.panstwa).toHaveLength(27);
});

/** Brief: „Udowodnij to testem: jedna decyzja, której skutki widać na wszystkich trzech poziomach”. */
test('jedna ustawa w kraju: Komisja i Rada mrożą fundusze, samorządy tracą dochody i oceny, a rząd poparcie', () => {
  const zmiana = Object.entries(w.t.unia.praworzadnosc.zmiany).sort((a, b) => a[1] - b[1])[0]![0];
  const ocena = (s: StanGry): number => { const j = Object.values(s.samorzad.jednostki); return j.reduce((a, x) => a + x.ocena, 0) / j.length; };
  const roznice = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((ziarno) => {
    const start = gra('ko', `trzy-poziomy-${ziarno}`);
    // Większość, która uchwali wszystko: sama decyzja ma być jedyną różnicą między dwoma światami
    for (const izba of [0, 1] as const) { const ilu = start.osoby.filter((o) => o.izba === izba).length; for (const o of start.osoby.filter((x) => x.izba === izba && x.partia !== 'ko')) if (start.osoby.filter((x) => x.izba === izba && x.partia === 'ko').length < 0.75 * ilu) o.partia = 'ko'; }
    const [bez, z] = [kopia(start), kopia(start)];
    // Ta jedna decyzja
    expect(wniesProjekt(w, z, 'ko', { rodzaj: 'konstytucja', tresc: [zmiana], tryb: 'poselski' }).ok).toBe(true);
    const zgoda = (s: StanGry): void => { for (const d of s.parlament.druki) if (d.tresc.includes(zmiana)) for (const p of s.partie) d.umowy[p.id] = 'za'; };
    for (const s of [bez, z]) tygodnie(s, 44, zgoda);
    // Kraj: ustawa obowiązuje. Unia: ocena praworządności spada pod próg, a Rada zamraża pieniądze
    expect(praworzadnosc(w, z)).toBeLessThan(w.t.unia.praworzadnosc.prog);
    expect(praworzadnosc(w, bez)).toBeGreaterThan(w.t.unia.praworzadnosc.odblokowanie);
    expect(z.unia.fundusze.zamrozone).toBeGreaterThan(0);
    expect(bez.unia.fundusze.zamrozone).toBe(0);
    return { dochody: z.samorzad.indeks - bez.samorzad.indeks, oceny: ocena(z) - ocena(bez), rzad: z.nastroje.ocenaRzadu - bez.nastroje.ocenaRzadu, partia: udzialyPrawdziwe(w, z)['ko']! - udzialyPrawdziwe(w, { ...z, nastroje: { ...z.nastroje, ocenaRzadu: bez.nastroje.ocenaRzadu } })['ko']! };
  });
  // Samorządy: mniejsze dochody i gorsze oceny gospodarzy miast i powiatów
  for (const r of roznice) { expect(r.dochody).toBeLessThan(-0.005); expect(r.oceny).toBeLessThan(-0.3); }
  expect(roznice.filter((r) => r.rzad < -0.3).length).toBeGreaterThanOrEqual(roznice.length - 1);
  // Ocenę rządu w pojedynczym świecie zakłócają losowe wydarzenia, więc siłę skutku sprawdza średnia.
  // Zmierzone na 28 światach: −2,0 ± 0,2. Średnia z ośmiu ma błąd ok. 0,4, stąd granica trzy błędy od wartości prawdziwej.
  expect(roznice.reduce((a, r) => a + r.rzad, 0) / roznice.length).toBeLessThan(-0.8);
  // I z powrotem do kraju: gorsza ocena rządu odbiera partii premiera wyborców. Dwa światy różnią się po 41 tygodniach także
  // losowymi wydarzeniami, a te znaczą więcej niż ta strata. Dlatego porównujemy ten sam świat z oceną rządu z drugiego świata.
  for (const r of roznice) expect(Math.sign(r.partia)).toBe(Math.sign(r.rzad));
}, 60_000);
