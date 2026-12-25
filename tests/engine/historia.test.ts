import { describe, expect, test } from 'vitest';
import { csv, grupuj, krajoweListy, paczkaKraju } from '../../engine/node/dane.ts';
import { przelicz, sprawdzKandydatow, WYBORY, type Wybory } from '../../engine/node/historia.ts';

const { reguly } = paczkaKraju('pl');

describe('prawdziwe głosy dają oficjalne mandaty', () => {
  // Drugie pole: okręgi z równą liczbą głosów (remisy rozstrzygnięte przez PKW inaczej niż nasze losowanie: nie znamy liczby wygranych obwodów).
  const oczekiwane: Record<Wybory, [mandaty: number, remisyInaczej: number]> = {
    sejm2019: [460, 0], sejm2023: [460, 0], senat2019: [100, 0], senat2023: [100, 0], pe2019: [52, 0], pe2024: [53, 0],
    prezydent2020: [1, 0], prezydent2025: [1, 0], sejmik2018: [552, 0], sejmik2024: [552, 0],
    rada_powiatu2018: [6244, 0], rada_powiatu2024: [6170, 0], rada_miasta2018: [1711, 1], rada_miasta2024: [1685, 1],
    prezydent_miasta2018: [66, 0], prezydent_miasta2024: [66, 0],
  };
  test.each(Object.keys(WYBORY) as Wybory[])('%s', (id) => {
    const r = przelicz(id, reguly);
    // Gdańsk 2018, okręg 5: PKW usunęła z pliku skreślonego kandydata PiS razem z głosami, które liczyły się liście.
    const znane = id === 'rada_miasta2018' ? r.roznice.filter((x) => x.startsWith('2261 okręg 5,')) : [];
    expect(r.roznice.filter((x) => !znane.includes(x))).toEqual([]);
    expect(znane.length).toBe(id === 'rada_miasta2018' ? 2 : 0);
    expect([r.mandaty, r.losowe.length / 2]).toEqual(oczekiwane[id]);
  });

  const partie = (id: Wybory): Record<string, number> => {
    const partia = new Map(csv('wybory/komitety').filter((k) => k['wybory'] === id).map((k) => [k['komitet'], k['partia']!]));
    return Object.fromEntries(przelicz(id, reguly).ciala[0]!.wynik.komitety.filter((k) => k.mandaty).map((k) => [partia.get(k.id), k.mandaty]));
  };
  test('liczby z briefu', () => {
    expect(partie('sejm2023')).toEqual({ pis: 194, ko: 157, td: 65, lewica: 26, konfederacja: 18 });
    expect(partie('pe2024')).toEqual({ ko: 21, pis: 20, konfederacja: 6, td: 3, lewica: 3 });
  });
  test('mniejszość wzięła mandat w 2019 r. tylko dzięki zwolnieniu z progu', () => {
    expect(partie('sejm2019')['mn']).toBe(1);
  });
  test('prezydent: druga tura i zwycięzca', () => {
    expect(przelicz('prezydent2025', reguly).osoby[0]!.wybrany).toMatch(/^NAWROCKI/);
    expect(przelicz('prezydent2020', reguly).osoby[0]!.wybrany).toMatch(/DUDA$/);
  });
});

test.each(['sejm2019', 'sejm2023', 'pe2019', 'pe2024', 'sejmik2024', 'rada_powiatu2024', 'rada_miasta2024'])('z list wchodzą te same osoby: %s', (id) => {
  const w = sprawdzKandydatow(id);
  expect(w.roznice).toEqual([]);
  expect(w.mandatow).toBeGreaterThanOrEqual(52);
});

test.each(['sejm2019', 'sejm2023', 'pe2019', 'pe2024'])('głosy z powiatów i głosy na kandydatów zgadzają się w okręgach: %s', (id) => {
  const kandydaci = grupuj(csv('wybory/kandydaci').filter((k) => k['wybory'] === id), (k) => `${k['okreg']} ${k['komitet']}`);
  let mniejsze = 0;
  for (const o of krajoweListy(id).okregi) {
    for (const l of o.listy) {
      const suma = (kandydaci.get(`${o.id} ${l.id}`) ?? []).reduce((s, x) => s + Number(x['glosy']), 0);
      // Lista może mieć więcej głosów niż jej kandydaci: głosy na osoby skreślone po druku kart liczą się liście.
      expect(suma, `${o.id} ${l.id}`).toBeLessThanOrEqual(l.glosy);
      if (suma < l.glosy) mniejsze++;
    }
  }
  expect(mniejsze).toBeLessThanOrEqual(6);
});

test('wszystkie wybory razem liczą się szybciej niż limit nocy wyborczej (3 s)', () => {
  const start = performance.now();
  for (const id of Object.keys(WYBORY) as Wybory[]) przelicz(id, reguly);
  expect(performance.now() - start).toBeLessThan(3000);
});
