/** Wspólna miara ruchliwości partii. Ten sam kod liczy prawdziwe sondaże i sondaże z gry, więc liczby można porównywać. */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Miesiąc po miesiącu, w procentach; null, gdy brakuje co najmniej dwóch badań. */
export type Serie = Record<string, (number | null)[]>;
export const KOSZE = [['<5', 0.7, 5], ['5-10', 5, 10], ['10-20', 10, 20], ['20+', 20, 101]] as const;
export const OKRESY = [1, 6, 12, 24, 48] as const;
export interface Upadek { partia: string; szczyt: number; dno: number; /** Miesiące od szczytu do połowy. */ polowa: number }
export interface Miary { lata: number; /** Suma lat, w których działały partie do 12%: im więcej małych partii, tym więcej okazji do wybicia. */ male: number; /** Efektywna liczba partii (Laakso i Taagepera), rok po roku. */ enp: number[]; zmiany: Record<string, number[]>; duze: Record<number, number[]>; wybicia: { partia: string; z: number; na: number; t: number }[]; upadki: Upadek[]; rzad: number[]; opozycja: number[] }

const srednia = (x: readonly number[]): number => x.reduce((a, b) => a + b, 0) / x.length;
export const odchylenie = (x: readonly number[]): number => { const m = srednia(x); return Math.sqrt(srednia(x.map((v) => (v - m) ** 2))); };
export const polowa = (x: readonly number[]): number => x.filter((v) => v < 0.5).length / Math.max(1, x.length);

export function zmierz(serie: Serie, miesiecy: number, wRzadzie?: (partia: string, t: number) => boolean): Miary {
  const m: Miary = { lata: miesiecy / 12, male: 0, enp: [], zmiany: {}, duze: Object.fromEntries(OKRESY.map((h) => [h, []])), wybicia: [], upadki: [], rzad: [], opozycja: [] };
  for (const [partia, x] of Object.entries(serie)) {
    for (const h of OKRESY) for (let t = 0; t + h < x.length; t++) {
      const [a, b] = [x[t], x[t + h]];
      if (a == null || b == null || a < 0.7) continue;
      const r = Math.max(b, 0.2) / a;
      const k = KOSZE.find(([, od, do_]) => a >= od && a < do_)!;
      (m.zmiany[`${h}/${k[0]}`] ??= []).push(Math.log(r));
      if (a >= 18) { m.duze[h]!.push(r); if (h === 48 && wRzadzie) {
        // Rola partii w tych czterech latach, a nie w ich pierwszym miesiącu: w danych wyborczych też liczy się rząd sprzed głosowania
        const ile = Array.from({ length: h }, (_, i) => Number(wRzadzie(partia, t + i))).reduce((a2, b2) => a2 + b2, 0) / h;
        if (ile >= 0.6) m.rzad.push(r); else if (ile <= 0.4) m.opozycja.push(r);
      }  }
    }
    m.male += x.filter((v) => v != null && v >= 0.7 && v < 12).length / 12;
    // Wybicie: co najmniej 1,8 raza w pół roku, do 7% i więcej; następne liczymy dopiero po roku
    for (let t = 0, od = 0; t < x.length; t++) {
      const b = x[t];
      if (t < od || b == null || b < 7) continue;
      const przed = x.slice(Math.max(0, t - 6), t).filter((v): v is number => v != null && v >= 0.7);
      if (przed.length && b / Math.min(...przed) >= 1.8) { m.wybicia.push({ partia, z: Math.min(...przed), na: b, t }); od = t + 12; }
    }
    // Upadek: średnia z pół roku spada poniżej połowy najwyższej (od 18%)
    const gladkie = x.map((_, t) => { const y = x.slice(Math.max(0, t - 5), t + 1).filter((v): v is number => v != null); return y.length >= 3 ? srednia(y) : null; });
    let [szczyt, kiedy, dol] = [0, 0, 0];
    for (let t = 0; t < gladkie.length; t++) {
      const v = gladkie[t];
      if (v == null) continue;
      // Po upadku nowy szczyt liczymy dopiero od odbicia: długi zjazd to jeden upadek, nie dwa
      if (dol && v < 1.25 * dol) { dol = Math.min(dol, v); continue; }
      dol = 0;
      if (v > szczyt) [szczyt, kiedy] = [v, t];
      else if (szczyt >= 18 && v < szczyt / 2) { m.upadki.push({ partia, szczyt, dno: Math.min(...gladkie.slice(t, t + 60).filter((y): y is number => y != null)), polowa: t - kiedy }); [szczyt, kiedy, dol] = [0, 0, v]; }
    }
  }
  for (let t = 5; t < miesiecy; t += 12) {
    const x = Object.values(serie).flatMap((y) => y[t] ?? []);
    const razem = x.reduce((a, b) => a + b, 0);
    if (razem > 60) m.enp.push(1 / x.reduce((a, b) => a + (b / razem) ** 2, 0));
  }
  return m;
}
export function polacz(l: readonly Miary[]): Miary {
  const w = zmierz({}, 0);
  for (const x of l) {
    w.lata += x.lata; w.male += x.male; w.enp.push(...x.enp); w.wybicia.push(...x.wybicia); w.upadki.push(...x.upadki);
    for (const y of x.rzad) w.rzad.push(y);
    for (const y of x.opozycja) w.opozycja.push(y);
    for (const [k, v] of Object.entries(x.zmiany)) for (const y of v) (w.zmiany[k] ??= []).push(y);
    for (const h of OKRESY) for (const y of x.duze[h]!) w.duze[h]!.push(y);
  }
  return w;
}

/** Zjednoczenia i rozpady list zmieniają słupek z dnia na dzień, choć wyborcy zostają na miejscu: w tych miesiącach zaczynamy serię od nowa. */
const ZERWANIA: Record<string, readonly string[]> = { lewica: ['2006-09', '2008-04', '2015-07', '2019-07'], psl: ['2019-08', '2023-04', '2025-06'], pl2050: ['2020-09', '2023-04', '2025-06'], pis: ['2014-07'], razem: ['2019-07', '2024-10'], ko: ['2019-07'] };
const wczytaj = (p: string): string => readFileSync(fileURLToPath(new URL(`../../data/processed/polityka/${p}`, import.meta.url)), 'utf8');
export function polska(): { serie: Serie; miesiecy: number } {
  const w = wczytaj('sondaze_miesieczne.csv').trim().split('\n').slice(1).map((l) => l.split(','));
  const nr = (m: string): number => 12 * Number(m.slice(0, 4)) + Number(m.slice(5, 7)) - 1;
  const od = Math.min(...w.map((x) => nr(x[0]!)));
  const miesiecy = Math.max(...w.map((x) => nr(x[0]!))) - od + 1;
  const serie: Serie = {};
  for (const [m, p, u] of w as [string, string, string][]) {
    const czesc = (ZERWANIA[p] ?? []).filter((z) => z <= m).length;
    (serie[czesc ? `${p}#${czesc}` : p] ??= Array<number | null>(miesiecy).fill(null))[nr(m) - od] = Number(u);
  }
  return { serie, miesiecy };
}
export const europa = (): { duze_partie_od_18: Record<string, { stracila_ponad_polowe: number }>; zmiany_miedzy_wyborami: Record<string, Record<string, { odchylenie_log: number }>> } => JSON.parse(wczytaj('upadki_partii.json')) as never;
