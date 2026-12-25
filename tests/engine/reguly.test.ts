import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import {
  dniWolneWOknie, dodajDni, dodajMiesiace, dzienWolny, mandatyWedlugNormy, niedziela, oknoPrzedterminowe, oknoUzupelniajace, oknoZwykle, ordynacja, ordynacjaTypu,
  regula, wielkanoc, zmienRegule,
} from '../../engine/src/index.ts';
import { csv, grupuj, paczkaKraju } from '../../engine/node/dane.ts';

const { reguly, dniWolne } = paczkaKraju('pl');
const TYPY = [...new Set(Object.keys(reguly).map((k) => k.split('.')[0]!))];

describe('reguły', () => {
  test.each(TYPY)('%s: komplet przepisów w każdym dniu zmiany', (typ) => {
    const dni = new Set(Object.entries(reguly).filter(([k]) => k.startsWith(`${typ}.`)).flatMap(([, w]) => w.map((x) => x.od)));
    for (const d of [...dni, '2032-01-01']) expect(() => ordynacja(reguly, typ, d)).not.toThrow();
  });
  test('okresy obowiązywania stykają się bez dziur i nakładania', () => {
    for (const [id, wersje] of Object.entries(reguly)) {
      wersje.forEach((w, i) => {
        const nastepna = wersje[i + 1];
        expect(w.do, id).toBe(nastepna ? dodajDni(nastepna.od, -1) : null);
      });
    }
  });
  test('poparcie elektroniczne działa dla wyborów zarządzonych od 18 lutego 2027', () => {
    const e = (d: string) => ordynacjaTypu(reguly, 'sejm', d, 'listy-w-okregach').podpisy.elektroniczne;
    expect([e('2027-02-17'), e('2027-02-18')]).toEqual([false, true]);
  });
  test('ustawa zmienia regułę od swojego dnia, a zbiór wyjściowy zostaje nietknięty', () => {
    const nowe = zmienRegule(reguly, 'prezydent-miasta.maksKadencji', '2027-02-01', null, 'druk 2080');
    expect(regula(nowe, 'prezydent-miasta.maksKadencji', '2027-01-31').wartosc).toBe(2);
    expect(regula(nowe, 'prezydent-miasta.maksKadencji', '2027-02-01').wartosc).toBeNull();
    expect(regula(reguly, 'prezydent-miasta.maksKadencji', '2027-02-01').wartosc).toBe(2);
  });
  test('nieznany typ, brak wersji i zła wartość dają czytelny błąd', () => {
    expect(() => ordynacja(reguly, 'rada-gminy', '2027-01-01')).toThrow('Nieznany typ');
    expect(() => regula(reguly, 'sejm.prog', '1999-01-01')).toThrow('brak wersji');
    expect(() => ordynacja(zmienRegule(reguly, 'sejm.prog', '2027-01-01', { komitet: 500, koalicja: 8 }, 'x'), 'sejm', '2027-01-01')).toThrow();
  });
  test('silnik nie zna Polski: żadnych nazw instytucji ani liczb mandatów w kodzie', () => {
    const kod = new URL('../../engine/src/', import.meta.url);
    for (const p of readdirSync(kod, { recursive: true, encoding: 'utf8' }).filter((x) => x.endsWith('.ts'))) {
      expect(readFileSync(new URL(p, kod), 'utf8'), p).not.toMatch(/sejm|senat|sołtys|warszaw|polsk|\b(460|41|552|53)\b/i);
    }
  });
});

describe('mandaty okręgów w danych mieszczą się w granicach z ustawy', () => {
  test.each([['sejm2023', 'sejm'], ['sejmik2024', 'sejmik'], ['rada_powiatu2024', 'rada-powiatu'], ['rada_miasta2024', 'rada-miasta']])('%s', (wybory, typ) => {
    const { okreg } = ordynacjaTypu(reguly, typ, '2024-04-07', 'listy-w-okregach');
    for (const o of csv('wybory/okregi').filter((x) => x['wybory'] === wybory)) {
      const m = Number(o['mandaty']);
      expect(m, `${o['jednostka']} ${o['okreg']}`).toBeGreaterThanOrEqual(okreg.minimum);
      expect(m, `${o['jednostka']} ${o['okreg']}`).toBeLessThanOrEqual(okreg.maksimum ?? Infinity);
    }
  });
  test('norma przedstawicielstwa odtwarza mandaty 81 z 85 okręgów sejmików 2024', () => {
    const zle: string[] = [];
    for (const [woj, w] of grupuj(csv('wybory/okregi').filter((x) => x['wybory'] === 'sejmik2024'), (x) => x['jednostka']!)) {
      const nasze = mandatyWedlugNormy(w.map((x) => ({ id: x['okreg']!, mieszkancy: Number(x['mieszkancy']) })), w.reduce((s, x) => s + Number(x['mandaty']), 0));
      for (const x of w) if (nasze.get(x['okreg']!) !== Number(x['mandaty'])) zle.push(`${woj}/${x['okreg']}: ${nasze.get(x['okreg']!)} zamiast ${x['mandaty']}`);
    }
    // Dla sejmików ustawa nie mówi, jak usuwać nadwyżkę (KW 463), więc w dwóch województwach komisarz zdjął mandat w innym okręgu.
    expect(zle).toEqual(['02/2: 9 zamiast 8', '02/4: 5 zamiast 6', '30/3: 9 zamiast 8', '30/5: 6 zamiast 7']);
  });
});

describe('kalendarz', () => {
  test('Wielkanoc i dni wolne', () => {
    expect([2019, 2024, 2025, 2027, 2028].map(wielkanoc)).toEqual(['2019-04-21', '2024-03-31', '2025-04-20', '2027-03-28', '2028-04-16']);
    expect(['2027-05-27', '2027-12-24', '2027-08-15', '2027-11-11', '2027-05-04'].map((d) => dzienWolny(d, dniWolne))).toEqual([true, true, true, true, false]);
    expect(dzienWolny('2024-12-24', dniWolne)).toBe(false);
  });
  test('miesiące o różnej długości', () => {
    expect([dodajMiesiace('2027-01-31', 1), dodajMiesiace('2027-03-31', -6), dodajMiesiace('2027-11-13', 3)]).toEqual(['2027-02-28', '2026-09-30', '2028-02-13']);
  });
  test('prawdziwe daty wyborów mieszczą się w oknach z przepisów', () => {
    for (const [typ, koniec, dzien] of [
      ['sejm', '2023-11-12', '2023-10-15'], ['senat', '2023-11-12', '2023-10-15'], ['prezydent', '2025-08-06', '2025-05-18'],
      ['sejmik', '2024-04-30', '2024-04-07'], ['rada-powiatu', '2024-04-30', '2024-04-07'], ['prezydent-miasta', '2024-04-30', '2024-04-07'],
    ] as const) {
      const o = ordynacja(reguly, typ, dzien);
      if (o.system === 'referendum') throw new Error();
      expect(dniWolneWOknie(oknoZwykle(o, koniec), dniWolne), typ).toContain(dzien);
    }
  });
  const sejm = ordynacjaTypu(reguly, 'sejm', '2027-01-01', 'listy-w-okregach');
  test('wybory 2027: niedziele do wyboru i ostatni dzień zarządzenia', () => {
    const okno = oknoZwykle(sejm, '2027-11-13');
    expect(okno.zarzadzenieDo).toBe('2027-08-15');
    expect(dniWolneWOknie(okno, dniWolne).filter(niedziela)).toEqual(['2027-10-17', '2027-10-24', '2027-10-31', '2027-11-07']);
  });
  test('przedterminowe: 45 dni po skróceniu kadencji; w PE ich nie ma', () => {
    expect(oknoPrzedterminowe(sejm, '2027-02-01', '2027-11-13')).toMatchObject({ do: '2027-03-18' });
    expect(oknoPrzedterminowe(ordynacjaTypu(reguly, 'pe', '2027-01-01', 'listy-krajowe'), '2027-02-01', '2029-06-01')).toBeNull();
  });
  test('miasto: pod koniec kadencji rada może zrezygnować, a w ostatnich 6 miesiącach wyborów nie ma', () => {
    const o = ordynacjaTypu(reguly, 'prezydent-miasta', '2027-01-01', 'dwie-tury');
    const koniec = '2029-04-30';
    expect(oknoPrzedterminowe(o, '2027-03-01', koniec)!.radaMozeZrezygnowac).toBeUndefined();
    expect(oknoPrzedterminowe(o, '2028-06-01', koniec)!.radaMozeZrezygnowac).toBe(true);
    expect(oknoPrzedterminowe(o, '2028-11-01', koniec)).toBeNull();
  });
  test('uzupełniające do Senatu: 3 miesiące, ale nie w pół roku przed terminem zarządzenia wyborów', () => {
    const senat = ordynacjaTypu(reguly, 'senat', '2027-01-01', 'okregi-jednomandatowe');
    expect(oknoUzupelniajace(senat, '2025-03-10', '2027-11-13')).toMatchObject({ do: '2025-06-10' });
    expect(oknoUzupelniajace(senat, '2027-01-05', '2027-11-13')!.do).toBe('2027-02-14');
    expect(oknoUzupelniajace(senat, '2027-03-01', '2027-11-13')).toBeNull();
    expect(oknoUzupelniajace(sejm, '2025-03-10', '2027-11-13')).toBeNull();
  });
});
