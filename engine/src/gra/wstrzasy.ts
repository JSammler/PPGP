/**
 * Wstrząsy: nieprzewidziane zdarzenia w partiach, rządzie, izbie, samorządach, Unii i za granicą.
 * Trwają kilka tygodni i działają co tydzień, więc coś zawsze jest w toku. Dotyczą wszystkich partii: gracz dostaje kartę, partie komputera same wybierają odpowiedź, nie zawsze dobrą.
 */
import { strumien, type Los } from '../losowosc.ts';
import type { Odpowiedz } from './akcje.ts';
import { mandaty } from './osoby.ts';
import { pchnij } from './rozped.ts';
import { nazwaJednostki, opisJednostki } from './samorzad.ts';
import { faza, najblizszyRywal, spelniony, zastosuj } from './skutki.ts';
import { srednia } from './sondazeGry.ts';
import { grajace, nazwaOsoby, ogranicz, partia, zapisz, znajdz, type Partia, type RodzajWpisu, type Sprawa, type StanGry, type Swiat, type Wstrzas } from './stan.ts';
import type { Tresc } from './tresc.ts';
import { szefRzadu } from './ustawy.ts';
import { omylnosc } from './wydarzenia.ts';

type Dodaj = (x: Sprawa) => void;
type Wzor = Tresc['wstrzasy']['lista'][number];
/** To samo zdarzenie nie wraca przez dwa i pół roku. */
const ODSTEP = 150;
const NARAZ = 4;
/** Zdarzenie ma być odczuwalne, ale o losie partii decydują jej własne błędy, a nie pech. */
const SKALA = 0.65;
const RODZAJ: Record<Wzor['obszar'], RodzajWpisu> = { partia: 'partie', rzad: 'rzad', izba: 'parlament', zagranica: 'wydarzenie', samorzad: 'samorzad', unia: 'unia' };
export const wzorWstrzasu = (w: Swiat, id: string): Wzor => znajdz(w.t.wstrzasy.lista, id, 'wstrząs');
/** Czyje są skutki zdarzenia bez adresata: rządzący odpowiadają za wszystko, co spada na kraj. */
const adresat = (s: StanGry, a: Pick<Wstrzas, 'partia'>): string => a.partia ?? (szefRzadu(s) || s.gracz);
function opisz(w: Swiat, s: StanGry, tekst: string, a: Pick<Wstrzas, 'partia' | 'miejsce'>): string {
  const p = a.partia ? partia(s, a.partia) : null;
  const szef = a.miejsce ? s.samorzad.jednostki[a.miejsce]?.szef : null;
  return tekst.replaceAll('{partia}', p?.nazwa ?? '').replaceAll('{lider}', p ? nazwaOsoby(p.lider) : '').replaceAll('{miejsce}', a.miejsce ? nazwaJednostki(w, a.miejsce) : '').replaceAll('{szef}', szef ? nazwaOsoby(szef) : 'Urząd');
}
const losuj = <T>(los: Los, lista: readonly T[], waga: (x: T) => number): T | undefined => {
  let r = los.ulamek() * lista.reduce((a, x) => a + waga(x), 0);
  return lista.find((x) => (r -= waga(x)) < 0) ?? lista.at(-1);
};
/** Kogo to spotka. Partie w kłopotach i duże partie są pod większą presją, ale trafić może każdego. */
function wylosujCel(w: Swiat, s: StanGry, z: Wzor, los: Los): Pick<Wstrzas, 'partia' | 'miejsce'> | null {
  if (z.obszar === 'zagranica' || z.obszar === 'unia') return { partia: null };
  if (z.obszar === 'rzad') { const p = szefRzadu(s); return p && !s.rzad.ustepuje && partia(s, p).wycofana === undefined ? { partia: p } : null; }
  const zywe = new Set(grajace(w, s).map((p) => p.id));
  if (z.obszar === 'samorzad') {
    const l = Object.entries(s.samorzad.jednostki).filter(([id, j]) => j.szef && zywe.has(j.szef.partia) && opisJednostki(w, id).rodzaj !== 'powiat');
    // O sprawach miast, w których gracz coś znaczy, słyszy się częściej
    const x = losuj(los, l, ([, j]) => 1 + (j.szef!.partia === s.gracz ? 2.5 : j.sklad[s.gracz] ? 0.8 : 0));
    return x ? { partia: x[1].szef!.partia, miejsce: x[0] } : null;
  }
  const sr = srednia(w, s);
  const m = mandaty(s, 0);
  const x = losuj(los, grajace(w, s).filter((p) => z.obszar !== 'izba' || m[p.id]), (p) => 0.12 + 2.5 * (sr[p.id] ?? 0) + (s.przeplywy.zuzycie[p.id] ?? 0) / 250);
  return x ? { partia: x.id } : null;
}

export function tydzienWstrzasow(w: Swiat, s: StanGry, dodaj: Dodaj): void {
  const x = (s.wstrzasy ??= { aktywne: [], minione: [] });
  const trwa: Wstrzas[] = [];
  for (const a of x.aktywne) {
    const z = wzorWstrzasu(w, a.id);
    // Partia zniknęła albo rząd upadł: nie ma już o czym pisać
    if ((a.partia && partia(s, a.partia).wycofana !== undefined) || (z.obszar === 'rzad' && szefRzadu(s) !== a.partia)) continue;
    if (s.tydzien >= a.do) {
      zastosuj(w, s, z.koniec.skutki, adresat(s, a), z.nazwa);
      x.minione = [...x.minione, { ...a, koniec: opisz(w, s, z.koniec.opis, a) }].slice(-20);
      zapisz(s, RODZAJ[z.obszar], opisz(w, s, z.koniec.opis, a), a.partia ?? undefined);
      continue;
    }
    zastosuj(w, s, z.tydzien, adresat(s, a), z.nazwa, SKALA);
    trwa.push(a);
  }
  x.aktywne = trwa;
  const los = strumien(s.ziarno, `wstrzas/${s.tydzien}`);
  if (faza(s) === 'po' || trwa.length >= NARAZ || los.ulamek() > w.t.parametry.wstrzasyCzestosc) return;
  for (let proba = 0; proba < 5; proba++) {
    const wolne = w.t.wstrzasy.lista.filter((z) => s.tydzien - (s.ostatnieWydarzenia[`wstrzas/${z.id}`] ?? -999) > ODSTEP && !trwa.some((a) => wzorWstrzasu(w, a.id).obszar === z.obszar));
    const z = losuj(los, wolne, (q) => q.waga);
    if (!z) return;
    const cel = wylosujCel(w, s, z, los);
    if (!cel || !z.warunki.every((q) => spelniony(w, s, q, adresat(s, cel)))) continue;
    zacznijWstrzas(w, s, z.id, cel, dodaj);
    return;
  }
}
export function zacznijWstrzas(w: Swiat, s: StanGry, id: string, cel: Pick<Wstrzas, 'partia' | 'miejsce'>, dodaj: Dodaj): Wstrzas {
  const x = (s.wstrzasy ??= { aktywne: [], minione: [] });
  const z = wzorWstrzasu(w, id);
  const los = strumien(s.ziarno, `wstrzas/${id}/${s.tydzien}`);
  const a: Wstrzas = { klucz: `${id}/${s.tydzien}`, id, ...cel, od: s.tydzien, do: s.tydzien + z.tygodnie[0] + los.calkowita(z.tygodnie[1] - z.tygodnie[0] + 1), data: s.data };
  s.ostatnieWydarzenia[`wstrzas/${id}`] = s.tydzien;
  x.aktywne.push(a);
  if (a.miejsce) { const j = s.samorzad.jednostki[a.miejsce]!; j.ocena = ogranicz(j.ocena + (z.start.some((q) => 'delta' in q && q.co === 'rozped' && q.delta > 0) ? 4 : -4), 5, 95); }
  zastosuj(w, s, z.start, adresat(s, a), z.nazwa, SKALA);
  const duzy = a.partia === null || a.partia === s.gracz || (srednia(w, s)[a.partia] ?? 0) > 0.08;
  zapisz(s, RODZAJ[z.obszar], `${z.nazwa}. ${opisz(w, s, z.tekst, a)}`, a.partia ?? undefined, duzy && z.obszar !== 'samorzad');
  const moje = a.partia === s.gracz;
  if (a.partia && !moje) odpowiedzKomputera(w, s, a, z, los);
  if (a.partia) atakRywala(w, s, a, z, los);
  // Cudze kłopoty to karta tylko wtedy, gdy gracz ma w tej sprawie głos, i nie za każdym razem
  const wRadzie = a.miejsce ? !!s.samorzad.jednostki[a.miejsce]!.sklad[s.gracz] : true;
  if (moje || (s.sprawy.length < 4 && wRadzie && duzy && !(z.obszar === 'rzad' && s.rzad.udzial[s.gracz]) && los.ulamek() < 0.65)) dodaj(karta(w, s, a, z, moje));
  return a;
}
function karta(w: Swiat, s: StanGry, a: Wstrzas, z: Wzor, moje: boolean): Sprawa {
  const wlasne = moje || a.partia === null;
  const opcje = wlasne ? z.opcje : w.t.wstrzasy.postawy[z.obszar]!;
  return {
    klucz: `wstrzas/${a.klucz}`, typ: 'wstrzas', tytul: z.nazwa, tekst: `${opisz(w, s, z.tekst, a)}${wlasne ? '' : ' Jak się zachowamy?'}`, termin: s.tydzien + Math.max(2, Math.min(4, a.do - s.tydzien)), domyslna: opcje[2]!.id,
    dane: { klucz: a.klucz, wlasne: wlasne ? 1 : 0, obszar: z.obszar }, opcje: opcje.map((o) => ({ id: o.id, tekst: o.tekst, opis: o.opis })),
  };
}
function zareaguj(w: Swiat, s: StanGry, a: Wstrzas, z: Wzor, opcja: string, kto: string): string {
  const o = znajdz(z.opcje, opcja, 'odpowiedź');
  zastosuj(w, s, o.skutki, kto, z.nazwa);
  if (a.partia === kto) {
    a.do = Math.max(s.tydzien + 1, a.do - o.skraca); a.reakcja = o.tekst;
    if (a.miejsce) { const j = s.samorzad.jednostki[a.miejsce]!; j.ocena = ogranicz(j.ocena + 1.2 * o.skraca, 5, 95); if (o.skraca > 3) j.dlug = ogranicz(j.dlug + 1.5, 0, 120); }
  }
  return opisz(w, s, o.wynik, a);
}
/** Im bardziej kompetentny i mniej zadufany lider, tym częściej wybiera to, co naprawdę kończy kłopot. */
function odpowiedzKomputera(w: Swiat, s: StanGry, a: Wstrzas, z: Wzor, los: Los): void {
  const p = partia(s, a.partia!);
  const blad = 1.6 * omylnosc(w, s, p.id);
  const o = [...z.opcje].map((q) => [q.skraca * (p.lider.cechy.kompetencje / 60) + 4 * blad * los.ulamek(), q] as const).sort((x, y) => y[0] - x[0])[0]![1];
  zareaguj(w, s, a, z, o.id, p.id);
}
function postawa(w: Swiat, s: StanGry, a: Wstrzas, z: Wzor, opcja: string, kto: string, los: Los): string {
  const o = znajdz(w.t.wstrzasy.postawy[z.obszar]!, opcja, 'postawa');
  const p = partia(s, kto);
  const udane = los.ulamek() < o.szansa + (p.lider.cechy.charyzma - 55) / 250;
  zastosuj(w, s, udane ? o.skutki : o.porazka, kto, z.nazwa);
  const cel = a.partia ? partia(s, a.partia) : null;
  if (cel && cel.id !== kto) {
    if (udane && o.cel) pchnij(s, cel.id, o.cel, z.nazwa);
    cel.relacje[kto] = ogranicz((cel.relacje[kto] ?? 0) + o.relacja, -100, 100);
    p.relacje[cel.id] = ogranicz((p.relacje[cel.id] ?? 0) + o.relacja / 2, -100, 100);
  }
  return udane ? o.udany : o.nieudany;
}
/** Najbliższy rywal prowadzony przez komputer też korzysta z okazji. */
function atakRywala(w: Swiat, s: StanGry, a: Wstrzas, z: Wzor, los: Los): void {
  const r = najblizszyRywal(w, s, a.partia!);
  if (!r || r === s.gracz || (z.obszar === 'rzad' && s.rzad.udzial[r]) || los.ulamek() > 0.55) return;
  const lista = w.t.wstrzasy.postawy[z.obszar]!;
  const p: Partia = partia(s, r);
  const o = p.styl === 'ofensywny' || p.styl === 'radykalny' ? lista.find((q) => q.id === 'atak')! : lista[los.calkowita(3)]!;
  const opis = postawa(w, s, a, z, o.id, r, los);
  if (a.partia === s.gracz && o.id !== 'cisza') zapisz(s, 'partie', `${p.nazwa} reaguje na nasze kłopoty: ${o.tekst.toLowerCase()}. ${opis}`, r);
}
export function rozstrzygnijWstrzas(w: Swiat, s: StanGry, x: Sprawa, opcja: string): Odpowiedz {
  const a = s.wstrzasy?.aktywne.find((q) => q.klucz === x.dane['klucz']);
  if (!a) return { ok: true, opis: 'Sprawa skończyła się sama.' };
  const z = wzorWstrzasu(w, a.id);
  const opis = x.dane['wlasne'] ? zareaguj(w, s, a, z, opcja, s.gracz) : postawa(w, s, a, z, opcja, s.gracz, strumien(s.ziarno, `postawa/${x.klucz}/${opcja}`));
  zapisz(s, 'decyzja', `${z.nazwa}: ${opis}`, s.gracz);
  return { ok: true, opis };
}
export const widokWstrzasow = (w: Swiat, s: StanGry) => ({
  aktywne: (s.wstrzasy?.aktywne ?? []).map((a) => { const z = wzorWstrzasu(w, a.id); return { klucz: a.klucz, obszar: z.obszar, nazwa: z.nazwa, tekst: opisz(w, s, z.tekst, a), partia: a.partia, trwa: s.tydzien - a.od, reakcja: a.reakcja ?? null, /** Zostało mniej niż połowa. */ mija: s.tydzien - a.od > a.do - s.tydzien, dobry: z.start.some((q) => q.co === 'rozped' && q.delta > 0) }; }),
  minione: (s.wstrzasy?.minione ?? []).slice(-6).reverse().map((a) => ({ klucz: a.klucz, nazwa: wzorWstrzasu(w, a.id).nazwa, koniec: a.koniec, partia: a.partia, data: a.data })),
});
