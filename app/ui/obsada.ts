/** Kto siedzi poza ławami: prezydium, rząd i goście. Wspólne dla schematu i sali 3D. */
import type { Widok, WidokParlamentu } from '../../engine/src/index.ts';

export type OsobaNaSali = WidokParlamentu['izby'][number]['sala'][number];
export type RodzajIzby = 0 | 1 | null;
export interface Funkcyjny { id: string; nazwa: string; partia: string; plec: 'k' | 'm'; wiek: number; rola: string; litera: string; /** Ma mandat w tej izbie. */ glosuje: boolean }

/** Komisja obraduje bez prezydium, a w drugiej izbie nie ma ław rządowych: jej członkowie w rządzie siedzą na swoich zwykłych miejscach. */
export function obsadaSali(ludzie: readonly OsobaNaSali[], izba: RodzajIzby, P: Widok['panstwo']) {
  if (izba === null) return { marszalek: null, sekretarze: [], rzad: [], galeria: [] };
  const naSali = new Set(ludzie.map((x) => x.id));
  const { osoba: m, izba: urzad } = P.marszalkowie[izba]!;
  const marszalek: Funkcyjny | null = m && { ...m, rola: urzad, litera: 'M', glosuje: naSali.has(m.id) };
  // Dwoje sekretarzy obrad z dwóch największych klubów, każde po swojej stronie sali
  const kluby = [...new Set(ludzie.map((x) => x.partia))];
  const licz = (p: string): number => ludzie.filter((x) => x.partia === p).length;
  const najwieksze = [...kluby].sort((a, b) => licz(b) - licz(a)).slice(0, 2);
  const sekretarze = kluby.filter((p) => najwieksze.includes(p)).flatMap((p): Funkcyjny[] => { const x = ludzie.filter((y) => y.partia === p && !y.znaki.length).at(-1); return x ? [{ ...x, rola: 'sekretarz obrad', litera: '', glosuje: true }] : []; });
  const rzad: Funkcyjny[] = izba === 1 ? [] : [...(P.szef ? [{ ...P.szef, rola: 'szef rządu', litera: 'P' }] : []), ...P.ministrowie.filter((x) => x.id !== P.szef?.id).map((x) => ({ ...x, rola: `minister (${x.resort.replace('Ministerstwo ', '')})`, litera: 'R' }))].filter((x) => x.id !== marszalek?.id).map((x) => ({ ...x, glosuje: naSali.has(x.id) }));
  const galeria: Funkcyjny[] = [{ ...P.glowa, rola: P.glowa.tytul, litera: '★', glosuje: false }, ...P.kancelaria.map((k) => ({ ...k, partia: '', rola: k.stanowisko, litera: '', glosuje: false }))];
  return { marszalek, sekretarze, rzad, galeria };
}
