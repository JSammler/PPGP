import { describe, expect, test } from 'vitest';
import { wczytajTresc } from '../../engine/node/gra.ts';
import {
  audyt, mandaty, mozliweSkargi, nowaGra, orzekajacy, przebiegTury, rozstrzygnijSprawe, ryzykoSprawozdania, Swiat, tydzienSadow, tydzienTrybunalu, wakaty, watpliwosci, widokSadow, wniesProjekt, wybierzSedziego, wyrokPrzedPodpisem, zlozSkarge, type Sprawa, type StanGry,
} from '../../engine/src/index.ts';

const w = new Swiat(wczytajTresc());
const gra = (partia: string, ziarno = 'sady'): StanGry => nowaGra(w, ziarno, { rodzaj: 'istniejaca', partia });
const dodaj = (s: StanGry) => (x: Sprawa): void => { s.sprawy.push(x); };

describe('Trybunał', () => {
  test('na starcie 15 sędziów: 7 wybranych przez poprzednią większość i 8 przez obecną', () => {
    const s = gra('ko');
    expect(s.trybunal.sedziowie).toHaveLength(15);
    expect(s.trybunal.sedziowie.filter((x) => !s.rzad.udzial[x.kto])).toHaveLength(7);
    expect(wakaty(w, s)).toBe(0);
    expect(s.trybunal.sedziowie.find((x) => x.id === s.trybunal.prezes!.id)!.od).toBe('2022-02-16');
    // Kadencja trwa dziewięć lat
    for (const x of s.trybunal.sedziowie) expect(Number(x.do.slice(0, 4)) - Number(x.od.slice(0, 4))).toBe(9);
  });
  test('koniec kadencji zwalnia miejsce, a następcę wybiera Sejm', () => {
    const s = gra('pis');
    while (s.data < '2027-03-20') przebiegTury(w, s);
    expect(s.trybunal.sedziowie.some((x) => x.od === '2018-01-30')).toBe(false);
    expect(s.parlament.glosowania.some((g) => /Trybunał Konstytucyjny: kandydatura|Wybór sędziego/.test(g.sprawa))).toBe(true);
  });
  test('gdy wybór wymaga dwóch trzecich, partyjny kandydat rządu przepada', () => {
    const s = gra('ko');
    s.trybunal.sedziowie.pop();
    s.zmianyRegul.push({ zbior: 'ustroj', regula: 'glosowania.sedzia', od: s.data, wartosc: { typ: 'kwalifikowana', czesc: [2, 3] }, podstawa: 'próba' });
    expect(wybierzSedziego(w, s, 'ko', 'swoj').ok).toBe(false);
    expect(wakaty(w, s)).toBe(1);
  });
  test('pytanie prezydenta: bez pełnego składu sprawa czeka, a z nim zapada wyrok z głosami sędziów', () => {
    const s = gra('ko');
    const p = w.t.programy.find((x) => x.tryb === 'ustawa' && !s.rzad.programy.some((y) => y.id === x.id) && !x.ue)!;
    expect(wniesProjekt(w, s, 'ko', { rodzaj: 'program', tresc: [p.id], tryb: 'poselski' }).ok).toBe(true);
    const d = s.parlament.druki.at(-1)!;
    const wszyscy = s.trybunal.sedziowie;
    s.trybunal.sedziowie = wszyscy.slice(0, 10);
    expect(wyrokPrzedPodpisem(w, s, d)).toBeNull();
    s.trybunal.sedziowie = wszyscy;
    const x = wyrokPrzedPodpisem(w, s, d)!;
    expect(x.glosy).toHaveLength(orzekajacy(s).length);
    expect(['zgodna', 'czesciowo', 'niezgodna']).toContain(x.wynik);
    expect(s.trybunal.wyroki.at(-1)!.druk).toBe(d.id);
  });
  test('nominacja ma znaczenie, ale działa tak samo dla każdej strony', { timeout: 30_000 }, () => {
    // Ta sama ustawa i różne składy: im więcej sędziów zgłosił autor, tym częściej przechodzi
    const ile = (kto: string, autor: string): number => {
      let n = 0;
      for (let i = 0; i < 8; i++) {
        const s = gra('psl', `tk/${i}`);
        s.trybunal.sedziowie.forEach((x) => { x.kto = kto; x.niezaleznosc = 0.2; });
        const os = s.nastroje.pozycje[autor]!;
        const p = w.t.programy.filter((x) => x.tryb === 'ustawa' && !x.ue).map((x) => [Math.abs(x.kierunek - os[w.t.model.osie.indexOf(x.os)]!), x] as const).sort((a, b) => a[0] - b[0] || (a[1].id < b[1].id ? -1 : 1))[i]![1];
        wniesProjekt(w, s, autor, { rodzaj: 'program', tresc: [p.id], tryb: 'poselski' });
        const d = s.parlament.druki.at(-1);
        if (d?.tresc[0] === p.id && wyrokPrzedPodpisem(w, s, d)!.wynik === 'zgodna') n++;
      }
      return n;
    };
    expect(ile('ko', 'ko')).toBeGreaterThanOrEqual(ile('pis', 'ko'));
    expect(ile('pis', 'pis')).toBeGreaterThanOrEqual(ile('ko', 'pis'));
  });
  test('skarga: potrzebne są podpisy, a niekorzystny wyrok może odebrać ustawie moc', () => {
    const s = gra('ko');
    const p = [...w.t.programy].filter((x) => x.tryb === 'ustawa' && x.kosztMld < 5).sort((a, b) => watpliwosci(w, s, { rodzaj: 'program', tresc: [b.id], skala: 1 }) - watpliwosci(w, s, { rodzaj: 'program', tresc: [a.id], skala: 1 }))[0]!;
    s.rzad.programy.push({ id: p.id, od: 0, kto: 'ko' });
    expect(mozliweSkargi(w, s, 'psl').length).toBe(s.rzad.programy.length);
    expect(mandaty(s, 0)['ko']).toBeGreaterThan(50);
    expect(zlozSkarge(w, s, 'ko', p.id).ok).toBe(true);
    expect(zlozSkarge(w, s, 'ko', p.id).ok).toBe(false);
    for (const x of s.trybunal.sedziowie) x.niezaleznosc = 1;
    s.tydzien = s.trybunal.sprawy.at(-1)!.termin;
    tydzienTrybunalu(w, s, dodaj(s));
    const x = s.trybunal.wyroki.at(-1)!;
    expect(x.glosy).toHaveLength(5);
    expect(x.wynik).not.toBe('zgodna');
    // Szef rządu decyduje o ogłoszeniu
    const sprawa = s.sprawy.find((y) => y.typ === 'wyrok')!;
    expect(rozstrzygnijSprawe(w, s, sprawa.klucz, 'oglos').ok).toBe(true);
    const po = s.rzad.programy.find((y) => y.id === p.id);
    expect(x.wynik === 'niezgodna' ? po : po!.skala).toEqual(x.wynik === 'niezgodna' ? undefined : 0.5);
  });
});

describe('sądy', () => {
  test('immunitet: potrzeba 231 głosów, potem dwie instancje, a po skazaniu mandat wygasa', () => {
    const s = gra('ko', 'immunitet');
    const o = s.osoby.find((x) => x.izba === 0 && x.partia === 'pis')!;
    s.sady.sprawy.push({ id: 1, rodzaj: 'karna', tytul: 'próba', opis: 'próba', powod: null, pozwany: 'pis', osoba: o.id, osobaNazwa: 'Próba', instancja: 0, sad: 'Sejm', od: s.data, termin: 0, szansa: 1, stan: 'toczy', historia: [], dane: { dowody: 1 } });
    const x = s.sady.sprawy[0]!;
    tydzienSadow(w, s, dodaj(s));
    expect(s.parlament.glosowania.at(-1)).toMatchObject({ przyjete: true });
    expect(s.parlament.glosowania.at(-1)!.potrzeba).toBe(231);
    expect(x.instancja).toBe(1);
    s.tydzien = x.termin; tydzienSadow(w, s, dodaj(s));
    expect(x).toMatchObject({ instancja: 2, stan: 'toczy' });
    x.dane['pierwszy'] = 1;
    for (let i = 0; i < 20 && x.stan === 'toczy'; i++) { s.tydzien = x.termin; tydzienSadow(w, s, dodaj(s)); }
    if (x.stan === 'wygrana') expect(s.osoby.some((y) => y.id === o.id)).toBe(false); else expect(s.osoby.some((y) => y.id === o.id)).toBe(true);
    expect(mandaty(s, 0)['pis']).toBe(mandaty(gra('ko', 'immunitet'), 0)['pis']);
  });
  test('nieporządek w finansach podnosi ryzyko, a audyt je obniża', () => {
    const s = gra('ko');
    s.sady.uchybienia['ko'] = 80;
    const przed = ryzykoSprawozdania(s, 'ko');
    expect(przed).toBeGreaterThan(0.3);
    expect(audyt(s).ok).toBe(true);
    expect(ryzykoSprawozdania(s, 'ko')).toBeLessThan(przed / 3);
    expect(widokSadow(w, s).finanse.uchybienia).toBe(24);
  });
  test('przegrana skarga na odrzucone sprawozdanie zabiera subwencję na trzy lata', () => {
    const s = gra('ko');
    const ile = s.partie.find((p) => p.id === 'ko')!.subwencja;
    s.sprawy.push({ klucz: 'sad/finanse/0', typ: 'sad', tytul: '', tekst: '', termin: 1, opcje: [{ id: 'skarga', tekst: '', opis: '' }], domyslna: 'skarga', dane: { co: 'finanse', szansa: 0, rywal: 'ko' } });
    expect(rozstrzygnijSprawe(w, s, 'sad/finanse/0', 'skarga').ok).toBe(true);
    // Druga instancja z zerową szansą: wynik zależy tylko od reguły
    for (let i = 0; i < 1; i++) { s.tydzien = s.sady.sprawy[0]!.termin; s.sady.sprawy[0]!.instancja = 1; tydzienSadow(w, s, dodaj(s)); }
    expect(s.partie.find((p) => p.id === 'ko')!.subwencja).toBe(0);
    expect(s.sady.bezSubwencji['ko']).toEqual({ do: '2030-01-01', ile });
  });
});
