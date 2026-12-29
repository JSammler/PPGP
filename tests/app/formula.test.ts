import { describe, expect, test } from 'vitest';
import { ogloszenie, przebieg, wezwania, type Glosowane } from '../../app/ui/formula.ts';
import { chwilaGlosu, koniecRundy } from '../../app/ui/format.ts';

const g = (x: Partial<Glosowane>): Glosowane => ({ sprawa: 'Pełny parytet na listach', izba: 0, druk: 1, za: 189, przeciw: 234, wstrzymalo: 17, przyjete: false, ...x });
describe('formuła marszałka', () => {
  test('ustawa w Sejmie i w Senacie', () => {
    expect(wezwania(g({}))).toEqual(['Kto z Pań i Panów Posłów jest za przyjęciem ustawy „Pełny parytet na listach”, zechce podnieść rękę i nacisnąć przycisk.', 'Kto jest przeciw?', 'Kto się wstrzymał?']);
    expect(ogloszenie(g({}))).toBe('Za głosowało 189, przeciwko 234, wstrzymało się 17. Sejm ustawę odrzucił.');
    expect(wezwania(g({ izba: 1 }))[0]).toContain('Pań i Panów Senatorów');
    expect(ogloszenie(g({ izba: 1, przyjete: true }))).toContain('Senat ustawę przyjął.');
  });
  test('budżet nie powtarza słowa „ustawa”', () => expect(wezwania(g({ sprawa: 'Ustawa budżetowa na 2027 r.' }))[0]).toContain('za przyjęciem projektu „Ustawa budżetowa na 2027 r.”,'));
  test('stanowisko Senatu i weto mają odwrócony albo inny sens', () => {
    const s = g({ sprawa: 'Kolej: szybciej: odrzucenie stanowiska Senatu' });
    expect(wezwania(s)[0]).toContain('za odrzuceniem stanowiska Senatu do ustawy „Kolej: szybciej”,');
    expect(ogloszenie(s)).toContain('Sejm stanowisko Senatu przyjął.');
    expect(ogloszenie({ ...s, przyjete: true })).toContain('Sejm stanowisko Senatu odrzucił.');
    expect(ogloszenie(g({ sprawa: 'X: ponowne uchwalenie po wecie' }))).toContain('Sejm nie uchwalił ustawy ponownie.');
  });
  test('komisja, wniosek i wybór osoby', () => {
    expect(wezwania(g({ komisja: 'k', sprawa: 'Komisja Ustawodawcza: X' }))[0]).toContain('za poparciem ustawy „X”,');
    expect(ogloszenie(g({ komisja: 'k', sprawa: 'Komisja Ustawodawcza: X' }))).toContain('Komisja projekt odrzuciła.');
    expect(ogloszenie(g({ druk: null, sprawa: 'Skrócenie kadencji' }))).toContain('Sejm wniosek odrzucił.');
    const w = g({ druk: null, przyjete: true, kandydaci: [{ nazwa: 'A', glosy: 10 }, { nazwa: 'B', glosy: 240 }] });
    expect(wezwania(w)).toHaveLength(1);
    expect(ogloszenie(w)).toContain('Sejm dokonał wyboru: B.');
  });
  test('głosy zapalają się rundami, a na końcu są wszystkie', () => {
    for (const id of ['a', 'b7', 'xyz']) {
      expect(chwilaGlosu(id, 'z')).toBeLessThanOrEqual(koniecRundy('z'));
      expect(chwilaGlosu(id, 'p')).toBeGreaterThan(koniecRundy('z'));
      expect(chwilaGlosu(id, 'w')).toBeGreaterThan(koniecRundy('p'));
      for (const k of ['z', 'p', 'w', '0']) expect(chwilaGlosu(id, k)).toBeLessThanOrEqual(1);
    }
    let [byl, runda] = [0, 0];
    for (let t = 0; t < 12_000; t += 100) { const p = przebieg(t, false); expect(p.czesc).toBeGreaterThanOrEqual(byl); expect(p.runda).toBeGreaterThanOrEqual(runda); [byl, runda] = [p.czesc, p.runda]; }
    expect(byl).toBe(1);
    expect(przebieg(3000, false)).toEqual({ czesc: 0, runda: 0 });
  });
});
