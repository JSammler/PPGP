/** Samorządy: rady, zarządy, budżety, lokalne dylematy, odwołania i wybory. Wszystkie partie grają tu na tych samych zasadach. */
import { dniWolneWOknie, dodajDni, dodajMiesiace, niedziela, oknoZwykle } from '../kalendarz.ts';
import { policzPoparcie } from '../elektorat.ts';
import { normalna, strumien } from '../losowosc.ts';
import { skutkiLacznie } from '../nastroje.ts';
import { oddajGlosy } from '../prognoza.ts';
import { rozstrzygnijReferendum } from '../referendum.ts';
import { ordynacjaTypu, type OrdynacjaTypu } from '../reguly.ts';
import { drugaTura, pierwszaTura, podzielWOkregach } from '../wybory.ts';
import type { Rozstrzyganie } from '../remisy.ts';
import type { Odpowiedz } from './akcje.ts';
import { losujPolityka, naUrzedzieLokalnym, osoba, zacznij, zakoncz, zlozMandat } from './osoby.ts';
import { zastosuj } from './skutki.ts';
import { funduszeWDochodach, funduszeWOcenie } from './fundusze.ts';
import { poWyborachPosrednich } from './unia.ts';
import { planKampanii, silaKampanii } from './kampanie.ts';
import { karaListy, mandatyWLiscie, porozumienie } from './listy.ts';
import { listyAreny, zapiszWynik } from './wyniki.ts';
import { srednia } from './sondazeGry.ts';
import { nastrojeZeStanu, poziomRegionu, roznicaPogladow } from './spoleczenstwo.ts';
import { grajace, nazwaOsoby, ogranicz, partia, zapisz, znajdz, type JednostkaGry, type ListaWyniku, type Partia, type Samorzad, type Sprawa, type StanGry, type SzefJednostki, type Swiat, type TerminSamorzadu, type WynikiSamorzadu } from './stan.ts';
import type { Dylemat, JednostkaStartowa, KierunekWydatkow } from './tresc.ts';
import { szefRzadu } from './ustawy.ts';

type Dodaj = (x: Sprawa) => void;
export const MAKS_OPIEKA = 3;
const NAPRAWA_TYGODNIE = 156;
const PROG_NAPRAWY = 60;
const PODPIS_ZL = 5;
export const KAMPANIE = [{ nazwa: 'Bez wsparcia', zl: 0, sila: 0 }, { nazwa: 'Skromna', zl: 1_500_000, sila: 0.05 }, { nazwa: 'Zwykła', zl: 4_000_000, sila: 0.09 }, { nazwa: 'Duża', zl: 8_000_000, sila: 0.12 }] as const;

export const razem = (x: Readonly<Record<string, number>>): number => Object.values(x).reduce((a, b) => a + b, 0);
const glosyPartii = (j: JednostkaGry, kto: readonly string[]): number => kto.reduce((a, p) => a + (j.sklad[p] ?? 0), 0);
export const maWiekszosc = (j: JednostkaGry): boolean => 2 * glosyPartii(j, j.zarzad) > razem(j.sklad);
export const opisJednostki = (w: Swiat, id: string): JednostkaStartowa => (w.samorzady.get(id) ?? (() => { throw new Error(`Nie ma samorządu ${id}`); })());
export const nazwaJednostki = (w: Swiat, id: string): string => {
  const d = opisJednostki(w, id);
  return d.rodzaj === 'miasto' ? d.nazwa.replace(/^m\. ?/, '') : `${w.t.samorzad.rodzaje[d.rodzaj].nazwa} ${d.nazwa}`;
};
const slowniczek = (w: Swiat, id: string) => w.t.samorzad.rodzaje[opisJednostki(w, id).rodzaj];
const funkcjaSzefa = (w: Swiat, id: string, x: Pick<SzefJednostki, 'plec'>): string => slowniczek(w, id).szef[x.plec === 'k' ? 0 : 1];
const notuj = (s: StanGry, id: string, tekst: string): void => { const h = (s.samorzad.historia[id] ??= []); h.push({ data: s.data, tekst }); if (h.length > 12) h.shift(); };
/** Czy sprawa ma trafić do kroniki kraju: wszystkie regiony, a z reszty to, co dotyczy gracza. */
const glosno = (w: Swiat, s: StanGry, id: string, kto: readonly string[]): boolean => opisJednostki(w, id).rodzaj === 'region' || s.samorzad.opieka.includes(id) || (kto.includes(s.gracz) && opisJednostki(w, id).rodzaj === 'miasto');
function odnotuj(w: Swiat, s: StanGry, id: string, tekst: string, kto: readonly string[], wazne = false): void {
  notuj(s, id, tekst);
  if (glosno(w, s, id, kto)) zapisz(s, 'samorzad', `${nazwaJednostki(w, id)}: ${tekst}`, kto.includes(s.gracz) ? s.gracz : kto[0], wazne && (s.samorzad.opieka.includes(id) || kto.includes(s.gracz)));
}

function nowySzef(w: Swiat, s: Pick<StanGry, 'ziarno'>, klucz: string, partiaId: string, o: { plec?: 'k' | 'm'; wiek?: number; kadencje?: number } = {}): SzefJednostki {
  for (let i = 0; ; i++) {
    const p = losujPolityka(w, s.ziarno, `samorzad/${klucz}/${i}`, new Set());
    if (o.plec && p.plec !== o.plec) continue;
    return { imie: p.imie, nazwisko: p.nazwisko, plec: p.plec, wiek: o.wiek ?? p.wiek, partia: partiaId, kadencje: o.kadencje ?? 1, kompetencje: p.cechy.kompetencje };
  }
}

// ---------- Koalicje ----------

/** Jak trudno dwóm partiom rządzić razem w terenie: poglądy i relacje kierownictw. Lokalni dogadują się z każdym. */
export function dystans(w: Swiat, s: StanGry, a: string, b: string): number {
  const z = w.t.kraj.zbiorcza;
  if (a === z || b === z) return 0.7;
  const roznica = roznicaPogladow(w, s, a, b);
  const sr = srednia(w, s);
  // Dwaj główni rywale w kraju rzadko rządzą razem w terenie
  const rywale = roznica > 1.6 && (sr[a] ?? 0) > 0.15 && (sr[b] ?? 0) > 0.15 ? 1.2 : 0;
  const rel = ((partia(s, a).relacje[b] ?? 0) + (partia(s, b).relacje[a] ?? 0)) / 2;
  const rzad = s.rzad.udzial[a] && s.rzad.udzial[b] ? -0.35 : 0;
  const zakaz = (a === s.gracz && s.samorzad?.bezKoalicji.includes(b)) || (b === s.gracz && s.samorzad?.bezKoalicji.includes(a));
  return Math.max(0, roznica - rel / 70 + rzad + rywale) + (zakaz ? 9 : 0);
}
export interface Uklad { zarzad: string[]; koszt: number; glosy: number }
/** Możliwe większości, od najłatwiejszej. Szef pochodzi z pierwszej partii na liście. */
export function ukladyRady(w: Swiat, s: StanGry, sklad: Readonly<Record<string, number>>, start?: string, warianty = false): Uklad[] {
  const calosc = razem(sklad);
  const obecne = Object.keys(sklad).filter((p) => sklad[p]! > 0).sort((a, b) => sklad[b]! - sklad[a]! || (a < b ? -1 : 1));
  const odl = new Map<string, number>();
  const d = (a: string, b: string): number => { const k = a < b ? `${a}|${b}` : `${b}|${a}`; let x = odl.get(k); if (x === undefined) odl.set(k, (x = dystans(w, s, a, b))); return x; };
  const wynik = new Map<string, Uklad>();
  // Warianty: ta sama partia z każdym możliwym pierwszym partnerem, żeby było z czego wybierać
  const poczatki: string[][] = start && warianty ? obecne.filter((p) => p !== start).map((p) => [start, p]) : start ? [[start]] : obecne.slice(0, 4).map((p) => [p]);
  for (const kto of poczatki) {
    const lider = kto[0]!;
    let glosy = kto.reduce((a, p) => a + (sklad[p] ?? 0), 0);
    let koszt = kto[1] ? Math.max(0, d(lider, kto[1])) + 0.25 : 0;
    while (2 * glosy <= calosc) {
      const wolne = obecne.filter((p) => !kto.includes(p)).map((p) => [kto.reduce((a, q) => a + d(p, q) * (sklad[q] ?? 1), 0) / kto.reduce((a, q) => a + (sklad[q] ?? 1), 0) - (2 * (glosy + sklad[p]!) > calosc ? 0.4 : 0), p] as const).sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : 1));
      if (!wolne.length) break;
      const [k, p] = wolne[0]!;
      koszt += Math.max(0, k) + 0.25;
      glosy += sklad[p]!;
      kto.push(p);
    }
    // Nikt nie bierze do zarządu partnera, bez którego i tak jest większość
    for (const p of kto.slice(1).sort((a, b) => sklad[a]! - sklad[b]!)) if (kto.length > 2 && 2 * (glosy - sklad[p]!) > calosc) { kto.splice(kto.indexOf(p), 1); glosy -= sklad[p]!; koszt -= Math.max(0, d(lider, p)) + 0.25; }
    const zarzad = [lider, ...kto.slice(1)].sort((a, b) => (start && !warianty ? Number(b === start) - Number(a === start) : 0) || sklad[b]! - sklad[a]! || (a < b ? -1 : 1));
    const klucz = [...zarzad].sort().join('+');
    if (!wynik.has(klucz)) wynik.set(klucz, { zarzad, koszt: koszt - (1.5 * glosy) / calosc / kto.length - (0.8 * (sklad[lider] ?? 0)) / calosc, glosy });
  }
  return [...wynik.values()].sort((a, b) => a.koszt - b.koszt);
}
const ZA_TRUDNE = 3.2;
/** Nowy zarząd po wyborach, rozpadzie koalicji albo odwołaniu. */
function zlozZarzad(w: Swiat, s: StanGry, id: string, uklad?: Uklad): void {
  const j = s.samorzad.jednostki[id]!;
  const d = opisJednostki(w, id);
  if (d.rodzaj === 'miasto') {
    // Szefa wybrali mieszkańcy: szuka zaplecza w radzie, a gdy się nie da, rządzi bez większości
    const p = j.szef?.partia ?? w.t.kraj.zbiorcza;
    const u = uklad ?? ukladyRady(w, s, j.sklad, p)[0];
    j.zarzad = u && (uklad || u.koszt < -0.45 + 1.1 * strumien(s.ziarno, `zaplecze/${id}/${s.samorzad.koniec}`).ulamek()) ? u.zarzad : [p];
    return;
  }
  const u = uklad ?? ukladyRady(w, s, j.sklad)[0]!;
  const kto = u.zarzad[0]!;
  j.zarzad = u.zarzad;
  j.odTygodnia = s.tydzien;
  if (j.szef?.partia === kto) return;
  pozegnaj(w, s, id);
  j.szef = powolany(w, s, id, kto);
}
/** Znana osoba traci urząd: wpis w życiorysie. */
function pozegnaj(w: Swiat, s: StanGry, id: string): void {
  const x = s.samorzad.jednostki[id]!.szef;
  const o = x?.osoba ? osoba(s, x.osoba)?.o : undefined;
  if (o) zakoncz(o, funkcjaWZyciorysie(w, id, o), s.data);
}
export const funkcjaWZyciorysie = (w: Swiat, id: string, o: Pick<SzefJednostki, 'plec'>): string => `${funkcjaSzefa(w, id, o)}, ${nazwaJednostki(w, id)}`;
function powolany(w: Swiat, s: StanGry, id: string, kto: string): SzefJednostki {
  return nowySzef(w, s, `${id}/${s.data}`, kto);
}

// ---------- Start ----------

export function samorzadNaStart(w: Swiat, s: StanGry): Samorzad {
  const { samorzad: t } = w.t;
  const x: Samorzad = {
    naListy: [], doGlowy: null, dogrywki: [], koniec: t.koniecKadencji, data: null, jednostki: {}, namiestnicy: {}, szefRzadu: '', opieka: [], kandydaci: {}, bezKoalicji: [], kampania: 1, terminy: [], wyniki: null, indeks: 1, historia: {},
  };
  const m = w.model(s);
  const pop = { P: m.P, partie: m.partie, glosy: [...policzPoparcie(m, skutkiLacznie(m, s.nastroje), t.poparcie).glosy] };
  s.samorzad = x;
  for (const d of t.jednostki) {
    const j: JednostkaGry = {
      sklad: { ...d.sklad }, zarzad: d.zarzad ? [...d.zarzad] : [], szef: d.szef ? nowySzef(w, s, `${d.id}/start`, d.szef.partia, d.szef) : null, kierunek: 'rownowaga', ocena: 50,
      dlug: Math.round(ogranicz(25 + 130 * (d.wydatki / d.dochody - 1), 12, 54)), naprawczy: 0, izba: false, glosowalo: d.glosy, udzialy: dawneUdzialy(w, d, pop), odTygodnia: -140,
    };
    x.jednostki[d.id] = j;
    if (d.zarzad) j.szef = nowySzef(w, s, `${d.id}/start`, d.zarzad[0]!);
    else zlozZarzad(w, s, d.id);
    j.odTygodnia = -140;
    j.kierunek = najlepszyKierunek(w, s, d.id);
  }
  obsadzNamiestnikow(w, s);
  return x;
}

/** Rząd ma w każdym regionie swojego człowieka. Partie koalicji dzielą te stanowiska według siły. */
export function obsadzNamiestnikow(w: Swiat, s: StanGry): void {
  const x = s.samorzad;
  const szef = szefRzadu(s);
  if (!szef) return;
  const nowyRzad = x.szefRzadu !== szef;
  x.szefRzadu = szef;
  const udzial = Object.entries(s.rzad.udzial).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  const suma = udzial.reduce((a, [p, u]) => a + u * (p === szef ? 2 : 1), 0);
  w.t.swiat.wojewodztwa.forEach((v) => {
    const obecny = x.namiestnicy[v.id];
    if (obecny && !nowyRzad && s.rzad.udzial[obecny.partia] && (!obecny.osoba || (osoba(s, obecny.osoba)?.partia === obecny.partia && osoba(s, obecny.osoba)!.o.izba === null && !urzadKrajowy(s, obecny.osoba)))) return;
    const dawna = obecny?.osoba ? osoba(s, obecny.osoba)?.o : undefined;
    if (dawna) zakoncz(dawna, `${w.t.samorzad.namiestnik.nazwa}, ${v.nazwa}`, s.data);
    const los = strumien(s.ziarno, `namiestnik/${v.id}/${s.tydzien}`);
    let r = los.ulamek() * suma;
    const kto = (udzial.find(([p, u]) => (r -= u * (p === szef ? 2 : 1)) < 0) ?? udzial[0]!)[0];
    const o = nowySzef(w, s, `namiestnik/${v.id}/${s.tydzien}`, kto);
    x.namiestnicy[v.id] = { nazwa: nazwaOsoby(o), plec: o.plec, partia: kto };
  });
}
export const urzadKrajowy = (s: StanGry, id: string): boolean => s.rzad.premier === id || Object.values(s.rzad.ministrowie).includes(id) || s.parlament.marszalkowie.includes(id);
export function powolajNamiestnika(w: Swiat, s: StanGry, woj: string, kto: string): Odpowiedz {
  const o = osoba(s, kto);
  if (szefRzadu(s) !== s.gracz || s.rzad.ustepuje) return { ok: false, powod: 'Powołuje szef rządu, a teraz nie jest nim nikt z Twojej partii.' };
  if (!o || o.lider || o.partia !== s.gracz) return { ok: false, powod: 'Wybierz osobę ze swojej partii, inną niż lider.' };
  if (naUrzedzieLokalnym(s, kto)) return { ok: false, powod: 'Ta osoba już pełni urząd w terenie albo w Brukseli.' };
  if (urzadKrajowy(s, kto)) return { ok: false, powod: 'Ta osoba pełni ważny urząd w kraju. Najpierw musi go oddać.' };
  const mandat = o.o.izba !== null;
  zlozMandat(w, s, o);
  const v = znajdz(w.t.swiat.wojewodztwa, woj, 'region');
  const dawny = s.samorzad.namiestnicy[woj];
  const f = `${w.t.samorzad.namiestnik.nazwa}, ${v.nazwa}`;
  if (dawny?.osoba) { const d = osoba(s, dawny.osoba)?.o; if (d) zakoncz(d, f, s.data); }
  if (dawny && dawny.partia !== s.gracz && s.rzad.zadowolenie[dawny.partia] !== undefined) s.rzad.zadowolenie[dawny.partia] = ogranicz(s.rzad.zadowolenie[dawny.partia]! - 8, 0, 100);
  s.samorzad.namiestnicy[woj] = { nazwa: nazwaOsoby(o.o), plec: o.o.plec, partia: s.gracz, osoba: kto };
  zacznij(o.o, f, s.data);
  o.o.lojalnosc = ogranicz(o.o.lojalnosc + 6, 0, 100);
  zapisz(s, 'rzad', `${w.t.samorzad.namiestnik.nazwa[0]!.toUpperCase()}${w.t.samorzad.namiestnik.nazwa.slice(1)} (${v.nazwa}): nominację dostaje ${nazwaOsoby(o.o)}.`, s.gracz);
  return { ok: true, opis: `${nazwaOsoby(o.o)} przejmuje urząd.${dawny && dawny.partia !== s.gracz ? ` ${partia(s, dawny.partia).skrot} ma żal o stracone stanowisko.` : ''}${mandat ? ' Mandatu nie wolno łączyć z tą funkcją, więc przechodzi na kogoś innego.' : ''}` };
}

// ---------- Rządzenie ----------

export const kierunkiJednostki = (w: Swiat, id: string): KierunekWydatkow[] => w.t.samorzad.kierunki.filter((k) => k.rodzaje.includes(opisJednostki(w, id).rodzaj));
const nrWoj = (w: Swiat, woj: string): number => w.t.swiat.wojewodztwa.findIndex((v) => v.id === woj);
function najlepszyKierunek(w: Swiat, s: StanGry, id: string): string {
  const j = s.samorzad.jednostki[id]!;
  if (j.naprawczy > s.tydzien) return 'oszczednosci';
  const woj = nrWoj(w, opisJednostki(w, id).woj);
  const los = strumien(s.ziarno, `kierunek/${id}/${s.tydzien}`);
  const ciasno = Math.max(0, j.dlug - 38) / 12;
  return kierunkiJednostki(w, id).map((k) => [Object.entries(k.problemy).reduce((a, [p, e]) => a + (e * (poziomRegionu(w, s, p, woj) - 25)) / 30, 0) + k.ocena / 8 - k.koszt * ciasno * 0.5 + 0.8 * los.ulamek() + 1.6 * strumien(s.ziarno, `upodobania/${id}/${k.id}`).ulamek(), k.id] as const).sort((a, b) => b[0] - a[0])[0]![1];
}
export const kierujeGracz = (s: StanGry, id: string): boolean => s.samorzad.opieka.includes(id) && s.samorzad.jednostki[id]!.szef?.partia === s.gracz;

/** Ile „pomysłu na rządzenie” trafia do mieszkańców każdego regionu: region i jego powiaty po połowie. */
function pracaDlaProblemow(w: Swiat, s: StanGry): void {
  const suma = w.t.swiat.wojewodztwa.map(() => new Map<string, number>());
  const ludzie = w.t.swiat.wojewodztwa.map(() => 0);
  for (const d of w.t.samorzad.jednostki) if (d.rodzaj !== 'region') ludzie[nrWoj(w, d.woj)]! += d.ludnosc;
  for (const d of w.t.samorzad.jednostki) {
    const [j, v] = [s.samorzad.jednostki[d.id]!, nrWoj(w, d.woj)];
    const waga = (d.rodzaj === 'region' ? 0.5 : (0.5 * d.ludnosc) / ludzie[v]!) * (0.6 + ((j.szef?.kompetencje ?? 50) - 50) / 100 + 0.4 * s.samorzad.indeks);
    for (const [p, e] of Object.entries(znajdz(w.t.samorzad.kierunki, j.kierunek, 'kierunek').problemy)) suma[v]!.set(p, (suma[v]!.get(p) ?? 0) + e * waga);
  }
  for (const p of w.t.problemy) {
    const srednia = suma.reduce((a, x) => a + (x.get(p.id) ?? 0), 0) / suma.length;
    // Regiony różnią się od siebie; poziom krajowy pozostaje sprawą rządu
    s.spoleczenstwo.problemy[p.id]!.regiony.forEach((r, i, t) => { t[i] = r - 0.14 * ((suma[i]!.get(p.id) ?? 0) - srednia); });
  }
}

function miesiacJednostki(w: Swiat, s: StanGry, id: string): void {
  const j = s.samorzad.jednostki[id]!;
  const los = strumien(s.ziarno, `samorzad/miesiac/${id}/${s.tydzien}`);
  const k = znajdz(w.t.samorzad.kierunki, j.kierunek, 'kierunek');
  const rozne = los.ulamek();
  const cel = 50 + k.ocena + ((j.szef?.kompetencje ?? 45) - 55) * 0.55 + (s.samorzad.indeks - 1) * 80 - (j.naprawczy > s.tydzien ? 8 : 0) - (maWiekszosc(j) ? 0 : 5) - (j.izba ? 4 : 0) + funduszeWOcenie(s, id);
  j.ocena = ogranicz(j.ocena + 0.09 * (cel - j.ocena) + 1.7 * normalna(los), 5, 95);
  j.dlug = ogranicz(j.dlug + (k.koszt - 0.4 - 40 * (s.samorzad.indeks - 1)) / 13, 0, 120);
  if (j.dlug > PROG_NAPRAWY && j.naprawczy <= s.tydzien) {
    j.naprawczy = s.tydzien + NAPRAWA_TYGODNIE;
    j.kierunek = 'oszczednosci';
    j.ocena = ogranicz(j.ocena - 6, 5, 95);
    odnotuj(w, s, id, `${w.t.samorzad.namiestnik.izba} żąda programu naprawczego. Przez trzy lata bez nowych inwestycji na kredyt.`, [j.szef?.partia ?? '', ...j.zarzad], true);
  }
  if (j.naprawczy && j.naprawczy <= s.tydzien) { j.naprawczy = 0; odnotuj(w, s, id, 'koniec programu naprawczego.', j.zarzad); }
  // Koalicja trzyma się, dopóki partie w kraju ze sobą rozmawiają
  if (opisJednostki(w, id).rodzaj !== 'miasto' && j.zarzad.length > 1 && !s.samorzad.data) {
    const lider = j.zarzad[0]!;
    const najgorszy = j.zarzad.slice(1).map((p) => [dystans(w, s, lider, p), p] as const).sort((a, b) => b[0] - a[0])[0]!;
    if (rozne < 0.0007 + 0.004 * Math.max(0, najgorszy[0] - 0.6) ** 2 + (najgorszy[0] > 8 ? 0.2 : 0)) {
      const dawny = [...j.zarzad];
      const inne = ukladyRady(w, s, j.sklad).find((u) => !(u.zarzad.includes(lider) && u.zarzad.includes(najgorszy[1])));
      if (inne) {
        zlozZarzad(w, s, id, inne);
        odnotuj(w, s, id, `rozpada się koalicja. Rządzą teraz: ${skroty(s, j.zarzad)}.`, [...j.zarzad, ...dawny], true);
      }
    }
  }
  if (!kierujeGracz(s, id) && los.ulamek() < 0.06) j.kierunek = najlepszyKierunek(w, s, id);
}
const skroty = (s: StanGry, x: readonly string[]): string => x.map((p) => partia(s, p).skrot).join(', ');

/** Budżet do końca stycznia: bez większości rada może go nie uchwalić i wtedy ustala go izba obrachunkowa. */
function budzety(w: Swiat, s: StanGry): void {
  for (const [id, j] of Object.entries(s.samorzad.jednostki)) {
    const los = strumien(s.ziarno, `budzet/${id}/${s.data.slice(0, 4)}`);
    const uchwalony = maWiekszosc(j) || los.ulamek() < 0.8;
    j.izba = !uchwalony;
    if (!uchwalony) odnotuj(w, s, id, `rada nie uchwaliła budżetu do 31 stycznia. Ustala go ${w.t.samorzad.namiestnik.izba}.`, [j.szef?.partia ?? '', ...j.zarzad], true);
  }
}
/** Czerwiec: absolutorium wymaga ponad połowy ustawowego składu rady. */
function absolutoria(w: Swiat, s: StanGry): void {
  for (const [id, j] of Object.entries(s.samorzad.jednostki)) {
    if (maWiekszosc(j)) continue;
    const los = strumien(s.ziarno, `absolutorium/${id}/${s.data.slice(0, 4)}`);
    if (los.ulamek() < 0.35 + j.ocena / 100) continue;
    odnotuj(w, s, id, `rada odmawia absolutorium (${funkcjaSzefa(w, id, j.szef ?? { plec: 'm' })}: ${j.szef ? nazwaOsoby(j.szef) : 'wakat'}).`, [j.szef?.partia ?? ''], true);
    j.ocena = ogranicz(j.ocena - 4, 5, 95);
    if (opisJednostki(w, id).rodzaj !== 'miasto') zlozZarzad(w, s, id);
  }
}

/** Skutek dla sondaży krajowych: dobre rządy w terenie pomagają partii tam, gdzie rządzi. Na starcie zero. */
export function wplywSamorzadu(w: Swiat, s: StanGry): Map<string, Float64Array> {
  const D = w.t.model.jednostki.length;
  const wynik = new Map<string, Float64Array>();
  const dodaj = (p: string, d: number, x: number): void => { let t = wynik.get(p); if (!t) wynik.set(p, (t = new Float64Array(D))); t[d]! += x; };
  for (const o of w.t.samorzad.jednostki) {
    const j = s.samorzad.jednostki[o.id]!;
    const x = 0.0016 * (j.ocena - 50) * (o.rodzaj === 'region' ? 0.6 : 1);
    if (!x) continue;
    const gdzie = o.rodzaj === 'region' ? w.jednostkiWoj.get(o.woj)! : [w.nrJednostki.get(o.id)!];
    const kto = new Map(j.zarzad.map((p) => [p, 0.4]));
    if (j.szef) kto.set(j.szef.partia, 1);
    for (const [p, u] of kto) for (const d of gdzie) dodaj(p, d, x * u);
  }
  return wynik;
}
/** Część regionu rządzona przez partię, 0-1: region i powiaty po połowie. */
export function wladzaWRegionie(w: Swiat, s: StanGry, p: string, woj: string): number {
  let [ma, wszyscy] = [0, 0];
  for (const d of w.t.samorzad.jednostki) if (d.woj === woj && d.rodzaj !== 'region') { wszyscy += d.ludnosc; if (s.samorzad.jednostki[d.id]!.szef?.partia === p) ma += d.ludnosc; }
  return 0.5 * (ma / wszyscy) + (s.samorzad.jednostki[woj]!.szef?.partia === p ? 0.5 : 0);
}

// ---------- Tydzień ----------

export function tydzienSamorzadu(w: Swiat, s: StanGry, dodaj: Dodaj): void {
  const x = s.samorzad;
  obsadzNamiestnikow(w, s);
  // Zmiana barw albo śmierć znanej osoby na urzędzie
  for (const [id, j] of Object.entries(x.jednostki)) if (j.szef?.osoba) {
    const o = osoba(s, j.szef.osoba);
    if (o && o.o.izba === null && !urzadKrajowy(s, o.o.id) && !o.lider) { j.szef.partia = o.partia; continue; }
    // Śmierć, mandat albo wyższy urząd: miasto wybiera od nowa
    pozegnaj(w, s, id);
    odnotuj(w, s, id, `${nazwaOsoby(j.szef)} nie kieruje już miastem. Będą przedterminowe wybory.`, [j.szef.partia], true);
    j.szef = null; j.zarzad = [];
    if (!x.data) x.terminy.push({ typ: 'szef', id, data: niedzielaPo(s.data, 80) });
  }
  const cel = 1 + s.rzad.programy.reduce((a, p) => a + (w.program(p.id).samorzad ?? 0) * (p.skala ?? 1), 0) / 100 + 0.012 * (s.spoleczenstwo.makro['wzrost']! - w.t.swiat.makro['wzrost']!.start) + funduszeWDochodach(w, s);
  x.indeks += 0.04 * (cel - x.indeks);
  // Samorządowcy reagują na to, co krajowe i unijne decyzje robią z ich pieniędzmi
  if ((x.indeks < 0.985 || x.indeks > 1.03) && s.tydzien - (s.ostatnieWydarzenia['samorzad/pieniadze'] ?? -99) > 39) {
    s.ostatnieWydarzenia['samorzad/pieniadze'] = s.tydzien;
    const malo = x.indeks < 1;
    s.nastroje = { ...s.nastroje, ocenaRzadu: ogranicz(s.nastroje.ocenaRzadu + (malo ? -1.6 : 0.8), -50, 50) };
    zapisz(s, 'samorzad', malo ? `Samorządowcy różnych partii protestują: dochody są o ${Math.round(100 * (1 - x.indeks))}% niższe niż na początku 2027 roku. Winią rząd.` : `Samorządy mają o ${Math.round(100 * (x.indeks - 1))}% większe dochody niż na początku 2027 roku i ogłaszają inwestycje.`, undefined, true);
  }
  const kolejka = Object.keys(x.jednostki);
  kolejka.forEach((id, i) => { if (i % 4 === s.tydzien % 4) miesiacJednostki(w, s, id); });
  pracaDlaProblemow(w, s);
  for (const p of grajace(w, s)) for (const v of Object.keys(p.struktury)) { const u = wladzaWRegionie(w, s, p.id, v); if (u) p.struktury[v] = ogranicz(p.struktury[v]! + 0.05 * u * (1 - p.struktury[v]! / 100), 0, 100); }
  const [rok, dzien] = [s.data.slice(0, 4), s.data.slice(5)];
  const raz = (k: string, od: string): boolean => { const y = `samorzad/${k}`; if (dzien < od || (s.ostatnieWydarzenia[y] ?? Number(w.t.kraj.start.slice(0, 4)) - 1) >= Number(rok)) return false; s.ostatnieWydarzenia[y] = Number(rok); return true; };
  if (raz('budzet', '02-01')) budzety(w, s);
  if (raz('absolutorium', '06-25')) absolutoria(w, s);
  dojrzaleTerminy(w, s);
  kalendarz(w, s);
  if (x.data && s.data >= x.data) wyboryPowszechne(w, s, dodaj);
  if (!x.data) { inicjatywyKomputera(w, s); dylematy(w, s, dodaj); }
}

// ---------- Decyzje gracza ----------

const maWplyw = (s: StanGry, id: string): boolean => { const j = s.samorzad.jednostki[id]!; return j.szef?.partia === s.gracz || j.zarzad.includes(s.gracz); };
export function wezPodOpieke(w: Swiat, s: StanGry, id: string, tak: boolean): Odpowiedz {
  opisJednostki(w, id);
  const x = s.samorzad;
  if (!tak) { x.opieka = x.opieka.filter((y) => y !== id); return { ok: true, opis: 'Ludzie na miejscu poradzą sobie sami.' }; }
  if (x.opieka.includes(id)) return { ok: false, powod: 'Już się tym zajmujesz.' };
  if (!maWplyw(s, id)) return { ok: false, powod: 'Twoja partia tu nie rządzi, więc nie ma czym kierować.' };
  if (x.opieka.length >= MAKS_OPIEKA) return { ok: false, powod: `Więcej niż ${MAKS_OPIEKA} miejsc naraz nie da się dopilnować. Najpierw oddaj któreś.` };
  x.opieka.push(id);
  return { ok: true, opis: `${nazwaJednostki(w, id)}: od teraz ważne sprawy trafiają do Ciebie.${s.samorzad.jednostki[id]!.szef?.partia === s.gracz ? '' : ' KierunekWydatkow wydatków wybiera partner, bo to jego człowiek stoi na czele.'}` };
}
export function ustawKierunek(w: Swiat, s: StanGry, id: string, kierunek: string): Odpowiedz {
  const j = s.samorzad.jednostki[id];
  if (!j || !kierujeGracz(s, id)) return { ok: false, powod: 'KierunekWydatkow wybierasz tylko tam, gdzie rządzi Twoja partia i gdzie osobiście pilnujesz spraw.' };
  if (!kierunkiJednostki(w, id).some((k) => k.id === kierunek)) return { ok: false, powod: 'Ten samorząd nie zajmuje się takimi sprawami.' };
  if (j.naprawczy > s.tydzien && kierunek !== 'oszczednosci') return { ok: false, powod: 'Trwa program naprawczy. Do jego końca zostają oszczędności.' };
  j.kierunek = kierunek;
  notuj(s, id, `nowy kierunek wydatków: ${znajdz(w.t.samorzad.kierunki, kierunek, 'kierunek').nazwa.toLowerCase()}.`);
  return { ok: true, opis: 'Zarząd zmienia plan wydatków. Mieszkańcy zobaczą różnicę po kilku miesiącach.' };
}
export function ustawBezKoalicji(s: StanGry, p: string, zakaz: boolean): Odpowiedz {
  partia(s, p);
  const x = s.samorzad;
  x.bezKoalicji = x.bezKoalicji.filter((y) => y !== p);
  if (zakaz) x.bezKoalicji.push(p);
  return { ok: true, opis: zakaz ? `Żadnych nowych lokalnych koalicji z partią ${partia(s, p).skrot}. Obecne zaczną się sypać.` : `Lokalne koalicje z partią ${partia(s, p).skrot} są znowu dozwolone.` };
}
export function ustawKampanie(s: StanGry, poziom: number): Odpowiedz {
  const [x, k] = [s.samorzad, KAMPANIE[poziom]];
  if (!k) return { ok: false, powod: 'Nie ma takiej kampanii.' };
  const p = partia(s, s.gracz);
  // Po ogłoszeniu wyborów pieniądze są już w drodze, więc dopłaca się różnicę
  if (x.data) {
    const roznica = k.zl - KAMPANIE[x.kampania]!.zl;
    if (roznica < 0) return { ok: false, powod: 'Te pieniądze są już wydane.' };
    if (roznica > p.kasa) return { ok: false, powod: 'W kasie partii nie ma tyle pieniędzy.' };
    p.kasa -= roznica;
  }
  x.kampania = poziom;
  return { ok: true, opis: poziom ? `${k.nazwa} kampania samorządowa. ${x.data ? 'Pieniądze poszły w teren.' : 'Zapłacicie w dniu ogłoszenia wyborów.'}` : 'Lokalni kandydaci radzą sobie sami.' };
}
export function kandydatNaSzefa(w: Swiat, s: StanGry, id: string, kto: string | null): Odpowiedz {
  const d = opisJednostki(w, id);
  if (!w.t.samorzad.rodzaje[d.rodzaj].tura) return { ok: false, powod: 'Tu szefa wybiera rada, a nie mieszkańcy.' };
  if (!kto) { delete s.samorzad.kandydaci[id]; return { ok: true, opis: 'Kandydata wybiorą lokalne władze partii.' }; }
  const o = osoba(s, kto);
  if (!o || o.partia !== s.gracz || o.lider) return { ok: false, powod: 'Wybierz osobę ze swojej partii, inną niż lider.' };
  if (naUrzedzieLokalnym(s, kto) && s.samorzad.jednostki[id]!.szef?.osoba !== kto) return { ok: false, powod: 'Ta osoba już pełni urząd w terenie albo w Brukseli.' };
  if (urzadKrajowy(s, kto)) return { ok: false, powod: 'Ta osoba pełni ważny urząd w kraju. Najpierw musi go oddać.' };
  const gdzie = Object.entries(s.samorzad.kandydaci).find(([x, y]) => y === kto && x !== id);
  if (gdzie) return { ok: false, powod: `Ta osoba startuje już gdzie indziej: ${nazwaJednostki(w, gdzie[0])}.` };
  s.samorzad.kandydaci[id] = kto;
  return { ok: true, opis: `${nazwaOsoby(o.o)} wystartuje na urząd ${slowniczek(w, id).szefD}: ${nazwaJednostki(w, id)}.` };
}

// ---------- Odwołania ----------

const ordynacjaRef = (w: Swiat, s: StanGry): OrdynacjaTypu<'referendum'> => ordynacjaTypu(w.reguly(s).wybory, w.t.samorzad.referendum, s.data, 'referendum');
/** Kto w radzie poprze odwołanie: opozycja prawie zawsze, partner szefa tylko wtedy, gdy nim już pogardza. */
export function zaOdwolaniem(w: Swiat, s: StanGry, id: string, kto: string): { za: string[]; glosy: number; potrzeba: number; razem: number } {
  const j = s.samorzad.jednostki[id]!;
  const rada = razem(j.sklad);
  const szef = j.szef?.partia ?? j.zarzad[0]!;
  const za = Object.keys(j.sklad).filter((p) => {
    if (!j.sklad[p] || p === szef) return false;
    if (p === kto) return true;
    const x = dystans(w, s, p, szef) - 0.6 * dystans(w, s, p, kto) + (45 - j.ocena) / 25;
    return j.zarzad.includes(p) ? x > 1.6 : x > -0.5;
  });
  return { za, glosy: glosyPartii(j, za), potrzeba: Math.ceil((3 * rada) / 5), razem: rada };
}
export function przeszkodaOdwolania(w: Swiat, s: StanGry, id: string, kto: string, sposob: 'rada' | 'podpisy'): string | null {
  const d = opisJednostki(w, id);
  const x = s.samorzad;
  const j = x.jednostki[id]!;
  const r = ordynacjaRef(w, s);
  if (!j.szef) return 'Urząd jest pusty.';
  if (j.szef.partia === kto) return 'Tu rządzi Twój człowiek.';
  if (x.terminy.some((t) => t.id === id)) return 'Trwa tu już procedura.';
  if (x.data) return 'Zarządzono wybory samorządowe. Rozstrzygną mieszkańcy.';
  if (d.rodzaj !== 'miasto') {
    if (sposob === 'podpisy') return 'Tego urzędu mieszkańcy nie odwołują bezpośrednio.';
    if (glosyPartii(j, zaOdwolaniem(w, s, id, kto).za) * 4 < razem(j.sklad)) return 'Wniosek musi podpisać jedna czwarta rady.';
    if (!j.sklad[kto]) return 'Nie macie nikogo w tej radzie.';
    if (s.tydzien - (s.ostatnieWydarzenia[`odwolanie/${id}`] ?? -99) < 26) return 'Po nieudanym wniosku trzeba czekać pół roku.';
    return null;
  }
  const o = sposob === 'rada' ? r.wniosekRady : r.wniosek;
  if (o && s.data > dodajMiesiace(x.koniec, -o.przedKoncemMiesiecy)) return 'Za blisko końca kadencji. Prawo na to nie pozwala.';
  if (o && s.tydzien - j.odTygodnia < o.poMiesiacach * 4.35) return `Od wyboru musi minąć ${o.poMiesiacach} miesięcy.`;
  if (s.tydzien - (s.ostatnieWydarzenia[`odwolanie/${id}`] ?? -99) < 45) return 'Niedawno był tu taki wniosek. Trzeba odczekać.';
  if (sposob === 'rada') { if (!j.sklad[kto]) return 'Nie macie nikogo w tej radzie.'; return null; }
  return partia(s, kto).kasa < kosztPodpisow(w, s, id) ? 'W kasie nie ma pieniędzy na zbieranie podpisów.' : null;
}
const uprawnieni = (w: Swiat, s: StanGry, id: string): number => s.ludnosc.uprawnieni[w.nrJednostki.get(id)!]!;
export const kosztPodpisow = (w: Swiat, s: StanGry, id: string): number => Math.round((uprawnieni(w, s, id) * (ordynacjaRef(w, s).podpisyProcent?.['miasto'] ?? 10)) / 100 / 1000) * 1000 * PODPIS_ZL;
export function odwolajSzefa(w: Swiat, s: StanGry, id: string, kto: string, sposob: 'rada' | 'podpisy'): Odpowiedz {
  const p = przeszkodaOdwolania(w, s, id, kto, sposob);
  if (p) return { ok: false, powod: p };
  const j = s.samorzad.jednostki[id]!;
  s.ostatnieWydarzenia[`odwolanie/${id}`] = s.tydzien;
  const szef = partia(s, j.szef!.partia);
  if (szef.id !== w.t.kraj.zbiorcza) szef.relacje[kto] = ogranicz((szef.relacje[kto] ?? 0) - (kto === s.gracz ? 4 : 1), -100, 100);
  const miasto = opisJednostki(w, id).rodzaj === 'miasto';
  if (sposob === 'rada' && miasto) {
    // Uchwała rady o referendum: 3/5 ustawowego składu
    const g = zaOdwolaniem(w, s, id, kto);
    if (g.glosy < g.potrzeba) { odnotuj(w, s, id, `rada odrzuca wniosek o referendum: ${g.glosy} za, potrzeba ${g.potrzeba}.`, [kto]); return { ok: true, opis: `Rada odrzuca wniosek: ${g.glosy} głosów za, a potrzeba ${g.potrzeba}.` }; }
  }
  if (sposob === 'podpisy') partia(s, kto).kasa -= kosztPodpisow(w, s, id);
  const t: TerminSamorzadu = miasto ? { typ: 'referendum', id, data: niedzielaPo(s.data, sposob === 'podpisy' ? 98 : 50), kto, sposob } : { typ: 'odwolanie', id, data: dodajDni(s.data, 31), kto };
  s.samorzad.terminy.push(t);
  odnotuj(w, s, id, miasto ? `referendum w sprawie odwołania odbędzie się ${t.data}.` : `wpłynął wniosek o odwołanie zarządu. Głosowanie najwcześniej za miesiąc.`, [kto, szef.id], true);
  return { ok: true, opis: miasto ? `Referendum odbędzie się ${t.data}. Wynik wiąże tylko wtedy, gdy przyjdzie dość ludzi.` : 'Wniosek złożony. Rada zagłosuje za miesiąc, tajnie.' };
}
const niedzielaPo = (data: string, dni: number): string => { let d = dodajDni(data, dni); while (!niedziela(d)) d = dodajDni(d, 1); return d; };

function dojrzaleTerminy(w: Swiat, s: StanGry): void {
  const x = s.samorzad;
  for (const t of x.terminy.filter((y) => y.data <= s.data)) {
    x.terminy = x.terminy.filter((y) => y !== t);
    const j = x.jednostki[t.id]!;
    const los = strumien(s.ziarno, `termin/${t.typ}/${t.id}/${t.data}`);
    if (t.typ === 'odwolanie') {
      const g = zaOdwolaniem(w, s, t.id, t.kto!);
      // Głosowanie jest tajne, więc kilka głosów może uciec w obie strony
      const glosy = Math.round(ogranicz(g.glosy + normalna(los) * Math.sqrt(g.razem) * 0.25, 0, g.razem));
      if (glosy < g.potrzeba) { odnotuj(w, s, t.id, `zarząd przetrwał. Za odwołaniem ${glosy}, potrzeba ${g.potrzeba}.`, [t.kto!, j.szef?.partia ?? ''], true); continue; }
      const nowy = ukladyRady(w, s, j.sklad, t.kto!)[0]!;
      const dawna = j.szef?.partia ?? '';
      zlozZarzad(w, s, t.id, { ...nowy, zarzad: [...nowy.zarzad].sort((a, b) => j.sklad[b]! - j.sklad[a]!) });
      odnotuj(w, s, t.id, `rada odwołała zarząd (${glosy} głosów). Rządzą teraz: ${skroty(s, j.zarzad)}. Na czele: ${nazwaOsoby(j.szef!)}.`, [t.kto!, dawna], true);
    } else if (t.typ === 'referendum') referendum(w, s, t);
    else if (t.typ === 'szef') pierwszaTuraSzefa(w, s, t.id, poparcieLokalne(w, s, t.data), false);
    else if (t.typ === 'druga-tura') drugaTuraSzefa(w, s, t);
    else { wyborRady(w, s, t.id, poparcieLokalne(w, s, t.data)); zlozZarzad(w, s, t.id); odnotuj(w, s, t.id, `mieszkańcy wybrali nową radę. Zaplecze rządzących: ${skroty(s, j.zarzad)}.`, j.zarzad, true); }
  }
}
function referendum(w: Swiat, s: StanGry, t: TerminSamorzadu): void {
  const j = s.samorzad.jednostki[t.id]!;
  const los = strumien(s.ziarno, `referendum/${t.id}/${t.data}`);
  const upr = uprawnieni(w, s, t.id);
  // Zwolennicy szefa zostają w domu, bo niska frekwencja go ratuje
  const frekwencja = ogranicz(0.2 + (46 - j.ocena) * 0.009 + 0.045 * normalna(los), 0.05, 0.6);
  const glosujacy = Math.round(upr * frekwencja);
  const nie = Math.round(glosujacy * ogranicz(0.08 + (j.ocena - 40) * 0.004, 0.03, 0.4));
  const o = ordynacjaRef(w, s);
  const r = rozstrzygnijReferendum(o, { uprawnieni: upr, glosujacy, tak: glosujacy - nie, nie, glosujacyWWyborach: j.glosowalo });
  const liczby = `Głosowało ${glosujacy.toLocaleString('pl-PL')} osób, potrzeba ${r.wymaganyUdzial.toLocaleString('pl-PL')}`;
  const kto = [t.kto!, j.szef?.partia ?? ''];
  if (r.odpowiedz === 'tak') {
    const p = j.szef!;
    pozegnaj(w, s, t.id);
    odnotuj(w, s, t.id, `mieszkańcy odwołali w referendum: ${nazwaOsoby(p)}. ${liczby}. Do wyborów miastem kieruje komisarz wyznaczony przez rząd.`, kto, true);
    j.szef = null; j.zarzad = [];
    s.samorzad.terminy.push({ typ: 'szef', id: t.id, data: niedzielaPo(t.data, 80) });
  } else {
    odnotuj(w, s, t.id, `referendum ${r.wazne ? 'obroniło urzędującą osobę' : 'nieważne'}. ${liczby}.`, kto, true);
    j.ocena = ogranicz(j.ocena + 3, 5, 95);
    // Rada, która przegrała ważne referendum z własnej inicjatywy, kończy działalność
    if (r.wazne && t.sposob === 'rada' && o.wniosekRady?.radaUpadaPrzyObronie) { s.samorzad.terminy.push({ typ: 'rada', id: t.id, data: niedzielaPo(t.data, 80) }); odnotuj(w, s, t.id, 'rada, która chciała odwołania, zostaje rozwiązana. Będą nowe wybory do rady.', kto, true); }
  }
}
/** Partie komputera też próbują przejmować władzę: rzadko i tam, gdzie mają szanse. */
function inicjatywyKomputera(w: Swiat, s: StanGry): void {
  const los = strumien(s.ziarno, `odwolania/${s.tydzien}`);
  if (los.ulamek() > 0.2) return;
  // Opozycja próbuje tam, gdzie mieszkańcy są niezadowoleni, czyli w najgorzej ocenianych miejscach
  const slabe = Object.keys(s.samorzad.jednostki).filter((x) => s.samorzad.jednostki[x]!.ocena < 45 && s.samorzad.jednostki[x]!.szef);
  const id = slabe[los.calkowita(Math.max(1, slabe.length))];
  if (!id) return;
  const j = s.samorzad.jednostki[id]!;
  const chetni = Object.keys(j.sklad).filter((p) => p !== s.gracz && p !== w.t.kraj.zbiorcza && j.sklad[p]! > 0 && !j.zarzad.includes(p) && partia(s, p).wycofana === undefined).sort((a, b) => j.sklad[b]! - j.sklad[a]! || (a < b ? -1 : 1));
  const kto = chetni[0];
  if (!kto) return;
  const g = zaOdwolaniem(w, s, id, kto);
  if (g.glosy >= g.potrzeba && !przeszkodaOdwolania(w, s, id, kto, 'rada')) odwolajSzefa(w, s, id, kto, 'rada');
  else if (j.ocena < 42 && partia(s, kto).kasa > 3_000_000 && !przeszkodaOdwolania(w, s, id, kto, 'podpisy')) odwolajSzefa(w, s, id, kto, 'podpisy');
}

// ---------- Dylematy ----------

const pasuje = (w: Swiat, s: StanGry, d: Dylemat, id: string): boolean => {
  const [o, j] = [opisJednostki(w, id), s.samorzad.jednostki[id]!];
  if (!d.rodzaje.includes(o.rodzaj)) return false;
  if (d.warunek === 'obcyNadzor') return s.samorzad.namiestnicy[o.woj]!.partia !== j.szef?.partia;
  if (d.warunek === 'koalicja') return j.zarzad.length > 1;
  return true;
};
function dylematy(w: Swiat, s: StanGry, dodaj: Dodaj): void {
  const x = s.samorzad;
  // Reszta kraju radzi sobie bez gracza; jej losy mieszczą się w miesięcznych zmianach ocen
  x.opieka = x.opieka.filter((id) => maWplyw(s, id));
  // Bez opieki sprawy też trafiają do gracza, tylko rzadziej: z miast, w których rządzi albo współrządzi jego partia
  const skad = x.opieka.length ? x.opieka : Object.keys(x.jednostki).filter((id) => maWplyw(s, id) && opisJednostki(w, id).rodzaj !== 'powiat');
  if (!skad.length || s.sprawy.length >= 4 || s.sprawy.some((y) => y.typ === 'lokalna') || s.tydzien - (s.ostatnieWydarzenia['samorzad/dylemat'] ?? -9) < (x.opieka.length ? 9 - 2 * x.opieka.length : 14)) return;
  const los = strumien(s.ziarno, `dylemat/${s.tydzien}`);
  if (los.ulamek() > 0.6) return;
  const id = skad[los.calkowita(skad.length)]!;
  const lista = w.t.samorzad.dylematy.filter((d) => pasuje(w, s, d, id) && s.tydzien - (s.ostatnieWydarzenia[`dylemat/${d.id}`] ?? -999) > 70);
  const d = lista[los.calkowita(Math.max(1, lista.length))];
  if (!d) return;
  s.ostatnieWydarzenia['samorzad/dylemat'] = s.tydzien;
  s.ostatnieWydarzenia[`dylemat/${d.id}`] = s.tydzien;
  const j = x.jednostki[id]!;
  dodaj({
    klucz: `lokalna/${id}/${s.tydzien}`, typ: 'lokalna', tytul: `${nazwaJednostki(w, id)}: ${d.tytul.toLowerCase()}`, tekst: d.tekst.replaceAll('{szef}', j.szef ? nazwaOsoby(j.szef) : 'Urząd'), termin: s.tydzien + 3, domyslna: String(d.opcje.length - 1), dane: { dylemat: d.id, jednostka: id },
    opcje: d.opcje.map((o, i) => ({ id: String(i), tekst: o.tekst, opis: o.opis })),
  });
}
export function rozstrzygnijLokalna(w: Swiat, s: StanGry, x: Sprawa, opcja: string): Odpowiedz {
  const d = znajdz(w.t.samorzad.dylematy, String(x.dane['dylemat']), 'dylemat');
  const id = String(x.dane['jednostka']);
  const o = d.opcje[Number(opcja)];
  const j = s.samorzad.jednostki[id]!;
  if (!o) return { ok: false, powod: 'Nie ma takiego wyboru.' };
  j.ocena = ogranicz(j.ocena + o.ocena, 5, 95);
  j.dlug = ogranicz(j.dlug + o.koszt, 0, 120);
  for (const p of j.zarzad) if (p !== s.gracz && p !== w.t.kraj.zbiorcza && o.relacja) { const q = partia(s, p); q.relacje[s.gracz] = ogranicz((q.relacje[s.gracz] ?? 0) + o.relacja / 2, -100, 100); }
  // Lokalna sprawa ma w kraju tylko słabe echo
  zastosuj(w, s, o.skutki, s.gracz, `${nazwaJednostki(w, id)}: ${d.tytul}`, 1, opisJednostki(w, id).rodzaj === 'region' ? 0.3 : 0.15);
  notuj(s, id, `${d.tytul.toLowerCase()}. ${o.tekst}.`);
  zapisz(s, 'decyzja', `${nazwaJednostki(w, id)}, ${d.tytul.toLowerCase()}: ${o.tekst.toLowerCase()}.`, s.gracz);
  return { ok: true, opis: `${o.wynik}${o.ocena >= 3 ? ' Mieszkańcy są zadowoleni.' : o.ocena <= -3 ? ' Mieszkańcy są źli.' : ''}` };
}

// ---------- Wybory ----------

function kalendarz(w: Swiat, s: StanGry): void {
  const x = s.samorzad;
  if (x.data) return;
  const o = ordynacjaTypu(w.reguly(s).wybory, w.t.samorzad.rodzaje.region.ordynacja, s.data, 'listy-w-okregach');
  const okno = oknoZwykle(o, x.koniec);
  const los = strumien(s.ziarno, `kalendarz/samorzad/${x.koniec}`);
  if (s.data < dodajDni(okno.zarzadzenieDo!, -14 + los.calkowita(10))) return;
  const dni = dniWolneWOknie(okno, w.t.dniWolne).filter(niedziela);
  x.data = dni[los.calkowita(dni.length)]!;
  x.terminy = [];
  const ja = partia(s, s.gracz);
  const chce = x.kampania;
  while (x.kampania > 0 && KAMPANIE[x.kampania]!.zl > ja.kasa) x.kampania -= 1;
  ja.kasa -= KAMPANIE[x.kampania]!.zl;
  for (const p of grajace(w, s)) if (p.id !== s.gracz) p.kasa -= KAMPANIE[kampaniaKomputera(p)]!.zl;
  zapisz(s, 'samorzad', `Zarządzono wybory samorządowe na ${x.data}. Wybierzemy radnych i prezydentów miast.${chce > x.kampania ? ' W kasie zabrakło na zaplanowaną kampanię, więc będzie skromniejsza.' : ''}`, undefined, true);
}
const kampaniaKomputera = (p: Partia): number => (p.kasa > 18_000_000 ? 3 : p.kasa > 8_000_000 ? 2 : p.kasa > 3_000_000 ? 1 : 0);

interface Poparcie { P: number; partie: readonly string[]; glosy: number[] }
/** Głosy, jakie dziś dostałyby partie w wyborach samorządowych, w każdej jednostce modelu. */
function poparcieLokalne(w: Swiat, s: StanGry, klucz: string): Poparcie {
  const m = w.model(s);
  return { P: m.P, partie: m.partie, glosy: oddajGlosy(m, policzPoparcie(m, skutkiLacznie(m, nastrojeZeStanu(w, s)), w.t.samorzad.poparcie), w.pole, s.ziarno, `samorzad/${klucz}`) };
}
const grupaPartii = (w: Swiat, p: string): string | undefined => w.t.samorzad.pochodzenie[p];
/** Partia wystawia listy tam, gdzie ma ludzi. W regionach startuje każda zarejestrowana. */
function startuje(w: Swiat, s: StanGry, id: string, p: string): boolean {
  if (p === w.t.kraj.zbiorcza) return true;
  const q = partia(s, p);
  if (q.wycofana !== undefined || !q.zarejestrowana) return false;
  const d = opisJednostki(w, id);
  if (d.rodzaj === 'region' || (s.samorzad.jednostki[id]!.sklad[p] ?? 0) > 0) return true;
  return strumien(s.ziarno, `lokalna-lista/${id}/${p}/${s.samorzad.koniec}`).ulamek() < (q.struktury[d.woj]! - 12) / 38;
}
/** Głosy partii w jednostce: poparcie z modelu, lokalna tradycja, oceny rządzących i kampania. */
function glosyWJednostce(w: Swiat, s: StanGry, id: string, pop: Poparcie): Map<string, number> {
  const d = opisJednostki(w, id);
  const j = s.samorzad.jednostki[id]!;
  const gdzie = d.rodzaj === 'region' ? w.jednostkiWoj.get(d.woj)! : [w.nrJednostki.get(id)!];
  const z = w.t.kraj.zbiorcza;
  const wynik = new Map<string, number>();
  const model = new Map(pop.partie.map((p, i) => [p, gdzie.reduce((a, x) => a + pop.glosy[x * pop.P + i]!, 0)]));
  const suma = [...model.values()].reduce((a, b) => a + b, 0);
  const tradycja = w.t.samorzad.tradycja[d.rodzaj];
  let bezdomne = 0;
  for (const [p, v] of model) {
    // Na wspólnej liście wystarczy, że ludzi w terenie ma jeden z partnerów
    if (!startuje(w, s, id, p) && !porozumienie(s, 'samorzad', p)?.czlonkowie.some((q) => startuje(w, s, id, q))) { bezdomne += v / suma; continue; }
    const los = strumien(s.ziarno, `lokalne-glosy/${id}/${p}/${s.data}`);
    const rzadzi = j.szef?.partia === p ? 1 : j.zarzad.includes(p) ? 0.5 : 0;
    const kampania = p === z ? 0 : KAMPANIE[p === s.gracz ? s.samorzad.kampania : kampaniaKomputera(partia(s, p))]!.sila + (s.kampanie.samorzad ? silaKampanii(w, s, 'samorzad', p, d.woj) : 0) - karaListy(w, s, 'samorzad', p);
    // Lokalni kandydaci trzymają się swoich miejsc; komitety lokalne nie mają odpowiednika w kraju, więc liczy się tylko ich dawny wynik
    const dawniej = tradycja ? Math.max(j.udzialy[p] ?? 0, 0.4 * (v / suma), 0.004) : 1;
    const teraz = p === z && tradycja ? dawniej : v / suma;
    wynik.set(p, teraz ** (1 - tradycja) * dawniej ** tradycja * Math.exp(0.012 * (j.ocena - 50) * rzadzi + kampania + (tradycja ? 0.2 * normalna(los) : 0)));
  }
  wynik.set(z, (wynik.get(z) ?? 0) + 0.5 * bezdomne);
  const po = [...wynik.values()].reduce((a, b) => a + b, 0);
  for (const [p, v] of wynik) wynik.set(p, (v / po) * suma);
  return wynik;
}
/** Wynik z ostatnich wyborów rozłożony na dzisiejsze partie: dawna wspólna lista dzieli się według poparcia jej następców. */
function dawneUdzialy(w: Swiat, d: JednostkaStartowa, pop: Poparcie): Record<string, number> {
  const nr = w.nrJednostki.get(d.id);
  if (nr === undefined) return {};
  const v = (p: string): number => pop.glosy[nr * pop.P + pop.partie.indexOf(p)] ?? 0;
  const wynik: Record<string, number> = {};
  for (const [g, u] of Object.entries(d.udzialy)) {
    const kto = pop.partie.filter((p) => grupaPartii(w, p) === g);
    const razemG = kto.reduce((a, p) => a + v(p), 0);
    for (const p of kto) wynik[p] = Math.round(1e4 * (razemG ? (u * v(p)) / razemG : u / kto.length)) / 1e4;
  }
  return wynik;
}
function wyborRady(w: Swiat, s: StanGry, id: string, pop: Poparcie): Map<string, number> {
  const d = opisJednostki(w, id);
  const j = s.samorzad.jednostki[id]!;
  const z = w.t.kraj.zbiorcza;
  const o = ordynacjaTypu(w.reguly(s).wybory, w.t.samorzad.rodzaje[d.rodzaj].ordynacja, s.data, 'listy-w-okregach');
  const glosy = glosyWJednostce(w, s, id, pop);
  const suma = [...glosy.values()].reduce((a, b) => a + b, 0) || 1;
  const komitety = [...glosy.keys()];
  const listy = listyAreny(s, 'samorzad', komitety);
  const okregi = d.okregi.map((okr, n) => {
    // W regionie okręg składa się z powiatów, w powiecie i mieście jest częścią jednostki
    const czesc = (p: string): number => {
      if (!okr.d) return glosy.get(p)! * okr.u!;
      const i = pop.partie.indexOf(p);
      const calosc = w.jednostkiWoj.get(d.woj)!.reduce((a, x) => a + pop.glosy[x * pop.P + i]!, 0);
      return calosc ? (glosy.get(p)! * okr.d.reduce((a, [x, u]) => a + pop.glosy[x * pop.P + i]! * u, 0)) / calosc : 0;
    };
    return { id: String(n + 1), mandaty: okr.m, listy: listy.map((l) => ({ id: l.id, glosy: l.czlonkowie.map((p) => {
      const g = grupaPartii(w, p);
      const szum = 0.1 * normalna(strumien(s.ziarno, `okreg/${id}/${n}/${p}/${s.data}`));
      return Math.round(czesc(p) * Math.exp(((g && okr.odch?.[g]) || 0) + szum) * (p === z ? w.t.samorzad.rozdrobnienie[d.rodzaj] : 1));
    }).reduce((a, b) => a + b, 0) })) };
  });
  const wynik = podzielWOkregach(o, listy.map((l) => ({ id: l.id, rodzaj: l.forma === 'koalicja' ? 'koalicja' as const : 'komitet' as const })), okregi, strumien(s.ziarno, `rada/${id}/${s.data}`));
  j.sklad = {};
  for (const k of wynik.komitety) {
    if (!k.mandaty) continue;
    const l = listy.find((x) => x.id === k.id)!;
    if (l.czlonkowie.length === 1) { j.sklad[l.czlonkowie[0]!] = k.mandaty; continue; }
    for (const [p, n] of mandatyWLiscie(w, l.umowa, l.czlonkowie, (q) => glosy.get(q)!, k.mandaty, s.ziarno, `rada/umowa/${id}/${s.data}/${k.id}`)) if (n) j.sklad[p] = n;
  }
  j.glosowalo = Math.round(suma);
  if (d.rodzaj !== 'region') j.udzialy = Object.fromEntries([...glosy].map(([p, v]) => [p, Math.round((1e4 * v) / suma) / 1e4]));
  j.izba = false;
  return glosy;
}

const ordynacjaSzefa = (w: Swiat, s: StanGry): OrdynacjaTypu<'dwie-tury'> => ordynacjaTypu(w.reguly(s).wybory, w.t.samorzad.ordynacjaSzefa, s.data, 'dwie-tury');
const rozstrzyganie = (s: StanGry, k: string): Rozstrzyganie => ({ los: strumien(s.ziarno, k), protokol: [] });
export function mozeStartowac(w: Swiat, s: StanGry, x: Pick<SzefJednostki, 'kadencje'>): boolean { const m = ordynacjaSzefa(w, s).maksKadencji; return m === null || x.kadencje < m; }
/** Partie ze wspólnej listy wystawiają jedną osobę: urzędującą albo z najsilniejszej u siebie partii. Część wyborców partnera nie idzie za nią. */
function wspolniKandydaci(s: StanGry, glosy: Map<string, number>, obecna: string | undefined, id: string): Map<string, number> {
  const wynik = new Map(glosy);
  for (const k of s.porozumienia.samorzad) {
    const kto = k.czlonkowie.filter((p) => glosy.has(p));
    if (kto.length < 2) continue;
    const naj = kto.map((p) => [glosy.get(p)! * (p === obecna ? 2 : 1) * (p === s.gracz && s.samorzad.kandydaci[id] ? 1.5 : 1), p] as const).sort((a, b) => b[0] - a[0])[0]![1];
    for (const p of kto) if (p !== naj) { wynik.set(naj, wynik.get(naj)! + 0.8 * glosy.get(p)!); wynik.delete(p); }
  }
  return wynik;
}
function pierwszaTuraSzefa(w: Swiat, s: StanGry, id: string, pop: Poparcie, powszechne: boolean, znane?: Map<string, number>): void {
  const j = s.samorzad.jednostki[id]!;
  const glosy = wspolniKandydaci(s, znane ?? glosyWJednostce(w, s, id, pop), j.szef?.partia, id);
  const suma = [...glosy.values()].reduce((a, b) => a + b, 0);
  const obecny = j.szef && mozeStartowac(w, s, j.szef) ? j.szef : null;
  const kandydaci = [...glosy].filter(([p, g]) => g / suma > 0.03 || obecny?.partia === p || (p === s.gracz && s.samorzad.kandydaci[id])).map(([p, g]) => {
    const los = strumien(s.ziarno, `kandydat/${id}/${p}/${s.data}`);
    const wskazany = p === s.gracz ? osoba(s, s.samorzad.kandydaci[id] ?? null) : undefined;
    const swoj = wskazany && wskazany.partia === p && !wskazany.lider && !urzadKrajowy(s, wskazany.o.id) ? wskazany : undefined;
    // Własny wskazany kandydat ma pierwszeństwo przed urzędującą osobą z tej samej partii
    const broni = obecny?.partia === p && !(swoj && swoj.o.id !== obecny.osoba);
    const szef: SzefJednostki = broni ? { ...obecny!, kadencje: obecny!.kadencje + (powszechne ? 1 : 0) }
      : swoj ? { imie: swoj.o.imie, nazwisko: swoj.o.nazwisko, plec: swoj.o.plec, wiek: swoj.o.wiek, partia: p, kadencje: 1, kompetencje: swoj.o.cechy.kompetencje, osoba: swoj.o.id } : nowySzef(w, s, `${id}/${p}/${s.data}`, p);
    const jakosc = swoj && !broni ? ((swoj.o.cechy.medialnosc + swoj.o.cechy.kompetencje) / 2 - 52) * 0.014 + 0.1 : 0.4 * normalna(los);
    return { partia: p, szef, glosy: Math.round(suma * (g / suma) ** 0.92 * Math.exp((broni ? 0.45 + 0.018 * (j.ocena - 50) : 0) + jakosc)) };
  }).filter((k) => k.glosy > 0);
  const t = pierwszaTura(ordynacjaSzefa(w, s), kandydaci.map((k) => ({ id: k.partia, glosy: k.glosy })), rozstrzyganie(s, `tura1/${id}/${s.data}`), 0);
  if (t.typ === 'druga-tura') {
    s.samorzad.terminy.push({ typ: 'druga-tura', id, data: dodajDni(s.samorzad.data && powszechne ? s.samorzad.data : s.data, t.zaDni), kandydaci, ...(powszechne ? { powszechne: true } : {}) });
    notuj(s, id, `będzie druga tura: ${t.finalisci.map((p) => { const k = kandydaci.find((y) => y.partia === p)!; return `${nazwaOsoby(k.szef)} (${partia(s, p).skrot})`; }).join(' i ')}.`);
  } else obejmij(w, s, id, kandydaci.find((k) => t.typ === 'wybrany' && k.partia === t.kto) ?? kandydaci[0]!);
}
function drugaTuraSzefa(w: Swiat, s: StanGry, t: TerminSamorzadu): void {
  const [a, b, ...reszta] = [...t.kandydaci!].sort((x, y) => y.glosy - x.glosy);
  const los = strumien(s.ziarno, `tura2/${t.id}/${t.data}`);
  const glosy = new Map([[a!.partia, a!.glosy], [b!.partia, b!.glosy]]);
  for (const k of reszta) {
    const [x, y] = [dystans(w, s, k.partia, a!.partia), dystans(w, s, k.partia, b!.partia)];
    const doA = ogranicz(1 / (1 + Math.exp(1.6 * (x - y) + 0.3 * normalna(los))), 0.05, 0.95);
    // Partia gracza może wskazać swoim wyborcom, kogo poprzeć; posłucha tylko część
    const wskazany = k.partia === s.gracz && t.powszechne ? s.samorzad.wskazanie : undefined;
    const slucha = wskazany === `za/${a!.partia}` || wskazany === `przeciw/${b!.partia}` ? 0.18 : wskazany === `za/${b!.partia}` || wskazany === `przeciw/${a!.partia}` ? -0.18 : 0;
    const udzial = ogranicz(doA + slucha, 0.03, 0.97);
    glosy.set(a!.partia, glosy.get(a!.partia)! + 0.7 * k.glosy * udzial);
    glosy.set(b!.partia, glosy.get(b!.partia)! + 0.7 * k.glosy * (1 - udzial));
  }
  const oddane = [a!, b!].map((k) => ({ id: k.partia, glosy: Math.round(glosy.get(k.partia)! * Math.exp(0.05 * normalna(los) + (t.powszechne ? planKampanii(s, 'samorzad', k.partia).impet : 0))) }));
  const w2 = drugaTura(oddane, rozstrzyganie(s, `tura2/${t.id}`));
  if (t.powszechne) s.samorzad.dogrywki.push({ id: t.id, glosy: Object.fromEntries(oddane.map((x) => [x.id, x.glosy])), kto: w2.typ === 'wybrany' && w2.kto === b!.partia ? b!.partia : a!.partia });
  obejmij(w, s, t.id, w2.typ === 'wybrany' && w2.kto === b!.partia ? b! : a!);
  if (s.samorzad.wyniki && !s.samorzad.terminy.some((y) => y.typ === 'druga-tura')) {
    policzSzefow(w, s);
    if (t.powszechne) wieczorDrugiejTury(w, s, t.data);
    zapisz(s, 'wybory', `Druga tura wyborów prezydentów miast. ${Object.entries(s.samorzad.wyniki.partie).filter(([, x]) => x.szefowie).sort((x, y) => y[1].szefowie - x[1].szefowie).slice(0, 4).map(([p, x]) => `${partia(s, p).skrot}: ${x.szefowie}`).join(', ')}.`, undefined, true);
  }
}
function obejmij(w: Swiat, s: StanGry, id: string, k: { partia: string; szef: SzefJednostki }): void {
  const j = s.samorzad.jednostki[id]!;
  const nowa = !j.szef || nazwaOsoby(j.szef) !== nazwaOsoby(k.szef);
  if (nowa) pozegnaj(w, s, id);
  const o = k.szef.osoba && nowa ? osoba(s, k.szef.osoba)?.o : undefined;
  j.szef = k.szef;
  if (nowa) j.odTygodnia = s.tydzien;
  if (nowa) j.ocena = 50 + 0.3 * (j.ocena - 50);
  if (o) { zlozMandat(w, s, osoba(s, o.id)!); zacznij(o, funkcjaWZyciorysie(w, id, o), s.data); }
  delete s.samorzad.kandydaci[id];
  zlozZarzad(w, s, id);
  odnotuj(w, s, id, `${nowa ? 'nowa osoba na czele miasta' : 'kolejna kadencja'}: ${nazwaOsoby(k.szef)} (${partia(s, k.partia).skrot}).`, [k.partia]);
}
const stanPartii = (w: Swiat, s: StanGry): WynikiPrzed => {
  const x: WynikiPrzed = {};
  for (const d of w.t.samorzad.jednostki) {
    const j = s.samorzad.jednostki[d.id]!;
    for (const [p, n] of Object.entries(j.sklad)) (x[p] ??= { region: 0, powiat: 0, miasto: 0, szefowie: 0 })[d.rodzaj] += n;
    if (d.rodzaj === 'miasto' && j.szef) (x[j.szef.partia] ??= { region: 0, powiat: 0, miasto: 0, szefowie: 0 }).szefowie += 1;
  }
  return x;
};
type WynikiPrzed = Record<string, { region: number; powiat: number; miasto: number; szefowie: number }>;
export const stanSamorzadow = stanPartii;
function policzSzefow(w: Swiat, s: StanGry): void {
  const teraz = stanPartii(w, s);
  const r = s.samorzad.wyniki!;
  for (const [p, x] of Object.entries(teraz)) (r.partie[p] ??= { procent: 0, region: 0, powiat: 0, miasto: 0, szefowie: 0 }).szefowie = x.szefowie;
  for (const [p, x] of Object.entries(r.partie)) if (!teraz[p]) x.szefowie = 0;
}

/** Wybory do wszystkich rad i na wszystkie urzędy pochodzące z wyborów. */
function wyboryPowszechne(w: Swiat, s: StanGry, dodaj: Dodaj): void {
  const x = s.samorzad;
  const przed = stanPartii(w, s);
  const pop = poparcieLokalne(w, s, x.data!);
  const krajowe = new Map<string, number>();
  const miasta: [string, Map<string, number>][] = [];
  const regiony = new Map<string, Map<string, number>>();
  let glosujacy = 0;
  for (const d of w.t.samorzad.jednostki) {
    const g = wyborRady(w, s, d.id, pop);
    if (d.rodzaj === 'region') { regiony.set(d.woj, g); for (const [p, v] of g) { krajowe.set(p, (krajowe.get(p) ?? 0) + v); glosujacy += v; } }
    if (d.rodzaj === 'miasto') miasta.push([d.id, g]);
  }
  for (const [id, g] of miasta) pierwszaTuraSzefa(w, s, id, pop, true, g);
  const po = stanPartii(w, s);
  const dzien = x.data!;
  x.wyniki = {
    data: dzien, frekwencja: (100 * glosujacy) / s.ludnosc.uprawnieni.reduce((a, b) => a + b, 0), przed,
    partie: Object.fromEntries([...new Set([...krajowe.keys(), ...Object.keys(po)])].map((p) => [p, { procent: (100 * (krajowe.get(p) ?? 0)) / glosujacy, ...(po[p] ?? { region: 0, powiat: 0, miasto: 0, szefowie: 0 }) }])),
  };
  const kolej = zapiszSamorzad(w, s, pop, regiony, x.wyniki).filter((l) => l.id !== w.t.kraj.zbiorcza);
  s.porozumienia.samorzad = [];
  zapisz(s, 'wybory', `Wybory samorządowe. ${kolej.slice(0, 4).map((y) => `${y.skrot} ${y.procent.toFixed(1).replace('.', ',')}%`).join(', ')}.${s.samorzad.terminy.length ? ` W ${s.samorzad.terminy.length} miastach będzie druga tura.` : ''}`, undefined, true);
  // Lepszy wynik niż pięć lat wcześniej podnosi nastroje w partii, gorszy je psuje
  const mandaty = (r: 'region' | 'powiat'): number => Object.values(po).reduce((a, y) => a + y[r], 0);
  const zmiany: Record<string, number> = {};
  for (const p of grajace(w, s)) {
    const [a, b] = [przed[p.id], po[p.id]];
    const zmiana = ((b?.region ?? 0) - (a?.region ?? 0)) / mandaty('region') + ((b?.powiat ?? 0) - (a?.powiat ?? 0)) / mandaty('powiat');
    zmiany[p.id] = 0.7 * zmiana;
  }
  poWyborachPosrednich(w, s, 'Wybory samorządowe', zmiany);
  const kadencja = ordynacjaTypu(w.reguly(s).wybory, w.t.samorzad.rodzaje.region.ordynacja, s.data, 'listy-w-okregach').kadencjaLat;
  x.koniec = dodajMiesiace(dzien, 12 * kadencja);
  x.data = null;
  // Rady wybierają zarządy. Tam, gdzie partia gracza ma wybór, pyta lidera; reszta układa się sama
  const mojeDecyzje: Sprawa[] = [];
  for (const d of w.t.samorzad.jednostki) {
    if (d.rodzaj === 'miasto') continue;
    zlozZarzad(w, s, d.id);
    x.jednostki[d.id]!.ocena = 50 + 0.4 * (x.jednostki[d.id]!.ocena - 50);
    if (d.rodzaj === 'region') { const q = sprawaKoalicji(w, s, d.id); if (q) mojeDecyzje.push(q); }
  }
  x.opieka = x.opieka.filter((id) => maWplyw(s, id));
  const [pierwszy, drugi] = ['', ''].map((_, i) => grajace(w, s).filter((p) => p.id !== s.gracz && x.terminy.some((t) => t.powszechne && t.kandydaci!.some((k) => k.partia === p.id))).sort((a, b) => (srednia(w, s)[b.id] ?? 0) - (srednia(w, s)[a.id] ?? 0))[i]);
  if (pierwszy && drugi) dodaj({
    klucz: `druga-miasta/${dzien}`, typ: 'druga-miasta', tytul: 'Druga tura w miastach: kogo wspieramy?', termin: s.tydzien + 2, domyslna: 'nikt', dane: {},
    tekst: `W ${x.terminy.filter((t) => t.powszechne).length} miastach będzie dogrywka. Tam, gdzie Wasza osoba odpadła, wyborcy patrzą na Was.`,
    opcje: [...[pierwszy, drugi].flatMap((p) => [{ id: `za/${p.id}`, tekst: `Wesprzeć ludzi ${p.skrot}`, opis: `Część Waszych wyborców pójdzie za tym wskazaniem.` }, { id: `przeciw/${p.id}`, tekst: `Każdy, byle nie ${p.skrot}`, opis: 'Głosy dostanie ich przeciwnik w dogrywce.' }]), { id: 'nikt', tekst: 'Bez wskazania', opis: 'W każdym mieście jest inaczej.' }],
  });
  mojeDecyzje.sort((a, b) => Number(b.dane['mandaty']) - Number(a.dane['mandaty'])).slice(0, 4).forEach(dodaj);
}
/** Wynik krajowy liczony, jak robi to komisja wyborcza, z głosów na listy do rad regionów. Mandaty niższych szczebli są obok. */
function zapiszSamorzad(w: Swiat, s: StanGry, pop: Poparcie, regiony: ReadonlyMap<string, Map<string, number>>, r: WynikiSamorzadu): ListaWyniku[] {
  const z = w.t.kraj.zbiorcza;
  const wszystkie = [...Object.keys(r.partie)].filter((p) => p !== z && (r.partie[p]!.procent > 0 || r.partie[p]!.region + r.partie[p]!.powiat + r.partie[p]!.miasto > 0)).sort();
  const bloki = [...listyAreny(s, 'samorzad', wszystkie), { ...listyAreny(s, 'samorzad', [z])[0]!, nazwa: 'Komitety lokalne', skrot: 'lokalne' }];
  const suma = (b: readonly string[], co: 'region' | 'powiat' | 'miasto' | 'szefowie'): number => b.reduce((a, p) => a + (r.partie[p]?.[co] ?? 0), 0);
  const listy = bloki.map((b): ListaWyniku => ({ id: b.id, nazwa: b.nazwa, skrot: b.skrot, czlonkowie: b.czlonkowie, forma: b.forma, kolor: b.kolor, procent: b.czlonkowie.reduce((a, p) => a + (r.partie[p]?.procent ?? 0), 0), mandaty: suma(b.czlonkowie, 'region'), podzial: Object.fromEntries(b.czlonkowie.map((p) => [p, r.partie[p]?.region ?? 0])) }));
  const calosc = new Map([...regiony.keys()].map((v) => [v, pop.partie.map((_, i) => w.jednostkiWoj.get(v)!.reduce((a, d) => a + pop.glosy[d * pop.P + i]!, 0))]));
  const ile = (co: 'powiat' | 'miasto' | 'szefowie'): Record<string, number> => Object.fromEntries(bloki.map((b) => [b.id, suma(b.czlonkowie, co)]));
  zapiszWynik(w, s, {
    rodzaj: 'samorzad', tura: 1, tytul: 'Wybory samorządowe', data: r.data, frekwencja: r.frekwencja, zwyciezca: null, listy,
    opis: s.samorzad.terminy.length ? `Druga tura wyborów prezydentów miast odbędzie się w ${s.samorzad.terminy.filter((t) => t.powszechne).length} miastach.` : 'Wszyscy prezydenci miast wybrani w pierwszej turze.',
    jednostki: w.t.model.jednostki.map((j, d) => bloki.map((b) => b.czlonkowie.reduce((a, p) => { const i = pop.partie.indexOf(p); const c = calosc.get(j.woj)?.[i]; return a + (c ? ((regiony.get(j.woj)!.get(p) ?? 0) * pop.glosy[d * pop.P + i]!) / c : 0); }, 0))),
    dodatkowe: [{ nazwa: 'Rady powiatów', ile: ile('powiat') }, { nazwa: 'Rady miast', ile: ile('miasto') }, { nazwa: 'Prezydenci miast', ile: ile('szefowie') }],
  });
  return [...listy].sort((a, b) => b.procent - a.procent);
}
/** Wieczór po drugiej turze: kto rządzi miastami, w których potrzebna była dogrywka. */
function wieczorDrugiejTury(w: Swiat, s: StanGry, data: string): void {
  const nr = new Map(w.t.model.jednostki.map((j, d) => [j.id, d]));
  const dogrywki = s.samorzad.dogrywki;
  if (!dogrywki.length) return;
  const partie = [...new Set(dogrywki.flatMap((x) => Object.keys(x.glosy)))].sort();
  const jednostki = w.t.model.jednostki.map(() => partie.map(() => 0));
  for (const x of dogrywki) partie.forEach((p, i) => { jednostki[nr.get(x.id)!]![i] = x.glosy[p] ?? 0; });
  const suma = partie.map((_, i) => jednostki.reduce((a, g) => a + g[i]!, 0));
  const razemG = suma.reduce((a, b) => a + b, 0) || 1;
  const wygrane = (p: string): number => dogrywki.filter((x) => x.kto === p).length;
  zapiszWynik(w, s, {
    rodzaj: 'samorzad', tura: 2, tytul: 'Druga tura w miastach', data, frekwencja: (100 * razemG) / dogrywki.reduce((a, x) => a + s.ludnosc.uprawnieni[nr.get(x.id)!]!, 0), zwyciezca: null,
    opis: dogrywki.filter((x) => x.kto === s.gracz).length ? `Wygrywacie w: ${dogrywki.filter((x) => x.kto === s.gracz).map((x) => nazwaJednostki(w, x.id)).join(', ')}.` : 'Nikt od Was nie wygrał dziś dogrywki.', jednostki,
    listy: partie.map((p, i) => ({ id: p, nazwa: p === w.t.kraj.zbiorcza ? 'Komitety lokalne' : partia(s, p).nazwa, skrot: p === w.t.kraj.zbiorcza ? 'lokalne' : partia(s, p).skrot, czlonkowie: [p], forma: 'komitet' as const, kolor: partia(s, p).kolor, procent: (100 * suma[i]!) / razemG, mandaty: wygrane(p), podzial: { [p]: wygrane(p) } })),
    dodatkowe: [{ nazwa: 'Wszyscy prezydenci miast', ile: Object.fromEntries(partie.map((p) => [p, s.samorzad.wyniki!.partie[p]?.szefowie ?? 0])) }],
  });
  s.samorzad.dogrywki = []; delete s.samorzad.wskazanie;
}
/** Prawdziwy wybór istnieje tylko wtedy, gdy gracz może wejść do co najmniej jednej większości i są inne możliwości. */
function sprawaKoalicji(w: Swiat, s: StanGry, id: string): Sprawa | null {
  const j = s.samorzad.jednostki[id]!;
  if (!j.sklad[s.gracz] || 2 * j.sklad[s.gracz]! > razem(j.sklad)) return null;
  const moje = ukladyRady(w, s, j.sklad, s.gracz, true).filter((u) => 2 * u.glosy > razem(j.sklad) && u.koszt < ZA_TRUDNE + 0.8).slice(0, 4);
  if (!moje.length) return null;
  const lepszy = moje.some((u) => u.zarzad.join() === j.zarzad.join());
  return {
    klucz: `koalicja-lokalna/${id}/${s.data}`, typ: 'koalicja-lokalna', tytul: `Kto będzie rządzić: ${nazwaJednostki(w, id)}`, termin: s.tydzien + 4, domyslna: 'sami', dane: { jednostka: id, mandaty: j.sklad[s.gracz]!, uklady: moje.map((u) => u.zarzad.join('+')) },
    tekst: `Macie ${j.sklad[s.gracz]} z ${razem(j.sklad)} mandatów. ${lepszy ? 'Lokalni negocjatorzy dogadali się wstępnie' : 'Bez Twojej decyzji dogadają się inni'}: ${skroty(s, j.zarzad)}. Rada ma na to trzy miesiące.`,
    opcje: [...moje.map((u, i) => ({ id: String(i), tekst: skroty(s, u.zarzad), opis: `Mandaty: ${u.glosy}. Na czele ${partia(s, u.zarzad[0]!).skrot}. ${u.koszt < 0.3 ? 'Łatwe rozmowy.' : u.koszt < 1.5 ? 'Partner będzie się targował.' : 'Trudny układ, może się szybko rozpaść.'}` })), { id: 'opozycja', tekst: 'Zostajemy w opozycji', opis: 'Bez stanowisk i bez odpowiedzialności.' }, { id: 'sami', tekst: 'Niech zdecydują na miejscu', opis: `Zostaje układ: ${skroty(s, j.zarzad)}.` }],
  };
}
export function rozstrzygnijKoalicjeLokalna(w: Swiat, s: StanGry, x: Sprawa, opcja: string): Odpowiedz {
  const id = String(x.dane['jednostka']);
  const j = s.samorzad.jednostki[id]!;
  if (opcja === 'sami') return { ok: true, opis: `Rządzą: ${skroty(s, j.zarzad)}.` };
  if (opcja === 'opozycja') {
    if (j.zarzad.includes(s.gracz)) { const bez = ukladyRady(w, s, j.sklad).find((u) => !u.zarzad.includes(s.gracz)); if (!bez) return { ok: true, opis: 'Bez Twojej partii nie da się złożyć większości. Lokalni ludzie wchodzą do zarządu mimo wszystko.' }; zlozZarzad(w, s, id, bez); }
    return { ok: true, opis: `Rządzić będą: ${skroty(s, j.zarzad)}.` };
  }
  const zarzad = (x.dane['uklady'] as string[])[Number(opcja)]?.split('+');
  if (!zarzad) return { ok: false, powod: 'Nie ma takiego układu.' };
  const koszt = Math.max(...zarzad.filter((p) => p !== s.gracz).map((p) => dystans(w, s, s.gracz, p)), 0);
  const los = strumien(s.ziarno, `rozmowy/${id}/${s.tydzien}`);
  if (los.ulamek() < ogranicz((koszt - 1.2) / 3, 0, 0.7)) return { ok: true, opis: `Rozmowy się rozbiły. Rządzą: ${skroty(s, j.zarzad)}.` };
  zlozZarzad(w, s, id, { zarzad, koszt, glosy: glosyPartii(j, zarzad) });
  odnotuj(w, s, id, `koalicja: ${skroty(s, zarzad)}. Na czele: ${nazwaOsoby(j.szef!)}.`, zarzad, true);
  return { ok: true, opis: `Umowa podpisana. Na czele: ${nazwaOsoby(j.szef!)} (${partia(s, j.szef!.partia).skrot}).` };
}
