/** Małe wspólne reguły decyzji strategicznych, z których korzystają przepływy i głosowania. */
export const wJednymKole = (s: StanGry, a: string, b: string): boolean => !!s.wspolneKolo && a !== b && s.wspolneKolo.czlonkowie.includes(a) && s.wspolneKolo.czlonkowie.includes(b);
/** Kto celuje w wyborców jednej partii, zbiera u niej więcej, a gdzie indziej mniej. Dotyczy gracza i planów rywali. */
import type { StanGry } from './stan.ts';

export function celowanie(s: StanGry, a: string, b: string): number {
  if (b === s.gracz) { const c = s.strategia?.celownik; return c ? (c.partia === a ? 1.9 : 0.72) : 1; }
  const p = s.ludzie?.plany[b];
  return p?.cel ? (p.cel === a ? (p.skontrowany ? 1.1 : 1.6) : 0.85) : 1;
}
