/** Porównuje ruchliwość sondaży w grze z prawdziwymi sondażami 2011-2026: npm run realizm -- --gier 8 --od 0 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as E from '../src/index.ts';
import { surowaTresc } from './gra.ts';

const arg = (n: string, d: number): number => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? d : Number(process.argv[i + 1]); };
const w = new E.Swiat(E.Tresc.parse(surowaTresc()));
const KOSZE = [['<5', 0.7, 5], ['5-10', 5, 10], ['10-20', 10, 20], ['20+', 20, 101]] as const;
const PARTIE = ['ko', 'pis', 'konfederacja', 'lewica', 'psl', 'razem', 'kkp', 'rozwoj_plus', 'pl2050'];
const zmiany: Record<string, number[]> = {};
const wybicia: { partia: string; z: number; na: number; tydzien: number; gra: number }[] = [];
const [gier, od, tygodni] = [arg('gier', 8), arg('od', 0), arg('tygodni', 208)];
let ponad20 = 0;
for (let g = od; g < od + gier; g++) {
  const gracz = PARTIE[g % PARTIE.length]!;
  const s = E.nowaGra(w, `realizm${g}`, { rodzaj: 'istniejaca', partia: gracz });
  const seria: Record<string, number[]> = {};
  let ost = -1;
  for (let i = 0; s.tydzien < tygodni && i < 900; i++) {
    for (const x of [...s.sprawy]) E.rozstrzygnijSprawe(w, s, x.klucz, x.domyslna);
    E.przebiegTury(w, s);
    if (s.dzien === 0 && s.tydzien !== ost && s.tydzien % 4 === 0) { ost = s.tydzien; const sr = E.srednia(w, s); for (const p of E.grajace(w, s)) (seria[p.id] ??= []).push(100 * (sr[p.id] ?? 0)); }
  }
  let duza = false;
  for (const [p, x] of Object.entries(seria)) {
    for (const [ile, h] of [['1', 1], ['6', 6], ['12', 13]] as const) for (let t = 0; t + h < x.length; t++) for (const [k, a, b] of KOSZE) if (x[t]! >= a && x[t]! < b && x[t + h]! > 0.2) (zmiany[`${ile} mies. ${k}`] ??= []).push(Math.log(x[t + h]! / x[t]!));
    let naj = { r: 1, t: 0, u: 0 };
    for (let t = 0; t < x.length; t++) for (let h = 1; h <= 6 && t + h < x.length; h++) if (x[t + h]! >= 7 && x[t]! >= 0.7 && x[t + h]! / x[t]! > naj.r) naj = { r: x[t + h]! / x[t]!, t, u: t + h };
    if (naj.r >= 1.8) wybicia.push({ partia: p, z: +x[naj.t]!.toFixed(1), na: +x[naj.u]!.toFixed(1), tydzien: naj.t * 4, gra: g });
    if (x[0]! < 10 && Math.max(...x) > 20) duza = true;
  }
  ponad20 += duza ? 1 : 0;
}
const sd = (x: number[]): number => { const m = x.reduce((a, b) => a + b, 0) / x.length; return Math.sqrt(x.reduce((a, b) => a + (b - m) ** 2, 0) / x.length); };
const dane = JSON.parse(readFileSync(fileURLToPath(new URL('../../data/processed/polityka/zmiennosc_sondazy.json', import.meta.url)), 'utf8')) as { odchylenie: Record<string, number> };
console.log('Odchylenie zmiany poparcia (logarytm)');
for (const k of Object.keys(dane.odchylenie)) console.log(k.padEnd(16), 'prawdziwe', dane.odchylenie[k]!.toFixed(2), 'gra', zmiany[k] ? sd(zmiany[k]!).toFixed(2) : '-', `(${zmiany[k]?.length ?? 0})`);
console.log(`wybicia (co najmniej 1,8 raza w pół roku, do 7% i więcej): ${wybicia.length} w ${gier} grach po ${tygodni} tygodni; partia spoza czołówki ponad 20%: ${ponad20} gier`);
for (const x of wybicia) console.log(JSON.stringify(x));
