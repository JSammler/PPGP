/** Ludzie: parlamentarzyści i zaplecze partii. Każdy ma nazwisko, cechy, lojalność i drogę zawodową. Wszyscy są zmyśleni. */
import { poOdejsciu } from './wiezi.ts';
import { hareNiemeyer } from '../podzial.ts';
import { normalna, strumien, type Los } from '../losowosc.ts';
import { srednia } from './sondazeGry.ts';
import { wplywZarzadu } from './zarzad.ts';
import { CECHY, grajace, nazwaOsoby, ogranicz, partia, zapisz, type Cecha, type Etap, type Izba, type Osoba, type Partia, type Polityk, type StanGry, type Swiat } from './stan.ts';

const wybierz = <T>(l: readonly T[], los: Los): T => l[los.calkowita(l.length)]!;
const pelne = (p: Pick<Polityk, 'imie' | 'nazwisko'>): string => `${p.imie} ${p.nazwisko}`;

/** Fikcyjny polityk. `zajete` to nazwiska albo pełne imiona i nazwiska, które nie mogą się powtórzyć. */
export function losujPolityka(w: Swiat, ziarno: string, nazwa: string, zajete: ReadonlySet<string>): Polityk {
  const los = strumien(ziarno, `polityk/${nazwa}`);
  const { imiona, nazwiska, zenskie } = w.t.nazwy;
  for (;;) {
    const plec = los.ulamek() < 0.38 ? 'k' : 'm';
    const [imie, rdzen] = [wybierz(imiona[plec], los), wybierz(nazwiska, los)];
    const koncowka = plec === 'k' ? zenskie.find(([m]) => rdzen.endsWith(m)) : undefined;
    const nazwisko = koncowka ? rdzen.slice(0, -koncowka[0].length) + koncowka[1] : rdzen;
    if (zajete.has(rdzen) || zajete.has(nazwisko) || zajete.has(`${imie} ${nazwisko}`)) continue;
    return {
      id: nazwa, imie, nazwisko, plec, wiek: 36 + los.calkowita(30), przeszlosc: wybierz(w.t.przeszlosci, los).id,
      cechy: Object.fromEntries(CECHY.map((c) => [c, Math.round(ogranicz(55 + 13 * normalna(los), 25, 88))])) as Record<Cecha, number>,
      region: wybierz(w.t.swiat.wojewodztwa, los).id, izba: null, kariera: [],
      lojalnosc: Math.round(ogranicz(w.t.parametry.lojalnoscKlubu + 11 * normalna(los), 20, 98)), ambicja: Math.round(ogranicz(50 + 18 * normalna(los), 5, 98)),
    };
  }
}
export interface Czlowiek { o: Polityk; partia: string; lider: boolean; zaRzadem: boolean }
export const wszyscy = (s: StanGry): Czlowiek[] => [
  ...s.partie.filter((p) => p.lider.id).map((p) => ({ o: p.lider, partia: p.id, lider: true, zaRzadem: false })),
  ...s.osoby.map((o) => ({ o: o as Polityk, partia: o.partia, lider: false, zaRzadem: o.zaRzadem ?? false })),
];
export function osoba(s: StanGry, id: string | null): Czlowiek | undefined {
  if (!id) return undefined;
  const p = s.partie.find((x) => x.lider.id === id);
  if (p) return { o: p.lider, partia: p.id, lider: true, zaRzadem: false };
  const o = s.osoby.find((x) => x.id === id);
  return o && { o, partia: o.partia, lider: false, zaRzadem: o.zaRzadem ?? false };
}
export const wIzbie = (s: StanGry, izba: Izba): Czlowiek[] => wszyscy(s).filter((x) => x.o.izba === izba);
export function mandaty(s: StanGry, izba: Izba): Record<string, number> {
  const m: Record<string, number> = {};
  for (const p of s.partie) if (p.lider.id && p.lider.izba === izba) m[p.id] = 1;
  for (const o of s.osoby) if (o.izba === izba) m[o.partia] = (m[o.partia] ?? 0) + 1;
  return m;
}

export function zacznij(o: Polityk, funkcja: string, od: string): void { if (!o.kariera.some((e) => e.funkcja === funkcja && !e.do)) o.kariera.push({ od, do: null, funkcja }); }
export function zakoncz(o: Polityk, funkcja: string, kiedy: string): void { for (const e of o.kariera) if (e.funkcja === funkcja && !e.do) e.do = kiedy; }
const funkcjaMandatu = (w: Swiat, o: Polityk, izba: Izba): string => { const i = w.t.kraj.ustroj.izby[izba]; return o.plec === 'k' ? i.czlonkini : i.czlonek; };
function dajMandat(w: Swiat, o: Polityk, izba: Izba | null, od: string): void {
  if (o.izba === izba) return;
  if (o.izba !== null) zakoncz(o, funkcjaMandatu(w, o, o.izba), od);
  o.izba = izba;
  if (izba !== null) zacznij(o, funkcjaMandatu(w, o, izba), od);
}

function nowa(w: Swiat, s: StanGry, id: string, partiaId: string, zajete: Set<string>): Osoba {
  const o: Osoba = { ...losujPolityka(w, s.ziarno, id, zajete), partia: partiaId };
  zajete.add(pelne(o));
  s.osoby.push(o);
  return o;
}
const zajeteNazwiska = (s: StanGry): Set<string> => new Set(wszyscy(s).map((x) => pelne(x.o)));
const ZAPLECZE = 7;
/** Znane osoby, które rządzą miastem, reprezentują rząd w regionie albo pracują w Brukseli. Tych funkcji nie łączy się z mandatem. */
const lokalni = (s: StanGry): string[] => [...Object.values(s.samorzad.jednostki).map((j) => j.szef?.osoba), ...Object.values(s.samorzad.namiestnicy).map((n) => n.osoba), ...Object.keys(s.unia.osoby)].filter((x): x is string => x !== undefined);
export const naUrzedzieLokalnym = (s: StanGry, id: string): boolean => lokalni(s).includes(id);

/** Obsadza izbę: wraca część dotychczasowych parlamentarzystów, resztę miejsc biorą nowi ludzie. */
export function obsadzIzbe(w: Swiat, s: StanGry, izba: Izba, miejsca: Readonly<Record<string, number>>, od: string, etykieta: string): void {
  s.parlament.pelnySklad[izba] = Object.values(miejsca).reduce((a, b) => a + b, 0);
  const zajete = zajeteNazwiska(s);
  for (const id of new Set([...Object.keys(miejsca), ...s.partie.map((p) => p.id)])) {
    let zostalo = miejsca[id] ?? 0;
    const lider = s.partie.find((p) => p.id === id)?.lider;
    if (lider?.id && id !== w.t.kraj.zbiorcza && izba === 0) { if (zostalo > 0) { dajMandat(w, lider, 0, od); zostalo--; } else if (lider.izba === 0) dajMandat(w, lider, null, od); }
    const los = strumien(s.ziarno, `mandaty/${etykieta}/${izba}/${id}`);
    const swoi = s.osoby.filter((o) => o.partia === id);
    const dawni = swoi.filter((o) => o.izba === izba).map((o) => [o.cechy.charyzma + o.cechy.medialnosc + 40 * los.ulamek(), o] as const).sort((a, b) => b[0] - a[0]).map(([, o]) => o);
    const wracaja = dawni.slice(0, Math.min(zostalo, Math.ceil(dawni.length * 0.78)));
    for (const o of dawni) if (!wracaja.includes(o)) dajMandat(w, o, null, od);
    zostalo -= wracaja.length;
    const zaplecze = swoi.filter((o) => o.izba === null && (!naUrzedzieLokalnym(s, o.id) || (izba === 0 && s.samorzad.naListy.includes(o.id))) && !dawni.includes(o)).sort((a, b) => Number(s.samorzad.naListy.includes(b.id)) - Number(s.samorzad.naListy.includes(a.id)) || b.ambicja - a.ambicja);
    while (zostalo > 0) { dajMandat(w, zaplecze.shift() ?? nowa(w, s, `${etykieta}/${izba}/${id}/${zostalo}`, id, zajete), izba, od); zostalo--; }
  }
  // Poza parlamentem partia trzyma tylko małe zaplecze
  for (const p of s.partie) {
    const wolni = s.osoby.filter((o) => o.partia === p.id && o.izba === null).sort((a, b) => b.ambicja + b.cechy.kompetencje - a.ambicja - a.cechy.kompetencje);
    const zostaja = new Set(wolni.slice(0, p.id === w.t.kraj.zbiorcza ? 0 : 14));
    const potrzebni = new Set([s.rzad.premier, ...Object.values(s.rzad.ministrowie), ...s.parlament.marszalkowie, ...lokalni(s)]);
    s.osoby = s.osoby.filter((o) => o.partia !== p.id || o.izba !== null || zostaja.has(o) || potrzebni.has(o.id));
  }
  uzupelnijZaplecze(w, s);
}
export function uzupelnijZaplecze(w: Swiat, s: StanGry): void {
  let zajete: Set<string> | undefined;
  for (const p of grajace(w, s)) {
    const n = s.osoby.filter((o) => o.partia === p.id).length;
    for (let i = n; i < ZAPLECZE; i++) nowa(w, s, `zaplecze/${s.tydzien}/${p.id}/${i}`, p.id, (zajete ??= zajeteNazwiska(s)));
  }
}

/** Usuwa kogoś z polityki i obsadza po nim mandat. */
export function odejscie(w: Swiat, s: StanGry, x: Czlowiek): void {
  const { o } = x;
  s.osoby = s.osoby.filter((y) => y.id !== o.id);
  obsadzPo(w, s, x);
}
/** Osoba zostaje w polityce, ale oddaje mandat, bo obejmuje urząd, którego nie wolno z nim łączyć. */
export function zlozMandat(w: Swiat, s: StanGry, x: Czlowiek): void {
  if (x.o.izba === null) return;
  obsadzPo(w, s, x);
  dajMandat(w, x.o, null, s.data);
}
/** Mandat w pierwszej izbie przechodzi na następną osobę z listy, a w drugiej odbywają się wybory uzupełniające. */
function obsadzPo(w: Swiat, s: StanGry, x: Czlowiek): void {
  const { o } = x;
  if (o.izba === null) return;
  const nastepca = `nastepca/${s.tydzien}/${o.id}`;
  if (o.izba === 0) { dajMandat(w, nowa(w, s, nastepca, x.partia, zajeteNazwiska(s)), 0, s.data); return; }
  // Wybory uzupełniające w okręgu: dotychczasowa partia ma przewagę, ale nie pewność
  const sr = srednia(w, s);
  const los = strumien(s.ziarno, `uzupelniajace/${s.tydzien}/${o.id}`);
  const szanse = grajace(w, s).map((p) => [((sr[p.id] ?? 0) ** 2) * (p.id === x.partia ? 4 : 1), p.id] as const);
  let r = los.ulamek() * szanse.reduce((a, [v]) => a + v, 0);
  const kto = (szanse.find(([v]) => (r -= v) < 0) ?? szanse[0]!)[1];
  dajMandat(w, nowa(w, s, nastepca, kto, zajeteNazwiska(s)), 1, s.data);
  zapisz(s, 'wybory', `Wybory uzupełniające do ${w.t.kraj.ustroj.izby[1].d}: wygrywa ${partia(s, kto).skrot}.`, kto);
}

export function przenies(w: Swiat, s: StanGry, o: Osoba, dokad: string): void {
  const stara = o.partia;
  // Dawne głosy zostają przy człowieku, a nie przy nowym klubie
  for (const g of [...s.parlament.glosowania, ...s.parlament.druki.flatMap((d) => d.glosowania)]) {
    const st = g.kluby[stara]?.stanowisko;
    if (g.izba === o.izba && g.odstepstwa[o.id] === undefined && st && st !== 'wolne') g.odstepstwa[o.id] = g.wybor ? ((g.wybor[stara] ?? -1) < 0 ? 'w' : String(g.wybor[stara])) : st === 'za' ? 'z' : st === 'przeciw' ? 'p' : 'w';
  }
  o.kariera.push({ od: s.data, do: s.data, funkcja: dokad === w.t.kraj.zbiorcza ? `odejście z partii ${partia(s, stara).skrot}` : `przejście z ${partia(s, stara).skrot} do ${partia(s, dokad).skrot}` });
  o.partia = dokad;
  o.zaRzadem = false;
  o.lojalnosc = dokad === w.t.kraj.zbiorcza ? 40 : 66;
  const q = partia(s, stara);
  if (dokad !== w.t.kraj.zbiorcza) q.relacje[dokad] = ogranicz((q.relacje[dokad] ?? 0) - 4, -100, 100);
}

/** Najbliższa programowo partia, która może przyjąć uciekiniera. */
export function nowyDom(w: Swiat, s: StanGry, o: Osoba): string {
  const sr = srednia(w, s);
  const poz = s.nastroje.pozycje[o.partia] ?? w.linia(partia(s, o.partia).linia).pozycje;
  const los = strumien(s.ziarno, `dom/${s.tydzien}/${o.id}`);
  const wybor = grajace(w, s).filter((p) => p.id !== o.partia && p.zarejestrowana).map((p) => {
    const d = s.nastroje.pozycje[p.id]!.reduce((a, x, i) => a + Math.abs(x - poz[i]!), 0) / poz.length;
    // Kto ma tam przyjaciela na szczycie, chętniej tam idzie; kto uraz, omija szerokim łukiem
    const wiez = s.ludzie?.wiezi.find((v) => (v.a === o.id && v.b === p.lider.id) || (v.b === o.id && v.a === p.lider.id))?.ile ?? 0;
    return [8 * (sr[p.id] ?? 0) - d + wiez / 60 + 0.8 * los.ulamek(), p.id] as const;
  }).sort((a, b) => b[0] - a[0])[0];
  return wybor && wybor[0] > 0.1 ? wybor[1] : w.t.kraj.zbiorcza;
}

/** Ludzie się starzeją, umierają, tracą albo zyskują zaufanie do partii i czasem odchodzą. Zwraca niezadowolonych z klubu gracza. */
export function tydzienLudzi(w: Swiat, s: StanGry): Osoba[] {
  const { umieralnosc } = w.t.swiat;
  const sr = srednia(w, s);
  const dawno = s.historia[Math.max(0, s.historia.length - 27)];
  const trend = Object.fromEntries(s.partie.map((p) => [p.id, 100 * ((sr[p.id] ?? 0) - (dawno?.sondaze[p.id] ?? sr[p.id] ?? 0))]));
  // Wiceprzewodniczenie dobrej osoby cementuje partię
  const zgoda = Object.fromEntries(s.partie.map((p) => [p.id, 14 * (wplywZarzadu(s, p, 'zastepca') - 1)]));
  const chetni: Osoba[] = [];
  const los = strumien(s.ziarno, `ludzie/${s.tydzien}`);
  for (const o of [...s.osoby]) {
    const [u, v] = [los.ulamek(), los.ulamek()];
    if (s.tydzien % 52 === 0) o.wiek++;
    if (u < umieralnosc[Math.min(umieralnosc.length - 1, Math.floor(o.wiek / 5))]! / 52) {
      zapisz(s, 'partie', `Zmarł${o.plec === 'k' ? 'a' : ''} ${nazwaOsoby(o)} (${partia(s, o.partia).skrot}), lat ${o.wiek}.`, o.partia);
      odejscie(w, s, { o, partia: o.partia, lider: false, zaRzadem: false });
      continue;
    }
    if (o.partia === w.t.kraj.zbiorcza) continue;
    const cel = ogranicz(w.t.parametry.lojalnoscKlubu + 3 * trend[o.partia]! - (o.ambicja - 50) / 5 + zgoda[o.partia]!, 25, 95);
    o.lojalnosc = ogranicz(o.lojalnosc + 0.02 * (cel - o.lojalnosc), 0, 100);
    if (o.izba === null || s.wybory.data || v > 0.0007 * Math.max(0, 62 - o.lojalnosc) / 10) continue;
    if (o.partia === s.gracz) { chetni.push(o); continue; }
    const dokad = nowyDom(w, s, o);
    zapisz(s, 'partie', `${nazwaOsoby(o)} odchodzi z klubu ${partia(s, o.partia).skrot}${dokad === w.t.kraj.zbiorcza ? '' : ` i przechodzi do ${partia(s, dokad).skrot}`}.`, o.partia, dokad === s.gracz);
    const skad = o.partia;
    przenies(w, s, o, dokad); poOdejsciu(s, o.id, nazwaOsoby(o), skad, dokad);
  }
  uzupelnijZaplecze(w, s);
  return chetni;
}

/** Kandydat na ministra: kompetencje, potem ambicja; ma już funkcję = odpada. */
export function kandydatNaUrzad(s: StanGry, partiaId: string, zajeci: ReadonlySet<string>, los: Los): string | null {
  const k = wszyscy(s).filter((x) => x.partia === partiaId && !x.lider && !zajeci.has(x.o.id) && !naUrzedzieLokalnym(s, x.o.id)).map((x) => [x.o.cechy.kompetencje + 0.3 * x.o.ambicja + 0.2 * x.o.lojalnosc + 14 * los.ulamek(), x.o.id] as const).sort((a, b) => b[0] - a[0])[0];
  return k?.[1] ?? null;
}

/** Podział funkcji między kluby proporcjonalnie do ich wielkości. */
export function parytet(s: StanGry, izba: Izba, ile: number, bez: string): Map<string, number> {
  return hareNiemeyer(Object.entries(mandaty(s, izba)).filter(([p]) => p !== bez).sort(([a], [b]) => (a < b ? -1 : 1)).map(([id, glosy]) => ({ id, glosy })), ile, { los: strumien(s.ziarno, `parytet/${s.tydzien}/${izba}`), protokol: [] });
}

interface Zyciorys { wyksztalcenie: string; etapy: { lata: string; funkcja: string; wGrze?: boolean }[]; mocne: string[]; slabe: string[]; pasja: string; ambicja: string; lojalnosc: string }
/** Droga życiowa: przeszłość sprzed gry wynika z ziarna, a funkcje z gry są zapisane w stanie. */
export function zyciorys(w: Swiat, s: StanGry, x: Czlowiek): Zyciorys {
  const z = w.t.zyciorysy;
  const { o } = x;
  const los = strumien(s.ziarno, `zyciorys/${o.id}`);
  const rokStart = Number(w.t.kraj.start.slice(0, 4));
  const urodzony = Number(s.data.slice(0, 4)) - o.wiek;
  const woj = w.t.swiat.wojewodztwa.find((v) => v.id === o.region)?.nazwa ?? '';
  const f = (t: string): string => t.replaceAll('{woj}', woj).replace(/\{(\p{L}*)\|(\p{L}*)\}/gu, (_, m: string, k: string) => (o.plec === 'k' ? k : m));
  const etapy: { od: number; do: number; funkcja: string }[] = [];
  const poczatkiPartii = [...w.t.partie].find((p) => p.id === x.partia)?.rok ?? rokStart;
  // Mandatu w parlamencie nie łączy się z mandatem w samorządzie
  const start = o.kariera.find((e) => e.od < w.t.kraj.start && !e.do);
  const mandatOd = start ? Number(start.od.slice(0, 4)) : rokStart;
  let rok = urodzony + 23 + los.calkowita(3);
  const praca = [...(z.praca[o.przeszlosc] ?? [])];
  for (let i = 0; i < 2 && praca.length && rok < rokStart - 3; i++) {
    const t = praca.splice(los.calkowita(praca.length), 1)[0]!;
    const koniec = Math.min(rokStart - 1, rok + 4 + los.calkowita(9));
    etapy.push({ od: rok, do: koniec, funkcja: f(t) });
    rok = koniec;
  }
  if (los.ulamek() < 0.62 && rok < rokStart - 5) { const koniec = Math.min(mandatOd - 1, rokStart - 3, rok + 4 + los.calkowita(8)); if (koniec > rok) etapy.push({ od: rok, do: koniec, funkcja: f(wybierz(z.lokalne, los)) }); rok = Math.max(rok, koniec); }
  // Kadencje parlamentarne przed początkiem gry: tylko dla starszych stażem
  if (start) for (const [a, b] of z.kadencje) if (urodzony + 32 <= a && a >= rok && los.ulamek() < 0.13 + (o.wiek - 40) / 90) etapy.push({ od: a, do: b, funkcja: f(z.parlament[los.ulamek() < 0.86 ? 0 : 1]) });
  if (o.wiek > 48 && los.ulamek() < 0.16) { const a = Math.max(urodzony + 35, rokStart - 4 - los.calkowita(14)); etapy.push({ od: a, do: a + 1 + los.calkowita(3), funkcja: f(wybierz(z.urzedy, los)) }); }
  if (o.wiek > 40 && poczatkiPartii > urodzony + 34 && poczatkiPartii <= rokStart && los.ulamek() < 0.7) { const a = Math.max(urodzony + 25, poczatkiPartii - 3 - los.calkowita(8)); etapy.push({ od: a, do: poczatkiPartii, funkcja: f(z.dawniej) }); }
  const wstapil = Math.min(rokStart - (poczatkiPartii >= rokStart ? 0 : 1), Math.max(poczatkiPartii, urodzony + 22, rokStart - 3 - los.calkowita(20)));
  if (x.partia !== w.t.kraj.zbiorcza) etapy.push({ od: wstapil, do: 0, funkcja: f(wybierz(z.partyjne, los)).replaceAll('{partia}', partia(s, x.partia).nazwa) });
  const lista = [...CECHY].sort((a, b) => o.cechy[b] - o.cechy[a]);
  const poziom = (n: number, t: readonly string[]): string => f(t[n < 45 ? 0 : n < 65 ? 1 : 2]!);
  const mies = (d: string): string => `${d.slice(5, 7)}.${d.slice(0, 4)}`;
  const wGrze = (e: Etap): string => (e.do === e.od ? e.od : `${mies(e.od)} – ${e.do ? mies(e.do) : 'nadal'}`);
  return {
    wyksztalcenie: f(wybierz(z.wyksztalcenie[o.przeszlosc] ?? Object.values(z.wyksztalcenie)[0]!, los)), pasja: f(wybierz(z.pasje, los)),
    etapy: [...etapy.sort((a, b) => a.od - b.od || a.do - b.do).map((e) => ({ lata: e.do === 0 ? `od ${e.od}` : e.od === e.do ? `${e.od}` : `${e.od}–${e.do}`, funkcja: e.funkcja })), ...[...o.kariera].sort((a, b) => (a.od < b.od ? -1 : 1)).map((e) => ({ lata: wGrze(e), funkcja: e.funkcja, wGrze: true }))],
    mocne: lista.slice(0, 2).filter((c) => o.cechy[c] >= 58).map((c) => f(z.cechyMocne[c]!)), slabe: lista.slice(-1).filter((c) => o.cechy[c] <= 48).map((c) => f(z.cechySlabe[c]!)),
    ambicja: poziom(o.ambicja, z.ambicja), lojalnosc: poziom(o.lojalnosc, z.lojalnosc),
  };
}
export type { Partia };
