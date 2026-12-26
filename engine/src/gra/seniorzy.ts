/** Ranking najważniejszych polityków: urzędy dziś i dawniej, przywództwo w partii i klubie, osobista renoma. */
import { strumien } from '../losowosc.ts';
import { losujPolityka, wszyscy } from './osoby.ts';
import { srednia } from './sondazeGry.ts';
import { nazwaOsoby, ogranicz, type Osoba, type Polityk, type StanGry, type Swiat } from './stan.ts';

const lata = (a: string, b: string): number => (Date.parse(b) - Date.parse(a)) / (365.25 * 86_400_000);
/** Dawne najwyższe urzędy mają prawdziwe daty i partie, a osoby są zmyślone jak wszyscy politycy w grze. */
export function dawneUrzedyNaStart(w: Swiat, s: StanGry): void {
  s.seniorzy = [];
  const zajeci = new Set<string>();
  for (const u of w.t.urzedy.dawne) {
    const wiek = Math.ceil(lata(u.od, s.data)) + 36;
    const kto = s.osoby.filter((o) => o.partia === u.partia && o.wiek >= wiek && !zajeci.has(o.id)).sort((a, b) => b.cechy.charyzma + b.cechy.kompetencje + (b.izba !== null ? 25 : 0) - a.cechy.charyzma - a.cechy.kompetencje - (a.izba !== null ? 25 : 0) || (a.id < b.id ? -1 : 1))[0];
    const o: Osoba = kto ?? senior(w, s, `${u.funkcja}/${u.od}`, u.partia, wiek);
    if (!kto) s.seniorzy.push(o);
    zajeci.add(o.id);
    o.kariera.unshift({ od: u.od, do: u.do, funkcja: u.funkcja });
  }
  for (const u of w.t.urzedy.glowy) { const o = senior(w, s, `glowa/${u.od}`, u.partia, Math.ceil(lata(u.od, s.data)) + 42); o.kariera.push({ od: u.od, do: u.do, funkcja: w.t.kraj.ustroj.glowa }); s.seniorzy.push(o); }
}
function senior(w: Swiat, s: StanGry, klucz: string, p: string, wiek: number): Osoba {
  const o = losujPolityka(w, s.ziarno, `senior/${klucz}`, new Set([...wszyscy(s).map((x) => nazwaOsoby(x.o)), ...s.seniorzy.map(nazwaOsoby)]));
  return { ...o, wiek: Math.max(wiek, o.wiek), partia: p, izba: null };
}
/** Kto pełnił wysoki urząd i odchodzi z polityki, zostaje w pamięci. */
export function doSeniorow(w: Swiat, s: StanGry, o: Polityk, p: string): void {
  if (s.seniorzy.some((x) => x.id === o.id) || !o.kariera.some((e) => waga(w, e.funkcja) >= 22)) return;
  s.seniorzy = [...s.seniorzy, { ...(JSON.parse(JSON.stringify(o)) as Polityk), izba: null, partia: p }].slice(-24);
}
export function tydzienSeniorow(w: Swiat, s: StanGry): void {
  if (s.tydzien % 52 !== 26) return;
  const { umieralnosc } = w.t.swiat;
  s.seniorzy = s.seniorzy.filter((o) => { o.wiek++; return strumien(s.ziarno, `senior/${s.tydzien}/${o.id}`).ulamek() >= umieralnosc[Math.min(umieralnosc.length - 1, Math.floor(o.wiek / 5))]!; });
}
const wzory = new WeakMap<object, { r: RegExp; waga: number }[]>();
export function waga(w: Swiat, funkcja: string): number {
  let l = wzory.get(w);
  if (!l) wzory.set(w, (l = w.t.urzedy.wagi.map((x) => ({ r: new RegExp(x.wzor, 'u'), waga: x.waga }))));
    return l.find((x) => x.r.test(funkcja))?.waga ?? 0;
}
/** Funkcje, które dopiero się zaczęły, dają mniej szacunku niż te, w których ktoś się sprawdził. */
export function renoma(w: Swiat, s: StanGry, o: Polityk, p: string, sr: Readonly<Record<string, number>>): number {
  const urzedy = o.kariera.map((e) => { const x = waga(w, e.funkcja); const ile = lata(e.od, e.do ?? s.data); return e.do ? x * 0.62 * Math.min(1, 0.4 + ile / 4) * Math.max(0.55, 1 - lata(e.do, s.data) / 50) : x * Math.min(1, 0.82 + ile / 12); }).sort((a, b) => b - a);
  const zUrzedow = (urzedy[0] ?? 0) + 0.45 * (urzedy[1] ?? 0) + 0.2 * (urzedy[2] ?? 0);
  const jestLiderem = s.partie.some((q) => q.lider.id === o.id);
  const ocena = s.nastroje.oceny[p];
  const osobiste = 0.2 * o.cechy.charyzma + 0.18 * o.cechy.kompetencje + 0.08 * o.cechy.negocjacje + Math.min(6, Math.max(0, o.wiek - 40) / 5);
  return Math.round(ogranicz(zUrzedow + osobiste + (jestLiderem ? 90 * Math.min(0.3, sr[p] ?? 0) + 0.3 * (ocena?.lider ?? 0) : 0) + 0.12 * (ocena?.wiarygodnosc ?? 0), 1, 100));
}
/** Ta sama funkcja pełniona bez przerwy albo z krótką przerwą to jeden wpis. */
function scal(l: { f: string; w: number; od: string; do: string }[]): typeof l {
  const z: typeof l = [];
  for (const x of [...l].sort((a, b) => (a.od < b.od ? -1 : 1))) { const y = z.findLast((q) => q.f === x.f); if (y && lata(y.do, x.od) < 0.5) y.do = x.do; else z.push({ ...x }); }
  return z;
}
export function najwazniejsi(w: Swiat, s: StanGry, ile = 60) {
  const sr = srednia(w, s);
  const z = [{ o: s.glowa as Polityk, partia: s.glowa.partia, dawny: false }, ...wszyscy(s).map((x) => ({ o: x.o as Polityk, partia: x.partia, dawny: false })), ...s.seniorzy.map((o) => ({ o: o as Polityk, partia: o.partia, dawny: true }))];
  const widziani = new Set<string>();
  return z.filter(({ o }) => !widziani.has(o.id) && !!widziani.add(o.id)).flatMap(({ o, partia: p, dawny }) => {
    const teraz = o.kariera.filter((e) => !e.do).map((e) => ({ f: e.funkcja, w: waga(w, e.funkcja), od: e.od })).sort((a, b) => b.w - a.w);
    const glowa = o.id === s.glowa.id;
    const byle = scal(o.kariera.filter((e) => e.do && waga(w, e.funkcja) >= 14).map((e) => ({ f: e.funkcja, w: waga(w, e.funkcja), od: e.od, do: e.do! }))).sort((a, b) => b.w - a.w || (a.od < b.od ? 1 : -1));
    const naj = teraz[0]?.w ?? 0;
    // Zwykły mandat nie wystarcza, żeby trafić na tę listę
    if (naj < 9 && !byle.length) return [];
    return [{
      id: o.id, nazwa: nazwaOsoby(o), wiek: o.wiek, partia: p, dawny, renoma: renoma(w, s, o, p, sr), funkcje: glowa ? [w.t.kraj.ustroj.glowa] : teraz.filter((x) => x.w > 0).slice(0, 3).map((x) => x.f), od: teraz[0]?.od ?? null,
      byle: byle.slice(0, 3).map((x) => `${x.f} (${x.od.slice(0, 4)}${x.od.slice(0, 4) === x.do.slice(0, 4) ? '' : `–${x.do.slice(0, 4)}`})`), charyzma: Math.round(o.cechy.charyzma), kompetencje: Math.round(o.cechy.kompetencje),
      rodzaj: [...(naj >= 14 && !s.partie.some((q) => q.lider.id === o.id && naj <= 17) ? ['urzad' as const] : []), ...(byle.length ? ['byly' as const] : []), ...(s.partie.some((q) => q.lider.id === o.id) ? ['lider' as const] : []), ...(Object.values(s.parlament.przewodniczacy).includes(o.id) ? ['klub' as const] : [])],
    }];
  }).sort((a, b) => b.renoma - a.renoma || (a.id < b.id ? -1 : 1)).slice(0, ile);
}
