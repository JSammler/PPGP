/**
 * npm run balans -- [--gier 1000] [--tygodni 270] [--procesy 4] [--ziarno b] [--partie ko,pis,...] [--bierny] [--plik wynik.jsonl]
 * Rozgrywa setki pełnych gier równolegle i zbiera wskaźniki balansu. Gracza zastępuje sztab z domyślnym planem.
 */
import { spawn } from 'node:child_process';
import { appendFileSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { faza, grajace, kosztProgramow, mandaty, nowaGra, przebiegTury, rozstrzygnijSprawe, srednia, Swiat, wielkoscStruktur, zdecyduj, znajdz, type StanGry } from '../src/index.ts';
import { wczytajTresc } from './gra.ts';

const arg = process.argv.slice(2);
const wez = (n: string, d: string): string => { const i = arg.indexOf(n); return i < 0 ? d : arg[i + 1]!; };
const [gier, tygodni, procesy] = [Number(wez('--gier', '1000')), Number(wez('--tygodni', '270')), Number(wez('--procesy', String(Math.max(1, cpus().length))))];
const [ziarno, plik, partie] = [wez('--ziarno', 'balans'), wez('--plik', 'dist/balans.jsonl'), wez('--partie', 'ko,pis,konfederacja,lewica,psl,razem,kkp,rozwoj_plus,pl2050').split(',')];
const bierny = arg.includes('--bierny');

/** Pomiar raz na kwartał. */
function kadr(w: Swiat, s: StanGry) {
  const u = srednia(w, s);
  const p = Object.fromEntries(grajace(w, s).map((x) => {
    const o = s.nastroje.oceny[x.id]!;
    return [x.id, { u: +(100 * (u[x.id] ?? 0)).toFixed(1), kasa: +(x.kasa / 1e6).toFixed(1), l: Math.round(o.lider), w: Math.round(o.wiarygodnosc), st: Math.round(wielkoscStruktur(x)), cz: x.czlonkowie, ch: Math.round(Object.values(x.lider.cechy).reduce((a, b) => a + b, 0) / 6) }];
  }));
  const pr = Object.values(s.spoleczenstwo.problemy);
  return { t: s.tydzien, p, rzad: Math.round(s.nastroje.ocenaRzadu), prob: +(pr.reduce((a, x) => a + x.poziom, 0) / pr.length).toFixed(1), koszt: Math.round(kosztProgramow(w, s)), mak: { ...s.spoleczenstwo.makro } };
}
export type Gra = ReturnType<typeof jedna>;
function jedna(w: Swiat, nr: number) {
  const gracz = partie[nr % partie.length]!;
  const s = nowaGra(w, `${ziarno}/${nr}`, { rodzaj: 'istniejaca', partia: gracz });
  const kadry = [kadr(w, s)];
  const [rzady, czasy]: [{ t: number; szef: string; partie: string[] }[], number[]] = [[], []];
  let [sprawy, wydarzenia] = [0, 0];
  for (let i = 0; s.tydzien < tygodni; i++) {
    if (!bierny) {
      for (const a of [...s.aktywne]) { wydarzenia++; zdecyduj(w, s, a.klucz, (i + a.klucz.length) % znajdz(w.t.wydarzenia, a.id, 'wydarzenie').opcje.length); }
      for (const x of [...s.sprawy]) { sprawy++; rozstrzygnijSprawe(w, s, x.klucz, x.domyslna); }
    }
    const t0 = performance.now();
    przebiegTury(w, s);
    czasy.push(performance.now() - t0);
    const klucz = Object.keys(s.rzad.udzial).sort();
    if (rzady.at(-1)?.partie.join() !== klucz.join()) rzady.push({ t: s.tydzien, szef: Object.entries(s.rzad.udzial).sort((a, b) => b[1] - a[1])[0]?.[0] ?? '', partie: klucz });
    if (s.dzien === 0 && s.tydzien % 13 === 0) kadry.push(kadr(w, s));
  }
  return {
    nr, gracz, kadry, rzady, sprawy, wydarzenia, wybory: s.archiwum, sejm: mandaty(s, 0), po: faza(s), nowe: s.partie.filter((p) => p.nowa).length, wycofane: s.partie.filter((p) => p.wycofana !== undefined).length,
    kryzysy: s.kryzysy.length, wyniki: s.wyniki.map((x) => ({ r: `${x.rodzaj}${x.tura ? `, tura ${x.tura}` : ''}`, d: x.data, f: x.frekwencja, z: x.zwyciezca })), oceny: s.bilans.kadencje.map((k) => k.ocena), afery: s.spolki.afery.length,
    skrocenia: s.kronika.filter((k) => k.rodzaj === 'wybory' && /skrac|skrócona|wcześniejsze wybory/.test(k.tekst)).map((k) => k.tekst.replace(/\d+/g, '#').slice(0, 60)),
    // Najwyższe poparcie każdej partii w całej grze
    szczyt: Object.fromEntries(kadry[0]! && Object.keys(kadry[0]!.p).map((p) => [p, Math.max(...kadry.map((k) => k.p[p]?.u ?? 0))])), konce: s.partie.flatMap((p) => (p.wycofana === undefined ? [] : [p.nowa ? 'nowa: ' + p.wycofana.replace(/: .*/, '') : `${p.id}: ${p.wycofana.replace(/: .*/, '')}`])),
    czas: +(czasy.reduce((a, b) => a + b, 0) / czasy.length).toFixed(1), maks: Math.round(Math.max(...czasy)), zapis: +(JSON.stringify(s).length / 1e6).toFixed(2),
  };
}

const czesc = wez('--czesc', '');
if (czesc) {
  const w = new Swiat(wczytajTresc());
  for (let i = Number(czesc); i < gier; i += procesy) {
    try { appendFileSync(plik, `${JSON.stringify(jedna(w, i))}\n`); } catch (e) { appendFileSync(plik, `${JSON.stringify({ nr: i, blad: String((e as Error).stack).slice(0, 700) })}\n`); }
  }
} else {
  if (!arg.includes('--raport')) {
    rmSync(plik, { force: true }); writeFileSync(plik, '');
    await Promise.all(Array.from({ length: procesy }, (_, i) => new Promise((ok) => spawn(process.execPath, [fileURLToPath(import.meta.url), ...arg, '--czesc', String(i)], { stdio: 'inherit' }).on('close', ok))));
  }
  const { raport } = await import('./raportBalansu.ts');
  raport(readFileSync(plik, 'utf8').split('\n').filter(Boolean).map((x) => JSON.parse(x) as Gra & { blad?: string }));
}
