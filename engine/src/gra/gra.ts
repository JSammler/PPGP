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
import { rozstrzygnijSprawe } from './sprawy.ts';
import { zdecyduj } from './wydarzenia.ts';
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
import { CO_ILE_POSIEDZENIE, szefRzadu, tydzienDrukow } from './ustawy.ts';
import { dniDoWyborow, faza } from './skutki.ts';
import { bladPracowni, publikujSondaze, srednia } from './sondazeGry.ts';
import { faleNaStart, tydzienSpoleczenstwa } from './spoleczenstwo.ts';
import { grajace, nazwaOsoby, ogranicz, partia, WERSJA_STANU, zapisz, znajdz, type Partia, type Polityk, type StanGry, type Swiat } from './stan.ts';
import { dzienDebat, probyDebaty } from './debaty.ts';
import { tydzienInterakcji } from './interakcje.ts';
import { samorzadNaStart, tydzienSamorzadu } from './samorzad.ts';
import { tydzienGwiazd } from './gwiazdy.ts';
import { pustaUnia, ROZMOWY_W_TYGODNIU, tydzienUnii, uniaNaStart } from './unia.ts';
import { obsadzZarzad, posiedzeniaZarzadow } from './zarzad.ts';
import { noweWydarzenia, poTerminie } from './wydarzenia.ts';
import { budzetNaStart, porzadekObradTygodnia, tydzienBudzetu } from './posiedzenie.ts';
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
  { const p = partia(s, s.gracz), n = dlugoscTury(w, s).ile; p.dni *= n; p.sztab *= n; }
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
    ja.dni = Math.min(3, ja.dni + 1);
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

/** Ile kroków (tygodni albo dni) obejmie najbliższa tura gracza. Zwykle do następnego posiedzenia, w kampanii parlamentarnej tydzień, na finiszu trzy dni, a na samym końcu dzień. */
export function dlugoscTury(w: Swiat, s: StanGry): { ile: number; dni: boolean } {
  if (faza(s) === 'po') return { ile: 1, dni: false };
  if (turaDzienna(w, s)) {
    const zostalo = Math.min(dniDoWyborow(s), dniDoInnych(s));
    return { ile: zostalo > OSTATNIE_DNI ? Math.min(3, zostalo - OSTATNIE_DNI) : 1, dni: true };
  }
  if (s.szybko && faza(s) === 'przed') return { ile: 2 * CO_ILE_POSIEDZENIE - ((s.tydzien + 1) % CO_ILE_POSIEDZENIE), dni: false };
  // Głosowania zapadają na początku tygodnia podzielnego przez trzy, więc tura kończy się tuż przed nimi: gracz siada do gotowego porządku obrad
  return { ile: faza(s) === 'kampania' ? 1 : CO_ILE_POSIEDZENIE - ((s.tydzien + 1) % CO_ILE_POSIEDZENIE), dni: false };
}
const OSTATNIE_DNI = 3;
/** Sprawy związane z kalendarzem izb, wyborów albo cudzą decyzją. Na te gracz musi odpowiedzieć przed terminem, więc tura się na nich zatrzymuje. Pozostałe poczekają. */
const NIE_POCZEKA = /^(druk|rzad|misja|zaufanie|debata|glowa|glowa-druga|druga-miasta|unia\/(szczyt|rada|komisarz)|przywodztwo|kryzys|sedzia|sledcza|sad\/(wyborczy|finanse))\b/;

/** W szybkiej kadencji sztab sam załatwia drobne sprawy zwykłą odpowiedzią, a do lidera trafia to, co zmienia los partii. */
const DLA_LIDERA = /^(fabula|epoka|slowa|budzet|przywodztwo|kryzys|misja|zaufanie|oferta-rzadu|debata|glowa|sledcza|umowa|rzad|kryzys-opozycja|odplyw)$/;
function sztabDecyduje(w: Swiat, s: StanGry): void {
  let ile = 0;
  for (const x of [...s.sprawy]) if (!DLA_LIDERA.test(x.typ) && !NIE_POCZEKA.test(x.klucz) && rozstrzygnijSprawe(w, s, x.klucz, x.domyslna).ok) ile++;
  for (const a of [...s.aktywne]) {
    const z = znajdz(w.t.wydarzenia, a.id, 'wydarzenie');
    // Sztab wybiera to, co najmniej szkodzi partii
    const waga = (o: (typeof z.opcje)[number]): number => o.wyniki.reduce((q, x) => q + x.szansa * x.skutki.reduce((a, y) => a + ('kto' in y && y.kto === 'gracz' && 'delta' in y ? Number(y.delta) : 0), 0), 0);
    zdecyduj(w, s, a.klucz, z.opcje.map((o, i) => [waga(o), i] as const).sort((p, q) => q[0] - p[0])[0]![1]);
    ile++;
  }
  if (ile) zapisz(s, 'decyzja', `Sztab załatwia drobne sprawy: ${ile}.`, s.gracz);
}
/** Tura gracza: kilka tygodni albo dni naraz. Kończy się wcześniej, gdy coś naprawdę wymaga decyzji. */
export function turaGracza(w: Swiat, stan: StanGry): { stan: StanGry; krokow: number } {
  const { ile, dni } = dlugoscTury(w, stan);
  const s = kopia(stan);
  const ja = (): Partia => partia(s, s.gracz);
  // Czas lidera i sztabu na całą turę rozkłada się na tygodnie, żeby stały plan nie zużył wszystkiego w pierwszym
  const zapas = { dni: ja().dni, sztab: ja().sztab };
  const przed = faza(s) === 'po' ? null : punktOdniesienia(w, s);
  let i = 0;
  while (i < ile) {
    const [f, kadencja, codziennie] = [faza(s), s.parlament.kadencja, turaDzienna(w, s)];
    const kampanii = Object.keys(s.kampanie).length;
    const byly = new Set([...s.aktywne, ...s.sprawy].map((x) => x.klucz));
    if (!dni) {
      const p = ja();
      const [d, z] = [Math.ceil(zapas.dni / (ile - i)), Math.ceil(zapas.sztab / (ile - i))];
      [p.dni, p.sztab] = [d, z];
      zapas.dni -= d; zapas.sztab -= z;
    }
    przebiegTury(w, s);
    i++;
    if (s.szybko && !dni) sztabDecyduje(w, s);
    if (!dni) zapas.dni -= Math.max(0, w.t.parametry.dniLidera - ja().dni);
    if (s.wieczory.length || (s.uroczystosci?.at(-1)?.numer ?? 0) !== (stan.uroczystosci?.at(-1)?.numer ?? 0) || faza(s) !== f || s.parlament.kadencja !== kadencja || turaDzienna(w, s) !== codziennie || Object.keys(s.kampanie).length > kampanii) break;
    const nowe = s.sprawy.filter((x) => !byly.has(x.klucz));
    if (dni ? nowe.length || s.aktywne.some((x) => !byly.has(x.klucz)) : nowe.some((x) => NIE_POCZEKA.test(x.klucz) && x.termin <= s.tydzien + ile - i)) break;
    if (!dni && !s.szybko && i < ile && porzadekObradTygodnia(w, s).some((p) => p.wazny)) break;
  }
  if (!turaDzienna(w, s) && faza(s) !== 'po') {
    const n = dlugoscTury(w, s).ile;
    ja().dni *= n; ja().sztab *= n;
    s.unia.rozmowy = -(n - 1) * ROZMOWY_W_TYGODNIU;
    // Co pojawiło się po drodze, nie może przepaść, zanim gracz to zobaczy
    const znane = new Set([...stan.aktywne, ...stan.sprawy].map((x) => x.klucz));
    for (const x of [...s.aktywne, ...s.sprawy.filter((y) => !NIE_POCZEKA.test(y.klucz))]) if (!znane.has(x.klucz)) x.termin = Math.max(x.termin, s.tydzien + n + 1);
    for (const o of s.oferty) if (!stan.oferty.some((q) => q.od === o.od && q.arena === o.arena)) o.termin = Math.max(o.termin, s.tydzien + n + 1);
  }
  if (przed && faza(s) !== 'po') wyjasnij(w, s, przed);
  return { stan: s, krokow: i };
}

/** Powody, dla których przewijanie czasu się zatrzymuje: coś wymaga uwagi gracza. */
export function powodPauzy(w: Swiat, przed: StanGry, s: StanGry): string | null {
  if (faza(s) === 'po') return 'Głosowanie zakończone.';
  if (s.wieczory.length) return 'Zamykają się lokale wyborcze. Zaczyna się wieczór wyborczy.';
  if ((s.uroczystosci?.at(-1)?.numer ?? 0) !== (przed.uroczystosci?.at(-1)?.numer ?? 0)) return s.uroczystosci!.at(-1)!.rodzaj === 'glowa' ? 'Zaprzysiężenie głowy państwa.' : 'Zaprzysiężenie nowego rządu.';
  if (s.aktywne.some((a) => !przed.aktywne.some((b) => b.klucz === a.klucz))) return 'Nowe wydarzenie czeka na decyzję.';
  if (s.sprawy.some((a) => !przed.sprawy.some((b) => b.klucz === a.klucz))) return `Do decyzji: ${s.sprawy.find((a) => !przed.sprawy.some((b) => b.klucz === a.klucz))!.tytul}.`;
  if (s.parlament.kadencja !== przed.parlament.kadencja) return 'Zaczyna się nowa kadencja.';
  if (s.aktywne.some((a) => a.termin <= s.tydzien + dlugoscTury(w, s).ile)) return 'W tej turze mija termin decyzji.';
  const wazny = porzadekObradTygodnia(w, s).find((p) => p.wazny);
  if (wazny) return `Zaczyna się posiedzenie. Głosowanie: ${wazny.tytul}.`;
  if (s.oferty.some((o) => !przed.oferty.some((q) => q.od === o.od && q.arena === o.arena))) return 'Inna partia proponuje wspólną listę.';
  if (faza(s) !== faza(przed)) return 'Zarządzono wybory.';
  if (turaDzienna(w, s) && !turaDzienna(w, przed)) return 'Ostatnia prosta przed wyborami: od teraz tura to trzy dni, a na samym końcu jeden dzień.';
  for (const r of ['glowa', 'samorzad', 'unia'] as const) if (s.kampanie[r] && !przed.kampanie[r]) return `Zaczyna się kampania: ${NAZWY_WYBOROW[r].toLowerCase()}.`;
  if (partia(s, s.gracz).kasa < 0 && partia(przed, s.gracz).kasa >= 0) return 'Partia ma pustą kasę.';
  const nowe = s.kronika.filter((k) => k.tydzien > przed.tydzien || (k.tydzien === s.tydzien && k.data > przed.data)).find((k) => k.wazne && dotyczyGracza(s, k));
  return nowe ? nowe.tekst : null;
}
/** Cudze sprawy nie przerywają przewijania, chyba że zmieniają układ sił w kraju. */
const dotyczyGracza = (s: StanGry, k: StanGry['kronika'][number]): boolean => k.partia === undefined || k.partia === s.gracz || k.rodzaj === 'wybory' || (k.rodzaj === 'rzad' && /rząd|koalicj/i.test(k.tekst));
/** Przewija czas, aż coś się wydarzy, najwyżej `limit` tur. */
export function przewin(w: Swiat, stan: StanGry, limit = 6): { stan: StanGry; powod: string; tur: number } {
  let [s, tur] = [stan, 0];
  for (let i = 1; i <= limit; i++) {
    const { stan: n, krokow } = turaGracza(w, s);
    tur += krokow;
    const powod = powodPauzy(w, s, n);
    s = n;
    if (powod) return { stan: s, powod, tur };
  }
  return { stan: s, powod: 'Spokojne tygodnie: nic nie wymagało Twojej decyzji.', tur };
}

export const mandatyRazem = (w: Swiat, s: StanGry): number => { const x = w.ordynacjaList(s).sklad; return x.typ === 'stala' ? x.liczba : [...w.okregi(s).values()].reduce((a, b) => a + b, 0); };
