/** Rząd: umowa koalicyjna, trzy kroki powołania, wota zaufania i nieufności, ministrowie i decyzje Rady Ministrów. */
import { exposeDomyslne } from './wystapienia.ts';
import { dodajMiesiace } from '../kalendarz.ts';
import { strumien } from '../losowosc.ts';
import type { Odpowiedz } from './akcje.ts';
import { glosuj, prognozaGlosowania, wybierzOsobe, wynikTekst, zapiszGlosowanie, type DoGlosowania, type Stanowisko } from './glosowania.ts';
import { kandydatNaUrzad, mandaty, osoba, zacznij, zakoncz } from './osoby.ts';
import { dodajWplyw, faza, zachowajPoparcie, zmienOcene } from './skutki.ts';
import { srednia } from './sondazeGry.ts';
import { roznicaPogladow } from './spoleczenstwo.ts';
import { grajace, nazwaOsoby, ogranicz, partia, zapisz, znajdz, type Glosowanie, type Przydzial, type StanGry, type Swiat, type Wiekszosc } from './stan.ts';
import { budzetProgramow, izbaPl, NEUTRALNE, ocenaDruku, przeszkodaProjektu, spelnij, szefRzadu, wniesProjekt } from './ustawy.ts';

export const kosztProgramow = (w: Swiat, s: StanGry): number => Math.round(10 * s.rzad.programy.reduce((a, p) => a + znajdz(w.t.programy, p.id, 'program').kosztMld * (p.skala ?? 1), 0)) / 10;
const suma = (x: Readonly<Record<string, number>>): number => Object.values(x).reduce((a, b) => a + b, 0);
export const wiekszoscIzby = (s: StanGry): number => Math.floor(suma(mandaty(s, 0)) / 2) + 1;
/** Posłowie, na których rząd może liczyć: koalicja i przychylni jej niezrzeszeni. */
export const zapleczeRzadu = (s: StanGry): number => { const m = mandaty(s, 0); return Object.keys(s.rzad.udzial).reduce((a, p) => a + (m[p] ?? 0), 0) + s.osoby.filter((o) => o.izba === 0 && o.zaRzadem).length; };
const klubyWIzbie = (w: Swiat, s: StanGry): string[] => { const m = mandaty(s, 0); return grajace(w, s).filter((p) => m[p.id]).map((p) => p.id).sort((a, b) => m[b]! - m[a]! || (a < b ? -1 : 1)); };

// ---------- Umowa koalicyjna ----------

/** Ministerstwa, na których partii najbardziej zależy: ważne same w sobie i ważne dla jej wyborców. */
function chcianaTeka(w: Swiat, id: string, resort: string): number {
  const r = znajdz(w.t.resorty, resort, 'resort');
  const n = w.sklonnosci(id);
  const wyborcy = r.problemy.reduce((a, p) => a + Object.entries(znajdz(w.t.problemy, p, 'problem').grupy).reduce((b, [g, x]) => b + Math.abs(x) * ((n[g] ?? 1) - 1), 0), 0) / r.problemy.length;
  return r.waga + 1.6 * wyborcy;
}
/** Podział tek: kolejne wybory partii według liczby mandatów, każda bierze to, na czym najbardziej jej zależy. */
export function podzialTek(w: Swiat, s: StanGry, sklad: readonly string[]): Record<string, string[]> {
  const m = mandaty(s, 0);
  const wynik: Record<string, string[]> = Object.fromEntries(sklad.map((p) => [p, []]));
  const wolne = new Set(w.t.resorty.map((r) => r.id));
  // Szef rządu to też funkcja, dlatego jego partia zaczyna z jednym zajętym miejscem
  const waga = (p: string): number => (m[p] ?? 0) / (wynik[p]!.length + (p === sklad[0] ? 1.5 : 0.8));
  while (wolne.size) {
    const p = [...sklad].sort((a, b) => waga(b) - waga(a) || (a < b ? -1 : 1))[0]!;
    const teka = [...wolne].sort((a, b) => chcianaTeka(w, p, b) - chcianaTeka(w, p, a) || (a < b ? -1 : 1))[0]!;
    wynik[p]!.push(teka);
    wolne.delete(teka);
  }
  return wynik;
}
/** Programy, na których partii najbardziej zależy i które jeszcze nie działają. */
export function postulatyPartii(w: Swiat, s: StanGry, id: string, ile = 5): string[] {
  return w.t.programy.filter((p) => !p.ue && !s.rzad.programy.some((x) => x.id === p.id)).map((p) => {
    const o = ocenaDruku(w, s, { rodzaj: 'program', tresc: [p.id], skala: 1, kto: id, tryb: 'obywatelski' }, id).wynik;
    return [o + (partia(s, id).obietnice.some((x) => x.program === p.id) ? 1 : 0) + 0.4 * strumien(s.ziarno, `postulat/${s.parlament.kadencja}/${id}/${p.id}`).ulamek(), p.id] as const;
  }).sort((a, b) => b[0] - a[0]).slice(0, ile).map(([, p]) => p);
}
/** Im bliżej kolejnych wyborów, tym chętniej partie godzą się na kompromis. */
function nacisk(s: StanGry): number {
  const p = s.rzad.proces;
  if (!p) return 0;
  const [a, b] = [s.archiwum.at(-1)?.data, s.archiwum.at(-2)?.data];
  return 0.7 * (p.krok - 1) + (a && b && Date.parse(a) - Date.parse(b) < 365 * 86_400_000 ? 0.7 : 0);
}
export interface Chec { wynik: number; powody: { tekst: string; za: boolean }[] }
/** Mandaty i odległości policzone raz: przy szukaniu koalicji te same liczby wracają setki razy. */
interface Rachunek { m: Record<string, number>; roznica: (a: string, b: string) => number }
/** Czy partia wejdzie do rządu tworzonego przez `sklad[0]`. Bez oferty zakłada uczciwy podział. */
export function checKoalicji(w: Swiat, s: StanGry, id: string, sklad: readonly string[], oferta?: Przydzial, gotowe?: Rachunek): Chec {
  const powody: Chec['powody'] = [];
  const dodaj = (x: number, tak: string, nie: string): number => { if (Math.abs(x) >= 0.1) powody.push({ tekst: x > 0 ? tak : nie, za: x > 0 }); return x; };
  const szef = sklad[0]!;
  const inni = sklad.filter((p) => p !== id);
  const m = gotowe?.m ?? mandaty(s, 0);
  const roznicaDo = (p: string): number => (gotowe ? gotowe.roznica(id, p) : roznicaPogladow(w, s, id, p));
  const razem = sklad.reduce((a, p) => a + (m[p] ?? 0), 0);
  const roznica = inni.reduce((a, p) => a + roznicaDo(p) * (m[p] ?? 0), 0) / Math.max(1, razem - (m[id] ?? 0));
  const najdalsza = Math.max(0, ...inni.map((p) => roznicaDo(p)));
  let x = dodaj(1.15 - 0.85 * roznica, 'Programy da się pogodzić', 'Programy są zbyt odległe');
  x += dodaj(-Math.max(0, najdalsza - 1.9) * 1.4, '', 'Jeden z partnerów jest nie do przyjęcia');
  // Dwie największe siły budują tożsamość na sporze ze sobą, więc wspólny rząd kosztuje je najwięcej
  const izba = suma(m);
  const duzy = (p: string): boolean => (m[p] ?? 0) >= 0.22 * izba;
  x += dodaj(duzy(id) && inni.some((p) => duzy(p) && roznicaDo(p) > 1.6) ? -1 : 0, '', 'To nasz główny rywal: wyborcy by nie wybaczyli');
  x += dodaj(ogranicz(inni.reduce((a, p) => a + (partia(s, id).relacje[p] ?? 0), 0) / Math.max(1, inni.length) / 70, -1.1, 0.9), 'Dobre relacje', 'Złe relacje');
  x += dodaj(ogranicz((partia(s, szef).lider.cechy.negocjacje - 55) / 110, -0.3, 0.3), 'Kandydat na szefa rządu umie negocjować', 'Kandydat na szefa rządu nie umie negocjować');
  x += dodaj(nacisk(s), 'Nikt nie chce kolejnych wyborów', '');
  if (oferta) {
    // Stanowiska pomagają niezdecydowanym, ale nie kupią partii, która nie chce tej koalicji
    const gorna = x < -0.4 ? 0.45 : 1;
    const wagi = (t: readonly string[]): number => t.reduce((a, r) => a + znajdz(w.t.resorty, r, 'resort').waga, 0);
    const nalezne = wagi(w.t.resorty.map((r) => r.id)) * 0.9 * ((m[id] ?? 0) / Math.max(1, razem));
    x += dodaj(ogranicz(1.3 * (wagi(oferta.teki) / Math.max(1, nalezne) - 1), -1.2, 0.5 * gorna), 'Hojny podział stanowisk', 'Za mało ministerstw');
    x += dodaj(ogranicz(0.28 * oferta.postulaty.length - 0.3, -0.3, 0.7 * gorna), 'Nasze postulaty są w umowie', 'W umowie nie ma naszych postulatów');
  }
  return { wynik: x, powody };
}
export interface PomyslNaRzad { sklad: string[]; mandaty: number; wynik: number }
/** Najlepszy skład rządu pod przywództwem partii: sprawdza wszystkie zestawy klubów. `bez` wyklucza partie. */
export function najlepszaKoalicja(w: Swiat, s: StanGry, szef: string, o: { bez?: readonly string[]; prog?: number } = {}): PomyslNaRzad | null {
  const m = mandaty(s, 0);
  if (!m[szef]) return null;
  const prog = o.prog ?? wiekszoscIzby(s);
  const inni = klubyWIzbie(w, s).filter((p) => p !== szef && !o.bez?.includes(p)).slice(0, 10);
  let naj: PomyslNaRzad | null = null;
  const pary = new Map<string, number>();
  const gotowe: Rachunek = { m, roznica: (a, b) => { const k = `${a}/${b}`; let x = pary.get(k); if (x === undefined) pary.set(k, x = roznicaPogladow(w, s, a, b)); return x; } };
  for (let maska = 0; maska < 1 << inni.length; maska++) {
    const sklad = [szef, ...inni.filter((_, i) => maska & (1 << i))];
    const n = sklad.reduce((a, p) => a + m[p]!, 0);
    if (n < prog || (sklad.length > 1 && sklad.some((p) => p !== szef && n - m[p]! >= prog && m[p]! < 0.03 * n && sklad.length > 4))) continue;
    const chec = sklad.length === 1 ? 1 : Math.min(...sklad.map((p) => checKoalicji(w, s, p, sklad, undefined, gotowe).wynik));
    // Mała, zgodna większość jest lepsza niż wielka i kłótliwa; partia słabsza od koalicjanta rzadko dostaje fotel szefa
    // Większość „na styk” rozpadnie się przy pierwszej grypie
    const wynik = chec - 0.5 * ogranicz((prog + 7 - n) / 7, 0, 1) - 0.12 * (sklad.length - 1) - Math.max(0, Math.max(...sklad.map((p) => m[p]!)) - m[szef]!) / Math.max(1, m[szef]!) * 0.9;
    if (chec > 0 && (!naj || wynik > naj.wynik)) naj = { sklad, mandaty: n, wynik };
  }
  return naj;
}

// ---------- Powołanie i skład ----------

function odwolajMinistrow(s: StanGry): void {
  for (const [r, id] of Object.entries(s.rzad.ministrowie)) { const o = osoba(s, id); if (o) for (const e of o.o.kariera) if (!e.do && e.funkcja.startsWith('minister')) e.do = s.data; delete s.rzad.ministrowie[r]; }
}
export const funkcjaMinistra = (w: Swiat, resort: string): string => `minister ${znajdz(w.t.resorty, resort, 'resort').minister}`;
const FUNKCJA_SZEFA = 'premier';
export function powolajMinistra(w: Swiat, s: StanGry, resort: string, id: string): void {
  const stary = osoba(s, s.rzad.ministrowie[resort] ?? null);
  if (stary) zakoncz(stary.o, funkcjaMinistra(w, resort), s.data);
  s.rzad.ministrowie[resort] = id;
  const o = osoba(s, id);
  if (o) zacznij(o.o, funkcjaMinistra(w, resort), s.data);
}
/** Ustawia nowy rząd. Poparcie partii nie skacze od samej zmiany odpowiedzialności: liczy się dopiero to, co stanie się potem. */
export function powolajRzad(w: Swiat, s: StanGry, sklad: readonly string[], umowa: Readonly<Record<string, Przydzial>> = {}, cicho = false): void {
  const szef = sklad[0]!;
  const nowy = !cicho && szefRzadu(s) !== szef;
  const stary = osoba(s, s.rzad.premier);
  if (stary && stary.o.id !== partia(s, szef).lider.id) zakoncz(stary.o, FUNKCJA_SZEFA, s.data);
  odwolajMinistrow(s);
  const zmien = (): void => {
    const m = mandaty(s, 0);
    s.rzad.udzial = Object.fromEntries(sklad.map((p) => [p, p === szef ? 1 : ogranicz(0.35 + 0.5 * ((m[p] ?? 0) / Math.max(1, m[szef] ?? 1)), 0.4, 0.8)]));
    s.nastroje = { ...s.nastroje, rzad: s.rzad.udzial, ocenaRzadu: nowy ? s.nastroje.ocenaRzadu * 0.3 : s.nastroje.ocenaRzadu };
  };
  if (cicho) zmien(); else zachowajPoparcie(w, s, zmien);
  // Miesiąc miodowy: nowy gabinet zaczyna z kredytem zaufania
  if (nowy) s.nastroje = { ...s.nastroje, ocenaRzadu: ogranicz(s.nastroje.ocenaRzadu + 5, -50, 50) };
  Object.assign(s.rzad, { premier: partia(s, szef).lider.id, od: s.tydzien, ustepuje: false, proces: null, priorytety: {}, zadowolenie: Object.fromEntries(sklad.filter((p) => p !== szef).map((p) => [p, 68])) });
  zacznij(partia(s, szef).lider, FUNKCJA_SZEFA, s.data);
  const teki = podzialTek(w, s, sklad);
  const wydane = new Set(Object.values(umowa).flatMap((u) => u.teki));
  for (const p of sklad) if (umowa[p]) teki[p] = [...umowa[p].teki]; else teki[p] = teki[p]!.filter((r) => !wydane.has(r));
  const zajete = new Set(Object.values(teki).flat());
  for (const r of w.t.resorty) if (!zajete.has(r.id)) teki[szef]!.push(r.id);
  s.rzad.postulaty = sklad.flatMap((p) => (umowa[p]?.postulaty ?? []).map((program) => ({ partia: p, program, spelniony: false })));
  const zajeci = new Set<string>([s.rzad.premier, ...s.parlament.marszalkowie.filter((x) => x !== null)]);
  const los = strumien(s.ziarno, `teki/${s.tydzien}/${szef}`);
  for (const r of [...w.t.resorty].sort((a, b) => b.waga - a.waga || (a.id < b.id ? -1 : 1))) {
    const p = sklad.find((x) => teki[x]!.includes(r.id)) ?? szef;
    const id = kandydatNaUrzad(s, p, zajeci, los) ?? kandydatNaUrzad(s, szef, zajeci, los);
    if (!id) continue;
    zajeci.add(id);
    powolajMinistra(w, s, r.id, id);
    s.rzad.priorytety[r.id] = r.problemy[0]!;
  }
  for (const a of sklad) for (const b of sklad) if (a !== b) { const p = partia(s, a); p.relacje[b] = ogranicz(Math.max(12, (p.relacje[b] ?? 0) + (cicho ? 0 : 15)), -100, 100); }
  for (const p of grajace(w, s)) if (!s.rzad.udzial[p.id] && !cicho) p.relacje[szef] = ogranicz((p.relacje[szef] ?? 0) - 8, -100, 100);
  if (!cicho) zapisz(s, 'rzad', `Nowy rząd: ${nazwaOsoby(partia(s, szef).lider)} (${sklad.map((p) => partia(s, p).skrot).join(', ')}).`, szef, true);
}
export const partiaResortu = (s: StanGry, resort: string): string => osoba(s, s.rzad.ministrowie[resort] ?? null)?.partia ?? '';

// ---------- Głosowania nad rządem ----------

/** Stanowisko klubu wobec rządu o danym składzie. */
export function wobecRzadu(w: Swiat, s: StanGry, sklad: readonly string[], id: string, umowy: Readonly<Record<string, Stanowisko['glos']>> = {}): Stanowisko {
  if (umowy[id]) return { glos: umowy[id], wynik: umowy[id] === 'za' ? 1 : umowy[id] === 'przeciw' ? -1 : 0, powody: [{ tekst: 'Decyzja kierownictwa klubu', sila: 1 }] };
  if (sklad.includes(id)) return { glos: 'za', wynik: 2, powody: [{ tekst: 'Jesteśmy w tej koalicji', sila: 2 }] };
  const c = checKoalicji(w, s, id, [...sklad, id]);
  // Gdy kolejne niepowodzenie oznacza wybory, liczy się też strach i mniejsze zło
  const krok = s.rzad.proces?.krok ?? 1;
  const inne = klubyWIzbie(w, s).filter((p) => p !== id && !sklad.includes(p));
  const doSzefa = roznicaPogladow(w, s, id, sklad[0]!);
  const mniejszeZlo = krok > 1 && doSzefa < 1.95 && inne.some((p) => roznicaPogladow(w, s, id, p) > doSzefa + 0.8) ? 0.5 : 0;
  const strach = krok === 3 && (srednia(w, s)[id] ?? 0) < 0.07 ? 0.7 : 0;
  const wynik = c.wynik - 1.1 + mniejszeZlo + strach;
  return { glos: wynik > 0.35 ? 'za' : wynik > -0.05 ? 'wstrzymuje' : 'przeciw', wynik, powody: [{ tekst: 'Jesteśmy w opozycji', sila: -1.1 }, ...(mniejszeZlo ? [{ tekst: 'Inny rząd byłby dla nas gorszy', sila: mniejszeZlo }] : []), ...(strach ? [{ tekst: 'Boimy się nowych wyborów', sila: strach }] : []), ...c.powody.map((p) => ({ tekst: p.tekst, sila: p.za ? 0.5 : -0.5 }))] };
}
function glosowanieRzadu(w: Swiat, s: StanGry, sklad: readonly string[], wiekszosc: Wiekszosc, sprawa: string): Glosowanie {
  const umowy = mojeStanowisko(s);
  const klub = (id: string): Stanowisko => wobecRzadu(w, s, sklad, id, umowy);
  // Przychylni obecnemu rządowi niezrzeszeni poprą też następny, jeśli tworzą go te same partie
  const rzad: Stanowisko = Object.keys(s.rzad.udzial).filter((p) => sklad.includes(p)).length ? klub(sklad[0]!) : { ...NEUTRALNE, glos: 'przeciw' };
  const g = glosuj(w, s, { izba: 0, sprawa, wiekszosc, klub, rzad, wazne: true });
  zapiszGlosowanie(s, g);
  return g;
}
const mojeStanowisko = (s: StanGry): Record<string, Stanowisko['glos']> => { const x = s.parlament.stanowiska['rzad']; return x ? { [s.gracz]: x } : {}; };
export const prognozaRzadu = (w: Swiat, s: StanGry, sklad: readonly string[], wiekszosc: Wiekszosc) => {
  const klub = (id: string): Stanowisko => wobecRzadu(w, s, sklad, id, mojeStanowisko(s));
  return prognozaGlosowania(w, s, { izba: 0, wiekszosc, klub, rzad: Object.keys(s.rzad.udzial).some((p) => sklad.includes(p)) ? klub(sklad[0]!) : { ...NEUTRALNE, glos: 'przeciw' } } satisfies Omit<DoGlosowania, 'sprawa'>);
};
const terminPowolania = (w: Swiat, s: StanGry): number => Math.max(1, Math.round(w.ustroj<number>(s, 'terminy.powolanie') / 7));
const wiekszoscKroku = (w: Swiat, s: StanGry, krok: 1 | 2 | 3): Wiekszosc => w.ustroj<Wiekszosc>(s, krok === 3 ? 'glosowania.zaufanieOstatnie' : 'glosowania.zaufanie');

/** Zaczyna tworzenie rządu: po wyborach albo po upadku poprzedniego. */
export function rozpocznijTworzenie(w: Swiat, s: StanGry, powod: string): void {
  s.rzad.ustepuje = true;
  s.rzad.proces = { krok: 1, kandydat: null, termin: s.tydzien, probowali: [], oferty: {}, odpowiedzi: {} };
  zapisz(s, 'rzad', powod, undefined, true);
  wyznaczKandydata(w, s);
}
/** W kroku 1 i 3 kandydata wskazuje głowa państwa, w kroku 2 sama izba. */
function wyznaczKandydata(w: Swiat, s: StanGry): void {
  const p = s.rzad.proces!;
  const m = mandaty(s, 0);
  const razem = suma(m);
  const los = strumien(s.ziarno, `kandydat/${s.tydzien}/${p.krok}`);
  const prog = p.krok === 3 ? Math.ceil(razem * 0.36) : wiekszoscIzby(s);
  const oceny = klubyWIzbie(w, s).map((id) => {
    const k = najlepszaKoalicja(w, s, id, { prog: wiekszoscIzby(s) }) ?? (prog < wiekszoscIzby(s) ? najlepszaKoalicja(w, s, id, { prog }) : null);
    const sympatia = p.krok === 2 ? 0 : ogranicz((partia(s, s.glowa.partia).relacje[id] ?? (s.glowa.partia === id ? 60 : 0)) / 130, -0.4, 0.5);
    return [3 * ((m[id] ?? 0) / razem) + (k ? 1.1 + 0.5 * k.wynik : 0) + sympatia + (p.probowali.includes(id) ? -0.8 : 0) + 0.1 * los.ulamek(), id] as const;
  }).sort((a, b) => b[0] - a[0]);
  p.kandydat = oceny[0]?.[1] ?? null;
  p.oferty = {};
  p.odpowiedzi = {};
  p.termin = s.tydzien + terminPowolania(w, s);
  if (!p.kandydat) return;
  const l = nazwaOsoby(partia(s, p.kandydat).lider);
  zapisz(s, 'rzad', p.krok === 2 ? `${izbaPl(w, 0).m} sam szuka premiera. Kandydat: ${l} (${partia(s, p.kandydat).skrot}).` : `Misję tworzenia rządu dostaje ${l} (${partia(s, p.kandydat).skrot}).`, p.kandydat, true);
  if (p.kandydat !== s.gracz) zlozOferty(w, s);
}
/** Komputer proponuje umowę partnerom. Gracz odpowiada kartą decyzji (sprawy.ts). */
function zlozOferty(w: Swiat, s: StanGry): void {
  const p = s.rzad.proces!;
  const k = najlepszaKoalicja(w, s, p.kandydat!) ?? (p.krok === 3 ? najlepszaKoalicja(w, s, p.kandydat!, { prog: Math.ceil(suma(mandaty(s, 0)) * 0.36) }) : null);
  if (!k) return;
  const teki = podzialTek(w, s, k.sklad);
  for (const id of k.sklad.slice(1)) {
    p.oferty[id] = { teki: teki[id]!, postulaty: postulatyPartii(w, s, id, 3).filter((x) => ocenaDruku(w, s, { rodzaj: 'program', tresc: [x], skala: 1, kto: id, tryb: 'poselski' }, p.kandydat!).wynik > -1.3) };
    if (id !== s.gracz) p.odpowiedzi[id] = true;
  }
}
/** Skład, który obecnie zgodził się wejść do rządu. */
export const zebranySklad = (s: StanGry): string[] => { const p = s.rzad.proces; return p?.kandydat ? [p.kandydat, ...Object.keys(p.oferty).filter((id) => p.odpowiedzi[id])] : []; };

/** Oferta gracza, który tworzy rząd. */
export function zaprosDoRzadu(w: Swiat, s: StanGry, partner: string, oferta: Przydzial): Odpowiedz & { powody?: Chec['powody'] } {
  const p = s.rzad.proces;
  if (!p || p.kandydat !== s.gracz) return { ok: false, powod: 'Teraz nie Ty tworzysz rząd.' };
  if (partner === s.gracz || !mandaty(s, 0)[partner] || partner === w.t.kraj.zbiorcza) return { ok: false, powod: 'Wybierz klub, z którym chcesz rozmawiać.' };
  if (p.odpowiedzi[partner]) return { ok: false, powod: 'Ta partia już się zgodziła.' };
  const inne = new Set(Object.entries(p.oferty).filter(([id]) => p.odpowiedzi[id]).flatMap(([, o]) => o.teki));
  if (oferta.teki.some((t) => inne.has(t))) return { ok: false, powod: 'Jedno z tych ministerstw jest już obiecane komuś innemu.' };
  oferta.teki.forEach((t) => znajdz(w.t.resorty, t, 'resort'));
  oferta.postulaty.forEach((t) => znajdz(w.t.programy, t, 'program'));
  const klucz = `koalicja/${p.krok}/${partner}`;
  const ile = s.parlament.wnioski[klucz] ?? 0;
  if (ile >= 3) return { ok: false, powod: 'Trzy razy odmówili. Zerwali rozmowy.' };
  const sklad = [...zebranySklad(s), partner];
  const c = checKoalicji(w, s, partner, sklad, oferta);
  const sprzeciw = sklad.slice(1, -1).find((id) => checKoalicji(w, s, id, sklad, p.oferty[id]).wynik < -0.5);
  if (sprzeciw) return { ok: false, powod: `${partia(s, sprzeciw).nazwa} nie wejdzie do rządu z ${partia(s, partner).skrot}. Trzeba wybrać.` };
  if (c.wynik <= 0) { s.parlament.wnioski[klucz] = ile + 1; return { ok: false, powod: `${partia(s, partner).nazwa} odrzuca tę ofertę.`, powody: c.powody }; }
  p.oferty[partner] = oferta;
  p.odpowiedzi[partner] = true;
  return { ok: true, opis: `${partia(s, partner).nazwa} wchodzi do koalicji.`, powody: c.powody };
}
export function odpowiedzRzadowi(w: Swiat, s: StanGry, zgoda: boolean, wiecej = false): Odpowiedz {
  const p = s.rzad.proces;
  const o = p?.oferty[s.gracz];
  if (!p?.kandydat || !o) return { ok: false, powod: 'Ta oferta jest już nieaktualna.' };
  const szef = partia(s, p.kandydat);
  if (wiecej) {
    const x = (partia(s, s.gracz).lider.cechy.negocjacje - 40) / 60 + strumien(s.ziarno, `targi/${s.tydzien}`).ulamek() - 0.45;
    const teka = podzialTek(w, s, zebranySkladZ(s, s.gracz))[p.kandydat]!.filter((r) => !o.teki.includes(r)).sort((a, b) => chcianaTeka(w, s.gracz, b) - chcianaTeka(w, s.gracz, a))[1];
    if (x > 0.2 && teka) { o.teki.push(teka); p.odpowiedzi[s.gracz] = true; return { ok: true, opis: `Targi się udały. Dostajecie jeszcze: ${znajdz(w.t.resorty, teka, 'resort').nazwa}.` }; }
    if (x < -0.15) { delete p.oferty[s.gracz]; return { ok: true, opis: `${szef.nazwa} zrywa rozmowy.` }; }
    p.odpowiedzi[s.gracz] = true;
    return { ok: true, opis: `${szef.nazwa} nie dokłada nic więcej. Umowa podpisana na pierwotnych warunkach.` };
  }
  p.odpowiedzi[s.gracz] = zgoda;
  if (!zgoda) { delete p.oferty[s.gracz]; szef.relacje[s.gracz] = ogranicz((szef.relacje[s.gracz] ?? 0) - 12, -100, 100); }
  return { ok: true, opis: zgoda ? 'Umowa koalicyjna podpisana. Czas na wotum zaufania.' : 'Zostajecie poza rządem.' };
}
const zebranySkladZ = (s: StanGry, id: string): string[] => [...new Set([...zebranySklad(s), id])];

/** Kandydat staje przed izbą. Wywołuje gracz albo termin. */
export function wotumZaufania(w: Swiat, s: StanGry): Odpowiedz {
  const p = s.rzad.proces;
  if (!p?.kandydat) return { ok: false, powod: 'Nie ma kandydata.' };
  const sklad = zebranySklad(s);
  // Bez programu działania nie ma głosowania nad zaufaniem
  exposeDomyslne(w, s);
  const expose = p.expose ?? null;
  const g = glosowanieRzadu(w, s, sklad, wiekszoscKroku(w, s, p.krok), `Wotum zaufania: ${nazwaOsoby(partia(s, p.kandydat).lider)}`);
  delete s.parlament.stanowiska['rzad'];
  zapisz(s, 'rzad', `Wotum zaufania, kandydat ${nazwaOsoby(partia(s, p.kandydat).lider)}: ${wynikTekst(g)}. ${g.przyjete ? 'Rząd powołany.' : 'Rząd nie powstał.'}`, p.kandydat, true);
  if (g.przyjete) { const oferty = p.oferty; powolajRzad(w, s, sklad, oferty); s.rzad.expose = expose; wymianaMarszalka(w, s); return { ok: true, opis: `Rząd powołany: ${wynikTekst(g)}.` }; }
  p.probowali.push(p.kandydat);
  delete p.expose;
  if (p.krok === 3) { skrocKadencje(w, s, `Trzy próby powołania rządu zawiodły. ${duza(w.t.kraj.ustroj.glowa)} skraca kadencję.`); return { ok: false, powod: 'Rząd nie powstał. Będą nowe wybory.' }; }
  p.krok = (p.krok + 1) as 2 | 3;
  wyznaczKandydata(w, s);
  return { ok: false, powod: `Zabrakło głosów: ${wynikTekst(g)}.` };
}
const duza = (x: string): string => x[0]!.toUpperCase() + x.slice(1);

/** Rozwiązanie izb i wybory przedterminowe. Termin z ordynacji. */
export function skrocKadencje(_w: Swiat, s: StanGry, powod: string): void {
  if (s.wybory.data) return;
  s.rzad.proces = null;
  s.rzad.ustepuje = true;
  s.wybory.przedterminowe = true;
  zapisz(s, 'wybory', powod, undefined, true);
}
export function dymisja(w: Swiat, s: StanGry, powod: string): void {
  const szef = szefRzadu(s);
  if (s.wybory.data || s.rzad.proces) { s.rzad.ustepuje = true; return; }
  zmienOcene(s, szef, 'lider', -3);
  dodajWplyw(w, s, { przyczyna: 'wydarzenie', opis: 'Upadek rządu', partia: szef, sila: -0.05 });
  rozpocznijTworzenie(w, s, powod);
}

/** Szukanie podpisów pod wnioskiem: własny klub i ci, którym też zależy. */
const podpisy = (w: Swiat, s: StanGry, id: string, popiera: (p: string) => boolean): number => { const m = mandaty(s, 0); return (m[id] ?? 0) + klubyWIzbie(w, s).filter((p) => p !== id && popiera(p)).reduce((a, p) => a + m[p]!, 0); };
const niedawno = (s: StanGry, klucz: string, tygodni: number): boolean => s.tydzien - (s.parlament.wnioski[klucz] ?? -999) < tygodni;

/** Kto poprze zmianę premiera na `kandydat`: jego koalicja albo ci, którzy mają dość obecnego rządu. */
export function przeszkodaNieufnosci(w: Swiat, s: StanGry, id: string): string | null {
  const m = mandaty(s, 0)[id] ?? 0;
  if (!m) return `Nie macie nikogo w ${izbaPl(w, 0).ms}.`;
  if (s.rzad.ustepuje || s.rzad.proces || s.wybory.wynik) return 'Rząd już się podał do dymisji.';
  if (s.wybory.data) return 'Trwa kampania wyborcza.';
  const prog = w.ustroj<number>(s, 'progi.nieufnosc');
  const n = podpisy(w, s, id, (p) => !s.rzad.udzial[p]);
  if (n < prog) return `Potrzeba podpisów ${prog} ${izbaPl(w, 0).dCzlonkow}, a zbierzecie ${n}.`;
  const miesiace = w.ustroj<number>(s, 'terminy.powtorzenieMiesiecy');
  const ostatni = s.parlament.wnioski['nieufnosc'];
  if (ostatni !== undefined && s.tydzien - ostatni < miesiace * 4.35 && n < w.ustroj<number>(s, 'progi.powtorzenie')) return `Kolejny wniosek można złożyć po ${miesiace} miesiącach albo z podpisami ${w.ustroj<number>(s, 'progi.powtorzenie')} ${izbaPl(w, 0).dCzlonkow}.`;
  return null;
}
/** Wotum nieufności. Konstruktywne wymaga kandydata na nowego szefa rządu; po zmianie ustroju wystarczy odwołać. */
export function wotumNieufnosci(w: Swiat, s: StanGry, id: string, kandydat: string): Odpowiedz {
  const nie = przeszkodaNieufnosci(w, s, id);
  if (nie) return { ok: false, powod: nie };
  s.parlament.wnioski['nieufnosc'] = s.tydzien;
  const konstruktywne = w.ustroj<boolean>(s, 'ustroj.konstruktywne');
  const k = najlepszaKoalicja(w, s, kandydat, {});
  const sklad = k?.sklad ?? [kandydat, ...klubyWIzbie(w, s).filter((p) => p !== kandydat && !s.rzad.udzial[p] && checKoalicji(w, s, p, [kandydat, p]).wynik > 0)];
  const wymog = w.ustroj<Wiekszosc>(s, 'glosowania.nieufnosc');
  const klub = (p: string): Stanowisko => {
    const wobec = konstruktywne ? wobecRzadu(w, s, sklad, p) : wobecRzadu(w, s, Object.keys(s.rzad.udzial), p);
    const glos = konstruktywne ? wobec.glos : wobec.glos === 'za' ? 'przeciw' as const : 'za' as const;
    if (s.rzad.udzial[p]) return sklad.includes(p) && konstruktywne && (s.rzad.zadowolenie[p] ?? 100) < 40 ? wobec : { glos: 'przeciw', wynik: -2, powody: [{ tekst: 'Bronimy własnego rządu', sila: -2 }] };
    return { ...wobec, glos };
  };
  const g = glosuj(w, s, { izba: 0, sprawa: 'Wotum nieufności dla rządu', wiekszosc: wymog, klub, rzad: { ...NEUTRALNE, glos: 'przeciw', wynik: -1 } });
  zapiszGlosowanie(s, g);
  s.rozglos[id] = (s.rozglos[id] ?? 0) + 0.8;
  if (!g.przyjete) {
    zapisz(s, 'rzad', `Rząd przetrwał wotum nieufności: ${g.za} za odwołaniem, potrzeba ${g.potrzeba}.`, id, true);
    zmienOcene(s, id, 'lider', -0.8);
    s.nastroje = { ...s.nastroje, ocenaRzadu: ogranicz(s.nastroje.ocenaRzadu + 0.8, -50, 50) };
    return { ok: false, powod: `Wniosek przepadł: ${g.za} za, potrzeba ${g.potrzeba}.` };
  }
  zmienOcene(s, szefRzadu(s), 'lider', -4);
  if (konstruktywne) { zapisz(s, 'rzad', `${izbaPl(w, 0).m} odwołuje rząd (${g.za} głosów) i wybiera nowego premiera.`, kandydat, true); const teki = podzialTek(w, s, sklad); powolajRzad(w, s, sklad, Object.fromEntries(sklad.slice(1).map((p) => [p, { teki: teki[p]!, postulaty: postulatyPartii(w, s, p, 2) }]))); } else rozpocznijTworzenie(w, s, `${izbaPl(w, 0).m} odwołuje rząd (${g.za} głosów). Zaczyna się szukanie nowego premiera.`);
  zmienOcene(s, id, 'lider', 4);
  return { ok: true, opis: `Rząd odwołany: ${g.za} głosów.` };
}
export function nieufnoscMinistra(w: Swiat, s: StanGry, id: string, resort: string): Odpowiedz {
  const r = znajdz(w.t.resorty, resort, 'resort');
  const o = osoba(s, s.rzad.ministrowie[resort] ?? null);
  if (!o) return { ok: false, powod: 'To stanowisko jest puste.' };
  if (s.rzad.ustepuje) return { ok: false, powod: 'Rząd już się podał do dymisji.' };
  if (s.rzad.udzial[id]) return { ok: false, powod: 'Jesteście w rządzie. O zmianie ministra rozmawia się na posiedzeniu rządu.' };
  if (niedawno(s, `minister/${resort}`, 13)) return { ok: false, powod: 'Nad tym ministrem głosowano niedawno.' };
  const prog = w.ustroj<number>(s, 'progi.nieufnoscMinister');
  const n = podpisy(w, s, id, (p) => !s.rzad.udzial[p]);
  if (n < prog) return { ok: false, powod: `Potrzeba podpisów ${prog} ${izbaPl(w, 0).dCzlonkow}, a zbierzecie ${n}.` };
  s.parlament.wnioski[`minister/${resort}`] = s.tydzien;
  const gorzej = r.problemy.reduce((a, p) => a + s.spoleczenstwo.problemy[p]!.poziom - znajdz(w.t.problemy, p, 'problem').start, 0) / r.problemy.length;
  const klub = (p: string): Stanowisko => {
    if (!s.rzad.udzial[p]) return { glos: 'za', wynik: 1, powody: [{ tekst: 'Rozliczamy rząd', sila: 1 }] };
    const x = p === o.partia ? -2 : -1.4 + gorzej / 12 + (60 - (s.rzad.zadowolenie[p] ?? 60)) / 40;
    return { glos: x > 0.2 ? 'za' : x > -0.2 ? 'wstrzymuje' : 'przeciw', wynik: x, powody: [{ tekst: x > 0 ? 'Minister sobie nie radzi' : 'Bronimy rządu', sila: x }] };
  };
  const g = glosuj(w, s, { izba: 0, sprawa: `Wotum nieufności: ${funkcjaMinistra(w, resort)}`, wiekszosc: w.ustroj<Wiekszosc>(s, 'glosowania.nieufnosc'), klub, rzad: klub(szefRzadu(s)) });
  zapiszGlosowanie(s, g);
  for (const p of r.problemy) { const x = s.spoleczenstwo.problemy[p]!; x.uwaga = ogranicz(x.uwaga + 5, 0, 100); }
  s.rozglos[id] = (s.rozglos[id] ?? 0) + 0.6;
  zapisz(s, 'rzad', `${nazwaOsoby(o.o)}, ${funkcjaMinistra(w, resort)}: ${g.przyjete ? 'odwołanie' : 'zostaje na stanowisku'} (${g.za} za odwołaniem, potrzeba ${g.potrzeba}).`, id, id === s.gracz || g.przyjete);
  if (!g.przyjete) { s.nastroje = { ...s.nastroje, ocenaRzadu: ogranicz(s.nastroje.ocenaRzadu - Math.max(0, gorzej) * 0.06, -50, 50) }; return { ok: true, opis: `Minister zostaje, ale o jego pracy znów jest głośno. ${g.za} za odwołaniem.` }; }
  s.nastroje = { ...s.nastroje, ocenaRzadu: ogranicz(s.nastroje.ocenaRzadu - 3, -50, 50) };
  nowyMinister(w, s, resort, o.partia);
  return { ok: true, opis: `Minister odwołany: ${g.za} głosów.` };
}
export function nowyMinister(w: Swiat, s: StanGry, resort: string, p: string): void {
  const zajeci = new Set([s.rzad.premier, ...Object.values(s.rzad.ministrowie)]);
  const id = kandydatNaUrzad(s, s.rzad.udzial[p] ? p : szefRzadu(s), zajeci, strumien(s.ziarno, `minister/${s.tydzien}/${resort}`));
  if (id) powolajMinistra(w, s, resort, id); else delete s.rzad.ministrowie[resort];
}
export function wymienMinistra(w: Swiat, s: StanGry, id: string, resort: string, kto: string): Odpowiedz {
  const o = osoba(s, kto);
  const p = partia(s, id);
  if (s.rzad.ustepuje || !s.rzad.udzial[id]) return { ok: false, powod: 'Teraz nie możecie zmieniać ministrów.' };
  if (partiaResortu(s, resort) !== id && partiaResortu(s, resort) !== '') return { ok: false, powod: 'To ministerstwo obsadza koalicjant.' };
  if (!o || o.partia !== id || kto === s.rzad.premier || Object.values(s.rzad.ministrowie).includes(kto)) return { ok: false, powod: 'Wybierz osobę ze swojej partii, która nie ma jeszcze funkcji w rządzie.' };
  if (p.dni < 1) return { ok: false, powod: 'Zmiana wymaga jednego dnia lidera.' };
  p.dni -= 1;
  const stary = osoba(s, s.rzad.ministrowie[resort] ?? null);
  if (stary) stary.o.lojalnosc = ogranicz(stary.o.lojalnosc - 18, 0, 100);
  o.o.lojalnosc = ogranicz(o.o.lojalnosc + 14, 0, 100);
  powolajMinistra(w, s, resort, kto);
  zapisz(s, 'rzad', `${nazwaOsoby(o.o)} obejmuje funkcję: ${funkcjaMinistra(w, resort)}.`, id, true);
  return { ok: true, opis: `Nowa osoba na stanowisku: ${nazwaOsoby(o.o)}.` };
}
/** Czym ministerstwo ma się zająć w pierwszej kolejności. */
export function ustawPriorytet(w: Swiat, s: StanGry, id: string, resort: string, problem: string): Odpowiedz {
  const r = znajdz(w.t.resorty, resort, 'resort');
  if (partiaResortu(s, resort) !== id) return { ok: false, powod: 'To ministerstwo prowadzi ktoś inny.' };
  if (!r.problemy.includes(problem)) return { ok: false, powod: 'Ten problem nie należy do ministerstwa.' };
  s.rzad.priorytety[resort] = problem;
  return { ok: true, opis: 'Ministerstwo zmienia priorytet.' };
}
/** Szef rządu prosi izbę o potwierdzenie zaufania. */
export function prosbaOZaufanie(w: Swiat, s: StanGry, id: string): Odpowiedz {
  if (szefRzadu(s) !== id || s.rzad.ustepuje) return { ok: false, powod: 'O zaufanie prosi urzędujący szef rządu.' };
  if (niedawno(s, 'zaufanie', 20)) return { ok: false, powod: 'Izba niedawno potwierdziła zaufanie. Kolejna prośba wyglądałaby na słabość.' };
  s.parlament.wnioski['zaufanie'] = s.tydzien;
  const sklad = Object.keys(s.rzad.udzial).sort((a) => (a === id ? -1 : 1));
  const g = glosowanieRzadu(w, s, sklad, w.ustroj<Wiekszosc>(s, 'glosowania.zaufanieOstatnie'), 'Wotum zaufania dla urzędującego rządu');
  zapisz(s, 'rzad', `Rząd prosi o zaufanie: ${wynikTekst(g)}.`, id, true);
  if (!g.przyjete) { dymisja(w, s, `Rząd traci zaufanie ${izbaPl(w, 0).d} i podaje się do dymisji.`); return { ok: false, powod: 'Izba odmówiła zaufania. Rząd upada.' }; }
  for (const p of Object.keys(s.rzad.zadowolenie)) s.rzad.zadowolenie[p] = ogranicz(s.rzad.zadowolenie[p]! + 7, 0, 100);
  s.nastroje = { ...s.nastroje, ocenaRzadu: ogranicz(s.nastroje.ocenaRzadu + 1.5, -50, 50) };
  return { ok: true, opis: `Rząd ma zaufanie: ${wynikTekst(g)}. Koalicjanci się uspokoili.` };
}
export function podajSieDoDymisji(w: Swiat, s: StanGry, id: string): Odpowiedz {
  if (szefRzadu(s) !== id || s.rzad.ustepuje || s.wybory.wynik) return { ok: false, powod: 'Dymisję składa urzędujący szef rządu.' };
  dymisja(w, s, `${nazwaOsoby(partia(s, id).lider)} składa dymisję rządu.`);
  return { ok: true, opis: 'Rząd podał się do dymisji. Zaczyna się tworzenie nowego.' };
}
/** Uchwała izby o skróceniu własnej kadencji. */
export function samorozwiazanie(w: Swiat, s: StanGry, id: string): Odpowiedz {
  if (!mandaty(s, 0)[id]) return { ok: false, powod: `Nie macie nikogo w ${izbaPl(w, 0).ms}.` };
  if (s.wybory.data || s.wybory.przedterminowe || s.wybory.wynik) return { ok: false, powod: 'Wybory są już przesądzone.' };
  if (niedawno(s, 'skrocenie', 26)) return { ok: false, powod: 'Taki wniosek niedawno przepadł.' };
  s.parlament.wnioski['skrocenie'] = s.tydzien;
  const sr = srednia(w, s);
  const m = mandaty(s, 0);
  const razem = suma(m);
  const klub = (p: string): Stanowisko => {
    // Za są ci, którzy w sondażach stoją wyraźnie lepiej, niż wynika z obecnych mandatów
    const x = p === id ? 1 : ((sr[p] ?? 0) - (m[p] ?? 0) / razem) * 9 - (s.rzad.udzial[p] ? 0.9 : 0) - ((sr[p] ?? 0) < 0.055 ? 1 : 0);
    return { glos: x > 0.12 ? 'za' : x < -0.12 ? 'przeciw' : 'wstrzymuje', wynik: x, powody: [{ tekst: x > 0 ? 'Zyskamy na wcześniejszych wyborach' : 'Stracimy na wcześniejszych wyborach', sila: x }] };
  };
  const g = glosuj(w, s, { izba: 0, sprawa: 'Skrócenie kadencji', wiekszosc: w.ustroj<Wiekszosc>(s, 'glosowania.skrocenie'), klub, rzad: { ...NEUTRALNE, glos: 'przeciw' } });
  zapiszGlosowanie(s, g);
  zapisz(s, 'parlament', `Wniosek o skrócenie kadencji: ${wynikTekst(g)}, potrzeba ${g.potrzeba}.`, id, true);
  if (!g.przyjete) return { ok: false, powod: `Wniosek przepadł: ${g.za} za, potrzeba ${g.potrzeba}.` };
  skrocKadencje(w, s, `${izbaPl(w, 0).m} skraca swoją kadencję. Będą wcześniejsze wybory.`);
  return { ok: true, opis: 'Kadencja skrócona.' };
}
export function wyjdzZKoalicji(w: Swiat, s: StanGry, id: string): Odpowiedz {
  if (!s.rzad.udzial[id] || s.rzad.ustepuje) return { ok: false, powod: 'Nie jesteście w rządzie.' };
  if (szefRzadu(s) === id) return { ok: false, powod: 'Jesteś szefem rządu. Możesz złożyć dymisję.' };
  const szef = szefRzadu(s);
  zachowajPoparcie(w, s, () => { const { [id]: _, ...reszta } = s.rzad.udzial; s.rzad.udzial = reszta; s.nastroje = { ...s.nastroje, rzad: reszta }; });
  delete s.rzad.zadowolenie[id];
  s.rzad.postulaty = s.rzad.postulaty.filter((p) => p.partia !== id);
  for (const r of w.t.resorty) if (partiaResortu(s, r.id) === id) { const o = osoba(s, s.rzad.ministrowie[r.id]!); if (o) zakoncz(o.o, funkcjaMinistra(w, r.id), s.data); nowyMinister(w, s, r.id, szef); }
  partia(s, szef).relacje[id] = ogranicz((partia(s, szef).relacje[id] ?? 0) - 30, -100, 100);
  s.nastroje = { ...s.nastroje, ocenaRzadu: ogranicz(s.nastroje.ocenaRzadu - 2, -50, 50) };
  zapisz(s, 'rzad', `${partia(s, id).nazwa} wychodzi z koalicji.${zapleczeRzadu(s) < wiekszoscIzby(s) ? ' Rząd traci większość.' : ''}`, id, true);
  return { ok: true, opis: 'Jesteście w opozycji.' };
}

// ---------- Marszałkowie ----------

const kandydatNaMarszalka = (s: StanGry, izba: 0 | 1, partiaId: string) => {
  const zajeci = new Set([s.rzad.premier, ...Object.values(s.rzad.ministrowie)]);
  return s.osoby.filter((o) => o.partia === partiaId && o.izba === izba && !zajeci.has(o.id)).sort((a, b) => b.cechy.negocjacje + b.cechy.kompetencje + b.wiek - a.cechy.negocjacje - a.cechy.kompetencje - a.wiek)[0];
};
/** Izba wybiera marszałka w głosowaniu: kandydatów zgłaszają większość i największe kluby opozycji, a bez większości bezwzględnej odpada najsłabszy. */
export function wyborMarszalka(w: Swiat, s: StanGry, izba: 0 | 1, wiekszosc: readonly string[], faworyt: string): void {
  const m = mandaty(s, izba);
  const prog = w.ustroj<number>(s, izba === 0 ? 'progi.kandydatMarszalka' : 'progi.kandydatMarszalkaDruga');
  const zglaszaja = [faworyt, ...Object.keys(m).filter((p) => p !== w.t.kraj.zbiorcza && !wiekszosc.includes(p) && m[p]! >= prog).sort((a, b) => m[b]! - m[a]! || (a < b ? -1 : 1)).slice(0, 2)];
  const kandydaci = zglaszaja.flatMap((p) => { const o = kandydatNaMarszalka(s, izba, p); return o ? [{ id: o.id, nazwa: nazwaOsoby(o), partia: p }] : []; });
  if (!kandydaci.length) return;
  const funkcja = izbaPl(w, izba).marszalek;
  const tury = wybierzOsobe(w, s, {
    izba, sprawa: `Wybór na stanowisko: ${funkcja}`, wiekszosc: w.ustroj<Wiekszosc>(s, 'glosowania.marszalek'), kandydaci,
    ocena: (klub, k) => (k.partia === klub ? 2 : wiekszosc.includes(klub) ? (k.partia === faworyt ? 2 : -1) : 0.75 - 0.75 * roznicaPogladow(w, s, klub, k.partia) + (partia(s, klub).relacje[k.partia] ?? 0) / 70),
    rzad: (k) => (k.partia === faworyt && s.rzad.udzial[faworyt] ? 1.5 : 0),
  });
  const g = tury.at(-1)!;
  const opis = tury.map((t) => `${tury.length > 1 ? `tura ${t.runda}: ` : ''}${[...t.kandydaci!].sort((a, b) => b.glosy - a.glosy).map((k) => `${k.nazwa} ${k.glosy}`).join(', ')}`).join('; ');
  if (!g.przyjete) { zapisz(s, 'parlament', `${izbaPl(w, izba).m} nie wybiera nikogo na stanowisko „${funkcja}” (${opis}). Za tydzień kolejna próba.`, undefined, true); return; }
  const kto = [...g.kandydaci!].sort((a, b) => b.glosy - a.glosy)[0]!;
  wybierzMarszalka(w, s, izba, kto.partia, false, kto.id, ` Głosy: ${opis}.`);
}
/** Puste stanowisko (śmierć, zmiana funkcji, brak większości) izba obsadza na najbliższym posiedzeniu. */
export function tydzienMarszalkow(w: Swiat, s: StanGry): void {
  if (faza(s) === 'po') return;
  for (const izba of [0, 1] as const) {
    if (osoba(s, s.parlament.marszalkowie[izba])?.o.izba === izba) continue;
    const m = mandaty(s, izba);
    const k = Object.keys(s.rzad.udzial).filter((p) => m[p]).sort((a, b) => m[b]! - m[a]!);
    const faworyt = k[izba === 0 ? 1 : 0] ?? k[0] ?? Object.keys(m).filter((p) => p !== w.t.kraj.zbiorcza).sort((a, b) => m[b]! - m[a]!)[0];
    if (faworyt) wyborMarszalka(w, s, izba, k, faworyt);
  }
}
/** Wpisuje nową osobę na stanowisko. Głosowanie odbywa się wcześniej. */
export function wybierzMarszalka(w: Swiat, s: StanGry, izba: 0 | 1, partiaId: string, cicho = false, kto?: string, dopisek = ''): void {
  const funkcja = izbaPl(w, izba).marszalek;
  const stary = osoba(s, s.parlament.marszalkowie[izba]);
  if (stary) zakoncz(stary.o, funkcja, s.data);
  const nowy = kto ? s.osoby.find((o) => o.id === kto) : kandydatNaMarszalka(s, izba, partiaId);
  s.parlament.marszalkowie[izba] = nowy?.id ?? null;
  if (!nowy) return;
  zacznij(nowy, funkcja, cicho ? s.parlament.od : s.data);
  if (!cicho) zapisz(s, 'parlament', `Nowa osoba na stanowisku „${funkcja}”: ${nazwaOsoby(nowy)} (${partia(s, partiaId).skrot}).${dopisek}`, partiaId, true);
}
/** Po zmianie rządu nowa większość zwykle zmienia też marszałka: dostaje go druga partia koalicji. */
function wymianaMarszalka(w: Swiat, s: StanGry): void {
  const kto = osoba(s, s.parlament.marszalkowie[0])?.partia;
  if (kto && s.rzad.udzial[kto]) return;
  const m = mandaty(s, 0);
  const k = Object.keys(s.rzad.udzial).filter((p) => m[p]).sort((a, b) => m[b]! - m[a]!);
  if (!k.length) return;
  const g = glosowanieMarszalka(w, s, k[1] ?? k[0]!, 'wymiana');
  if (g.przyjete) wybierzMarszalka(w, s, 0, k[1] ?? k[0]!, false, undefined, ` ${wynikTekst(g)}.`);
}
const wobecZmiany = (s: StanGry, kandydat: string) => {
  const dawny = osoba(s, s.parlament.marszalkowie[0])?.partia ?? '';
  return (p: string): Stanowisko => {
    const x = p === kandydat ? 1.5 : p === dawny ? -2 : (s.rzad.udzial[p] ? (s.rzad.udzial[kandydat] ? 0.9 : -1) - (s.rzad.udzial[dawny] ? 1.2 : 0) : s.rzad.udzial[dawny] ? 0.5 : -0.4) + ((partia(s, p).relacje[kandydat] ?? 0) - (dawny ? partia(s, p).relacje[dawny] ?? 0 : 0)) / 80;
    return { glos: x > 0.12 ? 'za' : x < -0.12 ? 'przeciw' : 'wstrzymuje', wynik: x, powody: [{ tekst: x > 0 ? 'Lepszy kandydat dla nas' : 'Nie chcemy zmiany', sila: x }] };
  };
};
/** Odwołanie łączy się z wyborem następcy: jedno głosowanie na imiennie wskazaną osobę. */
function glosowanieMarszalka(w: Swiat, s: StanGry, kandydat: string, powod: 'wymiana' | 'wniosek'): Glosowanie {
  const klub = wobecZmiany(s, kandydat);
  const nowy = kandydatNaMarszalka(s, 0, kandydat);
  return zapiszGlosowanie(s, glosuj(w, s, { izba: 0, sprawa: `${powod === 'wymiana' ? 'Nowa większość zmienia' : 'Wniosek o zmianę'}: ${izbaPl(w, 0).marszalek}${nowy ? `, kandydat ${nazwaOsoby(nowy)}` : ''}`, wiekszosc: w.ustroj<Wiekszosc>(s, 'glosowania.marszalek'), klub, rzad: klub(szefRzadu(s)), wazne: true }));
}
export function odwolajMarszalka(w: Swiat, s: StanGry, id: string, kandydat: string): Odpowiedz {
  const m = mandaty(s, 0);
  const prog = w.ustroj<number>(s, 'progi.marszalek');
  const obecny = osoba(s, s.parlament.marszalkowie[0]);
  if (!m[id]) return { ok: false, powod: `Nie macie nikogo w ${izbaPl(w, 0).ms}.` };
  if (!m[kandydat] || obecny?.partia === kandydat) return { ok: false, powod: 'Wskaż klub, który ma dostać tę funkcję.' };
  if (niedawno(s, 'marszalek', 26)) return { ok: false, powod: 'Taki wniosek niedawno przepadł.' };
  const klub = wobecZmiany(s, kandydat);
  const n = podpisy(w, s, id, (p) => klub(p).wynik > 0.5);
  if (n < prog) return { ok: false, powod: `Potrzeba podpisów ${prog} ${izbaPl(w, 0).dCzlonkow}, a zbierzecie ${n}.` };
  s.parlament.wnioski['marszalek'] = s.tydzien;
  const g = glosowanieMarszalka(w, s, kandydat, 'wniosek');
  if (!g.przyjete) { zapisz(s, 'parlament', `Wniosek o zmianę marszałka przepadł (${wynikTekst(g)}).`, id); return { ok: false, powod: `Wniosek przepadł: ${wynikTekst(g)}.` }; }
  wybierzMarszalka(w, s, 0, kandydat);
  return { ok: true, opis: `Zmiana przegłosowana: ${wynikTekst(g)}.` };
}

// ---------- Rada Ministrów ----------

const ODSTEP = 2;
export interface MozliwyProgram { id: string; przeszkoda: string | null; przeciw: string[] }
/** Co Rada Ministrów może teraz przyjąć: rozporządzenie od razu, a ustawę jako projekt rządowy. */
export function programyRzadu(w: Swiat, s: StanGry, wnioskodawca: string): MozliwyProgram[] {
  const ostatni = s.parlament.wnioski['rm'] ?? -99;
  const koszt = kosztProgramow(w, s);
  const budzet = budzetProgramow(w, s);
  const rzadzace = grajace(w, s).filter((p) => s.rzad.udzial[p.id]);
  const szef = szefRzadu(s);
  const wspolna = faza(s) === 'po' || s.rzad.ustepuje ? 'Ustępujący rząd tylko administruje.' : !s.rzad.udzial[wnioskodawca] ? 'Twoja partia nie jest w rządzie.' : s.tydzien - ostatni < ODSTEP ? `Następne posiedzenie rządu za ${ODSTEP - (s.tydzien - ostatni)} tyg.` : null;
  return w.programy(s).map((d) => {
    const ocena = (id: string): number => ocenaDruku(w, s, { rodzaj: 'program', tresc: [d.id], skala: 1, kto: wnioskodawca, tryb: 'rzadowy' }, id).wynik;
    const przeciw = rzadzace.filter((p) => p.id !== wnioskodawca && ocena(p.id) < -0.1).map((p) => p.id);
    const waga = (id: string): number => s.rzad.udzial[id]!;
    const razem = rzadzace.reduce((a, p) => a + waga(p.id), 0);
    const przeszkoda = s.rzad.programy.some((p) => p.id === d.id) ? 'To już działa.' : wspolna
      ?? (koszt + d.kosztMld > budzet && d.kosztMld > 0 ? 'Minister finansów: nie ma na to pieniędzy.'
        : przeciw.includes(szef) ? `Szef rządu się nie zgadza (${partia(s, szef).skrot}).`
          : przeciw.reduce((a, id) => a + waga(id), 0) * 2 > razem - waga(wnioskodawca) && wnioskodawca !== szef ? `Koalicjanci się nie zgadzają (${przeciw.map((id) => partia(s, id).skrot).join(', ')}).`
            : d.tryb === 'ustawa' ? przeszkodaProjektu(w, s, wnioskodawca, { rodzaj: 'program', tresc: [d.id], tryb: 'rzadowy' }) : null);
    return { id: d.id, przeszkoda, przeciw };
  });
}
/** Decyzja rządu: rozporządzenie działa od razu, ustawa idzie do parlamentu. */
export function uruchomProgram(w: Swiat, s: StanGry, id: string, program: string): Odpowiedz {
  const x = znajdz(programyRzadu(w, s, id), program, 'program');
  if (x.przeszkoda) return { ok: false, powod: x.przeszkoda };
  const d = znajdz(w.t.programy, program, 'program');
  // Przegłosowany koalicjant to zapamięta
  for (const p of x.przeciw) {
    const q = partia(s, p);
    q.relacje[id] = ogranicz((q.relacje[id] ?? 0) - 8, -100, 100);
    if (s.rzad.zadowolenie[p] !== undefined) s.rzad.zadowolenie[p] = ogranicz(s.rzad.zadowolenie[p]! - 9, 0, 100);
  }
  if (d.tryb === 'ustawa') { const o = wniesProjekt(w, s, id, { rodzaj: 'program', tresc: [program], tryb: 'rzadowy' }); if (o.ok) s.parlament.wnioski['rm'] = s.tydzien; return o; }
  s.parlament.wnioski['rm'] = s.tydzien;
  s.rzad.programy.push({ id: program, od: s.tydzien, kto: id });
  spelnij(w, s, program);
  zapisz(s, 'rzad', `Rozporządzenie rządu: ${d.nazwa}. ${d.opis}`, id, true);
  return { ok: true, opis: `Rozporządzenie działa. Pierwsze skutki za ok. ${d.opoznienie} tyg.` };
}

// ---------- Tydzień rządu ----------

export function tydzienRzadu(w: Swiat, s: StanGry): void {
  // Ministerstwa pracują nad priorytetem; liczą się kompetencje ministra
  for (const [resort, id] of Object.entries(s.rzad.ministrowie)) {
    const o = osoba(s, id);
    if (!o || !s.rzad.udzial[o.partia]) { nowyMinister(w, s, resort, o?.partia ?? szefRzadu(s)); continue; }
    const cel = s.rzad.priorytety[resort];
    const r = znajdz(w.t.resorty, resort, 'resort');
    if (cel) { const x = s.spoleczenstwo.problemy[cel]!; x.poziom = ogranicz(x.poziom - (s.rzad.ustepuje ? 0 : 0.0011 * r.waga * (o.o.cechy.kompetencje - 30)), 0, 100); }
  }
  const p = s.rzad.proces;
  if (p && s.tydzien >= p.termin && !s.wybory.wynik) { wotumZaufania(w, s); return; }
  if (s.rzad.ustepuje || s.wybory.data) return;
  if (!s.rzad.udzial[szefRzadu(s)]) return;
  const szef = szefRzadu(s);
  for (const id of Object.keys(s.rzad.zadowolenie)) {
    if (!s.rzad.udzial[id]) { delete s.rzad.zadowolenie[id]; continue; }
    const relacja = partia(s, id).relacje[szef] ?? 0;
    const czeka = s.rzad.postulaty.filter((q) => q.partia === id && !q.spelniony).length;
    const trwa = s.tydzien - s.rzad.od;
    const cel = 62 + relacja / 4 + s.nastroje.ocenaRzadu / 3 - (trwa > 40 ? 6 * czeka : 0) - 8 * Math.max(0, roznicaPogladow(w, s, id, szef) - 1);
    s.rzad.zadowolenie[id] = ogranicz(s.rzad.zadowolenie[id]! + 0.04 * (cel - s.rzad.zadowolenie[id]!), 0, 100);
    if (id !== s.gracz && s.rzad.zadowolenie[id]! < 28 && strumien(s.ziarno, `wyjscie/${s.tydzien}/${id}`).ulamek() < 0.12) wyjdzZKoalicji(w, s, id);
  }
  // Rząd bez większości: opozycja sprawdza, czy ma następcę
  if (zapleczeRzadu(s) < wiekszoscIzby(s) && !niedawno(s, 'nieufnosc', 13)) {
    const los = strumien(s.ziarno, `przesilenie/${s.tydzien}`);
    if (los.ulamek() > 0.12) return;
    const kandydaci = klubyWIzbie(w, s).filter((id) => id !== szef && id !== s.gracz).map((id) => [najlepszaKoalicja(w, s, id, { bez: [szef] })?.wynik ?? -9, id] as const).sort((a, b) => b[0] - a[0]);
    const k = kandydaci[0];
    if (k && k[0] > 0.1 && przeszkodaNieufnosci(w, s, k[1]) === null) wotumNieufnosci(w, s, k[1], k[1]);
    else if (szef !== s.gracz && los.ulamek() < 0.2) dymisja(w, s, 'Rząd bez większości podaje się do dymisji.');
  }
}
/** Data końca kadencji liczona od pierwszego posiedzenia. */
export const koniecKadencji = (od: string, lat: number): string => dodajMiesiace(od, 12 * lat);
