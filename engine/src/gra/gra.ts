/** Początek gry i przebieg tury. Tura to tydzień, a pod koniec kampanii jeden dzień. */
import { tydzienUpadkow } from './upadki.ts';
import { obsadzFrakcje, tydzienFrakcji, zapleczeStartowe } from './frakcje.ts';
import { tydzienSadow } from './sady.ts';
import { skladStartowy, tydzienTrybunalu } from './trybunal.ts';
import { dodajDni, dodajMiesiace } from '../kalendarz.ts';
import { ordynacjaTypu } from '../reguly.ts';
import { zbudujModel } from '../elektorat.ts';
import { nastepnyTydzien, nastrojeStartowe } from '../nastroje.ts';
import { policzPoparcie } from '../elektorat.ts';
import { skutkiLacznie } from '../nastroje.ts';
import { wyjasnijZmiane } from '../wyjasnienie.ts';
import { dodajPodpisy, podpisyZAkcji } from './akcje.ts';
import { dzienWyborow, kalendarzWyborow, nastrojeWyborcze, rejestracjaList } from './kampania.ts';
import { obsadzFunkcje, obsadzKluby, obsadzWicemarszalkow, nowaKadencja, rozlamy } from './kadencja.ts';
import { ruchKomputera, ruchParlamentu, ruchSztabu } from './komputer.ts';
import { tydzienRozmow } from './listy.ts';
import { tydzienSledczej } from './sledcza.ts';
import { tydzienWyscigow } from './wyscigi.ts';
import { tydzienReferendum } from './referenda.ts';
import { spolkiNaStart, tydzienSpolek } from './spolki.ts';
import { organizacjeNaStart, tydzienOrganizacji } from './organizacje.ts';
import { tydzienKryzysu } from './kryzysy.ts';
import { dyplomacjaNaStart, tydzienDyplomacji } from './dyplomacja.ts';
import { dawneUrzedyNaStart, tydzienSeniorow } from './seniorzy.ts';
import { tydzienBilansu } from './bilans.ts';
import { dniDoInnych, tydzienKampanii } from './kampanie.ts';
import { tydzienGlowy } from './glowa.ts';
import { NAZWY_WYBOROW } from './wyniki.ts';
import { ludnoscStartowa, przesunLudnosc } from './ludnosc.ts';
import { tydzienMediow, tydzienRzecznikow } from './media.ts';
import { tydzienWstrzasow } from './wstrzasy.ts';
import { tydzienFabul } from './fabuly.ts';
import { tydzienEpok } from './epoki.ts';
import { tydzienSlow } from './slowa.ts';
import { tydzienWiezi } from './wiezi.ts';
import { tydzienRywali } from './rywale.ts';
import { tydzienNastepcy } from './nastepca.ts';
import { tydzienStrategii } from './strategia.ts';
import { tydzienKomisji } from './komisje.ts';
import { tydzienReform } from './reformy.ts';
import { tydzienRocznika } from './roczniki.ts';
import { tydzienOsiagniec } from './osiagniecia.ts';
import { zastosujScenariusz } from './scenariusze.ts';
import { tydzienProjektow } from './projekty.ts';
import { tydzienDelegacji } from './delegacja.ts';
import { tydzienCelow, tydzienGrafiku } from './grafik.ts';
import { bledyNowejPartii, nazwiskaZajete, noweRuchy, relacjaStartowa, sztabTygodnia, tydzienPartii, utworzPartie, zDoswiadczeniem, type NowaPartiaDane } from './partieGry.ts';
import { losujPolityka, obsadzIzbe, osoba, tydzienLudzi, uzupelnijZaplecze, zacznij } from './osoby.ts';
import { powolajRzad, tydzienMarszalkow, tydzienRzadu, wybierzMarszalka } from './rzad.ts';
import { dodajSprawe, noweSprawy, sprawaGlosowania, sprawyPoTerminie } from './sprawy.ts';
import { ileNaBiurku, NIE_POCZEKA, odsiej, tempoGry, zawszeDlaLidera, type Tempo } from './sztab.ts';
import { tydzienWiesci } from './wiesci.ts';
import { CO_ILE_POSIEDZENIE, szefRzadu, tydzienDrukow } from './ustawy.ts';
import { dniDoWyborow, faza } from './skutki.ts';
import { bladPracowni, publikujSondaze, srednia } from './sondazeGry.ts';
import { faleNaStart, tydzienSpoleczenstwa } from './spoleczenstwo.ts';
import { grajace, nazwaOsoby, ogranicz, partia, WERSJA_STANU, zapisz, type Partia, type Polityk, type StanGry, type Swiat } from './stan.ts';
import { dzienDebat, probyDebaty } from './debaty.ts';
import { tydzienInterakcji } from './interakcje.ts';
import { samorzadNaStart, tydzienSamorzadu } from './samorzad.ts';
import { tydzienGwiazd } from './gwiazdy.ts';
import { pustaUnia, ROZMOWY_W_TYGODNIU, tydzienUnii, uniaNaStart } from './unia.ts';
import { obsadzZarzad, posiedzeniaZarzadow } from './zarzad.ts';
import { noweWydarzenia, poTerminie } from './wydarzenia.ts';
import { budzetNaStart, porzadekObradTygodnia, prowadziNaObrady, tydzienBudzetu } from './posiedzenie.ts';
import { tydzienRozpedu } from './rozped.ts';
import { tydzienDawnychSpraw } from './dawneSprawy.ts';
import { pustePrzeplywy, tydzienPrzeplywow, zmianaPokolen } from './przeplywy.ts';
import { tydzienMow } from './wystapienia.ts';
import { obsadzKancelarie } from './kancelaria.ts';

export type Start = { /** Inny pierwszy dzień, np. po rozłamie albo skandalu. */ scenariusz?: string } & ({ rodzaj: 'istniejaca'; partia: string; lider?: Pick<Polityk, 'imie' | 'nazwisko' | 'plec'> } | { rodzaj: 'nowa'; partia: Omit<NowaPartiaDane, 'id'> });
const ID_NOWEJ = 'moja-partia';

export function nowaGra(w: Swiat, ziarno: string, start: Start): StanGry {
  const { t } = w;
  const m = zbudujModel(t.model, t.parametryModelu);
  const branza = Object.fromEntries(m.partie.map((p) => [p, bladPracowni(w, { ziarno }, p)]));
  const partie: Partia[] = [];
  for (const d of t.partie) {
    // Struktury są gęstsze tam, gdzie partia ma więcej wyborców
    const sila = t.swiat.wojewodztwa.map((v) => { const j = w.jednostkiWoj.get(v.id)!; return j.reduce((a, x) => a + t.model.lokalny[x]![m.indeks.get(d.id)!]!, 0) / j.length; });
    const sr = sila.reduce((a, b) => a + b, 0) / sila.length;
    partie.push({
      id: d.id, nazwa: d.nazwa, skrot: d.skrot, kolor: d.kolor, linia: d.linia, styl: d.styl, lider: losujPolityka(w, ziarno, `start/${d.id}`, nazwiskaZajete(partie)),
      nowa: false, zarejestrowana: true, wniosek: null, podpisyPartii: 0, podpisy: {}, znajomosc: 100, czlonkowie: d.czlonkowie,
      struktury: Object.fromEntries(t.swiat.wojewodztwa.map((v, i) => [v.id, ogranicz(Math.round(d.struktury * Math.exp(0.5 * (sila[i]! - sr))), 0, 95)])),
      kasa: d.kasa, kredyt: 0, subwencja: d.subwencja, wydatkiKampanii: 0, dni: t.parametry.dniLidera, sztab: t.parametry.sztabBaza, ostatnio: {}, obietnice: [], relacje: {}, zarzad: {}, frakcje: [], zaplecze: { mlodziez: 0, prasa: 0, eksperci: 0 },
    });
  }
  const s: StanGry = {
    przeplywy: pustePrzeplywy(), rozped: {}, boomy: [], boomyMinione: [], slady: [], relacjeMediow: {}, wiadomosci: [], unia: pustaUnia(),
    samorzad: { naListy: [], doGlowy: null, dogrywki: [], koniec: '', data: null, jednostki: {}, namiestnicy: {}, szefRzadu: '', opieka: [], kandydaci: {}, bezKoalicji: [], kampania: 1, terminy: [], wyniki: null, indeks: 1, historia: {} },
    wersja: WERSJA_STANU, ziarno, data: t.kraj.start, tydzien: 0, dzien: 0, gracz: start.rodzaj === 'istniejaca' ? start.partia : ID_NOWEJ, partie,
    nastroje: nastrojeStartowe(m, t.kraj.rzad, m.partie.map((p) => branza[p]!), t.kraj.listy), branza,
    spoleczenstwo: {
      problemy: Object.fromEntries(t.problemy.map((p) => [p.id, { poziom: p.start, uwaga: 0.35 * p.start, regiony: t.swiat.wojewodztwa.map(() => 0) }])), fale: [], minione: {},
      grupy: Object.fromEntries(t.grupy.map((g) => [g.id, g.start])), opinie: t.model.typy.map(() => t.model.osie.map(() => 0)), typy: t.model.typy.map(() => 0),
      antysystem: 50, polaryzacja: 60, makro: Object.fromEntries(Object.entries(t.swiat.makro).map(([k, v]) => [k, v.start])),
    },
    ludnosc: ludnoscStartowa(w), rzad: { udzial: { ...t.kraj.rzad }, programy: [], premier: '', ministrowie: {}, priorytety: {}, postulaty: [], umowa: {}, zadowolenie: {}, od: 0, ustepuje: false, proces: null, expose: null, wykonawcy: null },
    parlament: { kadencja: t.kraj.kadencja, od: t.kraj.ustroj.poczatek, koniec: t.kraj.koniecKadencji, marszalkowie: [null, null], wicemarszalkowie: [[], []], komisje: {}, przewodniczacy: {}, grupy: {}, druki: [], numerDruku: 0, numer: 0, pelnySklad: [0, 0], sledcza: null, absolutorium: null, stanowiska: {}, dyscyplina: 1, glosowania: [], wnioski: {} },
    glowa: { ...losujPolityka(w, ziarno, 'glowa', nazwiskaZajete(partie)), partia: t.kraj.ustroj.glowaPanstwa.partia, do: t.kraj.ustroj.glowaPanstwa.koniec, kadencja: t.kraj.ustroj.glowaPanstwa.kadencja, kancelaria: {} },
    trybunal: { sedziowie: [], prezes: null, sprawy: [], wyroki: [], odroczone: [], numer: 0, badane: [], prosby: {}, wybor: null }, sady: { numer: 0, sprawy: [], archiwum: [], bezSubwencji: {}, uchybienia: {} },
    osoby: [], sprawy: [], zmianyRegul: [], plan: { id: 'rowno', budzet: null, lider: true }, raporty: [], archiwum: [], sondaze: [], wewnetrzne: [], aktywne: [], kolejka: [], ostatnieWydarzenia: {}, opoznione: [], rozglos: {}, debaty: [],
    media: { temat: t.problemy[0]!.id, naglowki: [] }, mowy: [], kronika: [], kampanie: {}, wyniki: [], wieczory: [], porozumienia: { parlament: [], samorzad: [], unia: [] }, oferty: [], rozmowy: [],
    wybory: { data: null, komitety: [], niezarejestrowane: [], bloki: [], pakt: true, wynik: null }, historia: [], wyjasnienie: [],
    wyscigi: {}, referenda: { trwa: null, archiwum: [], ostatnie: -999 }, spolki: { polityka: 'fachowcy', lista: {}, afery: [] }, organizacje: {}, kryzys: null, kryzysy: [], seniorzy: [],
    dyplomacja: { relacje: {}, ambasadorowie: {}, nabor: 'mieszani', wnioski: [], wizyty: [], akty: [], numer: 0, ostatnio: {} }, bilans: { obietnice: [], kadencje: [] }, automat: { poprawki: true, spolki: true, dyplomacja: true },
  };
  for (const p of s.partie) for (const q of s.partie) if (p !== q) p.relacje[q.id] = relacjaStartowa(w, s, p.id, q.id);
  s.trybunal = skladStartowy(w, s);
  parlamentNaStart(w, s);
  samorzadNaStart(w, s);
  uniaNaStart(w, s);
  if (start.rodzaj === 'nowa') {
    const bledy = bledyNowejPartii(w, s.partie, start.partia);
    if (bledy.length) throw new Error(bledy.join(' '));
    utworzPartie(w, s, { ...start.partia, lider: zDoswiadczeniem(w, start.partia.lider), id: ID_NOWEJ });
    zapisz(s, 'partie', `${nazwaOsoby(start.partia.lider)} ogłasza powstanie nowej partii: ${start.partia.nazwa}.`, ID_NOWEJ, true);
  } else {
    if (!grajace(w, s).some((p) => p.id === start.partia)) throw new Error(`Nie można prowadzić partii ${start.partia}`);
    const p = partia(s, start.partia);
    if (start.lider) p.lider = { ...p.lider, ...start.lider };
    zapisz(s, 'partie', `Na czele partii ${p.nazwa} staje ${nazwaOsoby(p.lider)}.`, p.id, true);
  }
  uzupelnijZaplecze(w, s);
  dawneUrzedyNaStart(w, s);
  s.spolki = spolkiNaStart(w, s);
  organizacjeNaStart(w, s);
  dyplomacjaNaStart(w, s);
  obsadzKluby(w, s, true);
  for (const p of grajace(w, s)) { obsadzZarzad(s, p); obsadzFrakcje(w, s, p); }
  for (const p of s.partie) { p.sztab = sztabTygodnia(w, p); if (p.id !== t.kraj.zbiorcza) zacznij(p.lider, `lider partii ${p.skrot}`, s.data); }
  faleNaStart(w, s);
  for (const d of t.wydarzenia) if (d.naStart) s.aktywne.push({ klucz: `${d.id}/start`, id: d.id, partia: s.gracz, tydzien: 0, termin: d.terminTygodni });
  publikujSondaze(w, s, poparcieTeraz(w, s), 1);
  for (const p of grajace(w, s)) p.zaplecze = zapleczeStartowe(p.nowa ? 0 : srednia(w, s)[p.id] ?? 0);
  tydzienMediow(w, s, {});
  zapiszHistorie(w, s);
  s.samouczek = 0;
  zastosujScenariusz(w, s, start.scenariusz);
  tydzienRocznika(w, s);
  { const p = partia(s, s.gracz), n = dlugoscTury(w, s).pewne; p.dni *= n; p.sztab *= n; }
  zapisz(s, 'rzad', `Urząd ${w.t.kraj.ustroj.glowaD} sprawuje ${nazwaOsoby(s.glowa)} (${partia(s, s.glowa.partia).skrot}), a rządem kieruje ${nazwaOsoby(osoba(s, s.rzad.premier)!.o)} (${partia(s, szefRzadu(s)).skrot}).`, undefined, true);
  return s;
}

/** Izby, rząd i funkcje z dnia startu: liczby z danych, ludzie zmyśleni. */
function parlamentNaStart(w: Swiat, s: StanGry): void {
  const { kraj, swiat, partie, komisje } = w.t;
  const u = kraj.ustroj;
  const razem = [...w.okregi(s).values()].reduce((a, b) => a + b, 0);
  const kluby = Object.fromEntries(partie.filter((p) => p.id !== kraj.zbiorcza).map((p) => [p.id, swiat.kluby[p.klub] ?? 0]));
  kluby[kraj.zbiorcza] = razem - Object.values(kluby).reduce((a, b) => a + b, 0);
  obsadzIzbe(w, s, 0, kluby, u.poczatek, 'start');
  obsadzIzbe(w, s, 1, u.drugaIzba, u.poczatek, 'start');
  for (const izba of [0, 1] as const) s.osoby.filter((o) => o.partia === kraj.zbiorcza && o.izba === izba).slice(0, u.niezrzeszeniZaRzadem[izba]).forEach((o) => { o.zaRzadem = true; });
  const m = (id: string): number => kluby[id] ?? 0;
  powolajRzad(w, s, Object.keys(kraj.rzad).sort((a, b) => kraj.rzad[b]! - kraj.rzad[a]! || m(b) - m(a)), {}, true);
  s.nastroje = { ...s.nastroje, rzad: { ...kraj.rzad } };
  s.rzad.udzial = { ...kraj.rzad };
  // Rząd działa od początku kadencji
  s.rzad.od = -Math.round((Date.parse(s.data) - Date.parse(u.poczatek)) / 604_800_000);
  for (const izba of [0, 1] as const) wybierzMarszalka(w, s, izba, u.marszalkowie[izba], true);
  obsadzFunkcje(w, s);
  for (const k of komisje) if (u.komisje[k.id]) s.parlament.komisje[k.id] = u.komisje[k.id]!;
  s.kronika = [];
  zacznij(s.glowa, u.glowa, dodajMiesiace(u.glowaPanstwa.koniec, -12 * (ordynacjaTypu(w.t.reguly, u.wyboryGlowy, s.data, 'dwie-tury').kadencjaLat ?? 5)));
  obsadzKancelarie(w, s);
  budzetNaStart(w, s);
}

const poparcieTeraz = (w: Swiat, s: StanGry) => {
  const m = w.model(s);
  const { n, t } = nastrojeWyborcze(w, s);
  return policzPoparcie(m, skutkiLacznie(m, n, t), w.t.kraj.listy);
};
function zapiszHistorie(w: Swiat, s: StanGry): void {
  s.historia.push({ tydzien: s.tydzien, data: s.data, sondaze: { ...srednia(w, s) }, problemy: Object.fromEntries(Object.entries(s.spoleczenstwo.problemy).map(([k, v]) => [k, Math.round(v.poziom * 10) / 10])), antysystem: s.spoleczenstwo.antysystem, ocenaRzadu: s.nastroje.ocenaRzadu });
}

/** Ostatni tydzień przed wyborami prezydenckimi, samorządowymi i europejskimi też toczy się dzień po dniu. */
const FINISZ = 7;
const finisz = (s: StanGry): boolean => { const d = dniDoInnych(s); return d <= FINISZ; };
export const turaDzienna = (w: Swiat, s: StanGry): boolean => dniDoWyborow(s) <= w.t.parametry.dniKampaniiCodziennie || finisz(s);

/** Kończy turę. Zwraca nowy stan, a stary zostawia bez zmian. `wyjasniaj` dolicza rozkład zmian na przyczyny. */
export function tura(w: Swiat, stan: StanGry, o: { wyjasniaj?: boolean } = {}): StanGry {
  const s = kopia(stan);
  przebiegTury(w, s, o);
  return s;
}
function kopia(stan: StanGry): StanGry {
  const s = JSON.parse(JSON.stringify(stan)) as StanGry;
  // Kopia ma nowe tablice, a pamięć podręczna modelu rozpoznaje ludność po tablicy
  s.ludnosc.uprawnieni = stan.ludnosc.uprawnieni;
  s.ludnosc.sklad = stan.ludnosc.sklad;
  return s;
}

/** Zmienia podany stan. Dla symulacji, które nie potrzebują poprzedniego. */
export function przebiegTury(w: Swiat, s: StanGry, o: { wyjasniaj?: boolean } = {}): void {
  s.wieczory = [];
  if (faza(s) === 'po') { nowaKadencja(w, s); tydzien(w, s, o, false); return; }
  const dziennie = turaDzienna(w, s);
  if (dziennie) {
    s.data = dodajDni(s.data, 1);
    s.dzien += 1;
    const ja = partia(s, s.gracz);
    // Dwa dni zostają z początku tygodnia, resztę lider dostaje co drugi dzień. Razem tyle samo, ile liderzy innych partii
    if (s.dzien % 2 === 1 && s.dzien < 2 * (w.t.parametry.dniLidera - 2)) ja.dni = Math.min(3, ja.dni + 1);
    if (s.wybory.data && s.data >= s.wybory.data) { dzienWyborow(w, s); return; }
    dzienDebat(w, s, (x) => dodajSprawe(s, x));
    if (s.dzien === 3 || s.dzien === 5) { probyDebaty(s); ruchSztabu(w, s, 0.3); }
    // Na finiszu pracownie badają bez przerwy, a dwa dni przed głosowaniem ukazują się ostatnie sondaże przed ciszą
    const zostalo = dniDoWyborow(s);
    if (zostalo === 2) publikujSondaze(w, s, poparcieTeraz(w, s), 1, 'final'); else if (s.dzien === 4) publikujSondaze(w, s, poparcieTeraz(w, s), 0.5, 'srodek');
    // Dzień innych wyborów zawsze kończy tydzień, żeby wyniki przyszły jeszcze tego wieczoru
    if (s.dzien < 7 && !dzisWybory(s)) return;
    s.dzien = 0;
  } else {
    // Nie wolno przeskoczyć początku kampanii codziennej ani dnia wyborów
    const krok = Math.max(1, Math.min(7, s.wybory.data ? dniDoWyborow(s) - w.t.parametry.dniKampaniiCodziennie : 7, dniDoInnych(s) - FINISZ));
    s.data = dodajDni(s.data, krok);
  }
  tydzien(w, s, o, dziennie);
}

const dzisWybory = (s: StanGry): boolean => [s.samorzad.data, s.unia.dataWyborow, s.glowa.wybory?.druga?.data ?? s.glowa.wybory?.data, ...s.samorzad.terminy.flatMap((t) => (t.powszechne ? [t.data] : []))].includes(s.data);

const punktOdniesienia = (w: Swiat, s: StanGry) => ({ m: w.model(s), ...nastrojeWyborcze(w, s) });
/** Skąd się wzięła zmiana poparcia gracza od podanego punktu. To najdroższy rachunek w turze, więc robi się go raz, a nie co tydzień. */
function wyjasnij(w: Swiat, s: StanGry, przed: ReturnType<typeof punktOdniesienia>): void {
  const m = w.model(s);
  const po = nastrojeWyborcze(w, s);
  if (m.P !== przed.m.P) return;
  const i = m.indeks.get(s.gracz)!;
  const x = wyjasnijZmiane(m, przed.n, po.n, w.t.kraj.listy, { taktykaA: przed.t, taktykaB: po.t, kroki: 1 });
  s.wyjasnienie = [...x.wklady].map(([przyczyna, v]) => ({ przyczyna, punkty: 100 * v[i]! })).filter((y) => Math.abs(y.punkty) >= 0.005).sort((a, b) => Math.abs(b.punkty) - Math.abs(a.punkty));
}

function tydzien(w: Swiat, s: StanGry, o: { wyjasniaj?: boolean }, dziennie: boolean): void {
  const nowa = (x: Parameters<typeof dodajSprawe>[1]): void => dodajSprawe(s, x);
  const przed = o.wyjasniaj ? punktOdniesienia(w, s) : null;
  // 1. Partie prowadzone przez komputer i rząd
  for (const p of grajace(w, s)) if (p.id !== s.gracz) ruchKomputera(w, s, p);
  probyDebaty(s);
  ruchSztabu(w, s, dziennie ? 0.4 : 1);
  ruchParlamentu(w, s);

  s.tydzien += 1;
  s.nastroje = nastepnyTydzien(w.model(s), s.nastroje, s.ziarno);
  // 2. Sprawy bez odpowiedzi, debata, nowe wydarzenia
  poTerminie(w, s);
  sprawyPoTerminie(w, s);
  tydzienDrukow(w, s, { druk: (d) => sprawaGlosowania(w, s, d) });
  tydzienRzadu(w, s);
  tydzienBudzetu(w, s);
  tydzienMow(w, s);
  tydzienSledczej(w, s, nowa);
  tydzienReferendum(w, s);
  tydzienWyscigow(w, s, nowa);
  tydzienKryzysu(w, s, nowa);
  tydzienKampanii(w, s, nowa);
  tydzienGlowy(w, s);
  dzienDebat(w, s, nowa);
  tydzienTrybunalu(w, s, nowa);
  tydzienSadow(w, s, nowa);
  noweWydarzenia(w, s);
  tydzienWiesci(w, s);
  tydzienOrganizacji(w, s, nowa);
  tydzienSpolek(w, s, nowa);
  tydzienDyplomacji(w, s, nowa);
  tydzienSeniorow(w, s);
  tydzienWstrzasow(w, s, nowa);
  tydzienFabul(w, s, nowa);
  tydzienEpok(w, s, nowa);
  tydzienSlow(w, s, nowa);
  // 3. Społeczeństwo, gospodarka, ludność, nowe ruchy
  const poziomy = Object.fromEntries(Object.entries(s.spoleczenstwo.problemy).map(([k, v]) => [k, v.poziom]));
  tydzienSpoleczenstwa(w, s);
  if (s.tydzien % 13 === 0) s.ludnosc = przesunLudnosc(w, s.ludnosc, 0.25);
  noweRuchy(w, s);
  tydzienSamorzadu(w, s, nowa);
  tydzienGwiazd(w, s, nowa);
  tydzienProjektow(w, s, nowa);
  tydzienUnii(w, s, nowa);
  tydzienDelegacji(w, s);
  tydzienInterakcji(w, s, nowa);
  tydzienFrakcji(w, s, nowa);
  posiedzeniaZarzadow(w, s, nowa);
  tydzienWiezi(w, s);
  tydzienRywali(w, s);
  tydzienNastepcy(s);
  const chetni = tydzienLudzi(w, s);
  rozlamy(w, s);
  tydzienUpadkow(w, s);
  obsadzKluby(w, s);
  tydzienMarszalkow(w, s);
  if (s.tydzien % 13 === 0) for (const izba of [0, 1] as const) obsadzWicemarszalkow(w, s, izba);
  noweSprawy(w, s, chetni);
  // 4. Kasy i struktury partii, terminy wyborcze
  for (const p of grajace(w, s)) {
    tydzienPartii(w, s, p);
    if (dziennie && p.id === s.gracz) p.dni = Math.min(p.dni, 2);
    // Zwykła praca kół w kampanii: podpisy zbierają się powoli także bez osobnej akcji
    if (faza(s) === 'kampania' && p.zarejestrowana && !s.wybory.komitety.length) dodajPodpisy(w, s, p, Math.round(podpisyZAkcji(w, p) * 0.3));
  }
  tydzienGrafiku(w, s);
  tydzienCelow(w, s, nowa);
  tydzienRozmow(w, s);
  tydzienStrategii(w, s);
  tydzienKomisji(w, s);
  tydzienReform(w, s);
  tydzienBilansu(s);
  kalendarzWyborow(w, s);
  rejestracjaList(w, s);
  // 5. Sondaże i media
  publikujSondaze(w, s, poparcieTeraz(w, s), faza(s) === 'kampania' ? 0.8 : 0.4);
  tydzienRozpedu(w, s, nowa);
  tydzienDawnychSpraw(w, s, grajace(w, s), nowa);
  tydzienPrzeplywow(w, s, nowa);
  zmianaPokolen(w, s);
  tydzienRzecznikow(w, s);
  tydzienMediow(w, s, poziomy);
  zapiszHistorie(w, s);
  tydzienRocznika(w, s);
  tydzienOsiagniec(w, s);
  // Zapis nie może rosnąć bez końca: stare badania i drobne wpisy nie są już potrzebne
  if (s.sondaze.length > 240) s.sondaze = s.sondaze.slice(-160);
  if (s.kronika.length > 900) s.kronika = s.kronika.filter((k, i) => k.wazne || i > s.kronika.length - 500);
  if (przed) wyjasnij(w, s, przed);
}

const OSTATNIE_DNI = 3;
/** Ile posiedzeń najwyżej może minąć między przystankami. */
const POSIEDZEN: Record<Tempo, number> = { wazne: 5, zwykle: 4, wszystko: 1 };
/**
 * Najdłuższa możliwa tura w krokach (tygodniach albo dniach). `pewne`: do najbliższego posiedzenia, i na tyle gracz dostaje czasu lidera i sztabu.
 * Gdy dużo się dzieje, tura kończy się po jednym posiedzeniu, a gdy jest spokój, trwa kilka.
 */
export function dlugoscTury(w: Swiat, s: StanGry): { ile: number; dni: boolean; pewne: number } {
  const rowna = (ile: number, dni = false): { ile: number; dni: boolean; pewne: number } => ({ ile, dni, pewne: ile });
  if (faza(s) === 'po') return rowna(1);
  if (turaDzienna(w, s)) {
    const zostalo = Math.min(dniDoWyborow(s), dniDoInnych(s));
    return rowna(zostalo > OSTATNIE_DNI ? Math.min(4, zostalo - OSTATNIE_DNI) : 1, true);
  }
  // Kampania płynie po dwa tygodnie, a od ostatniego miesiąca po jednym
  if (faza(s) === 'kampania') return rowna(tempoGry(s) !== 'wszystko' && dniDoWyborow(s) > 30 ? 2 : 1);
  // Głosowania zapadają na początku tygodnia podzielnego przez trzy, więc tura kończy się tuż przed nimi: gracz siada do gotowego porządku obrad
  const pewne = CO_ILE_POSIEDZENIE - ((s.tydzien + 1) % CO_ILE_POSIEDZENIE);
  return { ile: pewne + CO_ILE_POSIEDZENIE * (POSIEDZEN[tempoGry(s)] - 1), dni: false, pewne };
}
/** Głosowania, dla których warto zatrzymać czas. Partia bez mandatów czeka tylko na własny projekt. */
const waznePunkty = (w: Swiat, s: StanGry) => {
  const naSali = prowadziNaObrady(s);
  return porzadekObradTygodnia(w, s).filter((p) => p.wazny && (naSali || s.parlament.druki.find((d) => d.id === p.druk)?.kto === s.gracz));
};
/** Tura gracza: kilka tygodni albo dni naraz. Kończy się tym wcześniej, im więcej się dzieje. */
export function turaGracza(w: Swiat, stan: StanGry): { stan: StanGry; krokow: number } {
  const { ile, dni, pewne } = dlugoscTury(w, stan);
  const s = kopia(stan);
  const ja = (): Partia => partia(s, s.gracz);
  // Czas lidera i sztabu na najbliższe posiedzenie rozkłada się na tygodnie, żeby stały plan nie zużył wszystkiego w pierwszym
  const zapas = { dni: ja().dni, sztab: ja().sztab };
  const przed = faza(s) === 'po' ? null : punktOdniesienia(w, s);
  const znane = new Set([...stan.aktywne, ...stan.sprawy].map((x) => x.klucz));
  const nowe = (): (StanGry['sprawy'][number] | StanGry['aktywne'][number])[] => [...s.aktywne, ...s.sprawy].filter((x) => !znane.has(x.klucz));
  const uroczystosci = (x: StanGry): number => x.uroczystosci?.at(-1)?.numer ?? 0;
  let i = 0;
  while (i < ile) {
    const [f, kadencja, codziennie] = [faza(s), s.parlament.kadencja, turaDzienna(w, s)];
    const kampanii = Object.keys(s.kampanie).length;
    if (!dni && i < pewne) {
      const p = ja();
      const [d, z] = [Math.ceil(zapas.dni / (pewne - i)), Math.ceil(zapas.sztab / (pewne - i))];
      [p.dni, p.sztab] = [d, z];
      zapas.dni -= d; zapas.sztab -= z;
    }
    // To, czego gracz jeszcze nie widział, nie może przepaść po drodze
    for (const x of nowe()) if (!NIE_POCZEKA.test(x.klucz)) x.termin = Math.max(x.termin, s.tydzien + 2);
    for (const o of s.oferty) if (!stan.oferty.some((q) => q.od === o.od && q.arena === o.arena)) o.termin = Math.max(o.termin, s.tydzien + 2);
    przebiegTury(w, s);
    i++;
    odsiej(w, s, znane);
    if (!dni && i <= pewne) zapas.dni -= Math.max(0, w.t.parametry.dniLidera - ja().dni);
    if (s.wieczory.length || uroczystosci(s) !== uroczystosci(stan) || faza(s) !== f || s.parlament.kadencja !== kadencja || turaDzienna(w, s) !== codziennie || Object.keys(s.kampanie).length > kampanii) break;
    const czeka = nowe();
    if (dni) { if (czeka.length) break; continue; }
    // Ostatni tydzień na sprawę, która nie poczeka
    if (czeka.some((x) => NIE_POCZEKA.test(x.klucz) && x.termin <= s.tydzien + 1)) break;
    if (i >= ile) break;
    // Cudza ustawa z niepewnym wynikiem nie zatrzymuje czasu zaraz po poprzednim przystanku. Zawsze zatrzymują go wotum, absolutorium i własna ustawa opozycji: rząd ma ich na każdym posiedzeniu kilka
    if (waznePunkty(w, s).some((p) => (i > pewne || tempoGry(s) === 'wszystko' || p.druk === null || (!s.rzad.udzial[s.gracz] && s.parlament.druki.find((d) => d.id === p.druk)?.kto === s.gracz)))) break;
    if ((s.tydzien + 1) % CO_ILE_POSIEDZENIE) continue;
    // Na posiedzeniu: tura kończy się wcześniej, gdy czeka kilka dużych spraw albo od dwóch miesięcy leży pełne biurko
    const duze = czeka.filter((x) => 'typ' in x && zawszeDlaLidera(x)).length;
    if (s.oferty.length > stan.oferty.length || duze > 1 || (i > pewne + CO_ILE_POSIEDZENIE && czeka.length >= Math.min(3, ileNaBiurku(s)))) break;
  }
  if (!turaDzienna(w, s) && faza(s) !== 'po') {
    const t = dlugoscTury(w, s);
    ja().dni *= t.pewne; ja().sztab *= t.pewne;
    s.unia.rozmowy = -(t.pewne - 1) * ROZMOWY_W_TYGODNIU;
    for (const x of nowe()) if (!NIE_POCZEKA.test(x.klucz)) x.termin = Math.max(x.termin, s.tydzien + t.ile + 1);
    for (const o of s.oferty) if (!stan.oferty.some((q) => q.od === o.od && q.arena === o.arena)) o.termin = Math.max(o.termin, s.tydzien + t.ile + 1);
  }
  if (przed && faza(s) !== 'po') wyjasnij(w, s, przed);
  return { stan: s, krokow: i };
}

/** Dlaczego tura skończyła się właśnie teraz: coś wymaga uwagi gracza. */
export function powodPauzy(w: Swiat, przed: StanGry, s: StanGry): string | null {
  if (faza(s) === 'po') return 'Głosowanie zakończone.';
  if (s.wieczory.length) return 'Zamykają się lokale wyborcze. Zaczyna się wieczór wyborczy.';
  if ((s.uroczystosci?.at(-1)?.numer ?? 0) !== (przed.uroczystosci?.at(-1)?.numer ?? 0)) return s.uroczystosci!.at(-1)!.rodzaj === 'glowa' ? 'Zaprzysiężenie głowy państwa.' : 'Zaprzysiężenie nowego rządu.';
  if (s.aktywne.some((a) => !przed.aktywne.some((b) => b.klucz === a.klucz))) return 'Nowe wydarzenie czeka na decyzję.';
  if (s.sprawy.some((a) => !przed.sprawy.some((b) => b.klucz === a.klucz))) return `Do decyzji: ${s.sprawy.find((a) => !przed.sprawy.some((b) => b.klucz === a.klucz))!.tytul}.`;
  if (s.parlament.kadencja !== przed.parlament.kadencja) return 'Zaczyna się nowa kadencja.';
  if (s.aktywne.some((a) => a.termin <= s.tydzien + dlugoscTury(w, s).pewne)) return 'W tej turze mija termin decyzji.';
  const wazny = waznePunkty(w, s)[0];
  if (wazny) return `Zaczyna się posiedzenie. Głosowanie: ${wazny.tytul}.`;
  if (s.oferty.some((o) => !przed.oferty.some((q) => q.od === o.od && q.arena === o.arena))) return 'Inna partia proponuje wspólną listę.';
  if (faza(s) !== faza(przed)) return 'Zarządzono wybory.';
  if (turaDzienna(w, s) && !turaDzienna(w, przed)) return 'Ostatnia prosta przed wyborami: od teraz tura to kilka dni, a na samym końcu jeden dzień.';
  for (const r of ['glowa', 'samorzad', 'unia'] as const) if (s.kampanie[r] && !przed.kampanie[r]) return `Zaczyna się kampania: ${NAZWY_WYBOROW[r].toLowerCase()}.`;
  if (partia(s, s.gracz).kasa < 0 && partia(przed, s.gracz).kasa >= 0) return 'Partia ma pustą kasę.';
  const nowe = s.kronika.filter((k) => k.tydzien > przed.tydzien || (k.tydzien === s.tydzien && k.data > przed.data)).find((k) => k.wazne && dotyczyGracza(s, k));
  return nowe ? nowe.tekst : null;
}
/** Cudze sprawy nie przerywają przewijania, chyba że zmieniają układ sił w kraju. */
const dotyczyGracza = (s: StanGry, k: StanGry['kronika'][number]): boolean => k.partia === undefined || k.partia === s.gracz || k.rodzaj === 'wybory' || (k.rodzaj === 'rzad' && /rząd|koalicj/i.test(k.tekst));
export const mandatyRazem = (w: Swiat, s: StanGry): number => { const x = w.ordynacjaList(s).sklad; return x.typ === 'stala' ? x.liczba : [...w.okregi(s).values()].reduce((a, b) => a + b, 0); };
