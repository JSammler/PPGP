/** Średnie poglądy wyborców i ważne liczby, z których korzysta kilka modułów. */
import { srednia } from './sondazeGry.ts';
import { grajace, type StanGry, type Swiat } from './stan.ts';

/** Średni pogląd wyborców na osi, 1-7. */
export function opiniaKraju(w: Swiat, s: StanGry, os: string): number {
  const o = w.t.model.osie.indexOf(os);
  return w.t.model.poglady.reduce((a, x, i) => a + x[o]! + s.spoleczenstwo.opinie[i]![o]!, 0) / w.t.model.typy.length;
}
export const pozycjaPartii = (w: Swiat, s: StanGry, id: string, os: string): number => s.nastroje.pozycje[id]?.[w.t.model.osie.indexOf(os)] ?? 4;
/** Udziały partii w sondażach, sprowadzone do sumy 1 między partiami, które grają. */
export function udzialySondazowe(w: Swiat, s: StanGry): Record<string, number> {
  const sr = srednia(w, s);
  const p = grajace(w, s).map((x) => [x.id, sr[x.id] ?? 0] as const);
  const suma = p.reduce((a, [, v]) => a + v, 0) || 1;
  return Object.fromEntries(p.map(([k, v]) => [k, v / suma]));
}
