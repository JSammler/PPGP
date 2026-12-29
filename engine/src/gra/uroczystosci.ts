/** Zaprzysiężenia: kto, kiedy i na jaki urząd. Silnik tylko je zapamiętuje, a interfejs pokazuje na sali. */
import { nazwaOsoby, znajdz, type GoscUroczystosci, type Polityk, type StanGry, type Swiat, type Uroczystosc } from './stan.ts';
import { osoba, wIzbie } from './osoby.ts';
import { miejscaNaSali } from './widokParlamentu.ts';
import { izbaPl } from './ustawy.ts';

const PAMIEC = 16;
/** Po tylu dniach nieobejrzana uroczystość nie otwiera się już sama. Zostaje w kronice. */
const SWIEZA = 60;
const gosc = (o: Polityk, partia: string, urzad: string): GoscUroczystosci => ({ id: o.id, nazwa: nazwaOsoby(o), plec: o.plec, wiek: o.wiek, partia, urzad });

function dodaj(w: Swiat, s: StanGry, rodzaj: Uroczystosc['rodzaj'], osoby: GoscUroczystosci[]): void {
  const m = osoba(s, s.parlament.marszalkowie[0]);
  const numer = (s.uroczystosci?.at(-1)?.numer ?? 0) + 1;
  s.uroczystosci = [...(s.uroczystosci ?? []), { numer, rodzaj, data: s.data, glowa: gosc(s.glowa, s.glowa.partia, w.t.kraj.ustroj.glowa), marszalek: m ? gosc(m.o, m.partia, izbaPl(w, 0).marszalek) : null, osoby, widziana: false }].slice(-PAMIEC);
}
/** Głowa państwa składa przysięgę przed połączonymi izbami. */
export const zaprzysiezenieGlowy = (w: Swiat, s: StanGry): void => dodaj(w, s, 'glowa', []);
/** Nowy rząd: najpierw szef, potem ministrowie według wagi resortu. Kto ma dwa resorty, przysięga raz. */
export function zaprzysiezenieRzadu(w: Swiat, s: StanGry): void {
  const szef = osoba(s, s.rzad.premier);
  if (!szef) return;
  const osoby = [gosc(szef.o, szef.partia, 'premier')];
  for (const r of [...w.t.resorty].sort((a, b) => b.waga - a.waga || (a.id < b.id ? -1 : 1))) {
    const m = osoba(s, s.rzad.ministrowie[r.id] ?? null);
    if (m && !osoby.some((x) => x.id === m.o.id)) osoby.push(gosc(m.o, m.partia, `minister ${znajdz(w.t.resorty, r.id, 'resort').minister}`));
  }
  dodaj(w, s, 'rzad', osoby);
}
export function obejrzanaUroczystosc(s: StanGry, numer: number): void { for (const u of s.uroczystosci ?? []) if (u.numer === numer) u.widziana = true; }

export function widokUroczystosci(s: StanGry) {
  const l = (s.uroczystosci ?? []).map((u) => ({ numer: u.numer, rodzaj: u.rodzaj, data: u.data, kto: (u.rodzaj === 'glowa' ? u.glowa : u.osoby[0]!).nazwa, partia: (u.rodzaj === 'glowa' ? u.glowa : u.osoby[0]!).partia }));
  const czeka = (s.uroczystosci ?? []).find((u) => !u.widziana && Date.parse(s.data) - Date.parse(u.data) < SWIEZA * 86_400_000);
  return { czeka: czeka?.numer ?? null, lista: l };
}
/** Cała uroczystość: rota przysięgi, uczestnicy i ludzie na sali. */
export function uroczystosc(w: Swiat, s: StanGry, numer: number) {
  const u = s.uroczystosci?.find((x) => x.numer === numer);
  if (!u) return null;
  const { przysiegi } = w.t.kraj.ustroj;
  const forma = (r: { m: string; k: string }, plec: 'k' | 'm'): string => r[plec];
  // Dodatkowe słowa przysięgi są dobrowolne. Mówią je politycy partii bliższych tradycji
  const zDodatkiem = (g: GoscUroczystosci): boolean => (s.nastroje.pozycje[g.partia]?.[w.t.model.osie.findIndex((o) => o === przysiegi.osDodatku)] ?? 4) > 4;
  const pokaz = (g: GoscUroczystosci) => ({ ...g, dodatek: zDodatkiem(g) ? przysiegi.dodatek : null });
  return {
    numer: u.numer, rodzaj: u.rodzaj, data: u.data, glowa: pokaz(u.glowa), marszalek: u.marszalek, osoby: u.osoby.map(pokaz),
    rota: u.rodzaj === 'glowa' ? forma(przysiegi.glowa, u.glowa.plec) : przysiegi.rzad.replace('{urzad}', forma(przysiegi.urzadSzefa, u.osoby[0]!.plec)),
    zgromadzenie: przysiegi.zgromadzenie, izby: ([0, 1] as const).map((i) => izbaPl(w, i).m),
    sala: u.rodzaj === 'glowa' ? miejscaNaSali(w, s, [...wIzbie(s, 0), ...wIzbie(s, 1)], () => []).filter((x) => x.id !== u.glowa.id && x.id !== u.marszalek?.id) : [],
  };
}
export type WidokUroczystosci = NonNullable<ReturnType<typeof uroczystosc>>;
