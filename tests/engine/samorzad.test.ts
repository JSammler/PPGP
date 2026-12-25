import { describe, expect, it } from 'vitest';
import { kandydatNaSzefa, maWiekszosc, MAKS_OPIEKA, nowaGra, odwolajSzefa, powolajNamiestnika, przebiegTury, razem, rozstrzygnijLokalna, rozstrzygnijSprawe, stanSamorzadow, Swiat, tydzienSamorzadu, ustawBezKoalicji, ustawKierunek, ustawKampanie, wezPodOpieke, widokJednostki, widokSamorzadu, wplywSamorzadu, zaOdwolaniem, dodajDni, type Sprawa, type StanGry } from '../../engine/src/index.ts';
import { wczytajTresc } from '../../engine/node/gra.ts';

const w = new Swiat(wczytajTresc());
const gra = (partia = 'ko', ziarno = 'samorzad'): StanGry => nowaGra(w, ziarno, { rodzaj: 'istniejaca', partia });
/** Sam samorząd, bez reszty kraju: szybciej i bez wpływu innych modułów. */
const tydzien = (s: StanGry, sprawy: Sprawa[] = []): Sprawa[] => { s.tydzien += 1; s.data = dodajDni(s.data, 7); tydzienSamorzadu(w, s, (x) => sprawy.push(x)); return sprawy; };
const doWyborow = (s: StanGry): Sprawa[] => { const sprawy: Sprawa[] = []; for (let i = 0; i < 130 && !s.samorzad.wyniki; i++) tydzien(s, sprawy); return sprawy; };

describe('samorząd na starcie', () => {
  const s = gra();
  it('odtwarza składy rad i urzędy z PKW', () => {
    const x = Object.values(stanSamorzadow(w, s));
    expect(Object.keys(s.samorzad.jednostki)).toHaveLength(396);
    expect(x.reduce((a, y) => a + y.region, 0)).toBe(552);
    expect(x.reduce((a, y) => a + y.powiat, 0)).toBe(6170);
    expect(x.reduce((a, y) => a + y.miasto, 0)).toBe(1685);
    expect(x.reduce((a, y) => a + y.szefowie, 0)).toBe(66);
  });
  it('nie zmienia poparcia w kraju, dopóki nic się nie wydarzy', () => { expect(wplywSamorzadu(w, s).size).toBe(0); });
  it('w powiatach zarząd ma większość', () => { for (const d of w.t.samorzad.jednostki) if (d.rodzaj === 'powiat') expect(maWiekszosc(s.samorzad.jednostki[d.id]!), d.id).toBe(true); });
  it('jest powtarzalny i mieści się w zapisie', () => { expect(gra().samorzad).toEqual(s.samorzad); expect(JSON.stringify(s.samorzad).length).toBeLessThan(300_000); });
  it('daje rządowi po jednym człowieku w regionie', () => { expect(Object.keys(s.samorzad.namiestnicy)).toHaveLength(16); for (const n of Object.values(s.samorzad.namiestnicy)) expect(s.rzad.udzial[n.partia]).toBeGreaterThan(0); });
});

describe('decyzje w samorządzie', () => {
  const swoje = (s: StanGry): string[] => w.t.samorzad.jednostki.filter((d) => s.samorzad.jednostki[d.id]!.szef?.partia === s.gracz).map((d) => d.id);
  it('pozwala prowadzić osobiście tylko kilka miejsc i tylko własnych', () => {
    const s = gra();
    const m = swoje(s);
    for (let i = 0; i < MAKS_OPIEKA; i++) expect(wezPodOpieke(w, s, m[i]!, true).ok).toBe(true);
    expect(wezPodOpieke(w, s, m[MAKS_OPIEKA]!, true).ok).toBe(false);
    const obcy = w.t.samorzad.jednostki.find((d) => !s.samorzad.jednostki[d.id]!.zarzad.includes('ko'))!.id;
    s.samorzad.opieka = [];
    expect(wezPodOpieke(w, s, obcy, true).ok).toBe(false);
    expect(ustawKierunek(w, s, m[0]!, 'transport').ok).toBe(false);
  });
  it('kierunek gracza zostaje, a drogi podnoszą dług szybciej niż oszczędności', () => {
    const dlug = (k: string): number => { const s = gra(); const id = swoje(s).find((x) => x.length === 2)!; wezPodOpieke(w, s, id, true); expect(ustawKierunek(w, s, id, k).ok).toBe(true); for (let i = 0; i < 52; i++) tydzien(s); expect(s.samorzad.jednostki[id]!.kierunek).toBe(k); return s.samorzad.jednostki[id]!.dlug; };
    expect(dlug('inwestycje')).toBeGreaterThan(dlug('oszczednosci') + 2);
  });
  it('dług ponad progiem kończy się programem naprawczym', () => {
    const s = gra(); const id = swoje(s)[0]!;
    wezPodOpieke(w, s, id, true);
    s.samorzad.jednostki[id]!.dlug = 70;
    for (let i = 0; i < 4; i++) tydzien(s);
    expect(s.samorzad.jednostki[id]!.naprawczy).toBeGreaterThan(s.tydzien);
    expect(s.samorzad.jednostki[id]!.kierunek).toBe('oszczednosci');
    expect(ustawKierunek(w, s, id, 'transport').ok).toBe(false);
  });
  it('miejsca pod opieką przynoszą sprawy, a każda odpowiedź działa', () => {
    const s = gra(); swoje(s).slice(0, 3).forEach((id) => wezPodOpieke(w, s, id, true));
    const x: Sprawa[] = []; for (let i = 0; i < 40; i++) tydzien(s, x);
    expect(x.length).toBeGreaterThan(3);
    for (const d of w.t.samorzad.dylematy) d.opcje.forEach((_, i) => expect(rozstrzygnijLokalna(w, s, { ...x[0]!, dane: { dylemat: d.id, jednostka: swoje(s)[0]! } }, String(i)).ok).toBe(true));
  });
  it('tylko szef rządu zmienia ludzi rządu w terenie', () => {
    const s = gra('ko'); const kto = widokSamorzadu(w, s).ludzie[0]!.id;
    const mandatow = (): number => s.osoby.filter((o) => o.izba !== null).length;
    const przed = mandatow();
    expect(powolajNamiestnika(w, s, '14', kto).ok).toBe(true);
    expect(mandatow()).toBe(przed);
    expect(s.osoby.find((o) => o.id === kto)!.izba).toBeNull();
    tydzien(s);
    expect(s.samorzad.namiestnicy['14']!.osoba).toBe(kto);
    expect(powolajNamiestnika(w, s, '12', kto).ok).toBe(false);
    const o = gra('pis'); expect(powolajNamiestnika(w, o, '14', widokSamorzadu(w, o).ludzie[0]!.id).ok).toBe(false);
  });
  it('widok otwiera każdą jednostkę', () => { const s = gra('lewica'); expect(widokSamorzadu(w, s).jednostki).toHaveLength(396); for (const d of w.t.samorzad.jednostki) expect(widokJednostki(w, s, d.id).sklad.length).toBeGreaterThan(0); });
});

describe('odwołania', () => {
  it('rada odwołuje zarząd tylko większością 3/5 i dopiero po miesiącu', () => {
    const s = gra('pis');
    const id = w.t.samorzad.jednostki.find((d) => d.rodzaj === 'powiat' && s.samorzad.jednostki[d.id]!.szef!.partia !== 'pis' && (s.samorzad.jednostki[d.id]!.sklad['pis'] ?? 0) * 4 > razem(s.samorzad.jednostki[d.id]!.sklad))!.id;
    const j = s.samorzad.jednostki[id]!;
    j.sklad = { pis: 16, ko: 5 }; j.zarzad = ['ko']; j.szef = { ...j.szef!, partia: 'ko' };
    expect(zaOdwolaniem(w, s, id, 'pis').potrzeba).toBe(13);
    expect(odwolajSzefa(w, s, id, 'pis', 'rada').ok).toBe(true);
    for (let i = 0; i < 4; i++) tydzien(s);
    expect(j.szef!.partia).toBe('ko');
    tydzien(s);
    expect(j.szef!.partia).toBe('pis');
  });
  it('prezydenta miasta odwołują mieszkańcy, a niska frekwencja go chroni', () => {
    const wynik = (ocena: number): boolean => {
      const s = gra('pis'); const id = '1465';
      const j = s.samorzad.jednostki[id]!; const kto = j.szef!.nazwisko;
      j.ocena = ocena; partiaKasa(s, 50e6);
      expect(odwolajSzefa(w, s, id, 'pis', 'podpisy').ok).toBe(true);
      for (let i = 0; i < 17; i++) { if (s.samorzad.terminy.some((t) => t.typ === 'referendum')) j.ocena = ocena; tydzien(s); }
      if (!j.szef) { for (let i = 0; i < 16; i++) tydzien(s); expect(j.szef).not.toBeNull(); return true; }
      return j.szef.nazwisko !== kto;
    };
    expect(wynik(60)).toBe(false);
    expect(wynik(8)).toBe(true);
  });
});
const partiaKasa = (s: StanGry, zl: number): void => { s.partie.find((p) => p.id === s.gracz)!.kasa = zl; };

describe('wybory samorządowe', () => {
  const s = gra('ko', 'wybory-samorzad');
  const sprawy = doWyborow(s);
  it('odbywają się w niedzielę 7-30 dni przed końcem kadencji', () => {
    const d = new Date(`${s.samorzad.wyniki!.data}T00:00:00Z`);
    expect(d.getUTCDay()).toBe(0);
    const dni = (Date.parse('2029-04-07') - d.getTime()) / 864e5;
    expect(dni).toBeGreaterThanOrEqual(0); expect(dni).toBeLessThanOrEqual(31);
  });
  it('obsadzają wszystkie mandaty i urzędy', () => {
    for (let i = 0; i < 4; i++) tydzien(s);
    const x = Object.values(stanSamorzadow(w, s));
    expect(x.reduce((a, y) => a + y.region, 0)).toBe(552);
    expect(x.reduce((a, y) => a + y.powiat + y.miasto, 0)).toBe(6170 + 1685);
    expect(x.reduce((a, y) => a + y.szefowie, 0)).toBe(66);
    expect(s.samorzad.terminy.filter((t) => t.typ === 'druga-tura')).toHaveLength(0);
    for (const d of w.t.samorzad.jednostki) if (d.rodzaj !== 'miasto') expect(maWiekszosc(s.samorzad.jednostki[d.id]!), d.id).toBe(true);
  });
  it('nikt nie zaczyna trzeciej kadencji z rzędu', () => {
    const drugie = w.t.samorzad.jednostki.filter((d) => d.szef?.kadencje === 2);
    expect(drugie.length).toBeGreaterThan(0);
    for (const d of drugie) expect(s.samorzad.jednostki[d.id]!.szef!.kadencje).toBe(1);
  });
  it('komitety lokalne zostają siłą w powiatach, ale nie w regionach', () => {
    const x = stanSamorzadow(w, s)['inne']!;
    expect(x.powiat).toBeGreaterThan(1300); expect(x.region).toBeLessThan(40);
  });
  it('pytają o koalicję w regionach, gdy jest wybór', () => {
    for (const x of sprawy.filter((y) => y.typ === 'koalicja-lokalna')) { expect(x.opcje.length).toBeGreaterThan(2); s.sprawy = [x]; expect(rozstrzygnijSprawe(w, s, x.klucz, x.opcje[0]!.id).ok).toBe(true); }
  });
  it('wskazany kandydat startuje, a wygrana trafia do życiorysu', () => {
    const g = gra('ko', 'kandydat'); const kto = widokSamorzadu(w, g).ludzie[0]!.id;
    expect(kandydatNaSzefa(w, g, '14', kto).ok).toBe(false);
    const id = w.t.samorzad.jednostki.find((d) => d.szef?.kadencje === 2 && d.szef.partia === 'ko')!.id;
    expect(kandydatNaSzefa(w, g, id, kto).ok).toBe(true);
    doWyborow(g); for (let i = 0; i < 4; i++) tydzien(g);
    const j = g.samorzad.jednostki[id]!;
    if (j.szef!.partia === 'ko') { expect(j.szef!.osoba).toBe(kto); }
  });
  it('zakaz koalicji działa po wyborach', () => {
    const g = gra('ko', 'zakaz'); ustawBezKoalicji(g, 'lewica', true); ustawBezKoalicji(g, 'psl', true); ustawKampanie(g, 0);
    doWyborow(g);
    for (const d of w.t.samorzad.jednostki) if (d.rodzaj !== 'miasto') { const z = g.samorzad.jednostki[d.id]!.zarzad; if (z.includes('ko')) expect(z.includes('lewica') && z.length === 2, d.id).toBe(false); }
  });
});

it('samorząd działa razem z całą grą', () => {
  const s = gra('lewica', 'calosc');
  for (let i = 0; i < 60; i++) { for (const x of [...s.sprawy]) rozstrzygnijSprawe(w, s, x.klucz, x.domyslna); przebiegTury(w, s); }
  for (const j of Object.values(s.samorzad.jednostki)) { expect(j.ocena).toBeGreaterThan(5); expect(Number.isFinite(j.dlug)).toBe(true); }
});
