import { expect, test } from 'vitest';
import { potrzeba } from '../../engine/src/gra/glosowania.ts';

test('próg to liczba głosów, przy której wniosek naprawdę przechodzi', () => {
  // 152 za i 308 przeciw: wystarczy przekonać 79 osób, a nie zebrać 309 głosów
  expect(potrzeba({ typ: 'zwykla' }, 152, 308, 0, 460)).toBe(231);
  expect(potrzeba({ typ: 'zwykla' }, 266, 194, 0, 460)).toBe(231);
  for (let za = 0; za <= 20; za++) for (let przeciw = 0; przeciw <= 20; przeciw++) for (const wstrzymalo of [0, 1, 4]) {
    expect(za >= potrzeba({ typ: 'zwykla' }, za, przeciw, wstrzymalo, 60)).toBe(za > przeciw);
    expect(za >= potrzeba({ typ: 'bezwzgledna' }, za, przeciw, wstrzymalo, 60)).toBe(za > przeciw + wstrzymalo);
  }
});
