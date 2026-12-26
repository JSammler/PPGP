/**
 * Porównuje ruchy partii w grze z prawdziwymi: npm run realizm -- --gier 4 --od 0 --tygodni 312
 * Próba innych ustawień: --parametry '{"odplywSila":0.02}'. Dłuższy pomiar można podzielić: --zapisz plik.json w kilku procesach, a potem --polacz a.json,b.json
 */
import { readFileSync, writeFileSync } from 'node:fs';
import * as E from '../src/index.ts';
import { surowaTresc } from './gra.ts';
import { europa, KOSZE, odchylenie, OKRESY, polacz, polowa, polska, zmierz, type Miary, type Serie } from './ruchliwosc.ts';

const tekst = (n: string): string | undefined => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? undefined : process.argv[i + 1]; };
const [gier, od, tygodni] = [Number(tekst('gier') ?? 4), Number(tekst('od') ?? 0), Number(tekst('tygodni') ?? 312)];
const PARTIE = ['ko', 'pis', 'konfederacja', 'lewica', 'psl', 'razem', 'kkp', 'rozwoj_plus', 'pl2050'];
const mediana = (x: number[]): number => { const y = [...x].sort((a, b) => a - b); const i = y.length >> 1; return y.length % 2 ? y[i]! : (y[i - 1]! + y[i]!) / 2; };

function jednaGra(w: E.Swiat, g: number): Miary {
  const s = E.nowaGra(w, `realizm${g}`, { rodzaj: 'istniejaca', partia: PARTIE[g % PARTIE.length]! });
  const serie: Serie = {};
  const rzad: Set<string>[] = [];
  let ost = 0;
  for (let i = 0; s.tydzien < tygodni && i < 3000; i++) {
    for (const x of [...s.sprawy]) E.rozstrzygnijSprawe(w, s, x.klucz, x.domyslna);
    E.przebiegTury(w, s);
    if (s.dzien !== 0 || s.tydzien === ost || s.tydzien % 4) continue;
    ost = s.tydzien;
    // Tak samo jak w danych: mediana badań opublikowanych w miesiącu, bez „innych”
    const badania = s.sondaze.filter((x) => !x.jednostki && x.tydzien > s.tydzien - 4 && x.tydzien <= s.tydzien);
    const t = rzad.push(new Set(Object.keys(s.rzad.udzial))) - 1;
    for (const p of E.grajace(w, s)) {
      const y = badania.flatMap((b) => { const v = b.wyniki[p.id]; return v === undefined ? [] : [(100 * v) / Object.entries(b.wyniki).reduce((a, [id, q]) => a + (id === w.t.kraj.zbiorcza ? 0 : q), 0)]; });
      const x = (serie[p.id] ??= []);
      while (x.length < t) x.push(null);
      x.push(y.length >= 2 ? mediana(y) : null);
    }
  }
  return zmierz(serie, tygodni / 4, (p, t) => rzad[t]?.has(p) ?? false);
}

const plik = tekst('zapisz');
const gotowe = tekst('polacz');
const gra = gotowe ? polacz(gotowe.split(',').map((p) => JSON.parse(readFileSync(p, 'utf8')) as Miary)) : (() => { const w = new E.Swiat(E.Tresc.parse(surowaTresc())); Object.assign(w.t.parametry, JSON.parse(tekst('parametry') ?? '{}')); return polacz(Array.from({ length: gier }, (_, i) => jednaGra(w, od + i))); })();
if (plik) writeFileSync(plik, JSON.stringify(gra));
else {
  const p = polska();
  const pl = zmierz(p.serie, p.miesiecy);
  const l = (x: number | undefined, n = 2): string => (x === undefined || Number.isNaN(x) ? '-' : x.toFixed(n)).padStart(6);
  const sd = (m: Miary, k: string): number | undefined => (m.zmiany[k]?.length ? odchylenie(m.zmiany[k]) : undefined);
  console.log(`Gra: ${gra.lata.toFixed(0)} lat. Polska: sondaże 1997-2026, ${pl.lata.toFixed(0)} lat.\nOdchylenie zmiany logarytmu poparcia\nmiesięcy  partia   Polska    gra`);
  for (const h of OKRESY) for (const [k] of KOSZE) console.log(String(h).padEnd(9), k.padEnd(6), l(sd(pl, `${h}/${k}`)), l(sd(gra, `${h}/${k}`)));
  const e = europa().duze_partie_od_18;
  console.log('\nPartie od 18%: jaka część traci ponad połowę\nmiesięcy   Polska    gra');
  for (const h of OKRESY) console.log(String(h).padEnd(9), l(polowa(pl.duze[h]!), 3), l(polowa(gra.duze[h]!), 3));
  console.log(`między wyborami: Europa ${e['wszystkie']!.stracila_ponad_polowe}, Europa Środkowa ${e['europa_srodkowa']!.stracila_ponad_polowe}`);
  const kw = (x: number[]): string => [0.05, 0.25, 0.5, 0.75, 0.95].map((q) => ([...x].sort((a, b) => a - b)[Math.floor(q * (x.length - 1))] ?? NaN).toFixed(2)).join(' ');
  const ek = (n: string): string => ['q05', 'q25', 'q50', 'q75', 'q95'].map((q) => (e[n] as unknown as Record<string, number>)[q]!.toFixed(2)).join(' ');
  console.log(`ile zostaje po 4 latach (5, 25, 50, 75, 95 proc. partii): Europa ${ek('wszystkie')}, Środkowa ${ek('europa_srodkowa')}, gra ${kw(gra.duze[48]!)}`);
  const rola = (n: string, x: number[], eu: string, sr: string): void => console.log(`${n}: ponad połowę traci ${polowa(x).toFixed(3)} (Europa ${e[eu]!.stracila_ponad_polowe}, Środkowa ${e[sr]!.stracila_ponad_polowe}); mediana ${mediana(x).toFixed(2)} (Europa ${(e[eu] as unknown as { q50: number }).q50}, Środkowa ${(e[sr] as unknown as { q50: number }).q50})`);
  rola('w rządzie', gra.rzad, 'w_rzadzie', 'srodkowa_w_rzadzie'); rola('w opozycji', gra.opozycja, 'w_opozycji', 'srodkowa_w_opozycji');
  const opisz = (n: string, m: Miary): void => {
    const u = m.upadki;
    console.log(`${n}: wybicia ${(m.wybicia.length / m.lata).toFixed(2)} rocznie, na małą partię raz na ${(m.male / m.wybicia.length).toFixed(1)} roku; upadki ${u.length}, czyli ${((10 * u.length) / m.lata).toFixed(1)} na 10 lat, do połowy w ${u.length ? mediana(u.map((x) => x.polowa)) : '-'} mies.`);
    for (const x of u.slice(0, 16)) console.log(`   ${x.partia}: ${x.szczyt.toFixed(0)}% -> ${x.dno.toFixed(0)}%, połowa po ${x.polowa} mies.`);
  };
  const zakres = (x: number[]): string => { const y = [...x].sort((a, b) => a - b); return `średnio ${(y.reduce((a, b) => a + b, 0) / y.length).toFixed(1)}, od ${y[0]!.toFixed(1)} do ${y.at(-1)!.toFixed(1)}`; };
  console.log(`efektywna liczba partii: Polska ${zakres(pl.enp)}; gra ${zakres(gra.enp)}`);
  console.log(''); opisz('Polska', pl); opisz('Gra', gra);
  if (process.argv.includes('--wybicia')) { for (const x of pl.wybicia) console.log('PL', JSON.stringify(x)); for (const x of gra.wybicia) console.log('gra', JSON.stringify(x)); }
}
