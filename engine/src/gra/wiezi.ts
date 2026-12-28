/**
 * Więzi: przyjaźnie, urazy i pamięć polityków. Przechodzą przez zmiany partii, zmieniają lojalność, stosunki między partiami i to, dokąd ktoś odejdzie.
 * Charakter (usposobienie, cel, słaby punkt) wynika z ziarna, więc nie zajmuje miejsca w zapisie.
 */
import { strumien } from '../losowosc.ts';
import type { LudzieGry, Wiez } from './stanOpowiesci.ts';
import { osoba, wszyscy, type Czlowiek } from './osoby.ts';
import { grajace, nazwaOsoby, ogranicz, partia, zapisz, type Polityk, type StanGry, type Swiat } from './stan.ts';

const MAKS_WIEZI = 700;
const MAKS_WSPOMNIEN = 10;
export const ludzieGry = (s: StanGry): LudzieGry => (s.ludzie ??= { wiezi: [], pamiec: {}, slawa: {}, plany: {}, planyMinione: [], nastepca: null });
const para = (a: string, b: string): [string, string] => (a < b ? [a, b] : [b, a]);
const znajdzWiez = (s: StanGry, x: string, y: string): Wiez | undefined => { const [a, b] = para(x, y); return s.ludzie?.wiezi.find((w) => w.a === a && w.b === b); };
export const stosunek = (s: StanGry, a: string, b: string): number => znajdzWiez(s, a, b)?.ile ?? 0;

/** Zapamiętuje zdarzenie w życiu polityka: pokazuje je profil. */
export function zapamietajOsobie(s: StanGry, id: string, tekst: string, ton: -1 | 0 | 1 = 0): void {
  const p = ludzieGry(s).pamiec;
  if (p[id]?.at(-1)?.tekst === tekst) return;
  p[id] = [...(p[id] ?? []), { tydzien: s.tydzien, data: s.data, tekst, ton }].slice(-MAKS_WSPOMNIEN);
}
/** Zmienia stosunek dwojga ludzi. Trudniej pogłębić coś, co już jest silne. */
export function zmienWiez(s: StanGry, x: string, y: string, ile: number, powod: string): void {
  if (x === y || !ile) return;
  const l = ludzieGry(s);
  const [a, b] = para(x, y);
  let w = znajdzWiez(s, a, b);
  if (!w) l.wiezi.push((w = { a, b, ile: 0, powod, od: s.tydzien }));
  const bylo = w.ile;
  w.ile = ogranicz(bylo + ile * (bylo * ile > 0 ? 1 - Math.abs(bylo) / 130 : 1), -100, 100);
  w.powod = powod;
  if (l.wiezi.length > MAKS_WIEZI) l.wiezi = [...l.wiezi].sort((p, q) => Math.abs(q.ile) - Math.abs(p.ile)).slice(0, MAKS_WIEZI - 60);
}
export function dodajSlawe(s: StanGry, id: string, ile: number): void { const l = ludzieGry(s); l.slawa[id] = ogranicz((l.slawa[id] ?? 0) + ile * (ile > 0 ? 1 - (l.slawa[id] ?? 0) / 110 : 1), 0, 100); }

/** Ludzie, o których w tej chwili się mówi: liderzy, zarządy, ministrowie, szefowie klubów i izb, liderzy skrzydeł. */
export function znaczni(w: Swiat, s: StanGry): Czlowiek[] {
  const id = new Set<string>([s.rzad.premier, ...Object.values(s.rzad.ministrowie), ...Object.values(s.parlament.przewodniczacy)]);
  for (const m of s.parlament.marszalkowie) if (m) id.add(m);
  for (const p of grajace(w, s)) { if (p.lider.id) id.add(p.lider.id); for (const o of Object.values(p.zarzad)) id.add(o); for (const f of p.frakcje) id.add(f.lider); }
  for (const x of Object.keys(s.ludzie?.pamiec ?? {})) id.add(x);
  return wszyscy(s).filter((x) => id.has(x.o.id));
}
export interface Charakter { usposobienie: { nazwa: string; opis: string }; cel: { id: string; nazwa: string; opis: string }; slabosc: { nazwa: string; opis: string } }
export function charakter(w: Swiat, o: Pick<Polityk, 'id' | 'cechy' | 'ambicja'>): Charakter {
  const t = w.t.charaktery;
  const los = strumien(o.id, 'charakter');
  // Usposobienie pasuje do najsilniejszej cechy, a cel do ambicji: los wybiera tylko spośród pasujących
  const naj = Object.entries(o.cechy).sort((a, b) => b[1] - a[1])[0]![0];
  const us = t.usposobienia.filter((x) => x.cecha === naj);
  const cele = t.cele.filter((x) => o.ambicja >= x.ambicja[0] && o.ambicja <= x.ambicja[1]);
  return { usposobienie: us[los.calkowita(us.length)] ?? t.usposobienia[0]!, cel: cele[los.calkowita(cele.length)] ?? t.cele[0]!, slabosc: t.slabosci[los.calkowita(t.slabosci.length)]! };
}
const zasadz = (s: StanGry, w: Swiat): void => {
  // Dawne znajomości: ta sama młodość, ten sam region, wspólna praca. Zakładane raz, także w starych zapisach
  const los = strumien(s.ziarno, 'dawne-znajomosci');
  const l = znaczni(w, s);
  for (const p of grajace(w, s)) for (const id of Object.values(p.zarzad)) zmienWiez(s, p.lider.id, id, 18 + los.calkowita(30), 'lata wspólnej pracy w partii');
  const T = w.t.charaktery.poczatki;
  for (let i = 0; i < 46; i++) {
    const [a, b] = [l[los.calkowita(l.length)]!, l[los.calkowita(l.length)]!];
    if (a === b || znajdzWiez(s, a.o.id, b.o.id)) continue;
    const dobra = los.ulamek() < 0.58;
    const lista = dobra ? T.dobre : T.zle;
    zmienWiez(s, a.o.id, b.o.id, (dobra ? 1 : -1) * (25 + los.calkowita(45)), lista[los.calkowita(lista.length)]!);
  }
};
/** Co tydzień coś zdarza się między ludźmi, stare urazy bledną, a przyjaźnie i niechęci pracują w tle. */
export function tydzienWiezi(w: Swiat, s: StanGry): void {
  const nowe = !s.ludzie?.wiezi.length;
  const l = ludzieGry(s);
  if (nowe) zasadz(s, w);
  const los = strumien(s.ziarno, `wiezi/${s.tydzien}`);
  const lista = znaczni(w, s);
  const T = w.t.charaktery.zdarzenia;
  for (let i = 0; i < 3 && lista.length > 2; i++) {
    const a = lista[los.calkowita(lista.length)]!;
    const swoi = los.ulamek() < 0.6 ? lista.filter((x) => x.partia === a.partia && x !== a) : lista.filter((x) => x.partia !== a.partia);
    const b = swoi[los.calkowita(Math.max(1, swoi.length))];
    if (!b) continue;
    const obecnie = stosunek(s, a.o.id, b.o.id);
    // Kto się lubi, zwykle lubi się dalej; ambitni w jednej partii częściej na siebie wpadają
    const zla = los.ulamek() < 0.42 - obecnie / 320 + (a.partia === b.partia ? (a.o.ambicja + b.o.ambicja - 110) / 500 : 0.06);
    const pasujace = T.filter((x) => x.ton === (zla ? -1 : 1) && (x.gdzie === 'wszedzie' || (x.gdzie === 'partia') === (a.partia === b.partia)));
    const z = pasujace[los.calkowita(pasujace.length)];
    if (!z) continue;
    zmienWiez(s, a.o.id, b.o.id, z.ile, z.powod);
    const wpis = (y: Czlowiek): string => `${z.powod[0]!.toUpperCase()}${z.powod.slice(1)}: ${nazwaOsoby(y.o)} (${partia(s, y.partia).skrot}).`;
    zapamietajOsobie(s, a.o.id, wpis(b), z.ton); zapamietajOsobie(s, b.o.id, wpis(a), z.ton);
    if (Math.abs(z.ile) >= 14 && (a.partia === s.gracz || b.partia === s.gracz)) zapisz(s, 'partie', `${nazwaOsoby(a.o)} i ${nazwaOsoby(b.o)}: ${z.powod}.`, s.gracz);
  }
  for (const v of l.wiezi) v.ile *= v.ile > 0 ? 0.9985 : 0.997;
  if (s.tydzien % 13 === 0) { const sa = new Set(wszyscy(s).map((x) => x.o.id)); l.wiezi = l.wiezi.filter((v) => Math.abs(v.ile) > 5 && sa.has(v.a) && sa.has(v.b)); for (const id of Object.keys(l.pamiec)) if (!sa.has(id)) { delete l.pamiec[id]; delete l.slawa[id]; } }
  // Stosunek do lidera trzyma w partii mocniej niż program
  for (const p of grajace(w, s)) for (const v of l.wiezi) {
    const inny = v.a === p.lider.id ? v.b : v.b === p.lider.id ? v.a : null;
    const o = inny ? s.osoby.find((x) => x.id === inny && x.partia === p.id) : undefined;
    if (o) o.lojalnosc = ogranicz(o.lojalnosc + 0.0022 * v.ile, 5, 100);
  }
  if (s.tydzien % 4 === 0) for (const p of grajace(w, s)) for (const q of grajace(w, s)) if (p !== q) { const v = stosunek(s, p.lider.id, q.lider.id); if (v) p.relacje[q.id] = ogranicz((p.relacje[q.id] ?? 0) + v / 90, -100, 100); }
  for (const [x, co] of [[s.rzad.premier, 0.5], ...grajace(w, s).map((p) => [p.lider.id, 0.35] as const), ...Object.values(s.rzad.ministrowie).map((i) => [i, 0.2] as const)] as const) if (x) dodajSlawe(s, x, co);
  for (const id of Object.keys(l.slawa)) l.slawa[id]! *= 0.996;
}
/** Kto odchodzi, zostawia za sobą zawiedzionych przyjaciół i zabiera część z nich na próg wyjścia. */
export function poOdejsciu(s: StanGry, id: string, nazwa: string, skad: string, dokad: string): void {
  if (!s.ludzie) return;
  zapamietajOsobie(s, id, `Zmiana barw: z ${partia(s, skad).skrot} do ${partia(s, dokad).skrot}.`);
  for (const v of s.ludzie.wiezi) {
    const inny = v.a === id ? v.b : v.b === id ? v.a : null;
    const o = inny ? osoba(s, inny) : undefined;
    if (!o || o.partia !== skad) continue;
    if (o.lider) { v.ile = ogranicz(v.ile - 35, -100, 100); v.powod = 'odejście z partii'; zapamietajOsobie(s, o.o.id, `${nazwa} odchodzi z partii.`, -1); } else if (v.ile > 25) o.o.lojalnosc = ogranicz(o.o.lojalnosc - v.ile / 9, 0, 100);
  }
}
export function widokWiezi(s: StanGry, id: string) {
  return (s.ludzie?.wiezi ?? []).filter((v) => (v.a === id || v.b === id) && Math.abs(v.ile) >= 10).flatMap((v) => { const x = osoba(s, v.a === id ? v.b : v.a); return x ? [{ id: x.o.id, nazwa: nazwaOsoby(x.o), plec: x.o.plec, wiek: x.o.wiek, partia: x.partia, ile: Math.round(v.ile), powod: v.powod }] : []; }).sort((a, b) => Math.abs(b.ile) - Math.abs(a.ile)).slice(0, 8);
}
