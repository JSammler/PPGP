/**
 * Raporty: roczne podsumowanie, sprawozdanie z prac izby, sprawozdanie partii i bilans kadencji. Silnik układa dokument z bloków (tekst, liczby, wykresy, tabele),
 * a ekran i wydruk tylko go rysują. Każde zdanie wynika z liczb zapisanych w rocznikach.
 */
import { dataSlownie } from '../kalendarz.ts';
import { nazwaOsoby, partia, znajdz, type StanGry, type Swiat } from './stan.ts';
import { FUNKCJE_ZARZADU } from './zarzad.ts';
import { izbaPl } from './ustawy.ts';
import { osoba } from './osoby.ts';
import { dokumentPartii, dokumentyPartii, stronaGracza, type Strona } from './dokumentyPartii.ts';
import { widokBilansu } from './bilans.ts';
import type { MigawkaRoku, Rocznik, UstawaRoku } from './stanOpowiesci.ts';

export type RodzajRaportu = 'rok' | 'izba' | 'partia' | 'kadencja' | 'program' | 'umowa' | 'lista';
type RodzajOkresowy = 'rok' | 'izba' | 'partia' | 'kadencja';
interface LiczbaRaportu { nazwa: string; wartosc: string; zmiana?: string; dobrze?: 1 | -1 | 0 }
type BlokRaportu =
  | { typ: 'tekst'; tekst: string[] }
  | { typ: 'liczby'; pozycje: LiczbaRaportu[] }
  | { typ: 'linie'; tytul: string; opis: string; jednostka: string; daty: string[]; serie: { nazwa: string; partia?: string; wartosci: number[] }[] }
  | { typ: 'slupki'; tytul: string; opis: string; jednostka: string; pozycje: { nazwa: string; wartosc: number; przed?: number; partia?: string; tekst?: string }[] }
  | { typ: 'tabela'; tytul: string; kolumny: { nazwa: string; liczba?: boolean }[]; wiersze: string[][]; pusta: string }
  | { typ: 'os'; tytul: string; zdarzenia: { data: string; tekst: string }[] }
  | { typ: 'izba'; tytul: string; opis: string; kluby: { partia: string; mandaty: number }[] }
  | { typ: 'wniosek'; tekst: string };
export interface Raport20 {
  /** Miejsca na podpisy na końcu dokumentu, pierwsze dla gracza. */ strony: Strona[];
  id: string; rodzaj: RodzajRaportu; tytul: string; nadtytul: string; okres: string; sygnatura: string; wydawca: string; data: string; trwa: boolean;
  haslo: string; glowne: LiczbaRaportu[]; skrot: string[]; sekcje: { id: string; tytul: string; bloki: BlokRaportu[] }[]; partie: Record<string, { nazwa: string; skrot: string; kolor: string }>;
}
const L = (x: number, n = 0): string => x.toLocaleString('pl-PL', { minimumFractionDigits: n, maximumFractionDigits: n });
const zn = (x: number, n = 1, j = ''): string => `${x > 0 ? '+' : x < 0 ? '−' : '±'}${L(Math.abs(x), n)}${j}`;
const dzien = dataSlownie;
const krotko = (d: string): string => `${d.slice(8, 10)}.${d.slice(5, 7)}`;
function odmien(n: number, jeden: string, kilka: string, wiele: string): string { const [d, j] = [Math.abs(n) % 100, Math.abs(n) % 10]; return `${L(n)} ${n === 1 ? jeden : j > 1 && j < 5 && (d < 12 || d > 14) ? kilka : wiele}`; }
const zl = (x: number): string => (Math.abs(x) >= 1e6 ? `${L(x / 1e6, 1)} mln zł` : `${L(Math.round(x / 1000))} tys. zł`);
const liczba = (nazwa: string, a: number, b: number, dobrze: 1 | -1 | 0, n = 1, j = ''): LiczbaRaportu => { const d = Math.round((b - a) * 10 ** n) / 10 ** n; return { nazwa, wartosc: `${L(b, n)}${j}`, zmiana: d ? zn(d, n, j === '%' ? ' pkt' : j) : 'bez zmian', dobrze: d ? (Math.sign(d) * dobrze as 1 | -1 | 0) : 0 }; };
const MAKRO: Readonly<Record<string, { nazwa: string; dobrze: 1 | -1 }>> = { inflacja: { nazwa: 'Inflacja', dobrze: -1 }, bezrobocie: { nazwa: 'Bezrobocie', dobrze: -1 }, wzrost: { nazwa: 'Wzrost gospodarczy', dobrze: 1 }, dlug: { nazwa: 'Dług publiczny (% PKB)', dobrze: -1 }, deficyt: { nazwa: 'Deficyt (% PKB)', dobrze: -1 } };
const KASA: Readonly<Record<string, string>> = { skladki: 'Składki członkowskie', darowizny: 'Darowizny', sympatycy: 'Drobne wpłaty sympatyków', subwencja: 'Subwencja z budżetu', inneWplywy: 'Inne wpływy i kredyty', biura: 'Biura i etaty', zaplecze: 'Zaplecze: młodzież, prasa, eksperci', aparat: 'Rozbudowany aparat', odsetki: 'Odsetki od kredytów', dzialania: 'Działania i akcje', kampanie: 'Kampanie wyborcze' };

type Okres = { od: MigawkaRoku; do: MigawkaRoku; lata: Rocznik[]; opis: string; trwa: boolean };
const skrotP = (s: StanGry, id: string): string => s.partie.find((p) => p.id === id)?.skrot ?? id;
const ustawy = (o: Okres, k: 'uchwalone' | 'odrzucone' | 'weta'): UstawaRoku[] => o.lata.flatMap((r) => r.izba[k]);
const suma = (o: Okres, f: (r: Rocznik) => number): number => o.lata.reduce((a, r) => a + f(r), 0);
function scal<T>(o: Okres, f: (r: Rocznik) => Record<string, T>, lacz: (a: NoInfer<T>, b: NoInfer<T>) => NoInfer<T>): Record<string, T> {
  const x: Record<string, T> = {};
  for (const r of o.lata) for (const [k, v] of Object.entries(f(r))) x[k] = x[k] === undefined ? v : lacz(x[k], v);
  return x;
}
const historia = (s: StanGry, o: Okres) => { const h = s.historia.filter((x) => x.data >= o.od.data && x.data <= o.do.data); const co = Math.max(1, Math.ceil(h.length / 52)); return h.filter((_, i) => i % co === 0 || i === h.length - 1); };
const najwieksze = (m: MigawkaRoku, ile: number, zawsze: string): string[] => { const l = Object.entries(m.sondaze).sort((a, b) => b[1] - a[1]).map(([id]) => id).slice(0, ile); return !zawsze || l.includes(zawsze) ? l : [...l.slice(0, ile - 1), zawsze]; };

function sondaze(s: StanGry, o: Okres): BlokRaportu {
  const h = historia(s, o);
  const l = najwieksze(o.do, 6, s.gracz);
  return { typ: 'linie', tytul: 'Poparcie w sondażach', opis: `Średnia sondaży, ${o.opis}. Największe partie i Wasza.`, jednostka: '%', daty: h.map((x) => x.data), serie: l.map((id) => ({ nazwa: skrotP(s, id), partia: id, wartosci: h.map((x) => Math.round(1000 * (x.sondaze[id] ?? 0)) / 10) })) };
}
function sondazeTabela(s: StanGry, o: Okres): BlokRaportu {
  return { typ: 'tabela', tytul: 'Sondaże na początku i na końcu okresu', kolumny: [{ nazwa: 'Partia' }, { nazwa: 'Początek', liczba: true }, { nazwa: 'Koniec', liczba: true }, { nazwa: 'Zmiana', liczba: true }], pusta: 'Brak badań.', wiersze: Object.entries(o.do.sondaze).filter(([id, v]) => v >= 0.5 || id === s.gracz).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([id, v]) => { const a = o.od.sondaze[id]; return [s.partie.find((p) => p.id === id)?.nazwa ?? id, a === undefined ? '–' : `${L(a, 1)}%`, `${L(v, 1)}%`, a === undefined ? 'nowa' : zn(v - a, 1, ' pkt')]; }) };
}
function problemy(w: Swiat, o: Okres): { blok: BlokRaportu; najlepszy: [string, number]; najgorszy: [string, number] } {
  const l = w.t.problemy.map((p) => ({ nazwa: p.nazwa, wartosc: Math.round(o.do.problemy[p.id] ?? 0), przed: Math.round(o.od.problemy[p.id] ?? 0), d: (o.do.problemy[p.id] ?? 0) - (o.od.problemy[p.id] ?? 0) }));
  const wg = [...l].sort((a, b) => a.d - b.d);
  return { najlepszy: [wg[0]!.nazwa, wg[0]!.d], najgorszy: [wg.at(-1)!.nazwa, wg.at(-1)!.d], blok: { typ: 'slupki', tytul: 'Problemy kraju', opis: 'Skala od 0 do 100: im więcej, tym gorzej. Kreska pokazuje stan z początku okresu.', jednostka: '', pozycje: [...l].sort((a, b) => b.wartosc - a.wartosc).map(({ nazwa, wartosc, przed }) => ({ nazwa, wartosc, przed })) } };
}
const makro = (o: Okres): LiczbaRaportu[] => Object.entries(MAKRO).filter(([k]) => o.do.makro[k] !== undefined).map(([k, d]) => liczba(d.nazwa, o.od.makro[k]!, o.do.makro[k]!, d.dobrze, 1, '%'));
const zdaniePoparcia = (s: StanGry, o: Okres): string => { const [a, b] = [o.od.sondaze[s.gracz] ?? 0, o.do.sondaze[s.gracz] ?? 0]; const d = b - a; const n = partia(s, s.gracz).nazwa; return Math.abs(d) < 0.5 ? `${n} kończy ten okres tam, gdzie go zaczęła: ${L(b, 1)}% w sondażach.` : `${n} ${d > 0 ? 'rośnie' : 'spada'} w sondażach z ${L(a, 1)}% do ${L(b, 1)}% (${zn(d, 1, ' pkt')}).`; };
const zdarzenia = (o: Okres, ile: number): { data: string; tekst: string }[] => { const l = o.lata.flatMap((r) => r.wydarzenia); const co = l.length / ile; return (l.length <= ile ? l : Array.from({ length: ile }, (_, i) => l[Math.floor(i * co)]!)).map(({ data, tekst }) => ({ data, tekst })); };
const tabelaUstaw = (s: StanGry, tytul: string, l: UstawaRoku[], pusta: string, powod = false): BlokRaportu => ({
  typ: 'tabela', tytul, pusta, kolumny: [{ nazwa: 'Druk' }, { nazwa: 'Ustawa' }, { nazwa: 'Wnosi' }, { nazwa: powod ? 'Los projektu' : 'W życie' }, { nazwa: 'Za', liczba: true }, { nazwa: 'Przeciw', liczba: true }],
  wiersze: l.slice(-45).map((u) => [String(u.nr), u.nazwa, `${skrotP(s, u.kto)}${u.tryb === 'rzadowy' ? ' (rząd)' : ''}`, powod ? `${{ odrzucony: 'odrzucony', niekonstytucyjny: 'sprzeczny z konstytucją', zawetowany: 'weto podtrzymane', weto: 'weto', trybunal: 'skierowany do trybunału' }[u.powod ?? ''] ?? ''}, ${krotko(u.data)}` : dzien(u.data), u.za ? String(u.za) : '–', u.za || u.przeciw ? String(u.przeciw) : '–']),
});

// ---------- Izba ----------
function izba(w: Swiat, s: StanGry, o: Okres) {
  const n = izbaPl(w, 0);
  const [uch, odr, weta] = [ustawy(o, 'uchwalone'), ustawy(o, 'odrzucone'), ustawy(o, 'weta')];
  const [pos, glos, przyj] = [suma(o, (r) => r.izba.posiedzen), suma(o, (r) => r.izba.glosowan), suma(o, (r) => r.izba.przyjetych)];
  const dys = scal<[number, number, number]>(o, (r) => r.izba.dyscyplina, (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]);
  const raz = scal<[number, number]>(o, (r) => r.izba.wspolnie, (a, b) => [a[0] + b[0], a[1] + b[1]]);
  const zloz = scal(o, (r) => r.izba.zlozone, (a, b) => a + b);
  const bunt = scal<[string, string, number]>(o, (r) => r.izba.buntownicy, (a, b) => [b[0], b[1], a[2] + b[2]]);
  const naj = o.lata.flatMap((r) => r.izba.najblizsze).sort((a, b) => Math.abs(a.za - a.przeciw) - Math.abs(b.za - b.przeciw)).slice(0, 8);
  const kluby = Object.entries(o.do.mandaty).filter(([, m]) => m > 0).sort((a, b) => b[1] - a[1]);
  const pr = (a: number, b: number): number => (b ? Math.round((1000 * a) / b) / 10 : 0);
  const dyscyplina = Object.entries(dys).filter(([id, x]) => x[1] > 0 && id !== w.t.kraj.zbiorcza && (o.do.mandaty[id] ?? 0) > 0).map(([id, x]) => ({ nazwa: skrotP(s, id), partia: id, wartosc: pr(x[0], x[1]) })).sort((a, b) => b.wartosc - a.wartosc);
  const blisko = Object.entries(raz).filter(([id, x]) => x[1] >= 3 && id !== w.t.kraj.zbiorcza).map(([id, x]) => ({ nazwa: skrotP(s, id), partia: id, wartosc: pr(x[0], x[1]) })).sort((a, b) => b.wartosc - a.wartosc);
  const nasze = uch.filter((u) => u.kto === s.gracz).length;
  const rzadowe = uch.filter((u) => u.tryb === 'rzadowy').length;
  const zlozone = Object.values(zloz).reduce((a, b) => a + b, 0);
  const obecnosc = Object.entries(dys).filter(([id]) => (o.do.mandaty[id] ?? 0) > 0 && id !== w.t.kraj.zbiorcza).map(([id, x]) => [id, x[1] + x[2] ? x[1] / (x[1] + x[2]) : 1] as const).sort((a, b) => b[1] - a[1]);
  return { n, uch, odr, weta, pos, glos, przyj, kluby, dyscyplina, blisko, nasze, rzadowe, zlozone, zloz, bunt: Object.values(bunt).sort((a, b) => b[2] - a[2]).slice(0, 12), naj, pr, obecnosc };
}
function sekcjeIzby(w: Swiat, s: StanGry, o: Okres): Raport20['sekcje'] {
  const x = izba(w, s, o);
  const { n } = x;
  const nazwaK = (id: string): string => skrotP(s, id);
  return [
    { id: 'przebieg', tytul: `Przebieg prac ${n.d}`, bloki: [
      { typ: 'tekst', tekst: [
        `${o.trwa ? 'Do tej pory odbyło się' : 'Odbyło się'} ${odmien(x.pos, 'posiedzenie', 'posiedzenia', 'posiedzeń')} z głosowaniami, na których ${n.m} głosował ${odmien(x.glos, 'raz', 'razy', 'razy')}. Większość uzyskało ${L(x.pr(x.przyj, x.glos), 0)}% wniosków i projektów.`,
        x.zlozone ? `Złożono ${odmien(x.zlozone, 'projekt', 'projekty', 'projektów')} ustaw. W życie weszło ${odmien(x.uch.length, 'ustawa', 'ustawy', 'ustaw')}, w tym ${x.rzadowe} z inicjatywy rządu. ${x.odr.length ? `Przepadło ${odmien(x.odr.length, 'projekt', 'projekty', 'projektów')}.` : 'Żaden projekt nie przepadł w głosowaniu.'}` : 'W tym okresie nie złożono nowych projektów ustaw.',
        x.weta.length ? `${odmien(x.weta.length, 'raz', 'razy', 'razy')} ustawa nie dostała podpisu od razu: ${x.weta.slice(0, 3).map((u) => `„${u.nazwa}”`).join(', ')}${x.weta.length > 3 ? ' i inne' : ''}.` : `${w.t.kraj.ustroj.glowa[0]!.toUpperCase()}${w.t.kraj.ustroj.glowa.slice(1)} nie skorzystał z prawa weta.`.replace('nie skorzystał z prawa weta', 'nie używa w tym okresie prawa weta'),
      ] },
      { typ: 'izba', tytul: `Skład ${n.d}`, opis: `Stan na ${dzien(o.do.data)}.`, kluby: x.kluby.map(([p, m]) => ({ partia: p, mandaty: m })) },
    ] },
    { id: 'ustawy', tytul: 'Ustawy, które weszły w życie', bloki: [tabelaUstaw(s, `Ustawy obowiązujące od tego okresu (${x.uch.length})`, x.uch, 'Żadna ustawa nie weszła w życie.')] },
    { id: 'przepadle', tytul: 'Projekty odrzucone i zatrzymane', bloki: [tabelaUstaw(s, 'Co nie przeszło', [...x.odr, ...x.weta.filter((u) => !x.odr.some((q) => q.nr === u.nr) && !x.uch.some((q) => q.nr === u.nr))], 'Wszystkie głosowane projekty przeszły.', true)] },
    { id: 'inicjatywa', tytul: 'Kto pracuje', bloki: [
      { typ: 'slupki', tytul: 'Złożone projekty', opis: 'Liczba projektów ustaw według wnioskodawcy. Projekty rządowe liczone są partii premiera.', jednostka: '', pozycje: Object.entries(x.zloz).sort((a, b) => b[1] - a[1]).map(([id, v]) => ({ nazwa: nazwaK(id), partia: id, wartosc: v })) },
      { typ: 'tabela', tytul: 'Obecność na głosowaniach', kolumny: [{ nazwa: 'Klub' }, { nazwa: 'Mandaty', liczba: true }, { nazwa: 'Obecność', liczba: true }], pusta: 'Brak głosowań.', wiersze: x.obecnosc.map(([id, v]) => [nazwaK(id), String(o.do.mandaty[id] ?? 0), `${L(100 * v, 1)}%`]) },
    ] },
    { id: 'dyscyplina', tytul: 'Dyscyplina i sojusze', bloki: [
      { typ: 'slupki', tytul: 'Zgodność z klubem', opis: 'Odsetek głosów oddanych tak, jak ustaliło kierownictwo klubu.', jednostka: '%', pozycje: x.dyscyplina },
      { typ: 'slupki', tytul: `Kto głosuje tak jak ${partia(s, s.gracz).skrot}`, opis: 'Odsetek głosowań, w których oba kluby zajęły to samo stanowisko.', jednostka: '%', pozycje: x.blisko },
      { typ: 'tabela', tytul: 'Najczęściej inaczej niż klub', kolumny: [{ nazwa: 'Osoba' }, { nazwa: 'Klub' }, { nazwa: 'Głosowania', liczba: true }], pusta: 'Nikt się nie wyłamał.', wiersze: x.bunt.map(([a, b, c]) => [a, nazwaK(b), String(c)]) },
    ] },
    { id: 'najblizsze', tytul: 'Najbardziej wyrównane głosowania', bloki: [{ typ: 'tabela', tytul: 'Gdzie decydowało kilka głosów', kolumny: [{ nazwa: 'Data' }, { nazwa: 'Sprawa' }, { nazwa: 'Za', liczba: true }, { nazwa: 'Przeciw', liczba: true }, { nazwa: 'Wynik' }], pusta: 'Brak głosowań.', wiersze: x.naj.map((g) => [dzien(g.data), g.sprawa, String(g.za), String(g.przeciw), g.przyjete ? 'przyjęto' : 'odrzucono']) }] },
  ];
}
// ---------- Partia ----------
function sekcjePartii(w: Swiat, s: StanGry, o: Okres): Raport20['sekcje'] {
  const p = partia(s, s.gracz);
  const kasa = scal(o, (r) => r.kasa, (a, b) => a + b);
  const poz = Object.entries(kasa).filter(([, v]) => Math.abs(v) > 500).sort((a, b) => b[1] - a[1]);
  const [wpl, wyd] = [poz.filter(([, v]) => v > 0).reduce((a, [, v]) => a + v, 0), -poz.filter(([, v]) => v < 0).reduce((a, [, v]) => a + v, 0)];
  const woj = w.t.swiat.wojewodztwa.map((v) => ({ nazwa: v.nazwa, wartosc: Math.round(o.do.struktury[v.id] ?? 0), przed: Math.round(o.od.struktury[v.id] ?? 0) })).sort((a, b) => b.wartosc - a.wartosc);
  const ob = s.bilans.obietnice.concat(s.bilans.kadencje.flatMap((k) => k.obietnice)).filter((x, i, l) => (x.data ?? x.od) >= o.od.data && x.od <= o.do.data && l.findIndex((y) => y.program === x.program && y.od === x.od) === i);
  const watki = (s.fabuly?.minione ?? []).filter((f) => f.do >= o.od.data && f.do <= o.do.data);
  const decyzje = o.lata.flatMap((r) => r.decyzje);
  return [
    { id: 'pozycja', tytul: 'Pozycja partii', bloki: [
      { typ: 'liczby', pozycje: [liczba('Sondaże', o.od.sondaze[p.id] ?? 0, o.do.sondaze[p.id] ?? 0, 1, 1, '%'), liczba('Ocena lidera', o.od.lider, o.do.lider, 1), liczba('Wiarygodność', o.od.wiarygodnosc, o.do.wiarygodnosc, 1), liczba('Rozpoznawalność', o.od.znajomosc, o.do.znajomosc, 1, 0, '%'), liczba('Mandaty', o.od.mandaty[p.id] ?? 0, o.do.mandaty[p.id] ?? 0, 1, 0), liczba('Miasta z naszym włodarzem', o.od.miasta, o.do.miasta, 1, 0)] },
      sondaze(s, o),
    ] },
    { id: 'finanse', tytul: 'Finanse', bloki: [
      { typ: 'tekst', tekst: [`Wpływy wyniosły ${zl(wpl)}, a wydatki ${zl(wyd)}. ${wpl >= wyd ? 'Partia zamyka okres nadwyżką' : 'Partia wydała więcej, niż dostała: brakuje'} ${zl(Math.abs(wpl - wyd))}. Na koncie jest ${zl(o.do.kasa)}${o.do.kredyt > 0 ? `, a do spłaty zostaje ${zl(o.do.kredyt)}` : ', a partia nie ma długów'}.`] },
      { typ: 'tabela', tytul: 'Rachunek wpływów i wydatków', kolumny: [{ nazwa: 'Pozycja' }, { nazwa: 'Wpływy', liczba: true }, { nazwa: 'Wydatki', liczba: true }, { nazwa: 'Udział', liczba: true }], pusta: 'Brak operacji.', wiersze: [...poz.map(([k, v]) => [KASA[k] ?? k, v > 0 ? zl(v) : '', v < 0 ? zl(-v) : '', `${L((100 * Math.abs(v)) / Math.max(1, v > 0 ? wpl : wyd), 0)}%`]), ['Razem', zl(wpl), zl(wyd), '']] },
    ] },
    { id: 'teren', tytul: 'Ludzie i struktury', bloki: [
      { typ: 'liczby', pozycje: [liczba('Członkowie', o.od.czlonkowie, o.do.czlonkowie, 1, 0), { nazwa: 'Najsilniejszy region', wartosc: woj[0]!.nazwa, zmiana: `${woj[0]!.wartosc} na 100` }, { nazwa: 'Najsłabszy region', wartosc: woj.at(-1)!.nazwa, zmiana: `${woj.at(-1)!.wartosc} na 100` }] },
      { typ: 'slupki', tytul: 'Struktury w regionach', opis: 'Skala od 0 do 100. Kreska pokazuje stan z początku okresu.', jednostka: '', pozycje: woj },
      { typ: 'tabela', tytul: 'Kierownictwo partii', kolumny: [{ nazwa: 'Funkcja' }, { nazwa: 'Osoba' }], pusta: 'Zarząd jest pusty.', wiersze: [['Lider', nazwaOsoby(p.lider)], ...FUNKCJE_ZARZADU.map((f) => { const x = osoba(s, p.zarzad[f.id] ?? null); return [f.nazwa, x ? nazwaOsoby(x.o) : 'wakat']; })] },
    ] },
    { id: 'program', tytul: 'Obietnice i ustawy', bloki: [
      { typ: 'tabela', tytul: 'Obietnice', kolumny: [{ nazwa: 'Obietnica' }, { nazwa: 'Złożona' }, { nazwa: 'Stan' }], pusta: 'Partia niczego w tym okresie nie obiecała.', wiersze: ob.map((x) => [w.program(x.program).nazwa, dzien(x.od), x.stan === 'spelniona' ? 'spełniona' : x.stan === 'przepadla' ? 'przepadła' : 'czeka']) },
      tabelaUstaw(s, 'Nasze ustawy', ustawy(o, 'uchwalone').filter((u) => u.kto === s.gracz), 'Żadna nasza ustawa nie weszła w życie.'),
    ] },
    ...(watki.length ? [{ id: 'watki', tytul: 'Ludzie i historie', bloki: watki.map((f): BlokRaportu => ({ typ: 'tekst', tekst: [`${f.nazwa}. ${f.zakonczenie}.`, f.tekst] })) }] : []),
    { id: 'decyzje', tytul: 'Najważniejsze decyzje', bloki: [{ typ: 'os', tytul: `Kierownictwo podjęło ${odmien(suma(o, (r) => r.decyzji), 'decyzję', 'decyzje', 'decyzji')}`, zdarzenia: decyzje.length <= 18 ? decyzje : Array.from({ length: 18 }, (_, i) => decyzje[Math.floor((i * decyzje.length) / 18)]!) }] },
  ];
}
// ---------- Rok ----------
function sekcjeRoku(w: Swiat, s: StanGry, o: Okres): Raport20['sekcje'] {
  const pr = problemy(w, o);
  const x = izba(w, s, o);
  const h = historia(s, o);
  const grupy = w.t.grupy.map((g) => ({ nazwa: g.nazwa, wartosc: Math.round(o.do.grupy[g.id] ?? 0), przed: Math.round(o.od.grupy[g.id] ?? 0) })).sort((a, b) => b.wartosc - a.wartosc);
  const wyb = s.wyniki.filter((y) => y.data >= o.od.data && y.data <= o.do.data);
  const ep = [s.epoki?.trwa, ...(s.epoki?.minione ?? [])].filter((e) => e && ('do' in e ? e.do >= o.od.data : true) && ('od' in e && typeof e.od === 'string' ? e.od <= o.do.data : true));
  return [
    { id: 'scena', tytul: 'Scena polityczna', bloki: [
      { typ: 'tekst', tekst: [zdaniePoparcia(s, o), `Prowadzi ${s.partie.find((p) => p.id === najwieksze(o.do, 1, '')[0])?.nazwa ?? 'nikt'} z wynikiem ${L(Math.max(...Object.values(o.do.sondaze)), 1)}%. ${o.od.premier === o.do.premier ? `Rządem przez cały okres kieruje ${o.do.premier}.` : `Zmienia się szef rządu: ${o.od.premier || 'wakat'}, a teraz ${o.do.premier || 'wakat'}.`} Rząd dobrze ocenia ${L(o.do.ocenaRzadu, 0)} na 100 punktów, na początku było to ${L(o.od.ocenaRzadu, 0)}.`] },
      sondaze(s, o), sondazeTabela(s, o),
    ] },
    ...(wyb.length ? [{ id: 'wybory', tytul: 'Wybory', bloki: wyb.map((y): BlokRaportu => ({ typ: 'tabela', tytul: `${y.tytul}, ${dzien(y.data)} (frekwencja ${L(y.frekwencja > 1 ? y.frekwencja : 100 * y.frekwencja, 1)}%)`, kolumny: [{ nazwa: 'Lista' }, { nazwa: 'Wynik', liczba: true }, { nazwa: 'Mandaty', liczba: true }], pusta: '', wiersze: [...y.listy].sort((a, b) => b.procent - a.procent).slice(0, 10).map((l) => [l.nazwa, `${L(l.procent, 1)}%`, l.mandaty === null ? '–' : String(l.mandaty)]) })) }] : []),
    { id: 'kraj', tytul: 'Stan kraju', bloki: [
      ...(ep.length ? [{ typ: 'wniosek', tekst: `Ten okres należy do epoki: ${ep.map((e) => ('nazwa' in e! ? e.nazwa : w.t.epoki.find((q) => q.id === e!.id)!.nazwa)).join(', ')}.` } as BlokRaportu] : []),
      { typ: 'liczby', pozycje: makro(o) },
      { typ: 'tekst', tekst: [`${pr.najlepszy[1] < -1 ? `Najbardziej poprawia się: ${pr.najlepszy[0].toLowerCase()} (${zn(pr.najlepszy[1], 0, ' pkt')}).` : 'W żadnej dziedzinie nie widać wyraźnej poprawy.'} ${pr.najgorszy[1] > 1 ? `Najbardziej pogarsza się: ${pr.najgorszy[0].toLowerCase()} (${zn(pr.najgorszy[1], 0, ' pkt')}).` : 'Żadna dziedzina wyraźnie się nie pogarsza.'}`] },
      pr.blok,
    ] },
    { id: 'ludzie', tytul: 'Społeczeństwo', bloki: [
      { typ: 'slupki', tytul: 'Zadowolenie grup społecznych', opis: 'Skala od 0 do 100. Kreska pokazuje stan z początku okresu.', jednostka: '', pozycje: grupy },
      { typ: 'liczby', pozycje: [liczba('Niechęć do całej klasy politycznej', o.od.antysystem, o.do.antysystem, -1), liczba('Polaryzacja', o.od.polaryzacja, o.do.polaryzacja, -1)] },
      { typ: 'linie', tytul: 'Ocena rządu', opis: 'Skala od 0 do 100.', jednostka: '', daty: h.map((y) => y.data), serie: [{ nazwa: 'Ocena rządu', wartosci: h.map((y) => Math.round(10 * (50 + y.ocenaRzadu)) / 10) }] },
    ] },
    { id: 'izba', tytul: `${x.n.m} w skrócie`, bloki: [{ typ: 'liczby', pozycje: [{ nazwa: 'Głosowania', wartosc: L(x.glos) }, { nazwa: 'Ustawy w życiu', wartosc: L(x.uch.length) }, { nazwa: 'Odrzucone projekty', wartosc: L(x.odr.length) }, { nazwa: 'Bez podpisu', wartosc: L(x.weta.length) }] }, tabelaUstaw(s, 'Ostatnie ustawy', x.uch.slice(-10), 'Żadna ustawa nie weszła w życie.')] },
    { id: 'kalendarium', tytul: 'Kalendarium', bloki: [{ typ: 'os', tytul: 'Dzień po dniu', zdarzenia: zdarzenia(o, 26) }] },
  ];
}
// ---------- Całość ----------
const KLUCZ: Record<RodzajOkresowy, string> = { rok: 'R', izba: 'I', partia: 'P', kadencja: 'K' };
export function listaRaportow(w: Swiat, s: StanGry) {
  const n = izbaPl(w, 0);
  const lata = [...(s.roczniki ?? [])].reverse();
  const kadencje = [{ nr: s.parlament.kadencja, trwa: true, od: s.parlament.od }, ...[...s.bilans.kadencje].reverse().map((k) => ({ nr: k.kadencja, trwa: false, od: k.od }))];
  return {
    lata: lata.map((r) => ({ rok: r.rok, trwa: !r.zamkniety, od: r.od.data, do: r.do.data, raporty: ([['rok', `Rok ${r.rok}`, 'Scena polityczna, stan kraju, społeczeństwo, kalendarium'], ['izba', `${n.m} w ${r.rok} r.`, 'Ustawy, głosowania, dyscyplina, sojusze'], ['partia', `Partia w ${r.rok} r.`, 'Finanse, struktury, obietnice, ludzie']] as const).map(([rodzaj, tytul, opis]) => ({ rodzaj, tytul, opis })) })),
    podpisane: Object.keys(s.podpisy ?? {}), dokumenty: dokumentyPartii(s),
    kadencje: kadencje.map((k) => ({ ...k, tytul: `${k.nr}. kadencja` })),
  };
}
export function raport(w: Swiat, s: StanGry, d: { rodzaj: RodzajRaportu; numer: number }): Raport20 | null {
  if (d.rodzaj === 'program' || d.rodzaj === 'umowa' || d.rodzaj === 'lista') return dokumentPartii(w, s, d.rodzaj);
  const wszystkie = s.roczniki ?? [];
  const n = izbaPl(w, 0);
  const p = partia(s, s.gracz);
  let o: Okres | undefined;
  if (d.rodzaj === 'kadencja') {
    const mini = s.bilans.kadencje.find((k) => k.kadencja === d.numer);
    const [od, kon] = mini ? [mini.od, mini.do] : [s.parlament.od > w.t.kraj.start ? s.parlament.od : w.t.kraj.start, s.data];
    const lata = wszystkie.filter((r) => r.do.data >= od && r.od.data <= kon);
    // Rok przełomu kadencji należy do obu: bierzemy go tam, gdzie wypada jego większa część
    const wl = lata.filter((r) => { const [a, b] = [r.od.data > od ? r.od.data : od, r.do.data < kon ? r.do.data : kon]; return !(lata.length > 1) || Date.parse(b) - Date.parse(a) > 0.4 * (Date.parse(r.do.data) - Date.parse(r.od.data)); });
    if (wl.length) o = { od: wl[0]!.od, do: wl.at(-1)!.do, lata: wl, opis: `${wl[0]!.rok}–${wl.at(-1)!.rok}`, trwa: !mini };
  } else { const r = wszystkie.find((x) => x.rok === d.numer); if (r) o = { od: r.od, do: r.do, lata: [r], opis: `${r.rok} r.`, trwa: !r.zamkniety }; }
  if (!o) return null;
  const x = izba(w, s, o);
  const wspolne = {
    id: `${d.rodzaj}-${d.numer}`, rodzaj: d.rodzaj, okres: `${dzien(o.od.data)} – ${dzien(o.do.data)}`, sygnatura: `${KLUCZ[d.rodzaj]}/${d.numer}/${String(p.skrot).toUpperCase()}`, data: s.data, trwa: o.trwa,
    partie: Object.fromEntries(s.partie.map((q) => [q.id, { nazwa: q.nazwa, skrot: q.skrot, kolor: q.kolor }])),
    strony: [stronaGracza(s, `${d.rodzaj}-${d.numer}`, d.rodzaj === 'partia' ? 'w imieniu zarządu partii' : 'przeczytano i przyjęto do wiadomości')],
  };
  const dSond = (o.do.sondaze[p.id] ?? 0) - (o.od.sondaze[p.id] ?? 0);
  const pr = problemy(w, o);
  const wSondazach = liczba('Poparcie partii', o.od.sondaze[p.id] ?? 0, o.do.sondaze[p.id] ?? 0, 1, 1, '%');
  if (d.rodzaj === 'rok') return {
    ...wspolne, tytul: `Rok ${d.numer}`, nadtytul: 'Raport roczny o państwie i polityce', wydawca: 'Ośrodek Analiz Politycznych', haslo: dSond > 3 ? 'Rok, w którym słupki poszły w górę' : dSond < -3 ? 'Rok pod wiatr' : pr.najgorszy[1] > 8 ? 'Rok niepokoju' : pr.najlepszy[1] < -6 ? 'Rok powolnej poprawy' : 'Rok zwykłej, trudnej polityki',
    glowne: [wSondazach, liczba('Ocena rządu', o.od.ocenaRzadu, o.do.ocenaRzadu, 0, 0), { nazwa: 'Ustawy w życiu', wartosc: L(x.uch.length) }, makro(o)[0]!],
    skrot: [zdaniePoparcia(s, o), `W życie weszło ${odmien(x.uch.length, 'ustawa', 'ustawy', 'ustaw')}, a ${odmien(x.odr.length, 'projekt przepadł', 'projekty przepadły', 'projektów przepadło')}.`, pr.najgorszy[1] > 1 ? `Największy kłopot kraju, który narasta: ${pr.najgorszy[0].toLowerCase()}.` : 'Żaden problem kraju wyraźnie się nie pogłębił.', pr.najlepszy[1] < -1 ? `Największa poprawa: ${pr.najlepszy[0].toLowerCase()}.` : 'Na wyraźną poprawę w jakiejkolwiek dziedzinie trzeba jeszcze poczekać.'],
    sekcje: sekcjeRoku(w, s, o),
  };
  if (d.rodzaj === 'izba') return {
    ...wspolne, tytul: `Sprawozdanie z prac ${n.d}`, nadtytul: `${n.m} · ${d.numer} r.`, wydawca: `Biuro Analiz ${n.d}`, haslo: x.uch.length > 25 ? 'Pracowity rok' : x.odr.length > x.uch.length ? 'Rok, w którym trudno o większość' : 'Ustawy, głosowania, większości',
    glowne: [{ nazwa: 'Posiedzenia', wartosc: L(x.pos) }, { nazwa: 'Głosowania', wartosc: L(x.glos) }, { nazwa: 'Ustawy w życiu', wartosc: L(x.uch.length) }, { nazwa: 'Projekty odrzucone', wartosc: L(x.odr.length) }],
    skrot: [`${n.m} uchwalił ${odmien(x.uch.length, 'ustawę, która weszła', 'ustawy, które weszły', 'ustaw, które weszły')} w życie. ${x.nasze ? `Z inicjatywy partii ${p.nazwa}: ${x.nasze}.` : `Żadna nie pochodzi od partii ${p.nazwa}.`}`, x.dyscyplina.length ? `Najbardziej zdyscyplinowany klub: ${x.dyscyplina[0]!.nazwa} (${L(x.dyscyplina[0]!.wartosc, 1)}%). Najmniej: ${x.dyscyplina.at(-1)!.nazwa} (${L(x.dyscyplina.at(-1)!.wartosc, 1)}%).` : 'Kluby nie miały jeszcze okazji sprawdzić swojej dyscypliny.', x.naj[0] ? `Najbardziej wyrównane głosowanie: ${x.naj[0].sprawa} (${x.naj[0].za} do ${x.naj[0].przeciw}).` : 'Nie odbyło się żadne głosowanie.', ...(x.blisko[0] ? [`Najczęściej po tej samej stronie co ${p.skrot} głosuje ${x.blisko[0].nazwa}, najrzadziej ${x.blisko.at(-1)!.nazwa}.`] : [])],
    sekcje: sekcjeIzby(w, s, o),
  };
  if (d.rodzaj === 'partia') return {
    ...wspolne, tytul: p.nazwa, nadtytul: `Sprawozdanie z działalności partii · ${d.numer} r.`, wydawca: `Zarząd partii ${p.nazwa}`, haslo: dSond > 1 ? 'Rośniemy' : dSond < -1 ? 'Lekcja pokory' : 'Praca u podstaw',
    glowne: [wSondazach, liczba('Członkowie', o.od.czlonkowie, o.do.czlonkowie, 1, 0), { nazwa: 'W kasie', wartosc: zl(o.do.kasa) }, { nazwa: 'Nasze ustawy', wartosc: L(x.nasze) }],
    skrot: [zdaniePoparcia(s, o), `Partia liczy ${odmien(o.do.czlonkowie, 'osobę', 'osoby', 'osób')} (${zn(o.do.czlonkowie - o.od.czlonkowie, 0)}).`, `Stan konta: ${zl(o.do.kasa)}, na początku okresu ${zl(o.od.kasa)}.`, ...(o.od.liderPartii !== o.do.liderPartii ? [`Zmiana lidera: ${o.od.liderPartii}, a teraz ${o.do.liderPartii}.`] : [])],
    sekcje: sekcjePartii(w, s, o),
  };
  const b = widokBilansu(w, s).find((k) => k.kadencja === d.numer)!;
  const reformy = (s.reformy ?? []).filter((r) => r.data >= o.od.data && r.data <= o.do.data);
  const [izb, par, rok] = [sekcjeIzby(w, s, o), sekcjePartii(w, s, o), sekcjeRoku(w, s, o)];
  return {
    ...wspolne, tytul: `${d.numer}. kadencja`, nadtytul: `Bilans kadencji ${n.d}`, wydawca: 'Instytut Historii Politycznej', haslo: b.slowo[0]!.toUpperCase() + b.slowo.slice(1),
    glowne: [{ nazwa: 'Ocena kadencji', wartosc: L(b.ocena, 1), zmiana: 'w skali od 1 do 6' }, wSondazach, { nazwa: 'Ustawy w życiu', wartosc: L(x.uch.length) }, { nazwa: 'Obietnice spełnione', wartosc: `${b.obietnice.filter((q) => q.stan === 'spelniona').length} z ${b.obietnice.length}` }],
    skrot: [zdaniePoparcia(s, o), b.wynik ? `W wyborach kończących kadencję partia dostała ${L(b.wynik.po, 1)}% (poprzednio ${L(b.wynik.przed, 1)}%).` : 'Kadencja jeszcze trwa. Ostatnie słowo należy do wyborców.', `${b.rzadzilismy ? 'Partia współrządziła krajem.' : 'Partia była w opozycji.'} ${n.m} głosował ${odmien(x.glos, 'raz', 'razy', 'razy')}.`, reformy.length ? `Oceniono ${odmien(reformy.length, 'reformę', 'reformy', 'reform')} po dwóch latach działania: ${reformy.filter((r) => r.werdykt === 'sukces').length} z sukcesem.` : 'Na ocenę reform tej kadencji trzeba jeszcze poczekać.'],
    sekcje: [
      rok.find((q) => q.id === 'scena')!, ...rok.filter((q) => q.id === 'wybory'), rok.find((q) => q.id === 'kraj')!,
      { id: 'reformy', tytul: 'Co wyszło z reform', bloki: [{ typ: 'tabela', tytul: 'Obietnica i wynik po dwóch latach', kolumny: [{ nazwa: 'Reforma' }, { nazwa: 'Autor' }, { nazwa: 'Problem' }, { nazwa: 'Przed', liczba: true }, { nazwa: 'Po', liczba: true }, { nazwa: 'Ocena' }], pusta: 'Żadna reforma nie działa jeszcze dwóch lat.', wiersze: reformy.map((r) => [r.nazwa, skrotP(s, r.kto), znajdz(w.t.problemy, r.problem, 'problem').nazwa, L(r.przed, 0), L(r.po, 0), { sukces: 'udana', czesciowo: 'częściowo udana', porazka: 'nieudana' }[r.werdykt]]) }] },
      { ...izb.find((q) => q.id === 'przebieg')! }, izb.find((q) => q.id === 'ustawy')!, izb.find((q) => q.id === 'dyscyplina')!,
      par.find((q) => q.id === 'finanse')!, par.find((q) => q.id === 'program')!, ...par.filter((q) => q.id === 'watki'), rok.find((q) => q.id === 'kalendarium')!,
    ],
  };
}
/** Skrót kadencji albo roku do obejrzenia jak film: kilkanaście kadrów z liczbą, obrazem i zdaniem. */
export function filmKadencji(w: Swiat, s: StanGry, d: { rodzaj: 'rok' | 'kadencja'; numer: number }) {
  const r = raport(w, s, d);
  if (!r) return null;
  const lata = (s.roczniki ?? []).filter((x) => (d.rodzaj === 'rok' ? x.rok === d.numer : x.do.data >= s.parlament.od || d.numer !== s.parlament.kadencja));
  const zd = lata.flatMap((x) => x.wydarzenia);
  const co = Math.max(1, zd.length / 9);
  const h = s.historia.filter((x) => x.data >= (lata[0]?.od.data ?? '') && x.data <= (lata.at(-1)?.do.data ?? '9'));
  const obraz = (k: { rodzaj: string; tekst: string }): string => (k.rodzaj === 'wybory' ? 'urna' : k.rodzaj === 'rzad' ? 'gabinet' : k.rodzaj === 'parlament' ? 'izba' : k.rodzaj === 'partie' ? 'wiec' : /wojn|granic/i.test(k.tekst) ? 'granica' : /szpital|pandemi|wirus/i.test(k.tekst) ? 'szpital' : 'ulica');
  return {
    tytul: r.tytul, haslo: r.haslo, okres: r.okres,
    kadry: (zd.length <= 9 ? zd : Array.from({ length: 9 }, (_, i) => zd[Math.floor(i * co)]!)).map((k) => ({ data: k.data, tekst: k.tekst, obraz: obraz(k), sondaz: Math.round(1000 * (h.findLast((x) => x.data <= k.data)?.sondaze[s.gracz] ?? h[0]?.sondaze[s.gracz] ?? 0)) / 10 })),
    sondaze: h.map((x) => Math.round(1000 * (x.sondaze[s.gracz] ?? 0)) / 10), glowne: r.glowne,
  };
}
