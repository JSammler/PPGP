/** Relacje między partiami na co dzień: spory, gesty, podkupywanie ludzi i wspólne inicjatywy. Te same zasady dla gracza i komputera. */
import { strumien } from '../losowosc.ts';
import type { Odpowiedz } from './akcje.ts';
import { faza, zastosuj } from './skutki.ts';
import { roznicaPogladow } from './spoleczenstwo.ts';
import { grajace, nazwaOsoby, ogranicz, partia, zapisz, znajdz, type Sprawa, type StanGry, type Swiat } from './stan.ts';
import type { Interakcja } from './tresc.ts';

/** {a} inicjator, {b} adresat. */
const wstaw = (w: Swiat, s: StanGry, t: string, a: string, b: string): string => {
  const problem = [...w.t.problemy].sort((x, y) => s.spoleczenstwo.problemy[y.id]!.uwaga - s.spoleczenstwo.problemy[x.id]!.uwaga)[strumien(s.ziarno, `temat/${s.tydzien}/${a}/${b}`).calkowita(4)]!;
  return t.replaceAll('{a}', partia(s, a).nazwa).replaceAll('{b}', partia(s, b).nazwa).replaceAll('{liderA}', nazwaOsoby(partia(s, a).lider)).replaceAll('{liderB}', nazwaOsoby(partia(s, b).lider)).replaceAll('{problem}', problem.nazwa.toLocaleLowerCase('pl'));
};
export function pasuje(w: Swiat, s: StanGry, d: Interakcja, a: string, b: string): boolean {
  const r = partia(s, a).relacje[b] ?? 0;
  const q = roznicaPogladow(w, s, a, b);
  const razem = !!s.rzad.udzial[a] && !!s.rzad.udzial[b];
  const { relacja, roznica, wRzadzie, faza: f, stronaA } = d.warunki;
  return (!relacja || (r >= relacja[0] && r <= relacja[1])) && (!roznica || (q >= roznica[0] && q <= roznica[1])) && (wRzadzie === undefined || wRzadzie === razem) && (!f || f === faza(s))
    && (!stronaA || (stronaA === 'rzad') === !!s.rzad.udzial[a]);
}
function skutek(w: Swiat, s: StanGry, d: Interakcja, a: string, b: string, n: number): string {
  const o = d.opcje[n]!;
  const [A, B] = [partia(s, a), partia(s, b)];
  A.relacje[b] = ogranicz((A.relacje[b] ?? 0) + o.relacja, -100, 100);
  B.relacje[a] = ogranicz((B.relacje[a] ?? 0) + o.relacja * 0.7, -100, 100);
  zastosuj(w, s, o.skutki, b, d.tytul, 1, 0.4);
  zastosuj(w, s, o.skutkiA, a, d.tytul, 1, 0.4);
  zapisz(s, 'partie', wstaw(w, s, o.kronika, a, b), b === s.gracz ? b : a, false);
  return wstaw(w, s, o.wynik, a, b);
}
/** Komputer odpowiada zgodnie ze stosunkiem do drugiej strony. */
function wybor(s: StanGry, d: Interakcja, a: string, b: string): number {
  const r = (partia(s, b).relacje[a] ?? 0) / 60;
  const los = strumien(s.ziarno, `odpowiedz/${s.tydzien}/${a}/${b}/${d.id}`);
  return d.opcje.map((o, i) => [o.ton * r + 0.5 * los.ulamek() + (partia(s, b).styl === o.styl ? 0.4 : 0), i] as const).sort((x, y) => y[0] - x[0])[0]![1];
}
const dawno = (s: StanGry, d: Interakcja, a: string, b: string, n: number): boolean => s.tydzien - (s.ostatnieWydarzenia[`miedzy/${d.id}/${b === s.gracz ? b : `${a}/${b}`}`] ?? -999) > n;
const odnotuj = (s: StanGry, d: Interakcja, a: string, b: string): void => { s.ostatnieWydarzenia[`miedzy/${d.id}/${b === s.gracz ? b : `${a}/${b}`}`] = s.tydzien; };

export function tydzienInterakcji(w: Swiat, s: StanGry, dodaj: (x: Sprawa) => void): void {
  if (faza(s) === 'po') return;
  const partie = grajace(w, s).map((p) => p.id).sort();
  const los = strumien(s.ziarno, `miedzy/${s.tydzien}`);
  const losuj = (pary: readonly (readonly [string, string])[]): readonly [Interakcja, string, string] | null => {
    const mozliwe = pary.flatMap(([a, b]) => w.t.interakcje.filter((d) => dawno(s, d, a, b, 45) && pasuje(w, s, d, a, b)).map((d) => [d, a, b] as const));
    let r = los.ulamek() * mozliwe.reduce((q, [d]) => q + d.waga, 0);
    return mozliwe.find(([d]) => (r -= d.waga) < 0) ?? null;
  };
  if (los.ulamek() < 0.45) {
    const x = losuj(partie.flatMap((a) => partie.filter((b) => a !== b && a !== s.gracz && b !== s.gracz).map((b) => [a, b] as const)));
    if (x) { odnotuj(s, ...x); skutek(w, s, ...x, wybor(s, ...x)); }
  }
  if (los.ulamek() < 0.13 && s.sprawy.length < 3) {
    const x = losuj(partie.filter((a) => a !== s.gracz).map((a) => [a, s.gracz] as const));
    if (!x) return;
    const [d, a, b] = x;
    odnotuj(s, d, a, b);
    const spokojna = d.opcje.findIndex((o) => o.ton === 0);
    dodaj({
      klucz: `miedzy/${d.id}/${s.tydzien}`, typ: 'miedzy', tytul: wstaw(w, s, d.tytul, a, b), tekst: wstaw(w, s, d.tekst, a, b), termin: s.tydzien + 2, domyslna: String(Math.max(0, spokojna)), dane: { interakcja: d.id, partia: a },
      opcje: d.opcje.map((o, i) => ({ id: String(i), tekst: wstaw(w, s, o.tekst, a, b), opis: o.opis })),
    });
  }
}
export function rozstrzygnijInterakcje(w: Swiat, s: StanGry, x: Sprawa, opcja: string): Odpowiedz {
  const d = znajdz(w.t.interakcje, x.dane['interakcja'] as string, 'interakcja');
  if (!d.opcje[Number(opcja)]) return { ok: false, powod: 'Nie ma takiego wyboru.' };
  return { ok: true, opis: skutek(w, s, d, x.dane['partia'] as string, s.gracz, Number(opcja)) };
}
/** Gesty, które gracz może wykonać sam wobec innej partii. */
export const przeszkodaInicjatywy = (w: Swiat, s: StanGry, d: Interakcja, partner: string): string | null =>
  !pasuje(w, s, d, s.gracz, partner) ? 'Przy obecnych relacjach to nie ma sensu.' : !dawno(s, d, s.gracz, partner, 20) ? 'To już niedawno było.' : partia(s, s.gracz).dni < 1 ? 'Wymaga jednego dnia lidera.' : null;
export function inicjatywa(w: Swiat, s: StanGry, id: string, partner: string): Odpowiedz {
  const d = znajdz(w.t.interakcje, id, 'interakcja');
  if (!d.gracz || partner === s.gracz || !grajace(w, s).some((p) => p.id === partner)) return { ok: false, powod: 'Tego nie można teraz zrobić.' };
  const nie = przeszkodaInicjatywy(w, s, d, partner);
  if (nie) return { ok: false, powod: nie };
  partia(s, s.gracz).dni -= 1;
  odnotuj(s, d, s.gracz, partner);
  const n = wybor(s, d, s.gracz, partner);
  skutek(w, s, d, s.gracz, partner, n);
  return { ok: true, opis: `${partia(s, partner).nazwa}: „${wstaw(w, s, d.opcje[n]!.tekst, s.gracz, partner)}”. ${wstaw(w, s, d.opcje[n]!.kronika, s.gracz, partner)}` };
}
