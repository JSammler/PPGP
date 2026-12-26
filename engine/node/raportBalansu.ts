/** Podsumowanie wielu rozegranych gier: tabele na ekran. */
import type { Gra } from './balans.ts';

const sr = (x: readonly number[]): number => x.reduce((a, b) => a + b, 0) / (x.length || 1);
const kwantyl = (x: readonly number[], q: number): number => [...x].sort((a, b) => a - b)[Math.min(x.length - 1, Math.floor(q * x.length))] ?? NaN;
const opis = (x: readonly number[], c = 1) => ({ n: x.length, srednia: +sr(x).toFixed(c), p10: +kwantyl(x, 0.1).toFixed(c), p50: +kwantyl(x, 0.5).toFixed(c), p90: +kwantyl(x, 0.9).toFixed(c), maks: +Math.max(...x).toFixed(c) });
const licz = (x: readonly string[]): Record<string, string> => { const m = new Map<string, number>(); for (const y of x) m.set(y, (m.get(y) ?? 0) + 1); return Object.fromEntries([...m].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, n]) => [k, `${Math.round((100 * n) / x.length)}%`])); };

export function raport(wszystkie: readonly (Gra & { blad?: string })[]): void {
  const bledy = wszystkie.filter((g) => g.blad);
  const gry = wszystkie.filter((g) => !g.blad);
  console.log(`Gier: ${gry.length}, przerwanych błędem: ${bledy.length}`);
  for (const b of bledy.slice(0, 5)) console.log(b.nr, b.blad);
  const id = Object.keys(gry[0]!.kadry[0]!.p);
  const wPolu = (p: string, t: number, f: 'u' | 'kasa' | 'l' | 'w' | 'st' | 'cz' | 'ch', tylko?: 'gracz' | 'komputer'): number[] => gry.filter((g) => !tylko || (g.gracz === p) === (tylko === 'gracz')).flatMap((g) => { const k = g.kadry.find((x) => x.t >= t)?.p[p]; return k ? [k[f]] : []; });
  const chwile = [0, 52, 104, 156, 208, 260].filter((t) => gry.some((g) => g.kadry.at(-1)!.t >= t));
  for (const [n, f] of [['Poparcie w sondażach, %', 'u'], ['Kasa, mln zł', 'kasa'], ['Ocena lidera', 'l'], ['Wiarygodność', 'w'], ['Struktury', 'st'], ['Członkowie', 'cz'], ['Cechy lidera', 'ch']] as const) {
    console.log(`\n${n}: średnia (10%-90%)`);
    console.table(Object.fromEntries(id.map((p) => [p, Object.fromEntries(chwile.map((t) => { const x = wPolu(p, t, f); return [`t${t}`, x.length ? `${sr(x).toFixed(1)} (${kwantyl(x, 0.1).toFixed(0)}..${kwantyl(x, 0.9).toFixed(0)}) ${x.length < gry.length ? x.length : ''}` : '-']; }))])));
  }
  const ost = chwile.at(-1)!;
  console.log('\nGracz (sam sztab) wobec tej samej partii prowadzonej przez komputer');
  console.table(Object.fromEntries(id.filter((p) => gry.some((g) => g.gracz === p)).map((p) => [p, { ...Object.fromEntries((['u', 'kasa', 'l', 'w'] as const).map((f) => [f, `${sr(wPolu(p, ost, f, 'gracz')).toFixed(1)} / ${sr(wPolu(p, ost, f, 'komputer')).toFixed(1)}`])) }])));
  const numery = [...new Set(gry.flatMap((g) => g.wybory.map((_, i) => i)))];
  for (const i of numery) {
    const w = gry.flatMap((g) => (g.wybory[i] ? [g.wybory[i]!] : []));
    console.log(`\nWybory nr ${i + 1} (${w.length} gier): frekwencja`, opis(w.map((x) => x.frekwencja)));
    console.table(Object.fromEntries(id.map((p) => { const x = w.flatMap((y) => (y.partie[p] ? [y.partie[p]!] : [])); return [p, { wynik: `${sr(x.map((y) => y.procent)).toFixed(1)} (${kwantyl(x.map((y) => y.procent), 0.1).toFixed(0)}..${kwantyl(x.map((y) => y.procent), 0.9).toFixed(0)})`, mandaty: Math.round(sr(x.map((y) => y.mandaty))), 'w Sejmie': `${Math.round((100 * x.filter((y) => y.mandaty).length) / w.length)}%` }]; })));
    console.log('partii z mandatami', opis(w.map((x) => Object.values(x.partie).filter((y) => y.mandaty).length)), 'największa ma mandatów', opis(w.map((x) => Math.max(...Object.values(x.partie).map((y) => y.mandaty))), 0), 'samodzielna większość', `${Math.round((100 * w.filter((x) => Object.values(x.partie).some((y) => y.mandaty > 230)).length) / w.length)}%`);
    // Zmienność Pedersena: połowa sumy zmian poparcia partii między kolejnymi wyborami
    if (i) console.log('zmienność między wyborami', opis(gry.flatMap((g) => { const [a, b] = [g.wybory[i - 1], g.wybory[i]]; return a && b ? [[...new Set([...Object.keys(a.partie), ...Object.keys(b.partie)])].reduce((q, p) => q + Math.abs((a.partie[p]?.procent ?? 0) - (b.partie[p]?.procent ?? 0)), 0) / 2] : []; })));
  }
  console.log('\nRząd: ocena', Object.fromEntries(chwile.map((t) => [t, sr(gry.map((g) => g.kadry.find((x) => x.t >= t)!.rzad)).toFixed(0)])), 'problemy', Object.fromEntries(chwile.map((t) => [t, sr(gry.map((g) => g.kadry.find((x) => x.t >= t)!.prob)).toFixed(1)])), 'koszt programów', Object.fromEntries(chwile.map((t) => [t, sr(gry.map((g) => g.kadry.find((x) => x.t >= t)!.koszt)).toFixed(0)])));
  const mak = Object.keys(gry[0]!.kadry[0]!.mak) as (keyof Gra['kadry'][number]['mak'])[];
  console.table(Object.fromEntries(mak.filter((m) => typeof gry[0]!.kadry[0]!.mak[m] === 'number').map((m) => [m, Object.fromEntries(chwile.map((t) => { const x = gry.map((g) => Number(g.kadry.find((y) => y.t >= t)!.mak[m])); return [`t${t}`, `${sr(x).toFixed(1)} (${kwantyl(x, 0.1).toFixed(1)}..${kwantyl(x, 0.9).toFixed(1)})`]; }))])));
  console.log('składów rządu', opis(gry.map((g) => g.rzady.length)), 'na końcu', licz(gry.map((g) => g.rzady.at(-1)!.partie.join('+'))));
  console.log('gry ze skróconą kadencją', `${Math.round((100 * gry.filter((g) => g.skrocenia.length).length) / gry.length)}%`, licz(gry.flatMap((g) => g.skrocenia)));
  console.log('decyzji/tydz.', opis(gry.map((g) => g.sprawy / g.kadry.at(-1)!.t), 2), 'wydarzeń/tydz.', opis(gry.map((g) => g.wydarzenia / g.kadry.at(-1)!.t), 2));
  console.log('nowe partie', opis(gry.map((g) => g.nowe)), 'wycofane', opis(gry.map((g) => g.wycofane)), 'kryzysy', opis(gry.map((g) => g.kryzysy)), 'afery w spółkach', opis(gry.map((g) => g.afery)));
  console.log('koniec partii', licz(gry.flatMap((g) => g.konce)));
  console.log('\nJak wysoko dochodzą partie (najlepszy kwartał gry)');
  console.table(Object.fromEntries(id.map((p) => { const x = gry.map((g) => g.szczyt[p] ?? 0); const ile = (n: number): string => `${((100 * x.filter((y) => y >= n).length) / x.length).toFixed(1)}%`; return [p, { srednio: +sr(x).toFixed(1), najwiecej: Math.max(...x), 'ponad 10%': ile(10), 'ponad 15%': ile(15), 'ponad 20%': ile(20) }]; })));
  console.log('ocena kadencji gracza', opis(gry.flatMap((g) => g.oceny)), licz(gry.flatMap((g) => g.oceny.map(String))));
  console.log('ms na tydzień', opis(gry.map((g) => g.czas)), 'najdłuższy', opis(gry.map((g) => g.maks), 0), 'zapis MB', opis(gry.map((g) => g.zapis), 2));
  const gl = gry.flatMap((g) => g.wyniki);
  console.log('drugie wybory głowy państwa tego samego roku', gry.filter((g) => new Set(g.wyniki.map((x) => `${x.r}/${x.d}`)).size < g.wyniki.length).length);
  for (const r of new Set(gl.map((x) => x.r))) console.log(r, 'frekwencja', opis(gl.filter((x) => x.r === r).map((x) => x.f)));
}
