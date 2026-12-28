/**
 * Fabuły: wieloodcinkowe wątki z prawdziwymi ludźmi z gry. Decyzja z pierwszej sceny wraca po miesiącach, a człowiek pamięta, jak go potraktowano.
 * Silnik nie zna treści: bierze ją z paczki, obsadza role i prowadzi od sceny do sceny.
 */
import { strumien, type Los } from '../losowosc.ts';
import type { Odpowiedz } from './akcje.ts';
import { nazwiskaZajete } from './partieGry.ts';
import { losujPolityka, nowyDom, odejscie, osoba, przenies } from './osoby.ts';
import { faza, najblizszyRywal, spelniony, zastosuj } from './skutki.ts';
import { srednia } from './sondazeGry.ts';
import { grajace, mld, nazwaOsoby, ogranicz, partia, zapisz, znajdz, type Osoba, type StanGry, type Swiat, type Sprawa } from './stan.ts';
import type { FabulyGry, RolaWatku, Watek } from './stanOpowiesci.ts';
import type { Skutek } from './skutek.ts';
import { znanaOsoba } from './gwiazdy.ts';
import { polacz } from './strategia.ts';
import { dodajSlawe, poOdejsciu, zapamietajOsobie, zmienWiez } from './wiezi.ts';
import { obsadzZarzad } from './zarzad.ts';

type Wzor = Swiat['t']['fabuly'][number];
type Dodaj = (x: Sprawa) => void;
const NARAZ = 3;
/** Ten sam wątek może wrócić najwcześniej po czterech latach, z inną obsadą. */
const ODSTEP = 208;
export const fabulyGry = (s: StanGry): FabulyGry => (s.fabuly ??= { numer: 0, aktywne: [], minione: [], powroty: [] });
const wzorWatku = (w: Swiat, id: string): Wzor => znajdz(w.t.fabuly, id, 'wątek');

/** Pieniądze w wątkach rosną razem z partią: co dla dużej jest drobiazgiem, małą by zabiło. */
export const skalaKasy = (w: Swiat, s: StanGry, id: string): number => ogranicz(0.12 + 3.4 * (srednia(w, s)[id] ?? 0), 0.12, 1.3);
const zKasa = (w: Swiat, s: StanGry, x: readonly Skutek[]): Skutek[] => { const k = skalaKasy(w, s, s.gracz); return x.map((q) => (q.co === 'kasa' ? { ...q, zl: Math.round((q.zl * k) / 1000) * 1000 } : q)); };

const jako = (o: { id: string; imie: string; nazwisko: string; plec: 'k' | 'm'; wiek: number }, p?: string): RolaWatku => ({ id: o.id, nazwa: nazwaOsoby(o), plec: o.plec, wiek: o.wiek, ...(p ? { partia: p } : {}) });
function obsadz(w: Swiat, s: StanGry, wz: Wzor, los: Los, gotowa: Record<string, RolaWatku> = {}): Record<string, RolaWatku> | null {
  const ja = partia(s, s.gracz);
  const wynik: Record<string, RolaWatku> = {};
  const zajeci = new Set<string>([ja.lider.id]);
  for (const a of s.fabuly?.aktywne ?? []) for (const r of Object.values(a.obsada)) if (r.id) zajeci.add(r.id);
  const moi = s.osoby.filter((o) => o.partia === ja.id);
  const wZarzadzie = new Set(Object.values(ja.zarzad));
  const naj = (l: Osoba[], f: (o: Osoba) => number): Osoba | undefined => l.filter((o) => !zajeci.has(o.id)).map((o) => [f(o) + 14 * los.ulamek(), o] as const).sort((a, b) => b[0] - a[0])[0]?.[1];
  const mandat = (o: Osoba): number => (o.izba !== null ? 22 : 0);
  const zZarzadu = (f: string): Osoba | undefined => moi.find((o) => o.id === ja.zarzad[f] && !zajeci.has(o.id));
  for (const [rola, d] of Object.entries(wz.obsada)) {
    let r: RolaWatku | undefined = gotowa[rola];
    if (r?.id && !osoba(s, r.id)) return null;
    if (!r) {
      let o: Osoba | undefined;
      switch (d.kto) {
        case 'zastepca': case 'sztab': case 'rzecznik': case 'skarbnik': o = zZarzadu(d.kto); break;
        case 'posel': o = naj(moi.filter((x) => !wZarzadzie.has(x.id)), mandat); break;
        case 'lojalny': o = naj(moi, (x) => x.lojalnosc + mandat(x)); break;
        case 'ambitny': o = naj(moi, (x) => x.ambicja * 1.4 - x.lojalnosc * 0.5 + mandat(x)); break;
        case 'mlody': o = naj(moi, (x) => -2 * x.wiek + 0.4 * x.cechy.charyzma); break;
        case 'doswiadczony': o = naj(moi, (x) => 1.6 * x.wiek + 0.4 * x.cechy.kompetencje); break;
        case 'burmistrz': {
          const m = Object.entries(s.samorzad.jednostki).filter(([id, j]) => j.szef?.partia === ja.id && w.samorzady.get(id)?.rodzaj === 'miasto').sort((a, b) => b[1].ocena - a[1].ocena).slice(0, 4);
          const x = m[los.calkowita(Math.max(1, m.length))];
          if (x) o = znanaOsoba(w, s, x[0]);
          break;
        }
        case 'rywal': { const q = najblizszyRywal(w, s, ja.id); if (q) r = jako(partia(s, q).lider, q); break; }
        case 'maly': {
          const sr = srednia(w, s);
          const l = grajace(w, s).filter((p) => p.id !== ja.id && (sr[p.id] ?? 0) < 0.09 && !s.rzad.udzial[p.id]);
          const q = l[los.calkowita(Math.max(1, l.length))];
          if (q) r = jako(q.lider, q.id);
          break;
        }
        case 'obcy': { const x = naj(s.osoby.filter((q) => q.izba === 0 && q.partia !== ja.id && q.partia !== w.t.kraj.zbiorcza), (q) => 60 - q.lojalnosc); if (x) r = jako(x, x.partia); break; }
        case 'premier': { const x = osoba(s, s.rzad.premier); if (x) r = jako(x.o, x.partia); break; }
        case 'glowa': r = jako(s.glowa, s.glowa.partia); break;
        case 'postac': { const x = losujPolityka(w, s.ziarno, `postac/${wz.id}/${s.tydzien}/${rola}`, nazwiskaZajete(s.partie)); r = { nazwa: nazwaOsoby(x), plec: x.plec, wiek: x.wiek }; break; }
      }
      if (o) r = jako(o, ja.id);
    }
    if (!r) return null;
    if (r.id && zajeci.has(r.id)) return null;
    if (r.id) zajeci.add(r.id);
    wynik[rola] = r;
  }
  return wynik;
}
const skrot = (s: StanGry, id: string | undefined): string => (id && s.partie.some((p) => p.id === id) ? partia(s, id).skrot : '');
export function wypelnij(s: StanGry, tekst: string, obsada: Record<string, RolaWatku>): string {
  return tekst.replace(/\{(\w+)(\.partia)?\}/g, (calosc, rola: string, p?: string) => {
    if (rola === 'partia') return partia(s, s.gracz).nazwa;
    if (rola === 'lider') return nazwaOsoby(partia(s, s.gracz).lider);
    const r = obsada[rola];
    return r ? (p ? skrot(s, r.partia) : r.nazwa) : calosc;
  });
}
/** Człowiek mógł w międzyczasie umrzeć albo odejść z partii. Wtedy wątek cicho się kończy. */
const wszyscyObecni = (s: StanGry, a: Watek): boolean => Object.values(a.obsada).every((r) => { if (!r.id || s.glowa.id === r.id) return true; const x = osoba(s, r.id); if (!x) return Object.values(s.samorzad.jednostki).some((j) => j.szef?.osoba === r.id); return !(r.partia === s.gracz && x.partia !== s.gracz); });

export function tydzienFabul(w: Swiat, s: StanGry, dodaj: Dodaj): void {
  if (faza(s) === 'po') return;
  const f = fabulyGry(s);
  for (const a of [...f.aktywne]) {
    if (!wszyscyObecni(s, a)) { zamknij(s, w, a, null); s.sprawy = s.sprawy.filter((x) => x.dane['watek'] !== a.nr); continue; }
    if (!a.czeka && a.kiedy <= s.tydzien) pokaz(w, s, a, dodaj);
  }
  const los = strumien(s.ziarno, `fabula/${s.tydzien}`);
  for (const p of f.powroty.filter((x) => x.tydzien <= s.tydzien)) {
    f.powroty = f.powroty.filter((x) => x !== p);
    if (los.ulamek() < p.szansa) zacznijWatek(w, s, p.wzor, dodaj, p.obsada);
  }
  // Pierwszy wątek zaczyna się szybko, kolejne co kilka miesięcy. W kampanii nic nowego: i tak dużo się dzieje
  if (s.tydzien < 3 || s.wybory.data || f.aktywne.length >= NARAZ) return;
  const ostatni = s.ostatnieWydarzenia['fabula'] ?? -99;
  if (los.ulamek() > (f.numer === 0 ? 0.6 : s.tydzien - ostatni < 5 ? 0 : [0.2, 0.09, 0.04][f.aktywne.length]!)) return;
  const wolne = w.t.fabuly.filter((z) => !z.tylkoPowrot && s.tydzien - (s.ostatnieWydarzenia[`fabula/${z.id}`] ?? -999) > ODSTEP && !f.aktywne.some((a) => a.wzor === z.id) && z.warunki.every((q) => spelniony(w, s, q, s.gracz)));
  // Najpierw to, czego gracz jeszcze nie widział
  const waga = (z: Wzor): number => z.waga * (s.ostatnieWydarzenia[`fabula/${z.id}`] === undefined ? 1 : 0.15);
  for (let i = 0; i < 4 && wolne.length; i++) {
    let r = los.ulamek() * wolne.reduce((a, z) => a + waga(z), 0);
    const z = wolne.find((q) => (r -= waga(q)) < 0) ?? wolne[0]!;
    if (zacznijWatek(w, s, z.id, dodaj)) return;
    wolne.splice(wolne.indexOf(z), 1);
  }
}
export function zacznijWatek(w: Swiat, s: StanGry, id: string, dodaj: Dodaj, gotowa?: Record<string, RolaWatku>): Watek | null {
  const z = wzorWatku(w, id);
  const obsada = obsadz(w, s, z, strumien(s.ziarno, `obsada/${id}/${s.tydzien}`), gotowa);
  if (!obsada) return null;
  const f = fabulyGry(s);
  const a: Watek = { nr: ++f.numer, wzor: id, od: s.tydzien, obsada, flagi: [], scena: z.start, kiedy: s.tydzien, czeka: false, przebieg: [] };
  f.aktywne.push(a);
  s.ostatnieWydarzenia[`fabula/${id}`] = s.tydzien; s.ostatnieWydarzenia['fabula'] = s.tydzien;
  pokaz(w, s, a, dodaj);
  return a;
}
function pokaz(w: Swiat, s: StanGry, a: Watek, dodaj: Dodaj): void {
  const z = wzorWatku(w, a.wzor);
  const koniec = z.zakonczenia[a.scena];
  if (koniec) { zakoncz(w, s, a, z, a.scena); return; }
  const sc = z.sceny[a.scena]!;
  a.czeka = true;
  const wspomniani = Object.entries(a.obsada).filter(([r]) => sc.tekst.includes(`{${r}`) || sc.tytul.includes(`{${r}`)).map(([, r]) => r);
  dodaj({
    klucz: `fabula/${a.nr}/${a.scena}/${s.tydzien}`, typ: 'fabula', tytul: wypelnij(s, sc.tytul, a.obsada), tekst: wypelnij(s, sc.tekst, a.obsada), termin: s.tydzien + 5, domyslna: String(sc.opcje.length - 1),
    dane: { watek: a.nr }, obraz: sc.obraz ?? z.obraz, postacie: (wspomniani.length ? wspomniani : Object.values(a.obsada)).slice(0, 2), watek: `${z.nazwa} · odcinek ${a.przebieg.length + 1}`,
    opcje: sc.opcje.map((o, i) => { const zl = zKasa(w, s, o.skutki).reduce((q, x) => q + (x.co === 'kasa' ? x.zl : 0), 0); return { id: String(i), tekst: wypelnij(s, o.tekst, a.obsada), opis: `${wypelnij(s, o.opis, a.obsada)}${zl < 0 ? ` Koszt: ${Math.round(-zl / 1000).toLocaleString('pl-PL')} tys. zł.` : ''}` }; }),
  });
}
type Zmiany = Wzor['zakonczenia'][string]['ludzie'];
function dlaLudzi(w: Swiat, s: StanGry, a: Watek, z: Wzor, zmiany: Zmiany): void {
  const lider = partia(s, s.gracz).lider.id;
  for (const l of zmiany) {
    const r = a.obsada[l.rola];
    if (!r?.id) continue;
    const x = osoba(s, r.id);
    if (l.relacja) zmienWiez(s, lider, r.id, l.relacja, `wątek: ${z.nazwa.toLowerCase()}`);
    if (l.do && l.miedzy && a.obsada[l.do]?.id) zmienWiez(s, r.id, a.obsada[l.do]!.id!, l.miedzy, `wątek: ${z.nazwa.toLowerCase()}`);
    if (l.slawa) dodajSlawe(s, r.id, l.slawa);
    if (l.wspomnienie) zapamietajOsobie(s, r.id, wypelnij(s, l.wspomnienie, a.obsada), l.relacja ? (Math.sign(l.relacja) as -1 | 1) : 0);
    if (!x) continue;
    if (l.lojalnosc) x.o.lojalnosc = ogranicz(x.o.lojalnosc + l.lojalnosc, 0, 100);
    if (l.ambicja) x.o.ambicja = ogranicz(x.o.ambicja + l.ambicja, 0, 100);
    if (x.lider || !l.los) continue;
    const o = x.o as Osoba;
    const nazwa = nazwaOsoby(o);
    if (l.los === 'odchodzi') { const skad = x.partia; const dokad = nowyDom(w, s, o); przenies(w, s, o, dokad); poOdejsciu(s, o.id, nazwa, skad, dokad); zapisz(s, 'partie', `${nazwa} odchodzi z ${partia(s, skad).skrot}${dokad === w.t.kraj.zbiorcza ? '' : ` do ${partia(s, dokad).skrot}`}.`, skad, true); }
    else if (l.los === 'znika') { zapisz(s, 'partie', `${nazwa} kończy z polityką.`, x.partia, true); odejscie(w, s, x); }
    else if (l.los === 'dolacza' && x.partia !== s.gracz) { const skad = x.partia; przenies(w, s, o, s.gracz); poOdejsciu(s, o.id, nazwa, skad, s.gracz); zapisz(s, 'partie', `${nazwa} przechodzi z ${partia(s, skad).skrot} do ${partia(s, s.gracz).skrot}.`, s.gracz, true); }
    else if (l.los === 'awans' && x.partia === s.gracz) { o.cechy.medialnosc = Math.min(92, o.cechy.medialnosc + 5); o.cechy.charyzma = Math.min(92, o.cechy.charyzma + 3); }
  }
  obsadzZarzad(s, partia(s, s.gracz));
}
function zamknij(s: StanGry, w: Swiat, a: Watek, k: { id: string; tekst: string; tytul: string; ton: -1 | 0 | 1 } | null): void {
  const f = fabulyGry(s);
  f.aktywne = f.aktywne.filter((x) => x !== a);
  const pierwsza = a.przebieg[0]?.data ?? s.data;
  f.minione = [...f.minione, { nr: a.nr, wzor: a.wzor, nazwa: wzorWatku(w, a.wzor).nazwa, od: pierwsza, do: s.data, zakonczenie: k?.tytul ?? 'Urwany wątek', tekst: k?.tekst ?? 'Ludzie, których dotyczył, poszli w swoją stronę.', ton: k?.ton ?? 0, obsada: a.obsada, przebieg: a.przebieg }].slice(-40);
}
function zakoncz(w: Swiat, s: StanGry, a: Watek, z: Wzor, id: string): void {
  const k = z.zakonczenia[id]!;
  const tekst = wypelnij(s, k.tekst, a.obsada);
  zastosuj(w, s, zKasa(w, s, k.skutki), s.gracz, z.nazwa);
  dlaLudzi(w, s, a, z, k.ludzie);
  zapisz(s, 'partie', `${z.nazwa}. ${tekst}`, s.gracz, true);
  const partner = Object.values(a.obsada).find((r) => r.partia && r.partia !== s.gracz)?.partia;
  if (k.czyn === 'wspolne-kolo' && partner && partia(s, partner).wycofana === undefined) polacz(s, partner);
  if (k.powrot) { const los = strumien(s.ziarno, `powrot/${a.nr}`); fabulyGry(s).powroty.push({ wzor: k.powrot.watek, tydzien: s.tydzien + k.powrot.za[0] + los.calkowita(k.powrot.za[1] - k.powrot.za[0] + 1), szansa: k.powrot.szansa, obsada: a.obsada }); }
  zamknij(s, w, a, { id, tekst, tytul: wypelnij(s, k.tytul, a.obsada), ton: k.ton });
}
export function rozstrzygnijFabule(w: Swiat, s: StanGry, x: Sprawa, opcja: string): Odpowiedz {
  const a = fabulyGry(s).aktywne.find((q) => q.nr === x.dane['watek']);
  if (!a) return { ok: true, opis: 'Ta historia skończyła się sama.' };
  const z = wzorWatku(w, a.wzor);
  const sc = z.sceny[a.scena]!;
  const o = sc.opcje[Number(opcja)] ?? sc.opcje.at(-1)!;
  const ja = partia(s, s.gracz);
  const skutki = zKasa(w, s, o.skutki);
  const koszt = -skutki.reduce((q, y) => q + (y.co === 'kasa' ? Math.min(0, y.zl) : 0), 0);
  if (koszt > 0 && ja.kasa < koszt && opcja !== x.domyslna) return { ok: false, powod: `W kasie brakuje ${mld((koszt - ja.kasa) / 1e6)} mln zł na ten ruch.` };
  zastosuj(w, s, skutki, s.gracz, z.nazwa);
  dlaLudzi(w, s, a, z, o.ludzie);
  if (o.flaga) a.flagi.push(o.flaga);
  a.przebieg.push({ data: s.data, scena: a.scena, tytul: wypelnij(s, sc.tytul, a.obsada), wybor: wypelnij(s, o.tekst, a.obsada) });
  const los = strumien(s.ziarno, `dalej/${a.nr}/${a.scena}/${opcja}`);
  const mozliwe = o.dalej.filter((d) => !d.gdy || (d.gdy.startsWith('!') ? !a.flagi.includes(d.gdy.slice(1)) : a.flagi.includes(d.gdy)));
  const waga = (d: (typeof o.dalej)[number]): number => d.waga * (d.cecha ? (ja.lider.cechy[d.cecha] / 55) ** 2 : 1);
  let r = los.ulamek() * mozliwe.reduce((q, d) => q + waga(d), 0);
  const d = mozliwe.find((q) => (r -= waga(q)) < 0) ?? mozliwe[0] ?? o.dalej[0]!;
  a.czeka = false; a.scena = d.do; a.kiedy = s.tydzien + d.za[0] + los.calkowita(d.za[1] - d.za[0] + 1);
  const wynik = wypelnij(s, o.wynik, a.obsada);
  zapisz(s, 'decyzja', `${z.nazwa}: ${wynik}`, s.gracz);
  if (a.kiedy <= s.tydzien && z.zakonczenia[a.scena]) zakoncz(w, s, a, z, a.scena);
  return { ok: true, opis: wynik };
}
export function widokFabul(w: Swiat, s: StanGry) {
  const f = s.fabuly;
  return {
    aktywne: (f?.aktywne ?? []).map((a) => { const z = wzorWatku(w, a.wzor); return { nr: a.nr, nazwa: z.nazwa, opis: z.opis, obraz: z.obraz, czeka: a.czeka, tygodni: s.tydzien - a.od, obsada: Object.values(a.obsada), przebieg: a.przebieg }; }),
    minione: [...(f?.minione ?? [])].reverse().map((a) => ({ ...a, obraz: wzorWatku(w, a.wzor).obraz, obsada: Object.values(a.obsada) })),
    widziane: new Set([...(f?.minione ?? []), ...(f?.aktywne ?? [])].map((a) => a.wzor)).size, wszystkie: w.t.fabuly.length,
  };
}
