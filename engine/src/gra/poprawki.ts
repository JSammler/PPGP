/** Poprawki klubów w komisji: kto je zgłasza, kto poprze i jak zmieniają ustawę. Te same reguły dla gracza i komputera. */
import { normalna, strumien } from '../losowosc.ts';
import type { Odpowiedz } from './akcje.ts';
import { glosuj, glosZWyniku, prognozaGlosowania, wynikTekst, type Stanowisko } from './glosowania.ts';
import { mandaty } from './osoby.ts';
import { partia, zapisz, znajdz, ogranicz, type Druk, type Izba, type PoprawkaDruku, type StanGry, type Swiat } from './stan.ts';
import { drukId, izbaPl, interesGrup, komisjaDruku, krokDruku, ocenaDruku, prognozaDruku, skladKomisji, zdanieRzadu } from './ustawy.ts';

export const MAKS_POPRAWEK = 6;
export const wzorPoprawki = (w: Swiat, x: Pick<PoprawkaDruku, 'wzor'>) => znajdz(w.t.poprawki, x.wzor, 'poprawka');
export const przyjetePoprawki = (d: { wnioski?: readonly PoprawkaDruku[] }): PoprawkaDruku[] => (d.wnioski ?? []).filter((x) => x.stan === 'przyjeta');
const kluby = (w: Swiat, s: StanGry): string[] => Object.keys(mandaty(s, 0)).filter((p) => p !== w.t.kraj.zbiorcza).sort();

/** Jak klub oceni poprawkę: przeciwnicy ustawy chcą ją osłabić, zwolennicy obronić, a autorzy ustępują, gdy brakuje im głosów. */
export function wobecPoprawki(w: Swiat, s: StanGry, d: Druk, x: PoprawkaDruku, p: string): Stanowisko {
  if (p === x.kto) return { glos: 'za', wynik: 2, powody: [{ tekst: 'Nasza poprawka', sila: 2 }] };
  if (x.zgody.includes(p)) return { glos: 'za', wynik: 1, powody: [{ tekst: 'Obietnica z rozmów', sila: 1 }] };
  const z = wzorPoprawki(w, x);
  const baza = ocenaDruku(w, s, d, p).wynik;
  const powody: Stanowisko['powody'] = [];
  const plus = (sila: number, tak: string, nie: string): number => { if (Math.abs(sila) >= 0.08) powody.push({ tekst: sila > 0 ? tak : nie, sila }); return sila; };
  let y = 0;
  if (d.kto === p) {
    const g = prognozaDruku(w, s, d);
    y += g.za < g.potrzeba ? plus(1.7 * z.laczy, 'Bez tego ustawa przepadnie', 'To odstraszy kolejne głosy') : plus(-1.3 * z.drazni, 'Wzmacnia naszą ustawę', 'Psuje naszą ustawę');
  } else y += baza < 0 ? plus(1.2 * z.laczy * Math.min(1, -baza), 'Łagodzi ustawę, której nie lubimy', 'Pogarsza złą ustawę') : plus(-1.2 * z.drazni * Math.min(1, baza), 'Wzmacnia dobrą ustawę', 'Osłabia dobrą ustawę');
  y += plus(ogranicz(1.4 * interesGrup(w, s, p, z.skutki), -0.6, 0.6), 'Zyskują nasi wyborcy', 'Tracą nasi wyborcy');
  y += plus((partia(s, p).relacje[x.kto] ?? 0) / 170, `Dobre relacje: ${partia(s, x.kto).skrot}`, `Złe relacje: ${partia(s, x.kto).skrot}`);
  y -= Math.max(0, z.watpliwosci) * 1.6;
  powody.sort((a, b) => Math.abs(b.sila) - Math.abs(a.sila));
  return { glos: glosZWyniku(y), wynik: y, powody };
}
const doKomisji = (w: Swiat, s: StanGry, d: Druk, x: PoprawkaDruku, izba: Izba = 0) => {
  const klub = (p: string): Stanowisko => wobecPoprawki(w, s, d, x, p);
  return { izba, wiekszosc: { typ: 'zwykla' as const }, klub, rzad: zdanieRzadu(s, klub) };
};
export const prognozaPoprawki = (w: Swiat, s: StanGry, d: Druk, x: PoprawkaDruku) => prognozaGlosowania(w, s, doKomisji(w, s, d, x), skladKomisji(s, komisjaDruku(w, d), 0));

export function przeszkodaPoprawki(w: Swiat, s: StanGry, id: string, d: Druk, wzor: string): string | null {
  if (d.rodzaj !== 'program') return 'Poprawki w komisji zgłasza się do zwykłych ustaw.';
  if (d.etap !== 'komisja') return 'Na poprawki jest czas tylko wtedy, gdy projekt leży w komisji.';
  if (!mandaty(s, 0)[id]) return `Poprawki zgłaszają ${izbaPl(w, 0).czlonkowie}, a wy ich nie macie.`;
  if (d.wnioski.some((x) => x.wzor === wzor)) return 'Taka poprawka już leży w komisji.';
  if (d.wnioski.filter((x) => x.kto === id).length >= 2) return 'Klub ma już dwie poprawki do tego projektu.';
  if (d.wnioski.length >= MAKS_POPRAWEK) return 'Komisja nie przyjmuje już kolejnych poprawek.';
  const z = znajdz(w.t.poprawki, wzor, 'poprawka');
  if (z.skala < 1 && d.skala < 1) return 'Projekt jest już okrojony.';
  return null;
}
export function zglosPoprawke(w: Swiat, s: StanGry, id: string, druk: number, wzor: string): Odpowiedz {
  const d = drukId(s, druk);
  const nie = przeszkodaPoprawki(w, s, id, d, wzor);
  if (nie) return { ok: false, powod: nie };
  const x: PoprawkaDruku = { nr: Math.max(0, ...d.wnioski.map((y) => y.nr)) + 1, wzor, kto: id, stan: 'zgloszona', rozmowy: [], zgody: [] };
  d.wnioski.push(x);
  const z = wzorPoprawki(w, x);
  krokDruku(s, d, 'poprawka', `${partia(s, id).skrot} zgłasza poprawkę: ${z.nazwa.toLowerCase()}`);
  const p = prognozaPoprawki(w, s, d, x);
  return { ok: true, opis: `Poprawka zgłoszona. W komisji poprze ją dziś ${p.za} osób, przeciw będzie ${p.przeciw}.` };
}
/** Rozmowa o poprawce. `glosy`: obietnica poparcia całej ustawy, jeśli autorzy przyjmą zmianę. */
export function targujPoprawke(w: Swiat, s: StanGry, druk: number, nr: number, klub: string, sposob: 'rozmowa' | 'glosy'): Odpowiedz {
  const d = drukId(s, druk);
  const x = d.wnioski.find((y) => y.nr === nr);
  const ja = partia(s, s.gracz);
  if (!x || x.stan !== 'zgloszona' || d.etap !== 'komisja') return { ok: false, powod: 'Tej poprawki nie ma już w komisji.' };
  if (x.kto !== ja.id) return { ok: false, powod: 'Zabiegać można o własną poprawkę.' };
  if (klub === ja.id || !mandaty(s, 0)[klub] || klub === w.t.kraj.zbiorcza) return { ok: false, powod: 'Wybierz inny klub.' };
  if (x.rozmowy.includes(klub)) return { ok: false, powod: 'Z tym klubem już o tym rozmawialiście.' };
  if (sposob === 'glosy' && d.kto !== klub) return { ok: false, powod: 'Głosy za całą ustawą interesują tylko jej autorów.' };
  if (ja.dni < 1) return { ok: false, powod: 'Rozmowa wymaga jednego dnia lidera.' };
  ja.dni -= 1;
  x.rozmowy.push(klub);
  const o = wobecPoprawki(w, s, d, x, klub);
  const y = o.wynik + (ja.lider.cechy.negocjacje - 45) / 80 + (sposob === 'glosy' ? 0.55 + Math.min(0.6, (mandaty(s, 0)[ja.id] ?? 0) / 120) : 0.1) + 0.2 * normalna(strumien(s.ziarno, `targ/${druk}/${nr}/${klub}`));
  if (y <= 0.12) return { ok: false, powod: `${partia(s, klub).nazwa} odmawia. ${o.powody.find((q) => q.sila < 0)?.tekst ?? 'Nie widzą w tym interesu'}.` };
  x.zgody.push(klub);
  if (sposob === 'glosy') { d.umowy[ja.id] = 'za'; return { ok: true, opis: `Umowa stoi: ${partia(s, klub).skrot} poprze poprawkę, a wasz klub całą ustawę.` }; }
  return { ok: true, opis: `${partia(s, klub).nazwa} poprze poprawkę.` };
}
/** Kluby przeglądają projekt w połowie prac komisji. Klub gracza robi to sam, jeśli lider tego nie wyłączył. */
export function poprawkiKlubow(w: Swiat, s: StanGry, d: Druk): void {
  if (d.rodzaj !== 'program' || d.etap !== 'komisja' || d.przebieg.some((x) => x.krok === 'przeglad') || d.termin - s.tydzien > 3) return;
  d.przebieg.push({ data: s.data, krok: 'przeglad', tekst: 'Kluby przeglądają projekt w komisji' });
  const m = mandaty(s, 0);
  let ile = 0;
  for (const p of kluby(w, s).sort((a, b) => m[b]! - m[a]!)) {
    if (ile >= 3 || (p === s.gracz && (!s.automat.poprawki || d.wnioski.some((x) => x.kto === p)))) continue;
    const los = strumien(s.ziarno, `poprawka/${d.id}/${p}`);
    if (los.ulamek() > (d.kto === p ? 0.15 : 0.1 + 0.3 * Math.min(1, m[p]! / 80))) continue;
    const baza = ocenaDruku(w, s, d, p).wynik;
    if (baza < -2.2) continue; // kto chce ustawę wyrzucić, ten jej nie poprawia
    const naj = w.t.poprawki.filter((z) => !przeszkodaPoprawki(w, s, p, d, z.id)).map((z) => [(baza < 0 ? z.laczy : 0.4 - z.drazni - Math.min(0, z.laczy)) + 2 * interesGrup(w, s, p, z.skutki) - 2.5 * Math.max(0, z.watpliwosci) + 0.7 * los.ulamek(), z.id] as const).sort((a, b) => b[0] - a[0])[0];
    if (!naj || !zglosPoprawke(w, s, p, d.id, naj[1]).ok) continue;
    ile++;
    if (p === s.gracz) zapisz(s, 'parlament', `Nasz klub zgłasza poprawkę do projektu „${d.nazwa}”: ${znajdz(w.t.poprawki, naj[1], 'poprawka').nazwa.toLowerCase()}.`, p);
  }
}
/** Komisja głosuje poprawki przed głosowaniem nad całością. */
export function glosujPoprawki(w: Swiat, s: StanGry, d: Druk): void {
  const id = komisjaDruku(w, d);
  const [a, b] = w.ustroj<[number, number]>(s, 'progi.kworumKomisji');
  for (const x of d.wnioski.filter((y) => y.stan === 'zgloszona')) {
    const z = wzorPoprawki(w, x);
    const g = glosuj(w, s, { ...doKomisji(w, s, d, x), sprawa: `Poprawka ${partia(s, x.kto).skrot}: ${z.nazwa.toLowerCase()} (${d.nazwa})`, komisja: { id, sklad: skladKomisji(s, id, 0), kworum: a / b } });
    d.glosowania.push(g);
    x.wynik = { za: g.za, przeciw: g.przeciw };
    x.stan = g.przyjete && !(z.skala < 1 && d.skala < 1) ? 'przyjeta' : 'odrzucona';
    krokDruku(s, d, 'poprawka-glosowanie', `Poprawka „${z.nazwa}” ${x.stan === 'przyjeta' ? 'przyjęta' : 'odrzucona'}: ${wynikTekst(g)}`, x.stan === 'przyjeta');
    if (x.stan === 'przyjeta') d.skala = Math.round(d.skala * z.skala * 100) / 100;
    if (x.kto === s.gracz) zapisz(s, 'parlament', `Komisja ${x.stan === 'przyjeta' ? 'przyjmuje' : 'odrzuca'} naszą poprawkę do projektu „${d.nazwa}”: ${z.nazwa.toLowerCase()} (${wynikTekst(g)}).`, x.kto, x.stan === 'przyjeta');
  }
}
/** Wszystko o poprawkach do jednego projektu. Liczone tylko wtedy, gdy gracz zajrzy do środka. */
export function widokPoprawek(w: Swiat, s: StanGry, druk: number) {
  const d = drukId(s, druk);
  return {
    zamknieta: d.rodzaj !== 'program' ? 'Poprawki w komisji zgłasza się do zwykłych ustaw.' : d.etap !== 'komisja' ? 'Komisja skończyła już pracę nad poprawkami.' : null, automat: s.automat.poprawki,
    zgloszone: d.wnioski.map((x) => ({
      nr: x.nr, kto: x.kto, stan: x.stan, wynik: x.wynik ?? null, nazwa: wzorPoprawki(w, x).nazwa, opis: wzorPoprawki(w, x).opis, nasza: x.kto === s.gracz,
      prognoza: x.stan === 'zgloszona' && d.etap === 'komisja' ? prognozaPoprawki(w, s, d, x) : null,
      kluby: x.stan === 'zgloszona' && d.etap === 'komisja' ? kluby(w, s).filter((p) => p !== s.gracz).map((p) => { const o = wobecPoprawki(w, s, d, x, p); return { partia: p, glos: o.glos, powod: o.powody[0]?.tekst ?? 'Brak zdania', zgoda: x.zgody.includes(p), rozmowa: x.kto === s.gracz && !x.rozmowy.includes(p) && o.glos !== 'za', autor: d.kto === p }; }) : [],
    })),
    mozliwe: d.rodzaj === 'program' && d.etap === 'komisja' ? w.t.poprawki.map((z) => { const nie = przeszkodaPoprawki(w, s, s.gracz, d, z.id); const g = nie ? null : prognozaPoprawki(w, s, d, { nr: 0, wzor: z.id, kto: s.gracz, stan: 'zgloszona', rozmowy: [], zgody: [] }); return { id: z.id, nazwa: z.nazwa, opis: z.opis, przeszkoda: nie, za: g?.za ?? 0, potrzeba: g?.potrzeba ?? 0, laczy: z.laczy, drazni: z.drazni, prawo: z.watpliwosci }; }).sort((a, b) => b.za - a.za) : [],
  };
}
