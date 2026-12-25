/** Urząd głowy państwa: współpracownicy, których widać w galerii i na ekranie „Kto jest kim”. */
import { losujPolityka, zacznij } from './osoby.ts';
import { nazwaOsoby, type StanGry, type Swiat } from './stan.ts';

/** Nowa głowa państwa przychodzi z własnymi ludźmi. Urzędnicy nie zasiadają w izbach. */
export function obsadzKancelarie(w: Swiat, s: StanGry): void {
  const zajete = new Set([...s.osoby, ...s.partie.map((p) => p.lider), s.glowa].map(nazwaOsoby));
  s.glowa.kancelaria = {};
  for (const x of w.t.kraj.ustroj.kancelaria) {
    const o = losujPolityka(w, s.ziarno, `kancelaria/${s.glowa.id}/${s.data}/${x.id}`, zajete);
    zajete.add(nazwaOsoby(o));
    zacznij(o, x.nazwa, s.data);
    s.glowa.kancelaria[x.id] = o;
  }
}
