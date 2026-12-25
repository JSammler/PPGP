/**
 * Unia Europejska: akty prawne, głosowania w Parlamencie i Radzie, wdrażanie, procedury, szczyty, wybory i ludzie.
 * Kraj gracza jest jednym z państw. Jego głos w Radzie oddaje rząd, a rząd wyłania krajowy parlament.
 */
import { dodajDni, dodajMiesiace } from '../kalendarz.ts';
import { policzPoparcie } from '../elektorat.ts';
import { skutkiLacznie } from '../nastroje.ts';
import { oddajGlosy } from '../prognoza.ts';
import { normalna, strumien } from '../losowosc.ts';
import { dhondt, hareNiemeyer } from '../podzial.ts';
import { ordynacjaTypu } from '../reguly.ts';
import { podzielKrajowo } from '../wybory.ts';
import type { Odpowiedz } from './akcje.ts';
import { srednia } from './sondazeGry.ts';
import { nastrojeZeStanu } from './spoleczenstwo.ts';
import { PODZIALY, type PodzialFunduszy } from './fundusze.ts';
import { losujPolityka, naUrzedzieLokalnym, osoba, zacznij, zakoncz, zlozMandat } from './osoby.ts';
import { funkcjaMinistra } from './rzad.ts';
import { dodajWplyw, zastosuj, zmienOcene } from './skutki.ts';
import { grajace, nazwaOsoby, ogranicz, partia, zapisz, znajdz, type AktUnii, type Glos, type Sprawa, type StanGry, type Swiat, type Unia, type WynikPE, type WynikRady } from './stan.ts';
import type { AktUnijny, Szczyt } from './tresc.ts';
import { ocenaDruku, obowiazuje, szefRzadu, wniesProjekt, wToku } from './ustawy.ts';

type Dodaj = (x: Omit<Sprawa, 'dane'> & { dane?: Sprawa['dane'] }) => void;
const nie = (powod: string): Odpowiedz => ({ ok: false, powod });
const osNr = (w: Swiat, os: string): number => w.t.model.osie.indexOf(os);
export const wzorAktu = (w: Swiat, a: Pick<AktUnii, 'wzor'>): AktUnijny => znajdz(w.t.unia.akty, a.wzor, 'akt');
export const aktNr = (s: StanGry, nr: number): AktUnii | undefined => s.unia.akty.find((a) => a.nr === nr);
export const wGrze = (a: AktUnii): boolean => a.etap === 'parlament' || a.etap === 'rada';
const malaLitera = (x: string): string => (/^(Unia|Unii|Unię|Europ)/.test(x) ? x : x[0]!.toLowerCase() + x.slice(1));
const panstw = (n: number): string => (n === 1 ? 'jedno państwo' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? `${n} państwa` : `${n} państw`);
const maRzad = (s: StanGry): boolean => szefRzadu(s) === s.gracz && !s.rzad.ustepuje;
const skrotPartii = (s: StanGry, p: string): string => partia(s, p).skrot;

// ---------- Poglądy ----------

/** Miejsce projektu na osi poglądów po poprawkach. Ustępstwa ciągną go do środka. */
export const kierunekAktu = (w: Swiat, a: AktUnii): number => 3.6 + (ogranicz(wzorAktu(w, a).kierunek + a.przesuniecie, 1, 7) - 3.6) * a.skala;
const zgodnosc = (k: number, poz: number): number => ogranicz(1.15 - 0.58 * Math.abs(k - poz), -1.7, 1.15);
const naGlos = (x: number): Glos => (x > 0.05 ? 'za' : x < -0.3 ? 'przeciw' : 'wstrzymuje');

export interface OpiniaUE { glos: Glos; wynik: number; powody: string[] }
export function opiniaPanstwa(w: Swiat, s: StanGry, a: AktUnii, kraj: string): OpiniaUE {
  const t = wzorAktu(w, a);
  const os = znajdz(w.t.osie, t.os, 'oś').nazwa.toLowerCase();
  const poz = kraj === w.t.unia.kraj ? pozycjaRzadu(w, s)[osNr(w, t.os)]! : s.unia.panstwa[kraj]!.pozycje[osNr(w, t.os)]!;
  const z = zgodnosc(kierunekAktu(w, a), poz);
  const interes = 0.85 * (t.interesy[kraj] ?? 0);
  const x = z + interes + (kraj === w.t.unia.kraj ? 0 : 0.28 * normalna(strumien(s.ziarno, `rada/${a.nr}/${kraj}`)));
  const powody = [z > 0.25 ? `Zgodne z poglądami rządu (${os})` : z < -0.1 ? `Sprzeczne z poglądami rządu (${os})` : `Rząd nie ma tu mocnych poglądów (${os})`];
  if (interes > 0.2) powody.unshift('Kraj na tym zyska'); else if (interes < -0.2) powody.unshift('Kraj na tym straci');
  const u = a.umowy[kraj];
  return { glos: u ?? naGlos(x), wynik: x, powody: u ? ['Uzgodnione z naszym rządem', ...powody] : powody };
}
/** Pogląd rządu to średnia partii koalicji, z podwójną wagą partii premiera. */
export function pozycjaRzadu(w: Swiat, s: StanGry): number[] {
  const p = Object.entries(s.rzad.udzial).filter(([id]) => s.nastroje.pozycje[id]);
  const suma = p.reduce((a, [, u]) => a + u * u, 0);
  return w.t.model.osie.map((_, i) => (suma ? p.reduce((a, [id, u]) => a + u * u * s.nastroje.pozycje[id]![i]!, 0) / suma : 4));
}
/** Jak głosuje nasz kraj: decyzja szefa rządu albo pogląd rządu i interes kraju. */
export const glosKraju = (w: Swiat, s: StanGry, a: AktUnii): Glos => a.stanowisko ?? opiniaPanstwa(w, s, a, w.t.unia.kraj).glos;
export const opiniaPartiiUE = (w: Swiat, s: StanGry, a: AktUnii, id: string): number => zgodnosc(kierunekAktu(w, a), s.nastroje.pozycje[id]![osNr(w, wzorAktu(w, a).os)]!) + 0.5 * (wzorAktu(w, a).interesy[w.t.unia.kraj] ?? 0);

// ---------- Parlament ----------

export const pozycjaGrupy = (w: Swiat, s: StanGry, g: string): readonly number[] => (s.unia.wlasna && g === WLASNA ? s.nastroje.pozycje[s.unia.wlasna.partia] ?? w.t.unia.pozycjeGrup['NI']! : w.t.unia.pozycjeGrup[g]!);
export const WLASNA = 'wlasna';
export const grupyPE = (w: Swiat, s: StanGry) => [...w.t.unia.grupy.map((g) => ({ ...g })), ...(s.unia.wlasna ? [{ id: WLASNA, nazwa: s.unia.wlasna.nazwa, skrot: s.unia.wlasna.nazwa, kolor: partia(s, s.unia.wlasna.partia).kolor, opis: `Grupa założona przez ${partia(s, s.unia.wlasna.partia).skrot}.` }] : [])];
export const bezGrupy = (w: Swiat): string => w.t.unia.grupy.find((g) => g.bezGrupy)!.id;
export const poslowiePartii = (s: StanGry, p: string): number => Object.values(s.unia.nasi[p] ?? {}).reduce((a, b) => a + b, 0);
/** Główna grupa partii: tam, gdzie siedzi najwięcej jej posłów. */
export const grupaPartiiPE = (s: StanGry, p: string): string | null => Object.entries(s.unia.nasi[p] ?? {}).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]?.[0] ?? null;
/** Mandaty grup: obce delegacje i nasi posłowie. */
export function skladPE(w: Swiat, s: StanGry): Record<string, number> {
  const m: Record<string, number> = Object.fromEntries(grupyPE(w, s).map((g) => [g.id, 0]));
  for (const [k, x] of Object.entries(s.unia.panstwa)) if (k !== w.t.unia.kraj) for (const [g, n] of Object.entries(x.poslowie)) m[g] = (m[g] ?? 0) + n;
  for (const x of Object.values(s.unia.nasi)) for (const [g, n] of Object.entries(x)) m[g] = (m[g] ?? 0) + n;
  return m;
}
/** Większość omija grupy, które chcą rozmontować Unię: bez stanowisk i sprawozdań. Decyduje odległość poglądów, a nie nazwa. */
export function izolowana(w: Swiat, s: StanGry, g: string): boolean {
  if (g === bezGrupy(w)) return true;
  const i = osNr(w, 'europa');
  const m = skladPE(w, s);
  const suma = Object.values(m).reduce((a, b) => a + b, 0);
  return pozycjaGrupy(w, s, g)[i]! - Object.entries(m).reduce((a, [x, n]) => a + n * pozycjaGrupy(w, s, x)[i]!, 0) / suma > 2.4;
}
export function opiniaGrupy(w: Swiat, s: StanGry, a: AktUnii, g: string): number {
  // Grupy z większości parlamentarnej chętniej przyjmują kompromisy, które same wynegocjowały
  return zgodnosc(kierunekAktu(w, a), pozycjaGrupy(w, s, g)[osNr(w, wzorAktu(w, a).os)]!) + (izolowana(w, s, g) ? -0.45 : -0.1) + 0.4 * normalna(strumien(s.ziarno, `pe/${a.nr}/${g}`));
}
export const glosPoslow = (w: Swiat, s: StanGry, a: AktUnii, p: string): Glos => (p === s.gracz && a.poslowie ? a.poslowie : naGlos(0.6 * opiniaPartiiUE(w, s, a, p) + 0.4 * opiniaGrupy(w, s, a, grupaPartiiPE(s, p) ?? bezGrupy(w))));
/** `naprawde`: samo głosowanie. Bez tego to rachunek sztabu, który niezdecydowanych tylko zgaduje. */
export function policzPE(w: Swiat, s: StanGry, a: AktUnii, naprawde = false): WynikPE {
  const obce: Record<string, number> = {};
  for (const [k, x] of Object.entries(s.unia.panstwa)) if (k !== w.t.unia.kraj) for (const [g, n] of Object.entries(x.poslowie)) obce[g] = (obce[g] ?? 0) + n;
  const grupy: WynikPE['grupy'] = {};
  const dodaj = (g: string, co: Glos, n: number): void => { const y = (grupy[g] ??= { za: 0, przeciw: 0, wstrzymuje: 0 }); y[co] += n; };
  for (const [g, n] of Object.entries(obce)) {
    const x = opiniaGrupy(w, s, a, g) + (naprawde ? 0.16 * normalna(strumien(s.ziarno, `pe/${a.nr}/${g}/sala`)) : 0);
    const glos = naGlos(x);
    // Im słabszy pogląd grupy, tym więcej posłów głosuje po swojemu
    const inni = Math.round(n * (g === bezGrupy(w) ? 0.4 : ogranicz(0.22 - 0.17 * Math.abs(x), 0.03, 0.22)));
    dodaj(g, glos, n - inni);
    dodaj(g, glos === 'przeciw' ? 'za' : 'przeciw', Math.ceil(inni / 2));
    dodaj(g, glos === 'wstrzymuje' ? 'za' : 'wstrzymuje', Math.floor(inni / 2));
  }
  const nasi: Record<string, Glos> = {};
  for (const [p, x] of Object.entries(s.unia.nasi)) {
    if (!poslowiePartii(s, p)) continue;
    nasi[p] = glosPoslow(w, s, a, p);
    for (const [g, n] of Object.entries(x)) if (n) dodaj(g, nasi[p]!, n);
  }
  const suma = (k: Glos): number => Object.values(grupy).reduce((q, y) => q + y[k], 0);
  return { data: s.data, grupy, nasi, za: suma('za'), przeciw: suma('przeciw'), wstrzymalo: suma('wstrzymuje'), przyjete: suma('za') > suma('przeciw') };
}

// ---------- Rada ----------

export interface ProgRady { panstwa: number; ludnosc: number; blokada: number }
/** Czy głosy wystarczą. Bez jednomyślności: 55% państw i 65% ludności, a zablokować może dopiero grupa co najmniej czterech. */
export function czyPrzechodzi(w: Swiat, s: StanGry, tryb: AktUnijny['tryb'], glosy: Readonly<Record<string, Glos>>): { przyjete: boolean; za: number; ludnosc: number; powod: string } {
  const p = w.ustroj<ProgRady>(s, 'ue.wiekszosc');
  const wszystkie = Object.keys(s.unia.panstwa);
  const za = wszystkie.filter((k) => glosy[k] === 'za');
  const lud = (l: readonly string[]): number => l.reduce((a, k) => a + s.unia.panstwa[k]!.ludnosc, 0);
  const ludnosc = (100 * lud(za)) / lud(wszystkie);
  const przeciw = wszystkie.filter((k) => glosy[k] === 'przeciw').length;
  if (tryb === 'jednomyslnosc') return { przyjete: przeciw === 0, za: za.length, ludnosc, powod: przeciw ? `Sprzeciw: ${panstw(przeciw)}` : 'Nikt się nie sprzeciwił' };
  if (za.length < Math.ceil((p.panstwa / 100) * wszystkie.length)) return { przyjete: false, za: za.length, ludnosc, powod: `Za mało państw: ${za.length} z ${wszystkie.length}` };
  if (ludnosc >= p.ludnosc) return { przyjete: true, za: za.length, ludnosc, powod: 'Są obie większości: państw i ludności' };
  return wszystkie.length - za.length < p.blokada ? { przyjete: true, za: za.length, ludnosc, powod: 'Sprzeciwiło się za mało państw, żeby zablokować' } : { przyjete: false, za: za.length, ludnosc, powod: 'Mniejszość blokująca: za mało ludności po stronie „za”' };
}
export function policzRade(w: Swiat, s: StanGry, a: AktUnii, naprawde = false): WynikRady {
  const glosy = Object.fromEntries(Object.keys(s.unia.panstwa).map((k) => {
    if (k === w.t.unia.kraj) return [k, glosKraju(w, s, a)];
    const o = opiniaPanstwa(w, s, a, k);
    return [k, naprawde && !a.umowy[k] ? naGlos(o.wynik + 0.2 * normalna(strumien(s.ziarno, `rada/${a.nr}/${k}/sala`))) : o.glos];
  }));
  const x = czyPrzechodzi(w, s, wzorAktu(w, a).tryb, glosy);
  return { data: s.data, glosy, ...x };
}
export const zmienRelacje = (s: StanGry, kraj: string, d: number): void => { const p = s.unia.panstwa[kraj]; if (p) p.relacje = ogranicz(p.relacje + d, -100, 100); };

// ---------- Droga projektu ----------

export const doGlosowaniaUE = (s: StanGry): AktUnii[] => s.unia.akty.filter((a) => wGrze(a) && a.termin <= s.tydzien + 1);
function nowyAkt(s: StanGry, wzor: string, etap: 'parlament' | 'rada', tygodni: number): AktUnii {
  const a: AktUnii = { nr: ++s.unia.numer, wzor, etap, termin: s.tydzien + tygodni, data: s.data, przesuniecie: 0, skala: 1, sprawozdawca: null, umowy: {}, stanowisko: null, poslowie: null, pe: null, rada: null };
  s.unia.akty.push(a);
  return a;
}
/** Przeprowadza głosowanie, na które przyszedł czas. */
function krokAktu(w: Swiat, s: StanGry, a: AktUnii): void {
  const t = wzorAktu(w, a);
  if (a.etap === 'parlament') {
    a.pe = policzPE(w, s, a, true);
    s.unia.glosowania.push({ nr: a.nr, gdzie: 'parlament', tydzien: s.tydzien });
    zapisz(s, 'unia', `Parlament Unii ${a.pe.przyjete ? 'popiera' : 'odrzuca'} projekt: ${t.nazwa} (${a.pe.za} za, ${a.pe.przeciw} przeciw).`);
    for (const [p, g] of Object.entries(a.pe.nasi)) {
      // Głos wbrew programowi widać w kraju
      const o = opiniaPartiiUE(w, s, a, p);
      if (Math.abs(o) > 0.5 && ((o > 0 && g === 'przeciw') || (o < 0 && g === 'za'))) zmienOcene(s, p, 'wiarygodnosc', -0.6);
      if (a.sprawozdawca === p && a.pe.przyjete) { zmienOcene(s, p, 'wiarygodnosc', 0.8); s.rozglos[p] = (s.rozglos[p] ?? 0) + 0.5; s.unia.wplyw[p] = ogranicz((s.unia.wplyw[p] ?? 0) + 8, 0, 100); }
    }
    if (a.pe.przyjete) { a.etap = 'rada'; a.termin = s.tydzien + 7 + Math.floor(7 * strumien(s.ziarno, `akt/${a.nr}/rada`).ulamek()); } else { a.etap = 'odrzucony'; a.termin = s.tydzien; }
    return;
  }
  a.rada = policzRade(w, s, a, true);
  s.unia.glosowania.push({ nr: a.nr, gdzie: 'rada', tydzien: s.tydzien });
  a.etap = a.rada.przyjete ? 'przyjety' : 'odrzucony';
  a.termin = s.tydzien;
  const nasz = a.rada.glosy[w.t.unia.kraj]!;
  const szef = szefRzadu(s);
  zapisz(s, 'unia', `Rada Unii ${a.rada.przyjete ? 'przyjmuje' : 'nie przyjmuje'}: ${t.nazwa}. Nasz głos: ${{ za: 'za', przeciw: 'przeciw', wstrzymuje: 'wstrzymujemy się' }[nasz]}. ${a.rada.powod}.`, undefined, true);
  // Obietnice złożone innym państwom
  for (const o of s.unia.obietnice.filter((x) => x.nr === a.nr)) {
    if (o.glos === nasz) zmienRelacje(s, o.kraj, 10);
    else { zmienRelacje(s, o.kraj, -35); for (const k of Object.keys(s.unia.panstwa)) zmienRelacje(s, k, -3); zapisz(s, 'unia', `${s.unia.panstwa[o.kraj]!.nazwa} zarzuca nam złamane słowo przy głosowaniu: ${t.nazwa}.`); }
  }
  s.unia.obietnice = s.unia.obietnice.filter((x) => x.nr !== a.nr);
  const wygrana = (nasz === 'za') === a.rada.przyjete && nasz !== 'wstrzymuje';
  s.nastroje = { ...s.nastroje, ocenaRzadu: ogranicz(s.nastroje.ocenaRzadu + (nasz === 'wstrzymuje' ? 0 : wygrana ? 0.5 : -0.6), -50, 50) };
  for (const [k, g] of Object.entries(a.rada.glosy)) if (k !== w.t.unia.kraj) zmienRelacje(s, k, g === nasz ? 1.5 : t.tryb === 'jednomyslnosc' && nasz === 'przeciw' && g === 'za' ? -7 : g !== 'wstrzymuje' && nasz !== 'wstrzymuje' ? -1.5 : 0);
  if (szef && s.nastroje.pozycje[szef]) {
    const o = opiniaPartiiUE(w, s, a, szef);
    if (nasz !== 'wstrzymuje' && Math.abs(o) > 0.35) dodajWplyw(w, s, { przyczyna: 'wydarzenie', opis: `Głos w Radzie Unii: ${t.nazwa}`, partia: szef, sila: (o > 0) === (nasz === 'za') ? 0.012 : -0.018 });
  }
  if (!a.rada.przyjete) return;
  if (t.rodzaj === 'dyrektywa') {
    if (!s.rzad.programy.some((p) => p.id === t.program)) s.unia.wdrozenia.push({ nr: a.nr, akt: t.id, program: t.program!, termin: s.tydzien + t.wdrozenie!, krok: 0, od: s.tydzien, kary: 0 });
    zapisz(s, 'unia', `Mamy ${t.wdrozenie} tygodni na wdrożenie: ${t.nazwa}. Potrzebna jest ustawa.`);
  } else {
    zastosuj(w, s, t.skutki, szef || s.gracz, t.nazwa, a.skala);
    if (t.fundusze) s.unia.fundusze.poziom += t.fundusze;
  }
}
/** Gracz ogląda głosowanie na żywo: odbywa się teraz, a nie przy zakończeniu tygodnia. */
export function glosujUE(w: Swiat, s: StanGry, nr: number): Odpowiedz {
  const a = aktNr(s, nr);
  if (!a || !doGlosowaniaUE(s).includes(a)) return nie('To głosowanie nie odbywa się w tym tygodniu.');
  krokAktu(w, s, a);
  s.sprawy = s.sprawy.filter((x) => x.klucz !== `unia/rada/${nr}`);
  return { ok: true, opis: a.etap === 'odrzucony' ? 'Projekt przepadł.' : a.etap === 'rada' ? 'Projekt idzie do Rady.' : 'Projekt przyjęty.' };
}
export function stanowiskoUE(w: Swiat, s: StanGry, nr: number, gdzie: 'kraj' | 'poslowie', glos: Glos | null): Odpowiedz {
  const a = aktNr(s, nr);
  if (!a || !wGrze(a)) return nie('Ten projekt nie czeka już na głosowanie.');
  if (gdzie === 'kraj') {
    if (!maRzad(s)) return nie('Głos kraju oddaje rząd, a Wasza partia nim nie kieruje.');
    a.stanowisko = glos;
    return { ok: true, opis: glos ? `Instrukcja dla ministra: ${NAZWA[glos]}.` : 'Rząd zagłosuje według swoich poglądów i interesu kraju.' };
  }
  if (a.etap !== 'parlament') return nie('Parlament już głosował.');
  if (!poslowiePartii(s, s.gracz)) return nie('Nie macie posłów w tym Parlamencie.');
  a.poslowie = glos;
  void w;
  return { ok: true, opis: glos ? `Wasi posłowie zagłosują: ${NAZWA[glos]}.` : 'Posłowie zagłosują po swojemu.' };
}
const NAZWA: Record<Glos, string> = { za: 'za', przeciw: 'przeciw', wstrzymuje: 'wstrzymujemy się' };
export const ROZMOWY_W_TYGODNIU = 3;
const negocjator = (s: StanGry): number => osoba(s, s.rzad.premier)?.o.cechy.negocjacje ?? 50;
export type SposobUE = 'glos' | 'presja';
/** Projekt, przy którym to państwo potrzebuje naszego głosu, a my jeszcze nic nikomu nie obiecaliśmy. */
export function czegoChce(w: Swiat, s: StanGry, nr: number, kraj: string): { nr: number; glos: Glos } | null {
  return s.unia.akty.filter((a) => wGrze(a) && a.nr !== nr && !a.stanowisko && !s.unia.obietnice.some((o) => o.nr === a.nr)).map((a) => ({ a, o: opiniaPanstwa(w, s, a, kraj) })).filter((x) => Math.abs(x.o.wynik) > 0.35 && x.o.glos !== 'wstrzymuje').sort((a, b) => Math.abs(b.o.wynik) - Math.abs(a.o.wynik)).map((x) => ({ nr: x.a.nr, glos: x.o.glos }))[0] ?? null;
}
export function szansaRozmowy(w: Swiat, s: StanGry, a: AktUnii, kraj: string, sposob: SposobUE): number {
  const cel = glosKraju(w, s, a);
  const x = opiniaPanstwa(w, s, a, kraj).wynik * (cel === 'przeciw' ? -1 : 1);
  return ogranicz(0.42 + 0.42 * x + (negocjator(s) - 50) / 130 + s.unia.panstwa[kraj]!.relacje / 160 + (sposob === 'glos' ? 0.25 : -0.05), 0.02, 0.95);
}
export function negocjujUE(w: Swiat, s: StanGry, nr: number, kraj: string, sposob: SposobUE): Odpowiedz {
  const a = aktNr(s, nr);
  if (!maRzad(s)) return nie('W Radzie rozmawia rząd, a Wasza partia nim nie kieruje.');
  if (!a || !wGrze(a)) return nie('Ten projekt nie czeka już na głosowanie.');
  const p = s.unia.panstwa[kraj];
  if (!p || kraj === w.t.unia.kraj) return nie('Wybierz inne państwo.');
  if (s.unia.rozmowy >= ROZMOWY_W_TYGODNIU) return nie(`W tygodniu starczy czasu na ${ROZMOWY_W_TYGODNIU} rozmowy.`);
  const cel = glosKraju(w, s, a);
  if (cel === 'wstrzymuje') return nie('Najpierw ustal nasze stanowisko: za albo przeciw.');
  if (opiniaPanstwa(w, s, a, kraj).glos === cel) return nie(`${p.nazwa} już myśli tak jak my.`);
  const wzamian = sposob === 'glos' ? czegoChce(w, s, nr, kraj) : null;
  if (sposob === 'glos' && !wzamian) return nie(`${p.nazwa} nie potrzebuje teraz naszego głosu w żadnej sprawie.`);
  const udane = strumien(s.ziarno, `rozmowa/${s.tydzien}/${s.unia.rozmowy}/${nr}/${kraj}`).ulamek() < szansaRozmowy(w, s, a, kraj, sposob);
  s.unia.rozmowy += 1;
  if (!udane) { zmienRelacje(s, kraj, sposob === 'presja' ? -8 : -1); return { ok: true, opis: `${p.nazwa} odmawia.${sposob === 'presja' ? ' Nacisk zepsuł stosunki.' : ''}` }; }
  a.umowy[kraj] = cel;
  if (wzamian) {
    s.unia.obietnice.push({ kraj, ...wzamian });
    aktNr(s, wzamian.nr)!.stanowisko = wzamian.glos;
    zmienRelacje(s, kraj, 4);
    return { ok: true, opis: `Umowa stoi: ${p.nazwa} głosuje z nami, a my zagłosujemy „${NAZWA[wzamian.glos]}” w sprawie: ${wzorAktu(w, aktNr(s, wzamian.nr)!).nazwa}.` };
  }
  zmienRelacje(s, kraj, -3);
  return { ok: true, opis: `${p.nazwa} zagłosuje tak jak my.` };
}
/** Ustępstwo w treści: projekt przesuwa się do środka i słabnie, ale łatwiej zebrać głosy. */
export function ustepstwoUE(w: Swiat, s: StanGry, nr: number): Odpowiedz {
  const a = aktNr(s, nr);
  if (!maRzad(s)) return nie('Poprawki w Radzie zgłasza rząd, a Wasza partia nim nie kieruje.');
  if (!a || a.etap !== 'rada') return nie('Poprawki w Radzie są możliwe dopiero po głosowaniu Parlamentu.');
  if (a.skala < 0.6) return nie('Z projektu już niewiele zostało. Dalsze poprawki nie mają sensu.');
  if (s.unia.rozmowy >= ROZMOWY_W_TYGODNIU) return nie('W tym tygodniu nie ma już czasu na rozmowy.');
  s.unia.rozmowy += 1;
  a.skala = Math.round(100 * (a.skala - 0.2)) / 100;
  void w;
  return { ok: true, opis: 'Projekt jest łagodniejszy. Zadziała słabiej, ale łatwiej go przyjąć.' };
}
export const KOSZT_SPRAWOZDANIA = 18;
/** Sprawozdawca prowadzi projekt przez Parlament i może przesunąć jego treść. */
export function sprawozdanieUE(w: Swiat, s: StanGry, nr: number, kierunek: -1 | 0 | 1): Odpowiedz {
  const a = aktNr(s, nr);
  const p = s.gracz;
  const g = grupaPartiiPE(s, p);
  if (!a || a.etap !== 'parlament') return nie('Projekt nie jest już w Parlamencie.');
  if (!g) return nie('Nie macie posłów w tym Parlamencie.');
  if (a.sprawozdawca === p) return nie('To już Wasze sprawozdanie.');
  if (a.sprawozdawca) return nie('Sprawozdanie dostał ktoś inny.');
  if (izolowana(w, s, g)) return nie('Większość nie daje sprawozdań posłom Waszej grupy.');
  if ((s.unia.wplyw[p] ?? 0) < KOSZT_SPRAWOZDANIA) return nie(`Potrzeba ${KOSZT_SPRAWOZDANIA} punktów wpływu. Rosną z pracą posłów i ze stanowiskami.`);
  s.unia.wplyw[p]! -= KOSZT_SPRAWOZDANIA;
  const m = skladPE(w, s);
  const szansa = ogranicz(0.35 + 1.1 * (m[g]! / Object.values(m).reduce((x, y) => x + y, 0)) + 0.05 * Math.sqrt(poslowiePartii(s, p)), 0.3, 0.85);
  if (strumien(s.ziarno, `sprawozdanie/${nr}/${s.tydzien}`).ulamek() > szansa) { a.sprawozdawca = '-'; return { ok: true, opis: 'Sprawozdanie dostaje inna grupa. Tym razem się nie udało.' }; }
  a.sprawozdawca = p;
  a.przesuniecie += 0.9 * kierunek;
  zapisz(s, 'unia', `Sprawozdanie w Parlamencie Unii prowadzi ${skrotPartii(s, p)}: ${wzorAktu(w, a).nazwa}.`, p);
  return { ok: true, opis: `Prowadzicie ten projekt.${kierunek ? ' Treść przesunęła się w Waszą stronę.' : ''}` };
}

// ---------- Stanowiska i grupy ----------

const suma = (x: Readonly<Record<string, number>>): number => Object.values(x).reduce((a, b) => a + b, 0);
/** Podział stanowisk: najpierw między grupy, potem w grupie między państwa, a na końcu między nasze partie. */
export function rozdzielStanowiska(w: Swiat, s: StanGry): void {
  const lista = w.t.unia.stanowiska.flatMap((x) => Array.from({ length: x.ile }, () => x));
  const los = strumien(s.ziarno, `stanowiska/${s.data}`);
  const r = { los, protokol: [] };
  const m = skladPE(w, s);
  const grupy = grupyPE(w, s).filter((g) => m[g.id] && !izolowana(w, s, g.id)).map((g) => ({ id: g.id, glosy: m[g.id]! }));
  s.unia.stanowiska = [];
  // Z jednego kraju najwyżej dwie osoby na takich samych stanowiskach
  const wolne = w.t.unia.stanowiska.flatMap((x) => Array.from({ length: Math.min(x.ile, 2) }, () => x));
  for (const [g, n] of dhondt(grupy, lista.length, r, 'stanowiska w Parlamencie')) {
    const nasi = Object.entries(s.unia.nasi).map(([p, x]) => ({ id: p, glosy: x[g] ?? 0 })).filter((x) => x.glosy > 0);
    const kraje = [{ id: w.t.unia.kraj, glosy: nasi.reduce((a, x) => a + x.glosy, 0) }, ...Object.entries(s.unia.panstwa).filter(([k]) => k !== w.t.unia.kraj).map(([k, x]) => ({ id: k, glosy: x.poslowie[g] ?? 0 }))].filter((x) => x.glosy > 0);
    const ile = dhondt(kraje, n, r, 'stanowiska w grupie').get(w.t.unia.kraj) ?? 0;
    if (!ile || !nasi.length) continue;
    for (const [p, k] of dhondt(nasi, ile, r, 'stanowiska partii')) for (let i = 0; i < k && wolne.length; i++) s.unia.stanowiska.push({ id: wolne.splice(los.calkowita(wolne.length), 1)[0]!.id, partia: p });
  }
  const opis = s.unia.stanowiska.map((x) => `${znajdz(w.t.unia.stanowiska, x.id, 'stanowisko').nazwa} (${skrotPartii(s, x.partia)})`);
  zapisz(s, 'unia', opis.length ? `Nowy podział stanowisk w Parlamencie Unii. Nasz kraj dostaje: ${opis.join(', ')}.` : 'Nowy podział stanowisk w Parlamencie Unii. Nasz kraj nie dostaje żadnego.', undefined, true);
}
export const KOSZT_STANOWISKA = 35;
export function zabiegajOStanowisko(w: Swiat, s: StanGry, id: string): Odpowiedz {
  const p = s.gracz;
  const g = grupaPartiiPE(s, p);
  const x = znajdz(w.t.unia.stanowiska, id, 'stanowisko');
  if (!g) return nie('Nie macie posłów w tym Parlamencie.');
  if (izolowana(w, s, g)) return nie('Większość nie daje stanowisk Waszej grupie. Zmiana grupy to zmieni.');
  if (s.unia.stanowiska.filter((y) => y.id === id).length >= x.ile) return nie('To stanowisko ma już ktoś z naszego kraju.');
  if (s.unia.stanowiska.filter((y) => y.partia === p).length > poslowiePartii(s, p) / 3) return nie('Jak na liczbę posłów macie już dużo stanowisk.');
  if ((s.unia.wplyw[p] ?? 0) < KOSZT_STANOWISKA) return nie(`Potrzeba ${KOSZT_STANOWISKA} punktów wpływu.`);
  s.unia.wplyw[p]! -= KOSZT_STANOWISKA;
  const m = skladPE(w, s);
  if (strumien(s.ziarno, `stanowisko/${id}/${s.tydzien}`).ulamek() > ogranicz(0.25 + 1.2 * (m[g]! / suma(m)) + 0.03 * poslowiePartii(s, p) - 0.05 * x.waga, 0.15, 0.8)) return { ok: true, opis: 'Grupa wskazuje kogoś z innego kraju. Wpływy przepadły.' };
  s.unia.stanowiska.push({ id, partia: p });
  zmienOcene(s, p, 'wiarygodnosc', 0.5 * x.waga);
  zapisz(s, 'unia', `${skrotPartii(s, p)} zdobywa stanowisko: ${x.nazwa}.`, p, true);
  return { ok: true, opis: `Udało się: ${x.nazwa}. Co tydzień rosną Wasze wpływy.` };
}
export const odlegloscGrupy = (w: Swiat, s: StanGry, p: string, g: string): number => { const [a, b] = [s.nastroje.pozycje[p]!, pozycjaGrupy(w, s, g)]; return a.reduce((q, x, i) => q + Math.abs(x - b[i]!), 0) / a.length; };
/** Dlaczego grupa nie przyjmie partii; null = drzwi są otwarte. */
export function przeszkodaGrupy(w: Swiat, s: StanGry, p: string, g: string): string | null {
  if (!poslowiePartii(s, p)) return 'Nie macie posłów w tym Parlamencie.';
  if (grupaPartiiPE(s, p) === g && Object.values(s.unia.nasi[p]!).filter((n) => n > 0).length === 1) return 'To Wasza obecna grupa.';
  if (g === bezGrupy(w)) return null;
  const niedawno = s.tydzien - (s.unia.zmianyGrup[p] ?? -99);
  if (niedawno < 52) return `Grupę zmienialiście niedawno. Wróć do tego za ${52 - niedawno} tyg.`;
  const d = odlegloscGrupy(w, s, p, g);
  if (d > 1.75) return 'Za daleko od poglądów tej grupy. Nie przyjmą Was.';
  const rywal = Object.keys(s.unia.nasi).find((q) => q !== p && (s.unia.nasi[q]![g] ?? 0) > poslowiePartii(s, p) && (partia(s, q).relacje[p] ?? 0) < -45);
  return rywal ? `Sprzeciwia się ${skrotPartii(s, rywal)}, która już tam jest. Najpierw popraw stosunki.` : null;
}
export function zmienGrupe(w: Swiat, s: StanGry, g: string): Odpowiedz {
  const p = s.gracz;
  const pow = przeszkodaGrupy(w, s, p, g);
  if (pow) return nie(pow);
  const stara = grupaPartiiPE(s, p)!;
  const roznica = odlegloscGrupy(w, s, p, stara) - odlegloscGrupy(w, s, p, g);
  s.unia.nasi[p] = { [g]: poslowiePartii(s, p) };
  s.unia.zmianyGrup[p] = s.tydzien;
  s.unia.stanowiska = s.unia.stanowiska.filter((x) => x.partia !== p);
  s.unia.wplyw[p] = (s.unia.wplyw[p] ?? 0) * 0.5;
  dodajWplyw(w, s, { przyczyna: 'wydarzenie', opis: 'Zmiana grupy w Parlamencie Unii', partia: p, sila: ogranicz(0.04 * roznica, -0.06, 0.05) });
  zmienOcene(s, p, 'wiarygodnosc', roznica > 0 ? 0.6 : -1.8);
  const n = znajdz(grupyPE(w, s), g, 'grupa');
  zapisz(s, 'unia', `Posłowie ${skrotPartii(s, p)} przechodzą do grupy: ${n.nazwa}.`, p, true);
  sprawdzWlasna(w, s);
  return { ok: true, opis: `Wasi posłowie są teraz w grupie ${n.skrot}. ${roznica > 0 ? 'Wyborcy to rozumieją.' : 'Część wyborców jest zdziwiona.'} Dawne stanowiska przepadły.` };
}
/** Delegacje, które mogłyby wejść do nowej grupy: od najbliższych poglądami. */
export function chetneDelegacje(w: Swiat, s: StanGry) {
  const ja = s.nastroje.pozycje[s.gracz]!;
  return Object.entries(s.unia.panstwa).filter(([k]) => k !== w.t.unia.kraj).flatMap(([k, x]) => Object.entries(x.poslowie).filter(([g, n]) => n > 0 && g !== WLASNA).map(([g, n]) => {
    const poz = pozycjaGrupy(w, s, g);
    const d = ja.reduce((a, v, i) => a + Math.abs(v - (0.65 * poz[i]! + 0.35 * x.pozycje[i]!)), 0) / ja.length;
    return { kraj: k, nazwa: x.nazwa, grupa: g, poslowie: n, szansa: ogranicz(0.75 - 0.32 * d - 0.012 * n + (g === bezGrupy(w) ? 0.25 : izolowana(w, s, g) ? 0.05 : -0.12) + x.relacje / 400, 0.02, 0.85), zaproszona: s.unia.zaproszone.includes(`${k}/${g}`) };
  })).sort((a, b) => b.szansa - a.szansa || (a.kraj < b.kraj ? -1 : 1));
}
export const KOSZT_ZAPROSZENIA = 6;
export function zaprosDelegacje(w: Swiat, s: StanGry, kraj: string, grupa: string): Odpowiedz {
  const p = s.gracz;
  if (!poslowiePartii(s, p)) return nie('Nie macie posłów w tym Parlamencie.');
  const x = chetneDelegacje(w, s).find((y) => y.kraj === kraj && y.grupa === grupa);
  if (!x) return nie('Nie ma takiej delegacji.');
  if (x.zaproszona) return nie('Oni już się zgodzili.');
  const klucz = `zaproszenie/${kraj}/${grupa}`;
  if (s.tydzien - (s.ostatnieWydarzenia[klucz] ?? -99) < 20) return nie('Niedawno odmówili. Spróbuj za kilka miesięcy.');
  if ((s.unia.wplyw[p] ?? 0) < KOSZT_ZAPROSZENIA) return nie(`Potrzeba ${KOSZT_ZAPROSZENIA} punktów wpływu.`);
  s.unia.wplyw[p]! -= KOSZT_ZAPROSZENIA;
  s.ostatnieWydarzenia[klucz] = s.tydzien;
  if (strumien(s.ziarno, `${klucz}/${s.tydzien}`).ulamek() > x.szansa) return { ok: true, opis: `${x.nazwa}: posłowie wolą zostać tam, gdzie są.` };
  s.unia.zaproszone.push(`${kraj}/${grupa}`);
  if (s.unia.wlasna) przyjmij(w, s, [`${kraj}/${grupa}`]);
  return { ok: true, opis: `${x.nazwa}: ${x.poslowie} posłów wchodzi do Waszej grupy.` };
}
export function stanWlasnej(w: Swiat, s: StanGry) {
  const r = w.ustroj<{ poslowie: number; czescPanstw: number }>(s, 'ue.grupa');
  const z = s.unia.wlasna ? Object.entries(s.unia.panstwa).filter(([, x]) => (x.poslowie[WLASNA] ?? 0) > 0).map(([k, x]) => [k, x.poslowie[WLASNA]!] as const) : s.unia.zaproszone.map((q) => { const i = q.indexOf('/'); const k = q.slice(0, i); return [k, s.unia.panstwa[k]?.poslowie[q.slice(i + 1)] ?? 0] as const; }).filter(([, n]) => n > 0);
  const p = s.unia.wlasna?.partia ?? s.gracz;
  const nasi = s.unia.wlasna ? Object.values(s.unia.nasi).reduce((a, x) => a + (x[WLASNA] ?? 0), 0) : poslowiePartii(s, p);
  return { poslowie: nasi + z.reduce((a, [, n]) => a + n, 0), panstwa: new Set([...z.map(([k]) => k), ...(nasi ? [w.t.unia.kraj] : [])]).size, trzebaPoslow: r.poslowie, trzebaPanstw: Math.ceil(Object.keys(s.unia.panstwa).length / r.czescPanstw) };
}
function przyjmij(w: Swiat, s: StanGry, klucze: readonly string[]): void {
  void w;
  for (const q of klucze) { const i = q.indexOf('/'); const x = s.unia.panstwa[q.slice(0, i)]!; const g = q.slice(i + 1); const n = x.poslowie[g] ?? 0; delete x.poslowie[g]; x.poslowie[WLASNA] = (x.poslowie[WLASNA] ?? 0) + n; }
  s.unia.zaproszone = [];
}
export function zalozGrupe(w: Swiat, s: StanGry, nazwa: string): Odpowiedz {
  const x = stanWlasnej(w, s);
  const n = nazwa.trim();
  if (s.unia.wlasna) return nie('Własna grupa już istnieje.');
  if (n.length < 3 || n.length > 40) return nie('Nazwa musi mieć od 3 do 40 znaków.');
  if (grupyPE(w, s).some((g) => g.nazwa.toLowerCase() === n.toLowerCase() || g.skrot.toLowerCase() === n.toLowerCase())) return nie('Taka grupa już istnieje.');
  if (x.poslowie < x.trzebaPoslow || x.panstwa < x.trzebaPanstw) return nie(`Potrzeba ${x.trzebaPoslow} posłów z ${x.trzebaPanstw} państw. Jest ${x.poslowie} z ${x.panstwa}.`);
  s.unia.wlasna = { nazwa: n, partia: s.gracz };
  przyjmij(w, s, s.unia.zaproszone);
  s.unia.nasi[s.gracz] = { [WLASNA]: poslowiePartii(s, s.gracz) };
  s.unia.stanowiska = s.unia.stanowiska.filter((y) => y.partia !== s.gracz);
  s.unia.zmianyGrup[s.gracz] = s.tydzien;
  zmienOcene(s, s.gracz, 'lider', 3);
  dodajWplyw(w, s, { przyczyna: 'wydarzenie', opis: 'Własna grupa w Parlamencie Unii', partia: s.gracz, sila: 0.03 });
  zapisz(s, 'unia', `W Parlamencie Unii powstaje nowa grupa: ${n}. Na jej czele stoi ${skrotPartii(s, s.gracz)}.`, s.gracz, true);
  return { ok: true, opis: `Grupa ${n} działa. Macie własny czas na mównicy i prawo do stanowisk.` };
}
/** Grupa, która traci wymaganą liczbę posłów albo państw, przestaje istnieć. */
function sprawdzWlasna(w: Swiat, s: StanGry): void {
  if (!s.unia.wlasna) return;
  const x = stanWlasnej(w, s);
  if (x.poslowie >= x.trzebaPoslow && x.panstwa >= x.trzebaPanstw) return;
  const ni = bezGrupy(w);
  for (const y of [...Object.values(s.unia.panstwa).map((q) => q.poslowie), ...Object.values(s.unia.nasi)]) if (y[WLASNA]) { y[ni] = (y[ni] ?? 0) + y[WLASNA]; delete y[WLASNA]; }
  zapisz(s, 'unia', `Grupa ${s.unia.wlasna.nazwa} przestaje istnieć: za mało posłów albo państw.`, s.unia.wlasna.partia, true);
  s.unia.wlasna = null;
}

// ---------- Ludzie w Brukseli ----------

/** Znana osoba wyjeżdża: oddaje mandat i funkcje w kraju, a partia traci jej twarz. */
export function wyslij(w: Swiat, s: StanGry, id: string, funkcja: 'posel' | 'komisarz'): void {
  const x = osoba(s, id);
  if (!x || x.lider) return;
  zlozMandat(w, s, x);
  for (const [r, kto] of Object.entries(s.rzad.ministrowie)) if (kto === id) { delete s.rzad.ministrowie[r]; zakoncz(x.o, funkcjaMinistra(w, r), s.data); }
  const p = partia(s, x.partia);
  for (const [f, kto] of Object.entries(p.zarzad)) if (kto === id) delete p.zarzad[f];
  for (const k of [0, 1] as const) if (s.parlament.marszalkowie[k] === id) s.parlament.marszalkowie[k] = null;
  s.unia.osoby[id] = funkcja;
  zacznij(x.o, FUNKCJE[funkcja], s.data);
  const waga = (x.o.cechy.medialnosc + x.o.cechy.charyzma) / 110;
  dodajWplyw(w, s, { przyczyna: 'wydarzenie', opis: 'Znane twarze wyjechały do Brukseli', partia: x.partia, sila: -0.012 * waga });
  for (const v of Object.keys(p.struktury)) p.struktury[v] = ogranicz(p.struktury[v]! - (v === x.o.region ? 4 : 0.3) * waga, 0, 100);
}
const FUNKCJE = { posel: 'mandat w Parlamencie Europejskim', komisarz: 'komisarz Unii Europejskiej' } as const;
export function sciagnij(w: Swiat, s: StanGry, id: string): Odpowiedz {
  const x = osoba(s, id);
  const f = s.unia.osoby[id];
  if (!x || !f || x.partia !== s.gracz) return nie('Tej osoby nie ma wśród Waszych ludzi w Brukseli.');
  if (f === 'komisarz') return nie('Komisarz nie słucha poleceń z kraju i kończy kadencję.');
  delete s.unia.osoby[id];
  zakoncz(x.o, FUNKCJE[f], s.data);
  x.o.lojalnosc = ogranicz(x.o.lojalnosc - 5, 0, 100);
  void w;
  zapisz(s, 'unia', `${nazwaOsoby(x.o)} wraca z Brukseli do krajowej polityki. Mandat bierze następna osoba z listy.`, s.gracz);
  return { ok: true, opis: `${nazwaOsoby(x.o)} wraca do kraju i znów może objąć funkcje.` };
}

// ---------- Wybory ----------

export const MAKS_LOKOMOTYW = 5;
export const KAMPANIE_PE = [{ nazwa: 'Bez pieniędzy z centrali', zl: 0, sila: 0 }, { nazwa: 'Skromna', zl: 1_500_000, sila: 0.04 }, { nazwa: 'Zwykła', zl: 4_000_000, sila: 0.08 }, { nazwa: 'Duża', zl: 8_000_000, sila: 0.12 }] as const;
export function lokomotywy(s: StanGry, id: string, tak: boolean): Odpowiedz {
  const x = osoba(s, id);
  if (!s.unia.dataWyborow) return nie('Wybory nie są jeszcze zarządzone.');
  if (!tak) { s.unia.listy = s.unia.listy.filter((y) => y !== id); return { ok: true, opis: 'Ta osoba zostaje w kraju.' }; }
  if (!x || x.partia !== s.gracz || x.lider) return nie('Wybierz kogoś ze swojej partii, poza liderem.');
  if (naUrzedzieLokalnym(s, id)) return nie('Ta osoba ma już urząd, którego nie łączy się z mandatem.');
  if (s.unia.listy.includes(id)) return nie('Ta osoba już kandyduje.');
  if (s.unia.listy.length >= MAKS_LOKOMOTYW) return nie(`Czołowych miejsc jest ${MAKS_LOKOMOTYW}.`);
  s.unia.listy.push(id);
  return { ok: true, opis: `${nazwaOsoby(x.o)} otwiera listę. Po wygranej wyjedzie do Brukseli.` };
}
export function kampaniaPE(s: StanGry, poziom: number): Odpowiedz {
  const k = KAMPANIE_PE[poziom];
  const ja = partia(s, s.gracz);
  if (!s.unia.dataWyborow) return nie('Wybory nie są jeszcze zarządzone.');
  if (!k) return nie('Nie ma takiej kampanii.');
  const doplata = k.zl - KAMPANIE_PE[s.unia.kampania]!.zl;
  if (doplata > ja.kasa) return nie('Nie ma tylu pieniędzy w kasie.');
  if (doplata < 0) return nie('Te pieniądze są już wydane.');
  ja.kasa -= doplata;
  s.unia.kampania = poziom;
  return { ok: true, opis: `Kampania: ${k.nazwa.toLowerCase()}.` };
}
/** Wspólne listy: małe partie przed progiem dołączają do bliskiej większej. Dla gracza tylko na jego życzenie. */
export function chetniDoListy(w: Swiat, s: StanGry): string[] {
  const sr = srednia(w, s);
  return grajace(w, s).filter((p) => p.id !== s.gracz && p.zarejestrowana && (p.relacje[s.gracz] ?? 0) > -10 && odlegloscPartii(s, p.id, s.gracz) < 1.7 && ((sr[p.id] ?? 0) < 0.07 || (sr[s.gracz] ?? 0) < 0.07)).map((p) => p.id);
}
const odlegloscPartii = (s: StanGry, a: string, b: string): number => { const [x, y] = [s.nastroje.pozycje[a]!, s.nastroje.pozycje[b]!]; return x.reduce((q, v, i) => q + Math.abs(v - y[i]!), 0) / x.length; };
export function wspolnaListaPE(w: Swiat, s: StanGry, z: string | null): Odpowiedz {
  if (!s.unia.dataWyborow) return nie('Wybory nie są jeszcze zarządzone.');
  if (z === null) { s.unia.wspolna = null; return { ok: true, opis: 'Idziecie sami.' }; }
  if (!chetniDoListy(w, s).includes(z)) return nie('Ta partia nie chce wspólnej listy.');
  s.unia.wspolna = z;
  return { ok: true, opis: `Wspólna lista z partią ${skrotPartii(s, z)}. Mandaty podzielicie według głosów, które każdy wniesie.` };
}
function blokiPE(w: Swiat, s: StanGry): string[][] {
  const sr = srednia(w, s);
  const chetni = grajace(w, s).filter((p) => p.zarejestrowana).sort((a, b) => (sr[b.id] ?? 0) - (sr[a.id] ?? 0) || (a.id < b.id ? -1 : 1));
  const bloki: string[][] = [];
  const zajete = new Set<string>();
  if (s.unia.wspolna) { bloki.push([s.gracz, s.unia.wspolna]); zajete.add(s.gracz).add(s.unia.wspolna); }
  for (const p of chetni) {
    if (zajete.has(p.id)) continue;
    // Partia pod progiem szuka większego partnera, z którym się dogada
    const dom = p.id !== s.gracz && (sr[p.id] ?? 0) < 0.05 ? bloki.filter((b) => b.length < 3 && !b.includes(s.gracz) && (sr[b[0]!] ?? 0) > 0.06 && odlegloscPartii(s, p.id, b[0]!) < 1.25 && (p.relacje[b[0]!] ?? 0) > 0)[0] : undefined;
    zajete.add(p.id);
    if (dom) dom.push(p.id); else bloki.push([p.id]);
  }
  return bloki;
}
function wyboryPE(w: Swiat, s: StanGry): void {
  const t = w.t.unia;
  const data = s.unia.dataWyborow!;
  const m = w.model(s);
  const glosy = oddajGlosy(m, policzPoparcie(m, skutkiLacznie(m, nastrojeZeStanu(w, s)), t.ordynacja), w.pole, s.ziarno, `unia/${data}`);
  const bloki = blokiPE(w, s);
  const sr = srednia(w, s);
  const sila = (p: string): number => {
    const x = partia(s, p);
    if (p === s.gracz) return KAMPANIE_PE[s.unia.kampania]!.sila + s.unia.listy.reduce((a, id) => { const c = osoba(s, id)?.o.cechy; return a + (c ? 0.00018 * (c.medialnosc + c.charyzma) : 0); }, 0);
    return KAMPANIE_PE[x.kasa > 25e6 ? 3 : x.kasa > 9e6 ? 2 : x.kasa > 2e6 ? 1 : 0]!.sila + 0.04;
  };
  const mnoznik = m.partie.map((p) => (bloki.some((b) => b.includes(p)) ? Math.exp(sila(p)) : 0));
  const okregi = new Map<string, number[]>();
  m.dane.jednostki.forEach((j, d) => { const o = t.okregi[j.id]!; let x = okregi.get(o); if (!x) okregi.set(o, (x = new Array<number>(m.P).fill(0))); for (let i = 0; i < m.P; i++) x[i]! += glosy[d * m.P + i]! * mnoznik[i]!; });
  const o = ordynacjaTypu(w.reguly(s).wybory, t.ordynacja, data, 'listy-krajowe');
  const mandaty = o.sklad.typ === 'stala' ? o.sklad.liczba : 0;
  const idBloku = (b: readonly string[]): string => b.join('+');
  const wynik = podzielKrajowo(o, mandaty, bloki.map((b) => ({ id: idBloku(b), rodzaj: b.length > 1 ? 'koalicja' as const : 'komitet' as const })), [...okregi].sort((a, b) => Number(a[0]) - Number(b[0])).map(([id, x]) => ({ id, listy: bloki.map((b) => ({ id: idBloku(b), glosy: Math.round(b.reduce((a, p) => a + x[m.indeks.get(p)!]!, 0)) })) })), strumien(s.ziarno, `unia/remisy/${data}`));
  const dawni = Object.fromEntries(Object.keys(s.unia.nasi).map((p) => [p, poslowiePartii(s, p)]));
  const glosyPartii = (p: string): number => [...okregi.values()].reduce((a, x) => a + x[m.indeks.get(p)!]!, 0);
  const partie: NonNullable<Unia['wynik']>['partie'] = {};
  const nowi: Record<string, number> = {};
  for (const b of bloki) {
    const k = wynik.komitety.find((x) => x.id === idBloku(b))!;
    const podzial = hareNiemeyer(b.map((p) => ({ id: p, glosy: Math.max(1, Math.round(glosyPartii(p))) })), k.mandaty, { los: strumien(s.ziarno, `unia/umowa/${data}/${k.id}`), protokol: [] });
    for (const p of b) { nowi[p] = podzial.get(p) ?? 0; partie[p] = { procent: (100 * glosyPartii(p)) / wynik.glosyWazne, mandaty: nowi[p]!, przed: dawni[p] ?? 0, lista: b.length > 1 ? b.map((q) => skrotPartii(s, q)).join(' i ') : null, sondaz: 100 * (sr[p] ?? 0) }; }
  }
  s.unia.wynik = { data, frekwencja: (100 * wynik.glosyWazne) / m.dane.uprawnieni.reduce((a, b) => a + b, 0), partie, okregi: Object.fromEntries([...wynik.okregi].map(([id, x]) => [id, Object.fromEntries(x)])) };
  // Nowe delegacje: partie zostają w swoich grupach, a debiutanci szukają najbliższej
  const nasi: Unia['nasi'] = {};
  for (const [p, n] of Object.entries(nowi)) {
    if (!n) continue;
    const stare = Object.entries(s.unia.nasi[p] ?? {}).filter(([, x]) => x > 0);
    if (stare.length) nasi[p] = Object.fromEntries(hareNiemeyer(stare.map(([id, glosy]) => ({ id, glosy })), n, { los: strumien(s.ziarno, `unia/grupy/${data}/${p}`), protokol: [] }));
    else { const g = grupyPE(w, s).filter((x) => x.id !== bezGrupy(w)).map((x) => [odlegloscGrupy(w, s, p, x.id), x.id] as const).sort((a, b) => a[0] - b[0])[0]!; nasi[p] = { [g[0] < 1.75 ? g[1] : bezGrupy(w)]: n }; }
  }
  s.unia.nasi = nasi;
  for (const [k, x] of Object.entries(s.unia.panstwa)) if (k !== t.kraj) x.poslowie = noweDelegacje(w, s, k);
  zapisz(s, 'wybory', `Wybory do Parlamentu Europejskiego. ${Object.entries(partie).sort((a, b) => b[1].procent - a[1].procent).slice(0, 5).map(([p, y]) => `${skrotPartii(s, p)} ${y.procent.toFixed(1).replace('.', ',')}% (${y.mandaty})`).join(', ')}.`, undefined, true);
  // Kto jedzie: u gracza lokomotywy list, u innych jedna lub dwie znane osoby
  for (const id of Object.keys(s.unia.osoby)) if (s.unia.osoby[id] === 'posel') { const y = osoba(s, id); if (y) zakoncz(y.o, FUNKCJE.posel, data); delete s.unia.osoby[id]; }
  for (const p of grajace(w, s)) {
    const n = nowi[p.id] ?? 0;
    const lista = p.id === s.gracz ? s.unia.listy.map((id) => osoba(s, id)).filter((x) => x?.partia === p.id).map((x) => x!.o.id) : s.osoby.filter((x) => x.partia === p.id && !naUrzedzieLokalnym(s, x.id) && s.rzad.premier !== x.id && !s.parlament.marszalkowie.includes(x.id)).sort((a, b) => b.cechy.medialnosc + b.ambicja - a.cechy.medialnosc - a.ambicja).slice(0, n > 8 ? 2 : 1).map((x) => x.id);
    for (const id of lista.slice(0, n)) wyslij(w, s, id, 'posel');
  }
  poWyborachPosrednich(w, s, 'Wybory do Parlamentu Europejskiego', Object.fromEntries(grajace(w, s).map((p) => [p.id, ((partie[p.id]?.procent ?? 0) - 100 * (sr[p.id] ?? 0)) / 100 + 0.004 * ((nowi[p.id] ?? 0) - (dawni[p.id] ?? 0))])));
  s.unia.koniec = dodajMiesiace(data, 12 * o.kadencjaLat!);
  s.unia.dataWyborow = null; s.unia.listy = []; s.unia.kampania = 0; s.unia.wspolna = null; s.unia.zaproszone = [];
  for (const a of s.unia.akty) if (a.etap === 'parlament') { a.poslowie = null; a.termin = Math.max(a.termin, s.tydzien + 10); }
  sprawdzWlasna(w, s);
  s.unia.podzial = dodajDni(data, 38);
}
function noweDelegacje(w: Swiat, s: StanGry, k: string): Record<string, number> {
  const x = s.unia.panstwa[k]!;
  const n = suma(x.poslowie);
  const los = strumien(s.ziarno, `unia/delegacja/${s.data}/${k}`);
  const glosy = Object.entries(x.poslowie).sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([id, v]) => ({ id, glosy: Math.max(1, Math.round(1000 * v * Math.exp(0.3 * normalna(los) - (id === x.grupa ? 0.12 : 0)))) }));
  void w;
  return Object.fromEntries([...hareNiemeyer(glosy, n, { los, protokol: [] })].filter(([, v]) => v > 0));
}
/** Wybory między wyborami krajowymi zmieniają pozycję przetargową, nastroje w partiach i trwałość koalicji. */
export function poWyborachPosrednich(w: Swiat, s: StanGry, opis: string, zmiana: Readonly<Record<string, number>>): void {
  for (const p of grajace(w, s)) {
    const z = ogranicz(zmiana[p.id] ?? 0, -0.1, 0.1);
    if (Math.abs(z) < 0.003) continue;
    dodajWplyw(w, s, { przyczyna: 'wydarzenie', opis, partia: p.id, sila: ogranicz(0.5 * z, -0.04, 0.04) });
    for (const o of s.osoby) if (o.partia === p.id) o.lojalnosc = ogranicz(o.lojalnosc + 60 * z, 0, 100);
    // Wzmocniony koalicjant żąda więcej, a osłabiony ma pretensje do premiera
    if (s.rzad.zadowolenie[p.id] !== undefined) s.rzad.zadowolenie[p.id] = ogranicz(s.rzad.zadowolenie[p.id]! - 110 * Math.abs(z), 0, 100);
  }
}

// ---------- Szczyty ----------

const SYTUACJE = [
  { id: 'blok', tekst: 'Kilka państw trzyma się razem i niczego nie chce oddać.', pasuje: 'sojusz' },
  { id: 'tekst', tekst: 'Przewodniczący kładzie na stole tekst w pół drogi.', pasuje: 'ustepstwo' },
  { id: 'noc', tekst: 'Jest trzecia nad ranem. Większość chce już skończyć.', pasuje: 'twardo' },
] as const;
const TAKTYKI = [
  { id: 'sojusz', tekst: 'Zbierz sojuszników', opis: 'Rozmowy z krajami o podobnym interesie. Działa na zwarty blok.' },
  { id: 'ustepstwo', tekst: 'Ustąp w drobnych sprawach', opis: 'Mniej napięcia. Najlepsze, gdy jest tekst pośredni.' },
  { id: 'twardo', tekst: 'Trzymaj się twardo', opis: 'Daje dużo, gdy inni są zmęczeni. W złej chwili psuje rozmowy.' },
] as const;
const RUNDY = 3;
const szczytWg = (w: Swiat, id: string): Szczyt => znajdz(w.t.unia.szczyty, id, 'szczyt');
function rozpocznijSzczyt(w: Swiat, s: StanGry, dodaj: Dodaj): void {
  const budzet = w.t.unia.szczyty.find((x) => x.tryb === 'budzet')!;
  const los = strumien(s.ziarno, `szczyt/${s.data}`);
  const zwykle = w.t.unia.szczyty.filter((x) => x.tryb === 'zwykly' && s.tydzien - (s.ostatnieWydarzenia[`szczyt/${x.id}`] ?? -999) > 80);
  const t = !s.unia.fundusze.uzgodnione && s.data >= w.t.unia.szczytBudzetu ? budzet : zwykle.map((x) => [s.spoleczenstwo.problemy[x.problem]!.uwaga / 30 + 1.5 * los.ulamek(), x] as const).sort((a, b) => b[0] - a[0])[0]?.[1];
  if (!t) return;
  s.ostatnieWydarzenia[`szczyt/${t.id}`] = s.tydzien;
  s.unia.szczyt = { id: t.id, data: s.data, cel: null, runda: 0, wynik: 0, napiecie: 20, sytuacja: '', przebieg: [] };
  if (maRzad(s)) { pytanieSzczytu(w, s, dodaj); return; }
  // Rząd innych partii negocjuje sam: wybiera cel najbliższy swoim poglądom
  const poz = pozycjaRzadu(w, s);
  const cel = [...t.cele].sort((a, b) => Math.abs(a.kierunek - poz[osNr(w, a.os)]!) - Math.abs(b.kierunek - poz[osNr(w, b.os)]!))[0]!;
  wybierzCel(w, s, cel.id);
  for (let i = 0; i < RUNDY; i++) runda(w, s, los.ulamek() < 0.55 ? SYTUACJE.find((x) => x.id === s.unia.szczyt!.sytuacja)!.pasuje : TAKTYKI[los.calkowita(3)]!.id);
  const wynik = zakonczSzczyt(w, s);
  slowaPoSzczycie(w, s, wynik >= 50 ? 'duma' : 'szczerze', wynik);
  if (s.sprawy.length < 5) dodaj({
    klucz: `unia/komentarz/${s.tydzien}`, typ: 'unia', tytul: `Rząd wrócił ze szczytu: ${malaLitera(t.temat)}`, termin: s.tydzien + 2, domyslna: 'milcz', dane: { co: 'komentarz', wynik, szczyt: t.id },
    tekst: `Cel rządu: ${malaLitera(cel.nazwa)}. ${ocenaWyniku(wynik)} Media pytają o Wasze zdanie.`,
    opcje: [{ id: 'poprzyj', tekst: 'Poprzeć rząd', opis: 'W sprawach zagranicznych mówimy jednym głosem. Lepsze stosunki, część zwolenników kręci nosem.' }, { id: 'atak', tekst: 'Zaatakować', opis: 'Działa, gdy wynik był słaby. Po sukcesie wygląda na zazdrość.' }, { id: 'milcz', tekst: 'Zająć się krajem', opis: 'Bez zysku i bez ryzyka.' }],
  });
}
function wybierzCel(w: Swiat, s: StanGry, id: string): void {
  const x = s.unia.szczyt!;
  const c = szczytWg(w, x.id).cele.find((y) => y.id === id)!;
  const inni = Object.entries(s.unia.panstwa).filter(([k]) => k !== w.t.unia.kraj).map(([, p]) => p);
  // Łatwiej o cel, który odpowiada innym, i gdy mamy dobre stosunki
  const zgoda = inni.reduce((a, p) => a + zgodnosc(c.kierunek, p.pozycje[osNr(w, c.os)]!), 0) / inni.length;
  x.cel = id; x.runda = 1;
  x.wynik = Math.round(ogranicz(20 + 13 * zgoda + inni.reduce((a, p) => a + p.relacje, 0) / inni.length / 4, 5, 55));
  x.sytuacja = SYTUACJE[strumien(s.ziarno, `szczyt/${x.data}/1`).calkowita(3)]!.id;
}
function runda(w: Swiat, s: StanGry, taktyka: string): string {
  const x = s.unia.szczyt!;
  const syt = SYTUACJE.find((y) => y.id === x.sytuacja)!;
  const los = strumien(s.ziarno, `szczyt/${x.data}/${x.runda}/${taktyka}`);
  const trafne = syt.pasuje === taktyka;
  const zysk = (trafne ? 15 : taktyka === 'twardo' ? -4 - x.napiecie / 10 : 3) + (negocjator(s) - 52) / 6 + 4 * normalna(los);
  x.wynik = Math.round(ogranicz(x.wynik + zysk, 0, 100));
  x.napiecie = ogranicz(x.napiecie + (taktyka === 'twardo' ? 22 : taktyka === 'ustepstwo' ? -16 : 4), 0, 100);
  if (taktyka === 'ustepstwo') x.wynik = Math.max(0, x.wynik - 2);
  const obcy = Object.keys(s.unia.panstwa).filter((k) => k !== w.t.unia.kraj);
  for (const k of obcy) zmienRelacje(s, k, taktyka === 'twardo' ? (trafne ? -0.5 : -2) : taktyka === 'ustepstwo' ? 0.8 : 0.4);
  const opis = `${TAKTYKI.find((t) => t.id === taktyka)!.tekst}: ${zysk > 9 ? 'mocny ruch' : zysk > 2 ? 'mały krok naprzód' : zysk > -3 ? 'bez zmian' : 'krok w tył'}`;
  x.przebieg.push(opis);
  x.runda += 1;
  x.sytuacja = SYTUACJE[strumien(s.ziarno, `szczyt/${x.data}/${x.runda}`).calkowita(3)]!.id;
  return opis;
}
const ocenaWyniku = (x: number): string => (x >= 70 ? 'Udało się osiągnąć prawie wszystko.' : x >= 50 ? 'Udało się osiągnąć najważniejsze.' : x >= 35 ? 'Zostały okruchy.' : 'Cel przepadł.');
function pytanieSzczytu(w: Swiat, s: StanGry, dodaj: Dodaj): void {
  const x = s.unia.szczyt!;
  const t = szczytWg(w, x.id);
  if (x.runda === 0) dodaj({ klucz: `unia/szczyt/${x.data}/0`, typ: 'unia', tytul: `Szczyt Unii: ${malaLitera(t.temat)}`, tekst: `${t.tekst} O co walczymy?`, termin: s.tydzien + 1, domyslna: 'sztab', dane: { co: 'szczyt' }, opcje: t.cele.map((c) => ({ id: c.id, tekst: c.nazwa, opis: c.opis })) });
  else if (x.runda <= RUNDY) dodaj({
    klucz: `unia/szczyt/${x.data}/${x.runda}`, typ: 'unia', tytul: `${t.temat}: runda ${x.runda} z ${RUNDY}`, termin: s.tydzien + 1, domyslna: 'sztab', dane: { co: 'szczyt' },
    tekst: `${x.przebieg.at(-1) ? `${x.przebieg.at(-1)}. ` : ''}${SYTUACJE.find((y) => y.id === x.sytuacja)!.tekst} Do celu: ${x.wynik} na 100. Napięcie: ${x.napiecie < 35 ? 'małe' : x.napiecie < 60 ? 'spore' : 'bardzo duże'}.`,
    opcje: [...TAKTYKI.map((y) => ({ id: y.id, tekst: y.tekst, opis: y.opis })), { id: 'weto', tekst: 'Zerwij rozmowy', opis: t.tryb === 'budzet' ? 'Bez nas nie ma zgody. Sprawa wróci na następnym szczycie, a stosunki się pogorszą.' : 'Wracamy bez wyniku. Inni to zapamiętają.' }],
  });
  else dodaj({
    klucz: `unia/szczyt/${x.data}/slowa`, typ: 'unia', tytul: 'Kamery czekają: co powiesz w kraju?', tekst: `${ocenaWyniku(x.wynik)} (${x.wynik} na 100). Za chwilę konferencja prasowa.`, termin: s.tydzien + 1, domyslna: 'szczerze', dane: { co: 'szczyt' },
    opcje: [{ id: 'duma', tekst: '„Wygraliśmy”', opis: 'Po dobrym wyniku porywa. Po słabym dziennikarze sprawdzą fakty.' }, { id: 'szczerze', tekst: '„Tyle się udało, tyle nie”', opis: 'Buduje wiarygodność.' }, { id: 'wina', tekst: '„Zablokowali nas inni”', opis: 'Mobilizuje niechętnych Unii, psuje stosunki.' }],
  });
}
function zakonczSzczyt(w: Swiat, s: StanGry, weto = false): number {
  const x = s.unia.szczyt!;
  const t = szczytWg(w, x.id);
  const c = t.cele.find((y) => y.id === x.cel)!;
  const szef = szefRzadu(s) || s.gracz;
  const f = s.unia.fundusze;
  if (weto) {
    for (const k of Object.keys(s.unia.panstwa)) zmienRelacje(s, k, -8);
    zapisz(s, 'unia', `Szczyt Unii bez zgody: ${malaLitera(t.temat)}. Nasz rząd zerwał rozmowy.`, szef, true);
  } else {
    if (t.tryb === 'budzet') { f.uzgodnione = true; f.nowy = Math.round(1000 * ogranicz(0.84 + 0.0026 * x.wynik + (c.fundusze * x.wynik) / 60, 0.7, 1.3)) / 1000; } else if (x.wynik >= 35) f.poziom += (c.fundusze * x.wynik) / 70;
    if (x.wynik >= 35) zastosuj(w, s, c.skutki, szef, t.temat, x.wynik / 80);
    s.nastroje = { ...s.nastroje, ocenaRzadu: ogranicz(s.nastroje.ocenaRzadu + (x.wynik - 45) / 18, -50, 50) };
    zapisz(s, 'unia', `Szczyt Unii: ${malaLitera(t.temat)}. Cel naszego rządu: ${malaLitera(c.nazwa)}. ${ocenaWyniku(x.wynik)}`, szef, true);
  }
  s.unia.szczyty.push({ id: t.id, data: x.data, cel: c.nazwa, wynik: weto ? 0 : x.wynik, weto, kto: szef });
  if (s.unia.szczyty.length > 12) s.unia.szczyty.shift();
  return weto ? 0 : x.wynik;
}
function slowaPoSzczycie(w: Swiat, s: StanGry, ton: string, wynik: number): string {
  const szef = szefRzadu(s);
  s.unia.szczyt = null;
  if (!szef) return '';
  if (ton === 'duma') {
    const ok = wynik >= 50;
    zmienOcene(s, szef, 'wiarygodnosc', ok ? 0.6 : -2.2);
    dodajWplyw(w, s, { przyczyna: 'wydarzenie', opis: 'Po szczycie Unii', partia: szef, sila: ok ? 0.025 : -0.015 });
    return ok ? 'Obrazek triumfu obiega kraj.' : 'Dziennikarze wyliczają, czego brakuje. Wiarygodność spada.';
  }
  if (ton === 'wina') {
    zastosuj(w, s, [{ co: 'opinia', os: 'europa', delta: 0.05 }, { co: 'antysystem', delta: 0.8 }], szef, 'Po szczycie Unii');
    for (const k of Object.keys(s.unia.panstwa)) zmienRelacje(s, k, -4);
    dodajWplyw(w, s, { przyczyna: 'wydarzenie', opis: 'Po szczycie Unii', partia: szef, sila: s.nastroje.pozycje[szef]![osNr(w, 'europa')]! > 4 ? 0.02 : -0.012 });
    return 'Niechęć do Brukseli rośnie, a partnerzy są urażeni.';
  }
  zmienOcene(s, szef, 'wiarygodnosc', 1);
  return 'Bez fajerwerków, ale ludzie cenią szczerość.';
}

// ---------- Komisarz ----------

function kandydaciNaKomisarza(s: StanGry, p: string): string[] {
  return s.osoby.filter((o) => o.partia === p && !naUrzedzieLokalnym(s, o.id) && s.rzad.premier !== o.id).sort((a, b) => b.cechy.kompetencje + 0.4 * b.cechy.negocjacje - a.cechy.kompetencje - 0.4 * a.cechy.negocjacje).slice(0, 3).map((o) => o.id);
}
/** Przesłuchanie: Parlament patrzy na kompetencje i na to, z jakiej grupy jest kandydat. */
export function szansaPrzesluchania(w: Swiat, s: StanGry, id: string): number {
  const x = osoba(s, id);
  if (!x) return 0;
  const g = grupaPartiiPE(s, x.partia) ?? bezGrupy(w);
  return ogranicz(0.6 + (x.o.cechy.kompetencje - 55) / 70 - (izolowana(w, s, g) ? 0.3 : 0) + (suma(skladPE(w, s)) ? (skladPE(w, s)[g] ?? 0) / suma(skladPE(w, s)) / 2 : 0), 0.1, 0.97);
}
function zglosKomisarza(w: Swiat, s: StanGry, id: string, proba: number): boolean {
  const x = osoba(s, id)!;
  if (strumien(s.ziarno, `komisarz/${s.tydzien}/${proba}`).ulamek() > szansaPrzesluchania(w, s, id)) {
    zapisz(s, 'unia', `Parlament Unii odrzuca naszą kandydaturę na komisarza: ${nazwaOsoby(x.o)}.`, x.partia, true);
    zmienOcene(s, x.partia, 'wiarygodnosc', -1);
    s.unia.odrzuceni.push(id);
    return false;
  }
  // Tekę ustala przewodniczący Komisji: lepszy kandydat i lepsze stosunki dają ważniejszą
  const relacje = Object.values(s.unia.panstwa).reduce((a, p) => a + p.relacje, 0) / Object.keys(s.unia.panstwa).length;
  const n = Math.floor(ogranicz((100 - x.o.cechy.kompetencje) / 14 - relacje / 15 + 2 * strumien(s.ziarno, `teka/${s.tydzien}`).ulamek(), 0, w.t.unia.teki.length - 1));
  wyslij(w, s, id, 'komisarz');
  s.unia.komisarz = { nazwa: nazwaOsoby(x.o), partia: x.partia, teka: w.t.unia.teki[n]!.id, do: dodajMiesiace(s.unia.komisarz.do, 12 * w.ustroj<number>(s, 'ue.komisjaLat')), osoba: id };
  s.unia.nominacja = false; s.unia.odrzuceni = [];
  zapisz(s, 'unia', `Komisarzem z naszego kraju zostaje ${s.unia.komisarz.nazwa}. Teka: ${w.t.unia.teki[n]!.nazwa}.`, x.partia, true);
  return true;
}
function nominacja(w: Swiat, s: StanGry, dodaj: Dodaj): void {
  const szef = szefRzadu(s);
  if (!szef || s.rzad.ustepuje) return;
  const lista = kandydaciNaKomisarza(s, szef).filter((id) => !s.unia.odrzuceni.includes(id));
  if (!lista.length) return;
  if (szef !== s.gracz) { zglosKomisarza(w, s, lista[0]!, s.unia.odrzuceni.length); return; }
  dodaj({
    klucz: 'unia/komisarz', typ: 'unia', tytul: 'Kogo wysyłamy do Komisji Europejskiej?', termin: s.tydzien + 3, domyslna: lista[0]!, dane: { co: 'komisarz' },
    tekst: 'Każdy kraj wskazuje jedną osobę. Czeka ją przesłuchanie w Parlamencie. Kto pojedzie, odda wszystkie funkcje w kraju.',
    opcje: lista.map((id) => { const o = osoba(s, id)!.o; return { id, tekst: nazwaOsoby(o), opis: `Kompetencje ${o.cechy.kompetencje}, medialność ${o.cechy.medialnosc}. Szansa w Parlamencie ok. ${Math.round(100 * szansaPrzesluchania(w, s, id))}%.` }; }),
  });
}

// ---------- Wdrażanie i procedury ----------

export const KROKI_NARUSZENIA = ['w terminie', 'wezwanie Komisji', 'uzasadniona opinia', 'skarga do Trybunału', 'kary co tydzień'] as const;
/** Tyle tygodni po terminie zaczyna się kolejny krok (uproszczenie: w rzeczywistości trwa to zwykle dłużej). */
const PO_TERMINIE = [0, 1, 14, 30, 60] as const;
const KARA_TYGODNIOWA = 7;
function wdrazanie(w: Swiat, s: StanGry, dodaj: Dodaj): void {
  const szef = szefRzadu(s);
  for (const x of [...s.unia.wdrozenia]) {
    const nazwa = znajdz(w.t.unia.akty, x.akt, 'akt').nazwa;
    if (s.rzad.programy.some((p) => p.id === x.program)) {
      s.unia.wdrozenia = s.unia.wdrozenia.filter((y) => y !== x);
      zapisz(s, 'unia', x.krok ? `Komisja zamyka postępowanie: ${nazwa}.${x.kary ? ` Zwłoka kosztowała ${Math.round(x.kary)} mln zł.` : ''}` : `Wdrożone na czas: ${nazwa}.`, szef || undefined, x.krok > 1);
      s.nastroje = { ...s.nastroje, ocenaRzadu: ogranicz(s.nastroje.ocenaRzadu + 0.3, -50, 50) };
      continue;
    }
    const po = s.tydzien - x.termin;
    const krok = PO_TERMINIE.reduce((a: number, t, i) => (po >= t && i > 0 ? i : a), 0);
    if (krok > x.krok) {
      x.krok = krok;
      s.nastroje = { ...s.nastroje, ocenaRzadu: ogranicz(s.nastroje.ocenaRzadu - 0.4 * krok, -50, 50) };
      zapisz(s, 'unia', `${nazwa}: brak ustawy. Kolejny krok: ${KROKI_NARUSZENIA[krok]}.`, szef || undefined, krok > 1);
    }
    if (x.krok === 4) { x.kary += KARA_TYGODNIOWA; s.unia.karyRazem += KARA_TYGODNIOWA; s.spoleczenstwo.makro['dlug']! += KARA_TYGODNIOWA / 45_000; }
    const druk = wToku(s).some((d) => d.tresc.includes(x.program));
    if (druk || !szef || s.rzad.ustepuje || s.wybory.data) continue;
    if (szef === s.gracz) {
      const klucz = `unia/wdrozenie/${x.nr}/${x.krok}`;
      if ((po < 0 ? po >= -26 : po === PO_TERMINIE[x.krok]) && s.ostatnieWydarzenia[klucz] === undefined && s.sprawy.length < 5) {
        s.ostatnieWydarzenia[klucz] = s.tydzien;
        dodaj({ klucz, typ: 'unia', tytul: `${po < 0 ? 'Zbliża się termin' : 'Po terminie'}: ${malaLitera(nazwa)}`, termin: s.tydzien + 3, domyslna: 'pozniej', dane: { co: 'wdrozenie', program: x.program },
          tekst: `${znajdz(w.t.programy, x.program, 'program').opis} ${po < 0 ? `Zostało ${-po} tygodni.` : `Etap: ${KROKI_NARUSZENIA[x.krok]}. Unijne pieniądze dla samorządów mogą się zmniejszyć.`}`,
          opcje: [{ id: 'zloz', tekst: 'Złożyć ustawę w parlamencie', opis: 'Projekt rządowy. O reszcie zdecydują głosy.' }, { id: 'pozniej', tekst: 'Jeszcze nie teraz', opis: 'Zwłoka kosztuje: najpierw reputację, potem pieniądze.' }] });
      }
      continue;
    }
    // Rząd komputera odkłada to, czego nie lubi, aż koszty staną się większe niż niechęć
    const chec = ocenaDruku(w, s, { rodzaj: 'program', tresc: [x.program], skala: 1, kto: szef, tryb: 'rzadowy' }, szef).wynik + 0.3 * x.krok;
    const los = strumien(s.ziarno, `wdrozenie/${x.nr}/${s.tydzien}`).ulamek();
    if (po > -45 && los < (chec > -0.4 ? 0.09 : chec > -1.2 ? 0.02 : 0.004)) wniesProjekt(w, s, szef, { rodzaj: 'program', tresc: [x.program], tryb: 'rzadowy' });
  }
}
/** Ocena praworządności 0-100. Zmieniają ją ustawy o sądach i ustroju, a nie sympatie. */
export function praworzadnosc(w: Swiat, s: StanGry): number {
  const t = w.t.unia.praworzadnosc;
  const zmiany = w.t.ustroj.reduce((a, z) => a + (t.zmiany[z.id] && obowiazuje(w, s, z) ? t.zmiany[z.id]! : 0), 0);
  return ogranicz(t.start + zmiany - s.unia.prawoBaza + s.rzad.programy.reduce((a, p) => a + (t.programy[p.id] ?? 0), 0), 0, 100);
}
/** Rachunek za zamrożone pieniądze dostają partie rządzące, tym większy, im ważniejsze są w rządzie. */
const rachunekRzadu = (w: Swiat, s: StanGry, opis: string, sila: number): void => { for (const [p, u] of Object.entries(s.rzad.udzial)) if (s.nastroje.pozycje[p]) dodajWplyw(w, s, { przyczyna: 'wydarzenie', opis, partia: p, sila: sila * u }); };
function warunkowosc(w: Swiat, s: StanGry): void {
  const t = w.t.unia.praworzadnosc;
  const x = praworzadnosc(w, s);
  const f = s.unia.fundusze;
  if (f.zamrozone && x >= t.odblokowanie) { f.zamrozone = 0; rachunekRzadu(w, s, 'Odblokowane fundusze', 0.05); zapisz(s, 'unia', 'Komisja odblokowuje unijne pieniądze.', undefined, true); return; }
  if (x >= t.prog) { if (s.unia.warunkowosc !== null) { s.unia.warunkowosc = null; zapisz(s, 'unia', 'Komisja kończy postępowanie w sprawie praworządności.'); } return; }
  if (f.zamrozone) { if (s.tydzien % 13 === 0) rachunekRzadu(w, s, 'Zamrożone fundusze', -0.035); return; }
  if (s.unia.warunkowosc === null) { s.unia.warunkowosc = s.tydzien + 13; zapisz(s, 'unia', 'Komisja uruchamia mechanizm warunkowości. Za trzy miesiące Rada zagłosuje nad zamrożeniem funduszy.', undefined, true); return; }
  if (s.tydzien < s.unia.warunkowosc) return;
  const i = osNr(w, 'europa');
  const glosy = Object.fromEntries(Object.entries(s.unia.panstwa).map(([k, p]): [string, Glos] => [k, k === w.t.unia.kraj ? 'przeciw' : p.pozycje[i]! + p.relacje / 30 < 3.6 ? 'za' : 'przeciw']));
  const y = czyPrzechodzi(w, s, 'kwalifikowana', glosy);
  if (y.przyjete) { f.zamrozone = 0.35; rachunekRzadu(w, s, 'Zamrożone fundusze', -0.08); s.nastroje = { ...s.nastroje, ocenaRzadu: ogranicz(s.nastroje.ocenaRzadu - 2.5, -50, 50) }; } else s.unia.warunkowosc = s.tydzien + 26;
  zapisz(s, 'unia', y.przyjete ? `Rada zamraża ponad jedną trzecią funduszy dla naszego kraju (${y.za} państw za). Samorządy wstrzymują inwestycje.` : `Rada nie zgadza się na zamrożenie funduszy. ${y.powod}.`, undefined, true);
}
function nadmiernyDeficyt(w: Swiat, s: StanGry): void {
  const prog = w.ustroj<number>(s, 'ue.deficyt');
  const d = s.spoleczenstwo.makro['deficyt']!;
  const x = s.unia.deficyt;
  if (s.tydzien % 26 !== 0) return;
  if (!x.trwa) { if (d > prog + 0.5) { x.trwa = true; x.ostatni = d; zapisz(s, 'unia', `Rada otwiera procedurę nadmiernego deficytu: ${d.toFixed(1).replace('.', ',')}% PKB.`, undefined, true); } return; }
  if (d <= prog) { x.trwa = false; s.nastroje = { ...s.nastroje, ocenaRzadu: ogranicz(s.nastroje.ocenaRzadu + 1.5, -50, 50) }; zapisz(s, 'unia', 'Koniec procedury nadmiernego deficytu.', undefined, true); return; }
  // Liczy się kierunek: rząd, który nie zmniejsza deficytu, słyszy krytykę co pół roku
  if (d > x.ostatni - 0.05) { s.nastroje = { ...s.nastroje, ocenaRzadu: ogranicz(s.nastroje.ocenaRzadu - 0.8, -50, 50) }; const sz = szefRzadu(s); if (sz) zmienOcene(s, sz, 'wiarygodnosc', -0.4); zapisz(s, 'unia', `Komisja krytykuje rząd: deficyt nie maleje (${d.toFixed(1).replace('.', ',')}% PKB).`); }
  x.ostatni = d;
}

// ---------- Start i tydzień ----------

export function uniaNaStart(w: Swiat, s: StanGry): void {
  const t = w.t.unia;
  const grupaRzadu = Object.entries(t.delegacja[szefRzadu(s)] ?? {}).sort((a, b) => b[1] - a[1])[0]?.[0];
  s.unia = {
    ...pustaUnia(),
    panstwa: Object.fromEntries(t.panstwa.map((p) => [p.id, { nazwa: p.nazwa, ludnosc: p.ludnosc, grupa: p.grupa, pozycje: [...p.pozycje], wybory: p.wybory, poslowie: p.id === t.kraj ? {} : { ...p.poslowie }, relacje: p.grupa === grupaRzadu ? 12 : 0 }])),
    nasi: Object.fromEntries(Object.entries(t.delegacja).filter(([p]) => s.partie.some((x) => x.id === p)).map(([p, x]) => [p, { ...x }])),
    koniec: t.wybory, podzial: t.polowa,
    komisarz: { nazwa: nazwaOsoby(losujPolityka(w, s.ziarno, 'komisarz', new Set())), partia: t.komisarz.partia, teka: t.komisarz.teka, do: t.komisarz.do },
    deficyt: { trwa: s.spoleczenstwo.makro['deficyt']! > w.ustroj<number>(s, 'ue.deficyt'), ostatni: s.spoleczenstwo.makro['deficyt']! },
  };
  s.unia.prawoBaza = w.t.ustroj.reduce((a, z) => a + (t.praworzadnosc.zmiany[z.id] && obowiazuje(w, s, z) ? t.praworzadnosc.zmiany[z.id]! : 0), 0);
  for (const p of Object.keys(s.unia.nasi)) s.unia.wplyw[p] = Math.round(14 + 3 * Math.sqrt(poslowiePartii(s, p)));
  for (const [id, etap, n] of t.start.akty) nowyAkt(s, id, etap, n);
  for (const [id, n] of t.start.wdrozenia) s.unia.wdrozenia.push({ nr: ++s.unia.numer, akt: id, program: znajdz(t.akty, id, 'akt').program!, termin: n, krok: 0, od: 0, kary: 0 });
}
export const pustaUnia = (): Unia => ({
  numer: 0, akty: [], wdrozenia: [], panstwa: {}, nasi: {}, wplyw: {}, stanowiska: [], zmianyGrup: {}, wlasna: null, zaproszone: [], osoby: {}, obietnice: [], rozmowy: 0, glosowania: [],
  fundusze: { poziom: 1, nowy: null, uzgodnione: false, zamrozone: 0, podzial: 'rowno' }, karyRazem: 0, prawoBaza: 0, warunkowosc: null, deficyt: { trwa: false, ostatni: 0 },
  koniec: '', podzial: null, dataWyborow: null, listy: [], kampania: 0, wspolna: null, wynik: null, szczyt: null, szczyty: [], komisarz: { nazwa: '', partia: '', teka: '', do: '' }, nominacja: false, odrzuceni: [],
});

/** Wybory w innych państwach zmieniają ich rządy, a przez to układ sił w Radzie. */
function wyboryPanstw(w: Swiat, s: StanGry): void {
  for (const [k, p] of Object.entries(s.unia.panstwa)) {
    if (k === w.t.unia.kraj) { p.grupa = grupaPartiiPE(s, szefRzadu(s)) ?? p.grupa; p.pozycje = pozycjaRzadu(w, s); continue; }
    if (s.data < p.wybory) continue;
    const los = strumien(s.ziarno, `wybory/${k}/${p.wybory}`);
    const sily = Object.entries(p.poslowie).filter(([g]) => g !== bezGrupy(w) && g !== WLASNA).sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([g, n]) => [g, n ** 1.7 * Math.exp(0.6 * normalna(los)) * (g === p.grupa ? 1.15 : 1)] as const);
    const kto = sily.sort((a, b) => b[1] - a[1])[0]?.[0] ?? p.grupa;
    const zmiana = kto !== p.grupa;
    // Rząd to zwykle koalicja: pozycja leży między zwycięzcą a dotychczasową
    const poz = pozycjaGrupy(w, s, kto);
    p.pozycje = p.pozycje.map((x, i) => Math.round(1000 * ogranicz((zmiana ? 0.65 : 0.25) * poz[i]! + (zmiana ? 0.35 : 0.75) * x + 0.25 * normalna(los), 1, 7)) / 1000);
    p.grupa = kto;
    p.relacje *= zmiana ? 0.3 : 0.9;
    p.wybory = dodajMiesiace(p.wybory, 48);
    zapisz(s, 'unia', `Wybory: ${p.nazwa}. ${zmiana ? 'Nowy rząd tworzy' : 'Rządzi nadal'} partia z grupy ${znajdz(grupyPE(w, s), kto, 'grupa').skrot}.`, undefined, p.ludnosc > 3e7);
  }
}
function noweAkty(w: Swiat, s: StanGry): void {
  if (s.unia.akty.filter(wGrze).length >= 5) return;
  const los = strumien(s.ziarno, `akty/${s.tydzien}`);
  if (los.ulamek() > 0.17) return;
  const lista = w.t.unia.akty.filter((a) => !s.unia.akty.some((x) => x.wzor === a.id && (wGrze(x) || s.tydzien - x.termin < 150)) && !(a.program && (s.rzad.programy.some((p) => p.id === a.program) || s.unia.wdrozenia.some((x) => x.akt === a.id))));
  if (!lista.length) return;
  const a = lista.map((x) => [s.spoleczenstwo.problemy[x.problem]!.uwaga / 50 + 1.6 * los.ulamek(), x] as const).sort((p, q) => q[0] - p[0])[0]![1];
  nowyAkt(s, a.id, 'parlament', 9 + los.calkowita(8));
  zapisz(s, 'unia', `Komisja proponuje: ${a.nazwa}. ${a.opis}`);
}
export function tydzienUnii(w: Swiat, s: StanGry, dodaj: Dodaj): void {
  const u = s.unia;
  u.rozmowy = 0;
  u.glosowania = u.glosowania.filter((x) => s.tydzien - x.tydzien < 2);
  wyboryPanstw(w, s);
  for (const a of u.akty.filter(wGrze)) if (a.termin <= s.tydzien) krokAktu(w, s, a);
  if (u.akty.length > 60) u.akty = u.akty.filter((a, i) => wGrze(a) || i > u.akty.length - 45);
  noweAkty(w, s);
  // Szef rządu dostaje pytanie tylko o sprawy sporne albo ważne dla kraju
  if (maRzad(s)) for (const a of u.akty) {
    if (a.etap !== 'rada' || a.termin !== s.tydzien + 2 || a.stanowisko || s.sprawy.length >= 5) continue;
    const t = wzorAktu(w, a);
    const o = opiniaPanstwa(w, s, a, w.t.unia.kraj);
    const r = policzRade(w, s, a);
    dodaj({
      klucz: `unia/rada/${a.nr}`, typ: 'unia', tytul: `Rada Unii: ${t.nazwa}`, termin: s.tydzien + 2, domyslna: 'rzad', dane: { co: 'rada', nr: a.nr },
      tekst: `${t.opis} ${t.tryb === 'jednomyslnosc' ? 'Każde państwo ma weto.' : `Według dyplomatów za jest ${r.za} państw i ${Math.round(r.ludnosc)}% ludności.`} ${o.powody[0]}.`,
      opcje: [{ id: 'za', tekst: 'Za', opis: 'Kraj popiera projekt.' }, { id: 'przeciw', tekst: 'Przeciw', opis: t.tryb === 'jednomyslnosc' ? 'Weto. Projekt upada, a stosunki się psują.' : 'Jeśli przegramy, będzie to widać.' }, { id: 'wstrzymuje', tekst: 'Wstrzymać się', opis: 'Bez zysku i bez straty.' }],
    });
  }
  // Partie prowadzone przez komputer też biorą sprawozdania i płacą za nie wpływami
  for (const a of u.akty) {
    if (a.etap !== 'parlament' || a.sprawozdawca || a.termin - s.tydzien !== 5) continue;
    const kto = Object.keys(u.nasi).filter((p) => p !== s.gracz && (u.wplyw[p] ?? 0) > 40 && !izolowana(w, s, grupaPartiiPE(s, p) ?? bezGrupy(w))).sort((x, y) => u.wplyw[y]! - u.wplyw[x]!)[0];
    if (!kto || strumien(s.ziarno, `sprawozdanie/ai/${a.nr}`).ulamek() > 0.5) continue;
    u.wplyw[kto]! -= KOSZT_SPRAWOZDANIA + 10;
    a.sprawozdawca = kto;
    a.przesuniecie += 0.6 * Math.sign(s.nastroje.pozycje[kto]![osNr(w, wzorAktu(w, a).os)]! - kierunekAktu(w, a));
    zapisz(s, 'unia', `Sprawozdanie w Parlamencie Unii prowadzi ${skrotPartii(s, kto)}: ${wzorAktu(w, a).nazwa}.`, kto);
  }
  wdrazanie(w, s, dodaj);
  warunkowosc(w, s);
  nadmiernyDeficyt(w, s);
  const f = u.fundusze;
  if (s.data >= w.t.unia.poczatekBudzetu) f.poziom += 0.02 * ((f.nowy ?? 0.85) + (znajdz(w.t.unia.teki, u.komisarz.teka, 'teka').fundusze) - (znajdz(w.t.unia.teki, w.t.unia.komisarz.teka, 'teka').fundusze) - f.poziom);
  if (f.podzial === 'swoje' && s.tydzien % 4 === 0) { const sz = szefRzadu(s); if (sz) zmienOcene(s, sz, 'wiarygodnosc', -0.25); }
  for (const p of Object.values(u.panstwa)) p.relacje *= 0.993;
  // Wpływy w Parlamencie rosną z pracą posłów i ze stanowiskami
  for (const p of Object.keys(u.nasi)) {
    const g = grupaPartiiPE(s, p);
    if (!g) continue;
    const przyrost = 0.16 * Math.sqrt(poslowiePartii(s, p)) * (izolowana(w, s, g) ? 0.5 : 1) + 0.2 * u.stanowiska.filter((x) => x.partia === p).reduce((a, x) => a + znajdz(w.t.unia.stanowiska, x.id, 'stanowisko').waga, 0);
    u.wplyw[p] = ogranicz((u.wplyw[p] ?? 0) * 0.988 + przyrost, 0, 100);
  }
  // Sukcesy i kłótnie grupy słychać także w kraju
  const los = strumien(s.ziarno, `grupa/${s.tydzien}`);
  if (los.ulamek() < 0.035) {
    const lista = Object.keys(u.nasi).filter((p) => (grupaPartiiPE(s, p) ?? bezGrupy(w)) !== bezGrupy(w) && partia(s, p).wycofana === undefined);
    const g = lista.length ? grupaPartiiPE(s, lista[los.calkowita(lista.length)]!)! : null;
    if (g) {
      const dobrze = los.ulamek() < 0.5;
      for (const p of lista) if (grupaPartiiPE(s, p) === g) dodajWplyw(w, s, { przyczyna: 'wydarzenie', opis: `Grupa w Parlamencie Unii: ${dobrze ? 'sukces' : 'spór'}`, partia: p, sila: dobrze ? 0.018 : -0.018 });
      zapisz(s, 'unia', `${znajdz(grupyPE(w, s), g, 'grupa').nazwa}: ${dobrze ? 'grupa przeforsowała ważną poprawkę i chwalą ją media w kraju' : 'publiczna kłótnia o stanowiska, o której piszą media w kraju'}.`);
    }
  }
  if (u.podzial && s.data >= u.podzial) { rozdzielStanowiska(w, s); u.podzial = s.data < dodajMiesiace(u.koniec, -36) ? dodajMiesiace(u.koniec, -30) : null; }
  // Terminy
  if (!u.dataWyborow && s.data >= dodajDni(u.koniec, -98)) { u.dataWyborow = u.koniec; zapisz(s, 'wybory', `Wybory do Parlamentu Europejskiego odbędą się ${u.koniec.split('-').reverse().join('.')}.`, undefined, true); }
  if (u.dataWyborow && s.data >= u.dataWyborow) wyboryPE(w, s);
  if (!u.nominacja && s.data >= dodajDni(u.komisarz.do, -80)) u.nominacja = true;
  if (u.nominacja && !s.sprawy.some((x) => x.klucz === 'unia/komisarz')) nominacja(w, s, dodaj);
  for (const id of Object.keys(u.osoby)) if (!osoba(s, id)) delete u.osoby[id];
  if (u.komisarz.osoba && !u.osoby[u.komisarz.osoba] && !osoba(s, u.komisarz.osoba)) delete u.komisarz.osoba;
  // Zmiana rządu w środku rozmów: szczyt kończą dyplomaci
  if (u.szczyt && !s.sprawy.some((x) => x.dane['co'] === 'szczyt')) { if (u.szczyt.cel) { const wynik = u.szczyt.runda > RUNDY ? u.szczyt.wynik : zakonczSzczyt(w, s); slowaPoSzczycie(w, s, 'szczerze', wynik); } u.szczyt = null; }
  const dzien = s.data.slice(5);
  const nr = w.t.unia.terminySzczytow.findLastIndex((d) => dzien >= d);
  const klucz = `szczyt/${s.data.slice(0, 4)}/${nr}`;
  if (nr >= 0 && s.ostatnieWydarzenia[klucz] === undefined && !u.szczyt && (nr === 0 || s.tydzien > 2)) { s.ostatnieWydarzenia[klucz] = s.tydzien; rozpocznijSzczyt(w, s, dodaj); }
}

// ---------- Decyzje gracza ----------

export function podzialFunduszy(s: StanGry, p: string): Odpowiedz {
  if (!maRzad(s)) return nie('O podziale decyduje rząd, a Wasza partia nim nie kieruje.');
  if (!(p in PODZIALY)) return nie('Nie ma takiego podziału.');
  s.unia.fundusze.podzial = p as PodzialFunduszy;
  return { ok: true, opis: PODZIALY[p as PodzialFunduszy].opis };
}
export function rozstrzygnijUnie(w: Swiat, s: StanGry, x: Sprawa, opcja: string): Odpowiedz {
  const dodaj: Dodaj = (y) => { if (!s.sprawy.some((z) => z.klucz === y.klucz)) s.sprawy.push({ dane: {}, ...y }); };
  switch (x.dane['co']) {
    case 'rada': return opcja === 'rzad' || !aktNr(s, Number(x.dane['nr'])) ? { ok: true, opis: 'Minister głosuje według poglądów rządu.' } : stanowiskoUE(w, s, Number(x.dane['nr']), 'kraj', opcja as Glos);
    case 'wdrozenie': {
      if (opcja !== 'zloz') return { ok: true, opis: 'Ustawa czeka. Termin biegnie dalej.' };
      return wniesProjekt(w, s, s.gracz, { rodzaj: 'program', tresc: [String(x.dane['program'])], tryb: 'rzadowy' });
    }
    case 'komisarz': {
      const id = osoba(s, opcja) ? opcja : kandydaciNaKomisarza(s, s.gracz)[0];
      if (!id || szefRzadu(s) !== s.gracz) return { ok: true, opis: 'Kandydata wskaże nowy rząd.' };
      return { ok: true, opis: zglosKomisarza(w, s, id, s.unia.odrzuceni.length) ? `Udało się. Teka: ${znajdz(w.t.unia.teki, s.unia.komisarz.teka, 'teka').nazwa}.` : 'Przesłuchanie poszło źle. Trzeba wskazać kogoś innego.' };
    }
    case 'komentarz': {
      const wynik = Number(x.dane['wynik']);
      const sz = szefRzadu(s);
      if (opcja === 'poprzyj') { if (sz && sz !== s.gracz) partia(s, sz).relacje[s.gracz] = ogranicz((partia(s, sz).relacje[s.gracz] ?? 0) + 6, -100, 100); zmienOcene(s, s.gracz, 'wiarygodnosc', wynik >= 50 ? 0.8 : -0.4); return { ok: true, opis: 'Rząd dziękuje za wsparcie.' }; }
      if (opcja === 'atak') { const ok = wynik < 45; dodajWplyw(w, s, { przyczyna: 'wydarzenie', opis: 'Po szczycie Unii', partia: s.gracz, sila: ok ? 0.03 : -0.015 }); s.nastroje = { ...s.nastroje, ocenaRzadu: ogranicz(s.nastroje.ocenaRzadu - (ok ? 1 : 0.2), -50, 50) }; return { ok: true, opis: ok ? 'Trafiony cios. Rząd się tłumaczy.' : 'Po udanym szczycie brzmi to jak zazdrość.' }; }
      return { ok: true, opis: 'Temat mija bez Was.' };
    }
    case 'szczyt': {
      const y = s.unia.szczyt;
      if (!y) return { ok: true, opis: 'Szczyt już się skończył.' };
      const t = szczytWg(w, y.id);
      if (y.runda === 0) {
        const poz = s.nastroje.pozycje[s.gracz]!;
        wybierzCel(w, s, t.cele.some((c) => c.id === opcja) ? opcja : [...t.cele].sort((a, b) => Math.abs(a.kierunek - poz[osNr(w, a.os)]!) - Math.abs(b.kierunek - poz[osNr(w, b.os)]!))[0]!.id);
        if (opcja === 'sztab') { while (y.runda <= RUNDY) runda(w, s, SYTUACJE.find((q) => q.id === y.sytuacja)!.pasuje); const wynik = zakonczSzczyt(w, s); return { ok: true, opis: slowaPoSzczycie(w, s, 'szczerze', wynik) }; }
        pytanieSzczytu(w, s, dodaj);
        return { ok: true, opis: 'Rozmowy się zaczynają.' };
      }
      if (y.runda <= RUNDY) {
        if (opcja === 'weto') { zakonczSzczyt(w, s, true); const c = s.nastroje.pozycje[s.gracz]![osNr(w, 'europa')]!; dodajWplyw(w, s, { przyczyna: 'wydarzenie', opis: 'Zerwany szczyt Unii', partia: s.gracz, sila: c > 4.2 ? 0.025 : -0.03 }); s.unia.szczyt = null; return { ok: true, opis: 'Wracacie bez porozumienia.' }; }
        const opis = runda(w, s, opcja === 'sztab' ? SYTUACJE.find((q) => q.id === y.sytuacja)!.pasuje : opcja);
        if (y.runda > RUNDY) zakonczSzczyt(w, s);
        pytanieSzczytu(w, s, dodaj);
        return { ok: true, opis: `${opis}.` };
      }
      return { ok: true, opis: slowaPoSzczycie(w, s, opcja, y.wynik) };
    }
  }
  throw new Error(`Nieznana sprawa unijna: ${String(x.dane['co'])}`);
}
