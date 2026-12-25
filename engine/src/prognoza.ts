/** Głosy w wieczór wyborczy oraz prognoza „gdyby wybory były dziś”. */
import { policzPoparcie, pusteSkutki, udzialy, type Model, type Poparcie } from './elektorat.ts';
import { normalna, strumien, type Los } from './losowosc.ts';
import { naLogarytm } from './sondaze.ts';
import { podzielWOkregach, type Komitet, type WynikOkregu } from './wybory.ts';
import type { OrdynacjaTypu } from './reguly.ts';

/** Losowe pole przestrzenne: jednostki położone blisko siebie mylą się w tę samą stronę. Kowariancja = exp(-odległość / zasięg). */
export function polePrzestrzenne(m: Model): (los: Los) => Float64Array {
  const j = m.dane.jednostki;
  const D = j.length;
  const L = new Float64Array(D * D);
  const kow = (a: number, b: number): number => {
    if (a === b) return 1;
    const [p, q] = [j[a]!, j[b]!];
    return p.x === null || q.x === null ? 0 : Math.exp(-Math.hypot(p.x - q.x, p.y! - q.y!) / m.dane.bledy.zasiegKm);
  };
  for (let a = 0; a < D; a++) {
    for (let b = 0; b <= a; b++) {
      let s = kow(a, b);
      for (let i = 0; i < b; i++) s -= L[a * D + i]! * L[b * D + i]!;
      L[a * D + b] = a === b ? Math.sqrt(Math.max(s, 1e-9)) : s / L[b * D + b]!;
    }
  }
  return (los) => {
    const z = Float64Array.from({ length: D }, () => normalna(los));
    const wynik = new Float64Array(D);
    for (let a = 0; a < D; a++) for (let b = 0; b <= a; b++) wynik[a]! += L[a * D + b]! * z[b]!;
    return wynik;
  };
}

/** Udziały w jednostkach z dodanym błędem regionalnym i lokalnym. Głosy w jednostce się nie zmieniają, zmienia się ich podział. */
function zBledemTerenu(m: Model, glosy: Float64Array, pole: (los: Los) => Float64Array, los: (partia: string) => Los): Float64Array {
  const { D, P } = m;
  const kraj = udzialy(m, glosy);
  const wynik = new Float64Array(glosy.length);
  for (let p = 0; p < P; p++) {
    const l = los(m.partie[p]!);
    const region = pole(l);
    const [sr, sl] = [naLogarytm(m.dane.bledy.region, kraj[p]!), naLogarytm(m.dane.bledy.lokalny, kraj[p]!)];
    for (let d = 0; d < D; d++) wynik[d * P + p] = glosy[d * P + p]! * Math.exp(sr * region[d]! + sl * normalna(l) - (sr * sr + sl * sl) / 2);
  }
  for (let d = 0; d < D; d++) {
    let [bylo, jest] = [0, 0];
    for (let p = 0; p < P; p++) { bylo += glosy[d * P + p]!; jest += wynik[d * P + p]!; }
    if (jest) for (let p = 0; p < P; p++) wynik[d * P + p]! *= bylo / jest;
  }
  return wynik;
}

/** Zaokrągla głosy do całkowitych, zachowując sumę w jednostce. */
function calkowite(m: Model, x: Float64Array): number[] {
  const wynik = new Array<number>(x.length);
  for (let d = 0; d < m.D; d++) {
    let [dokladnie, dano] = [0, 0];
    for (let p = 0; p < m.P; p++) {
      dokladnie += x[d * m.P + p]!;
      dano += wynik[d * m.P + p] = Math.max(0, Math.round(dokladnie) - dano);
    }
  }
  return wynik;
}

/** Prawdziwe głosy w dniu wyborów: poparcie z modelu i to, czego model nie przewidzi. */
export function oddajGlosy(m: Model, poparcie: Poparcie, pole: (los: Los) => Float64Array, ziarno: string | number, wybory: string): number[] {
  return calkowite(m, zBledemTerenu(m, poparcie.glosy, pole, (p) => strumien(ziarno, `wybory/${wybory}/${p}`)));
}

/** Zbiera głosy z jednostek w okręgi. */
export function wOkregach(m: Model, glosy: readonly number[], okregi: ReadonlyMap<string, number>, startuja: ReadonlySet<string>, sklady?: ReadonlyMap<string, readonly string[]>): WynikOkregu[] {
  const poOkregu = new Map([...okregi].map(([id]) => [id, new Array<number>(m.P).fill(0)]));
  m.dane.jednostki.forEach((j, d) => {
    const o = poOkregu.get(j.okreg);
    if (!o) throw new Error(`Jednostka ${j.id}: nie ma okręgu ${j.okreg}`);
    for (let p = 0; p < m.P; p++) o[p]! += glosy[d * m.P + p]!;
  });
  return [...poOkregu].map(([id, g]) => ({ id, mandaty: okregi.get(id)!, listy: sklady ? [...sklady].map(([k, partie]) => ({ id: k, glosy: partie.reduce((s, p) => s + g[m.indeks.get(p)!]!, 0) })) : m.partie.flatMap((p, i) => (startuja.has(p) ? [{ id: p, glosy: g[i]! }] : [])) }));
}

export interface PrognozaPartii {
  id: string;
  /** Mediana i granice przedziału 90%. */
  glosy: [number, number, number];
  mandaty: [number, number, number];
  szansaNaProg: number;
}
export interface Prognoza {
  partie: PrognozaPartii[];
  losowania: number;
  /** Szansa, że podane partie mają razem co najmniej `ile` mandatów. */
  szansaWiekszosci(partie: readonly string[], ile: number): number;
}

/** Rozkład poparcia po jednostkach dopasowany do średniej sondaży. Korzysta tylko z wiedzy jawnej: sondaży i znanej geografii. */
function geografiaZSondazy(m: Model, sondaze: Readonly<Record<string, number>>, rodzaj: string) {
  const baza = policzPoparcie(m, pusteSkutki(m), rodzaj).glosy;
  const cel = m.partie.map((p) => Math.max(sondaze[p] ?? 0, 1e-4));
  const glosyJednostki = m.dane.jednostki.map((_, d) => { let s = 0; for (let p = 0; p < m.P; p++) s += baza[d * m.P + p]!; return s; });
  const a = m.partie.map(() => 0);
  const przesun = (cele: readonly number[], obroty: number): Float64Array => {
    const x = new Float64Array(baza.length);
    for (let i = 0; i < obroty; i++) {
      const e = a.map(Math.exp);
      const razem = new Array<number>(m.P).fill(0);
      for (let d = 0; d < m.D; d++) {
        let s = 0;
        for (let p = 0; p < m.P; p++) s += x[d * m.P + p] = baza[d * m.P + p]! * e[p]!;
        for (let p = 0; p < m.P; p++) razem[p]! += x[d * m.P + p]! *= s ? glosyJednostki[d]! / s : 0;
      }
      const suma = razem.reduce((q, v) => q + v, 0);
      const suma2 = cele.reduce((q, v) => q + v, 0);
      for (let p = 0; p < m.P; p++) if (razem[p]) a[p]! += Math.log(cele[p]! / suma2) - Math.log(razem[p]! / suma);
    }
    return x;
  };
  return { przesun, cel, a };
}
/** Szacowane głosy [jednostka][partia] na podstawie średniej sondaży. */
export const mapaZSondazy = (m: Model, sondaze: Readonly<Record<string, number>>, rodzaj: string): Float64Array => {
  const g = geografiaZSondazy(m, sondaze, rodzaj);
  return g.przesun(g.cel, 60);
};

/**
 * „Gdyby wybory były dziś”: wychodzi wyłącznie ze średniej sondaży i znanej geografii poparcia, nigdy z prawdziwego stanu gry.
 * Losuje błąd krajowy, regionalny i lokalny, a każde losowanie przelicza na mandaty prawdziwą ordynacją.
 */
export function prognozuj(
  m: Model, sondaze: Readonly<Record<string, number>>, o: {
    ordynacja: Pick<OrdynacjaTypu<'listy-w-okregach'>, 'prog' | 'progZapasowy' | 'zwolnienieMniejszosci'>;
    okregi: ReadonlyMap<string, number>; komitety: readonly Komitet[]; rodzaj: string;
    pole: (los: Los) => Float64Array; ziarno: string | number; losowania?: number;
    /** Wspólne listy: komitet -> partie, których głosy zbiera. Domyślnie każdy komitet to jedna partia o tym samym identyfikatorze. */
    sklady?: ReadonlyMap<string, readonly string[]>;
  },
): Prognoza {
  const N = o.losowania ?? 1000;
  const { przesun, cel, a } = geografiaZSondazy(m, sondaze, o.rodzaj);
  const startuja = new Set(o.komitety.map((k) => k.id));
  const mandaty = o.komitety.map(() => [] as number[]);
  const procenty = o.komitety.map(() => [] as number[]);
  const wejscia = o.komitety.map(() => 0);
  przesun(cel, 60);
  const srodek = [...a];
  for (let i = 0; i < N; i++) {
    const losKraj = strumien(o.ziarno, `prognoza/kraj/${i}`);
    const cele = cel.map((u) => u * Math.exp(naLogarytm(m.dane.bledy.kraj, u) * normalna(losKraj)));
    a.splice(0, a.length, ...srodek);
    const g = calkowite(m, zBledemTerenu(m, przesun(cele, 8), o.pole, (p) => strumien(o.ziarno, `prognoza/teren/${i}/${p}`)));
    const w = podzielWOkregach(o.ordynacja, o.komitety, wOkregach(m, g, o.okregi, startuja, o.sklady), strumien(o.ziarno, `prognoza/remisy/${i}`));
    w.komitety.forEach((k, j) => { mandaty[j]!.push(k.mandaty); procenty[j]!.push(k.procent); if (k.dopuszczony) wejscia[j]!++; });
  }
  const przedzial = (x: readonly number[]): [number, number, number] => {
    const s = [...x].sort((p, q) => p - q);
    const kw = (q: number): number => s[Math.min(s.length - 1, Math.floor(q * s.length))]!;
    return [kw(0.5), kw(0.05), kw(0.95)];
  };
  return {
    losowania: N,
    partie: o.komitety.map((k, j) => ({ id: k.id, glosy: przedzial(procenty[j]!), mandaty: przedzial(mandaty[j]!), szansaNaProg: wejscia[j]! / N })),
    szansaWiekszosci: (partie, ile) => {
      const idx = partie.map((p) => {
        const j = o.komitety.findIndex((k) => k.id === p);
        if (j < 0) throw new Error(`Komitet nie startuje: ${p}`);
        return j;
      });
      let n = 0;
      for (let i = 0; i < N; i++) if (idx.reduce((s, j) => s + mandaty[j]![i]!, 0) >= ile) n++;
      return n / N;
    },
  };
}
