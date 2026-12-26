/** Archiwum wyborów każdego rodzaju i wieczór wyborczy odtwarzany z zapisanych głosów. */
import { normalna, strumien } from '../losowosc.ts';
import { dhondt } from '../podzial.ts';
import { ordynacjaTypu } from '../reguly.ts';
import { nazwaListy, porozumienie, skrotListy } from './listy.ts';
import { partia, type Arena, type ListaWyniku, type Porozumienie, type RodzajWyborow, type StanGry, type Swiat, type WynikArchiwalny } from './stan.ts';

export interface Blok { id: string; nazwa: string; skrot: string; czlonkowie: string[]; forma: ListaWyniku['forma']; kolor: string; umowa?: Porozumienie }
/** Listy na danej arenie: wspólne z umów, reszta osobno. Kolejność zależy tylko od podanych partii. */
export function listyAreny(s: StanGry, arena: Arena, partie: readonly string[]): Blok[] {
  const wynik: Blok[] = [];
  const zajete = new Set<string>();
  for (const id of partie) {
    if (zajete.has(id)) continue;
    const k = porozumienie(s, arena, id);
    const czlonkowie = k ? k.czlonkowie.filter((x) => partie.includes(x)) : [id];
    czlonkowie.forEach((x) => zajete.add(x));
    const p = partia(s, k?.gospodarz ?? id);
    wynik.push(k && czlonkowie.length > 1 ? { id: k.forma === 'lista' ? k.gospodarz : `koalicja-${k.gospodarz}`, nazwa: nazwaListy(s, k), skrot: skrotListy(s, k), czlonkowie, forma: k.forma, kolor: p.kolor, umowa: k } : { id, nazwa: partia(s, id).nazwa, skrot: partia(s, id).skrot, czlonkowie: [id], forma: 'komitet', kolor: partia(s, id).kolor });
  }
  return wynik;
}

const PELNYCH = 8;
/** Dopisuje wynik do archiwum i ustawia wieczór wyborczy, który gracz zobaczy po turze. */
export function zapiszWynik(w: Swiat, s: StanGry, x: Omit<WynikArchiwalny, 'id' | 'exit' | 'kolejnosc' | 'regiony'> & { jednostki: number[][] }, wieczor = true): void {
  const id = `${x.rodzaj}/${x.data}${x.tura ? `/${x.tura}` : ''}`;
  const j = w.t.model.jednostki;
  const regiony: WynikArchiwalny['regiony'] = {};
  x.jednostki.forEach((g, d) => { const r = (regiony[j[d]!.woj || 'zagranica'] ??= x.listy.map(() => 0)); g.forEach((v, i) => { r[i]! += v; }); });
  const los = strumien(s.ziarno, `exit/${id}`);
  const surowy = x.listy.map((l) => Math.max(0.0005, l.procent / 100 + 0.02 * Math.sqrt(l.procent / 100) * normalna(los)));
  const razem = surowy.reduce((a, b) => a + b, 0) || 1;
  const kolejnosc = x.jednostki.map((g, d) => [Math.log(1 + g.reduce((a, b) => a + b, 0)) + 0.45 * normalna(los), d] as const).sort((a, b) => a[0] - b[0]).map(([, d]) => d);
  s.wyniki.push({ ...x, id, jednostki: x.jednostki.map((g) => g.map(Math.round)), regiony: Object.fromEntries(Object.entries(regiony).map(([k, g]) => [k, g.map(Math.round)])), exit: surowy.map((v) => v / razem), kolejnosc });
  // Głosy z każdego powiatu zostają tylko z ostatnich wyborów, starsze mają sumy województw
  for (const y of s.wyniki.slice(0, -PELNYCH)) { delete y.jednostki; y.kolejnosc = []; }
  if (wieczor) s.wieczory.push(id);
}

export interface KlatkaOgolna { policzono: number; jednostek: number; procent: number[]; mandaty: number[] | null }
export interface WieczorOgolny { wynik: WynikArchiwalny; klatki: KlatkaOgolna[]; /** Lista prowadząca w jednostce, według kolejności jednostek modelu; null w starych wyborach. */ zwyciezcy: number[] | null }
export function wieczorOgolny(w: Swiat, s: StanGry, id: string, ile = 24): WieczorOgolny {
  const x = s.wyniki.find((y) => y.id === id);
  if (!x) throw new Error(`Nieznane wybory: ${id}`);
  const g = x.jednostki ?? Object.values(x.regiony);
  const kolejnosc = x.kolejnosc.length ? x.kolejnosc : g.map((_, i) => i);
  const wszystkie = g.reduce((a, r) => a + r.reduce((b, v) => b + v, 0), 0) || 1;
  const n = Math.min(ile, g.length);
  const podziel = (procent: readonly number[]): number[] | null => {
    if (x.rodzaj !== 'unia') return null;
    const o = ordynacjaTypu(w.reguly(s).wybory, w.t.unia.ordynacja, x.data, 'listy-krajowe');
    const m = dhondt(x.listy.flatMap((l, i) => (procent[i]! >= (l.forma === 'koalicja' ? o.prog.koalicja : o.prog.komitet) ? [{ id: l.id, glosy: Math.round(1e6 * procent[i]!) }] : [])), x.listy.reduce((a, l) => a + (l.mandaty ?? 0), 0), { los: strumien(s.ziarno, `wieczor/${id}`), protokol: [] });
    return x.listy.map((l) => m.get(l.id) ?? 0);
  };
  const klatki = Array.from({ length: n + 1 }, (_, k): KlatkaOgolna => {
    const jednostek = k === n ? g.length : Math.round(g.length * (k / n) ** 0.85);
    const suma = x.listy.map((_l, i) => { let a = 0; for (let q = 0; q < jednostek; q++) a += g[kolejnosc[q]!]![i]!; return a; });
    const razem = suma.reduce((a, b) => a + b, 0);
    const procent = k === n ? x.listy.map((l) => l.procent) : razem ? suma.map((v) => (100 * v) / razem) : x.exit.map((v) => 100 * v);
    // Prognoza mandatów w studiu waży spływające głosy z exit poll
    const u = razem / wszystkie;
    return { policzono: k === n ? 1 : u, jednostek, procent, mandaty: k === n ? (x.listy.some((l) => l.mandaty !== null) ? x.listy.map((l) => l.mandaty ?? 0) : null) : podziel(procent.map((v, i) => u * v + (1 - u) * 100 * x.exit[i]!)) };
  });
  return { wynik: x, klatki, zwyciezcy: x.jednostki ? x.jednostki.map((r) => r.indexOf(Math.max(...r))) : null };
}
export const NAZWY_WYBOROW: Readonly<Record<RodzajWyborow, string>> = { parlament: 'Wybory parlamentarne', samorzad: 'Wybory samorządowe', unia: 'Wybory do Parlamentu Europejskiego', glowa: 'Wybory prezydenckie' };
