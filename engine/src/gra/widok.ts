/** To, co widzi gracz: sondaże, dane publiczne i sprawy własnej partii. Prawdziwego poparcia tu nie ma i nie wolno go dodać. */
import { widokUroczystosci } from './uroczystosci.ts';
import { charakter, stosunek } from './wiezi.ts';
import { widokFabul } from './fabuly.ts';
import { widokEpok } from './epoki.ts';
import { widokRywali } from './rywale.ts';
import { widokNastepcy } from './nastepca.ts';
import { widokStrategii } from './strategia.ts';
import { widokStudia } from './slowa.ts';
import { widokPoWyborach, widokProtestow, widokZaczepki } from './zaczepki.ts';
import { widokWstrzasow } from './wstrzasy.ts';
import { widokGrafiku } from './grafik.ts';
import { doGlosowaniaUE, wzorAktu } from './unia.ts';
import { mapaZSondazy, prognozuj } from '../prognoza.ts';
import { dodajDni } from '../kalendarz.ts';
import { ordynacja, regula } from '../reguly.ts';
import { kosztAkcji, kosztObietnic, liczbaRegulyPartii, limitWydatkow, maksKredyt, progPodpisow, przeszkoda } from './akcje.ts';
import { dlugoscTury, turaDzienna, mandatyRazem } from './gra.ts';
import { bloki, komitety, terminKampanii, zgloszenia } from './kampania.ts';
import { dniNaListy, naLiscieZ, NAZWY_AREN, progiAreny, ocenPropozycje, przeszkodaPorozumienia } from './listy.ts';
import { dataKampanii, dniMiedzy } from './kampanie.ts';
import { NAZWY_WYBOROW } from './wyniki.ts';
import { bilansTygodnia, PUNKTY_CECH, ZAKRES_CECH } from './partieGry.ts';
import { kosztProgramow, programyRzadu } from './rzad.ts';
import { dniDoWyborow, faza } from './skutki.ts';
import { srednia } from './sondazeGry.ts';
import { fazaFali, poziomRegionu, roznicaPogladow } from './spoleczenstwo.ts';
import { CECHY, grajace, nazwaOsoby, partia, wielkoscStruktur, znajdz, type StanGry, type Swiat } from './stan.ts';
import { budzetProgramow, CO_ILE_POSIEDZENIE, KONCOWE, szefRzadu } from './ustawy.ts';
import { przeszkodaInicjatywy } from './interakcje.ts';
import { BILANS_BUDZETU, LIMIT_BUDZETU } from './budzet.ts';
import { budzetSztabu } from './komputer.ts';
import { widokFrakcji } from './frakcje.ts';
import { FUNKCJE_ZARZADU, wplywZarzadu } from './zarzad.ts';
import { mandaty as mandatyIzby, osoba } from './osoby.ts';
import { TONY } from './kadencja.ts';
import { porzadekObradTygodnia, prowadziNaObrady } from './posiedzenie.ts';
import { widokPanstwa, stronaSali } from './widokParlamentu.ts';
import { widokMediow } from './media.ts';
import { widokPrzeplywow } from './przeplywy.ts';
import { tempoGry } from './sztab.ts';
import { widokRozpedu } from './rozped.ts';
import { wstawNazwy } from './wydarzenia.ts';
import type { Skutek, Wydarzenie } from './tresc.ts';

const zaokr = (x: number, n = 1): number => Math.round(x * 10 ** n) / 10 ** n;
/** `zmiana`: ani dobra, ani zła sama w sobie, zależy od partii. */
export type Kierunek = 'plus' | 'minus' | 'ryzyko' | 'zmiana';
export interface Wskazowka { tekst: string; kierunek: Kierunek }

/** Zapowiada, czego dotyczą możliwe skutki, bez podawania szans i dokładnych liczb. */
export function wskazowki(w: Swiat, o: Pick<Wydarzenie['opcje'][number], 'wyniki'>): Wskazowka[] {
  const mala = (t: string): string => (/^\p{Lu}{2}/u.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1));
  const x = new Map<string, Set<number>>();
  const dodaj = (nazwa: string, znak: number): void => { if (znak) (x.get(nazwa) ?? x.set(nazwa, new Set()).get(nazwa)!).add(znak === 0.5 ? 0 : Math.sign(znak)); };
  const opisz = (q: Skutek): void => {
    switch (q.co) {
      case 'poparcie': if (q.kto === 'najblizszy_rywal') dodaj(q.sila > 0 ? 'rywal zyskuje' : 'rywal traci', -q.sila); else dodaj('poparcie', q.sila); break;
      case 'mobilizacja': dodaj('zapał zwolenników', q.sila); break;
      case 'lider': dodaj('ocena lidera', q.delta); break;
      case 'wiarygodnosc': dodaj('wiarygodność', q.delta); break;
      case 'rozped': dodaj(q.kto === 'najblizszy_rywal' ? 'rozpęd rywala' : 'rozpęd', q.kto === 'najblizszy_rywal' ? -q.delta : q.delta); break;
      case 'znajomosc': dodaj('rozpoznawalność', q.delta); break;
      case 'niezdecydowani': dodaj('niezdecydowani', q.delta); break;
      case 'struktury': dodaj('struktury', q.delta); break;
      case 'kasa': dodaj('kasa', q.zl); break;
      case 'czlonkowie': dodaj('członkowie', q.procent); break;
      case 'rzad': dodaj('ocena rządu', q.delta); break;
      case 'polaryzacja': dodaj(q.delta > 0 ? 'rośnie polaryzacja' : 'słabnie polaryzacja', 0.5); break;
      case 'antysystem': dodaj(q.delta > 0 ? 'rosną nastroje antysystemowe' : 'słabną nastroje antysystemowe', 0.5); break;
      case 'grupa': dodaj(mala(znajdz(w.t.grupy, q.id, 'grupa').nazwa), q.delta); break;
      case 'problem': dodaj(`${q.delta > 0 ? 'rośnie' : 'słabnie'} problem: ${mala(znajdz(w.t.problemy, q.id, 'problem').nazwa)}`, -q.delta); break;
      case 'dni': dodaj('czas lidera', q.delta); break;
      case 'opinia': dodaj('poglądy wyborców', 0.5); break;
      default: break;
    }
  };
  for (const y of o.wyniki) y.skutki.forEach(opisz);
  // Skutek, który może nie wystąpić albo pójść w obie strony, to ryzyko
  return [...x].map(([tekst, z]) => ({ tekst, kierunek: z.size > 1 ? 'ryzyko' : z.has(0) ? 'zmiana' : z.has(1) ? 'plus' : 'minus' }));
}

const mandaty0 = (s: StanGry): Record<string, number> => mandatyIzby(s, 0);
const mapy = new WeakMap<object, { P: number; tydzien: number; wynik: number[][] }>();
/** Szacowane udziały [jednostka][partia]: średnia sondaży rozłożona według znanej geografii poparcia. */
export function mapaSondazowa(w: Swiat, s: StanGry): number[][] {
  const m = w.model(s);
  const stare = mapy.get(s.sondaze);
  if (stare?.P === m.P && stare.tydzien === s.tydzien) return stare.wynik;
  const g = mapaZSondazy(m, srednia(w, s), w.t.kraj.listy);
  const wynik = m.dane.jednostki.map((_, d) => {
    let razem = 0;
    for (let p = 0; p < m.P; p++) razem += g[d * m.P + p]!;
    return Array.from({ length: m.P }, (_x, p) => zaokr(g[d * m.P + p]! / razem, 4));
  });
  mapy.set(s.sondaze, { P: m.P, tydzien: s.tydzien, wynik });
  return wynik;
}

/** Sprawy, które w skrzynce decyzji stoją na górze: zmieniają los partii, a nie tylko tydzień. */
const WAZNE = /^(fabula|epoka|slowa|budzet|przywodztwo|kryzys|misja|zaufanie|oferta-rzadu|debata|glowa|kryzys-opozycja|odplyw|wstrzas)$/;
/** To, co dzieje się na mapie: budowy, wstrząsy, kryzysy, bastion i trasa lidera. */
function widokZywejMapy(s: StanGry) {
  const budowy = (s.projekty?.lista ?? []).filter((p) => p.stan === 'trwa').map((p) => ({ nr: p.nr, woj: p.miejsce.slice(0, 2), miejsce: p.miejsce, postep: Math.round(p.postep) }));
  return { budowy, bastion: s.strategia?.bastion?.woj ?? null, kryzys: s.kryzys ? { regiony: s.kryzys.regiony } : null, lider: partia(s, s.gracz).lider.region };
}
export function widok(w: Swiat, s: StanGry) {
  const { t } = w;
  const ja = partia(s, s.gracz);
  const sr = srednia(w, s);
  const dawniej = (n: number) => s.historia[Math.max(0, s.historia.length - 1 - n)];
  const sp = s.spoleczenstwo;
  const f = faza(s);
  const dni = dniDoWyborow(s);
  const mandaty = mandatyRazem(w, s);
  const lista = w.ordynacjaList(s);
  const potrzebaPodpisow = progPodpisow(w, s);
  const moja = zgloszenia(w, s, [ja]);
  // Udział typów wyborców w całym kraju potrzebny tylko do średniej poglądów
  const osie = t.model.osie.map((os, o) => ({ id: os, zmiana: zaokr(sp.opinie.reduce((a, x) => a + x[o]!, 0) / sp.opinie.length, 2), srednia: zaokr(t.model.poglady.reduce((a, x, i) => a + x[o]! + sp.opinie[i]![o]!, 0) / t.model.typy.length, 2) }));
  const ocenaRzadu = (x: number): number => zaokr(50 + x);
  return {
    data: s.data, tydzien: s.tydzien, dzien: s.dzien, dzienna: turaDzienna(w, s), tura: dlugoscTury(w, s), faza: f, gracz: s.gracz, ziarno: s.ziarno, kraj: t.kraj.nazwa,
    izby: { listy: { nazwa: lista.nazwa, mandaty }, jednomandatowe: { nazwa: ordynacja(w.reguly(s).wybory, t.kraj.jednomandatowe, s.data).nazwa } }, prog: lista.prog,
    wybory: {
      data: s.wybory.data, dni: s.wybory.data ? dni : null, komitety: s.wybory.komitety, niezarejestrowane: s.wybory.niezarejestrowane, wynik: s.wybory.wynik,
      terminKomitetu: s.wybory.data ? dodajDni(s.wybory.data, -terminKampanii(w, s, 'kampania.komitetDni')) : null, terminList: s.wybory.data ? dodajDni(s.wybory.data, -terminKampanii(w, s, 'kampania.listyDni')) : null,
      bloki: s.wybory.bloki.length ? s.wybory.bloki : bloki(w, s), pakt: s.wybory.pakt, otwarteNegocjacje: dniNaListy(w, s, 'parlament') > 0 && f !== 'po',
    },
    partie: s.partie.map((p) => ({
      id: p.id, nazwa: p.nazwa, skrot: p.skrot, kolor: p.kolor, logo: p.logo ?? null, linia: p.linia, liniaNazwa: w.linia(p.linia).nazwa, lider: nazwaOsoby(p.lider), wiekLidera: p.lider.wiek, plecLidera: p.lider.plec, strona: stronaSali(w, s, p.id), zbiorcza: p.id === t.kraj.zbiorcza,
      nowa: p.nowa, zarejestrowana: p.zarejestrowana, rzadzi: s.rzad.udzial[p.id] ?? 0, wycofana: p.wycofana ?? null,
      sondaz: zaokr((sr[p.id] ?? 0) * 100), zmiana: zaokr(((sr[p.id] ?? 0) - (dawniej(4)?.sondaze[p.id] ?? 0)) * 100),
      pozycje: (s.nastroje.pozycje[p.id] ?? w.linia(p.linia).pozycje).map((x) => zaokr(x, 2)), obietnice: p.obietnice.map((o) => o.program), relacja: Math.round(ja.relacje[p.id] ?? 0),
      roznica: p.id === s.gracz ? 0 : zaokr(roznicaPogladow(w, s, s.gracz, p.id), 2),
      rozmowa: p.id === s.gracz || p.id === t.kraj.zbiorcza ? null : {
        przeszkoda: przeszkodaPorozumienia(w, s, s.gracz, p.id),
        // Własna ocena doradców: jak wspólna lista wygląda z naszej strony
        lista: ocenPropozycje(w, s, s.gracz, p.id, 'lista', s.gracz), koalicja: ocenPropozycje(w, s, s.gracz, p.id, 'koalicja', s.gracz),
      },
    })),
    moja: {
      ...ja, znajomosc: Math.round(ja.znajomosc), relacje: undefined, struktury: Object.fromEntries(Object.entries(ja.struktury).map(([k, v]) => [k, Math.round(v)])), strukturySrednio: Math.round(wielkoscStruktur(ja)),
      bilans: bilansTygodnia(w, s, ja), ocenaLidera: Math.round(50 + s.nastroje.oceny[ja.id]!.lider), wiarygodnosc: Math.round(50 + s.nastroje.oceny[ja.id]!.wiarygodnosc), kosztObietnic: kosztObietnic(w, ja), budzetObietnic: t.parametry.budzetNaProgramy,
      maksKredyt: Math.round(maksKredyt(w, s, ja)), limitWydatkow: Math.round(limitWydatkow(w, s)),
      rejestracja: { podpisy: ja.podpisyPartii, potrzeba: liczbaRegulyPartii(w, s, 'partia.podpisyRejestracja'), tygodniDoDecyzji: ja.wniosek === null || ja.zarejestrowana ? null : Math.max(0, t.parametry.rejestracjaTygodnie - (s.tydzien - ja.wniosek)) },
      listy: { potrzeba: potrzebaPodpisow, okregi: moja.map((z) => ({ okreg: z.okreg, podpisy: z.podpisy, kandydaci: z.kobiety + z.mezczyzni, mandaty: w.okregi(s).get(z.okreg)! })), zwolnienie: lista.podpisy.zwolnieniePoCzesciOkregow ?? null },
      wyjasnienie: s.wyjasnienie.map((x) => ({ ...x, punkty: zaokr(x.punkty, 2) })),
    },
    akcje: t.akcje.map((a) => ({ ...a, koszt: kosztAkcji(w, s, ja, a), przeszkoda: przeszkoda(w, s, ja, a) })),
    sondaze: s.sondaze.slice(-60).map((x) => ({ ...x, nazwa: t.pracownie.find((p) => p.id === x.pracownia)?.nazwa ?? x.pracownia })), wewnetrzne: s.wewnetrzne,
    historia: s.historia.slice(-160),
    spoleczenstwo: {
      problemy: t.problemy.map((p) => {
        const x = sp.problemy[p.id]!;
        return { id: p.id, nazwa: p.nazwa, opis: p.opis, poziom: Math.round(x.poziom), zmiana: zaokr(x.poziom - (dawniej(8)?.problemy[p.id] ?? x.poziom)), uwaga: Math.round(x.uwaga), start: p.start, regiony: t.swiat.wojewodztwa.map((_, i) => Math.round(poziomRegionu(w, s, p.id, i))) };
      }),
      grupy: t.grupy.map((g) => ({ id: g.id, nazwa: g.nazwa, zadowolenie: Math.round(sp.grupy[g.id]!), start: g.start, problemy: t.problemy.filter((p) => p.grupy[g.id]).sort((a, b) => b.grupy[g.id]! * sp.problemy[b.id]!.poziom - a.grupy[g.id]! * sp.problemy[a.id]!.poziom).slice(0, 3).map((p) => p.nazwa) })),
      fale: sp.fale.map((x) => { const d = znajdz(t.fale, x.id, 'fala'); return { id: d.id, nazwa: d.nazwa, opis: d.opis, faza: fazaFali(x, s.tydzien), skutki: wskazowki(w, { wyniki: [{ szansa: 1, opis: '', skutki: d.skutki }] }), osie: d.skutki.flatMap((q) => (q.co === 'opinia' ? [{ os: q.os, kierunek: Math.sign(q.delta) }] : [])) }; }),
      osie, antysystem: Math.round(sp.antysystem), polaryzacja: Math.round(sp.polaryzacja), makro: Object.fromEntries(Object.entries(sp.makro).map(([k, v]) => [k, zaokr(v)])),
      ludnosc: { zgony: Math.round(s.ludnosc.zgony), dorosli: Math.round(s.ludnosc.dorosli), wyborcy: Math.round(s.ludnosc.uprawnieni.reduce((a, b) => a + b, 0)) },
    },
    rzad: {
      premier: szefRzadu(s), udzial: s.rzad.udzial, ocena: ocenaRzadu(s.nastroje.ocenaRzadu), zmiana: zaokr(s.nastroje.ocenaRzadu - (dawniej(4)?.ocenaRzadu ?? 0)), koszt: kosztProgramow(w, s), budzet: budzetProgramow(w, s),
      programy: s.rzad.programy.map((p) => { const d = znajdz(t.programy, p.id, 'program'); const wiek = s.tydzien - p.od; return { id: p.id, od: p.od, kto: p.kto, postep: Math.round(100 * Math.min(1, Math.max(0, wiek - d.opoznienie) / d.czas)), zaTygodni: Math.max(0, d.opoznienie - wiek) }; }),
      mozliwe: programyRzadu(w, s, s.gracz),
    },
    wydarzenia: s.aktywne.map((a) => {
      const d = znajdz(t.wydarzenia, a.id, 'wydarzenie');
      return { klucz: a.klucz, id: d.id, kategoria: d.kategoria, tytul: d.tytul, tekst: wstawNazwy(s, d.tekst, a.partia), termin: a.termin - s.tydzien, opcje: d.opcje.map((o) => ({ tekst: wstawNazwy(s, o.tekst, a.partia), ryzyko: o.ryzyko, skutki: wskazowki(w, o), losowe: o.wyniki.length > 1 })) };
    }),
    sprawy: s.sprawy.map((x) => ({ klucz: x.klucz, typ: x.typ, tytul: x.tytul, tekst: x.tekst, tygodni: x.termin - s.tydzien, opcje: x.opcje, obraz: x.obraz ?? null, postacie: x.postacie ?? [], watek: x.watek ?? null, wazna: WAZNE.test(x.typ), dane: x.typ === 'slowa' ? x.dane ?? null : null })), plan: s.plan, raporty: s.raporty.slice(-12), budzetSztabu: Math.round(budzetSztabu(s, ja)), zarzad: widokZarzadu(w, s), wnetrze: widokFrakcji(w, s), debaty: widokDebat(s), inicjatywy: Object.fromEntries(grajace(w, s).filter((p) => p.id !== s.gracz).map((p) => [p.id, t.interakcje.filter((d) => d.gracz).map((d) => ({ id: d.id, nazwa: d.gracz!, przeszkoda: przeszkodaInicjatywy(w, s, d, p.id) }))])),
    samorzad: { data: s.samorzad.data, koniec: s.samorzad.koniec, opieka: s.samorzad.opieka.length, rzadzimy: Object.values(s.samorzad.jednostki).some((j) => j.szef?.partia === s.gracz) },
    unia: { wybory: s.unia.dataWyborow, koniec: s.unia.koniec, zalegle: s.unia.wdrozenia.filter((x) => x.krok > 0).length, zamrozone: s.unia.fundusze.zamrozone > 0, glosowania: doGlosowaniaUE(s).map((a) => ({ nr: a.nr, nazwa: wzorAktu(w, a).nazwa, gdzie: a.etap as 'parlament' | 'rada' })), ostatnie: s.unia.glosowania.flatMap((g) => { const a = s.unia.akty.find((x) => x.nr === g.nr); return a ? [{ nr: g.nr, gdzie: g.gdzie, nazwa: wzorAktu(w, a).nazwa, przyjete: (g.gdzie === 'rada' ? a.rada : a.pe)!.przyjete }] : []; }) },
    parlamentTydzien: wTygodniu(s), panstwo: widokPanstwa(w, s), naObrady: prowadziNaObrady(s), posiedzenie: porzadekObradTygodnia(w, s).map((x) => ({ ...x, komisja: x.komisja ? znajdz(t.komisje, x.komisja, 'komisja').nazwa : null })), sondazeAWynik: s.archiwum.map((a) => ({ data: a.data, partie: Object.entries(a.partie).filter(([id]) => id !== t.kraj.zbiorcza && a.przed[id]).map(([id, x]) => ({ id, wynik: x.procent, sondaz: a.przed[id]!.sondaz, nastroje: a.przed[id]!.nastroje })).filter((x) => x.wynik >= 0.5 || x.sondaz >= 0.5).sort((x, y) => y.wynik - x.wynik) })), komitetySondaz: s.wybory.wynik ? [] : (s.wybory.komitety.length ? s.wybory.komitety : s.porozumienia.parlament).filter((k) => k.czlonkowie.length > 1).map((k) => ({ nazwa: k.nazwa, forma: 'rodzaj' in k ? (k.rodzaj === 'koalicja' ? 'koalicja' as const : 'lista' as const) : k.forma, czlonkowie: k.czlonkowie, sondaz: zaokr(100 * k.czlonkowie.reduce((a, id) => a + (sr[id] ?? 0), 0)) })), kadencja: s.parlament.kadencja, koniecKadencji: s.parlament.koniec, przemowienie: s.wybory.przemowienie ?? null, tworzeRzad: s.rzad.proces?.kandydat === s.gracz && !s.wybory.wynik, mandatyKlubow: mandaty0(s),
    oferty: s.oferty.map((o) => ({ ...o, doListy: naLiscieZ(s, o.arena), tygodni: o.termin - s.tydzien, arenaNazwa: NAZWY_AREN[o.arena], prog: progiAreny(w, s, o.arena) })), porozumienia: s.porozumienia.parlament, wieczory: s.wieczory, uroczystosci: widokUroczystosci(s),
    /** Wybory, które już są w kalendarzu, najbliższe pierwsze. */
    najblizsze: [{ rodzaj: 'parlament' as const, data: s.wybory.wynik ? null : s.wybory.data }, ...(['glowa', 'samorzad', 'unia'] as const).map((rodzaj) => ({ rodzaj, data: dataKampanii(s, rodzaj) }))].flatMap((x) => (x.data && x.data > s.data ? [{ rodzaj: x.rodzaj, data: x.data, nazwa: NAZWY_WYBOROW[x.rodzaj], dni: dniMiedzy(s.data, x.data), druga: x.rodzaj === 'glowa' ? !!s.glowa.wybory?.druga : x.rodzaj === 'samorzad' && !s.samorzad.data }] : [])).sort((a, b) => a.dni - b.dni),
    rozped: widokRozpedu(w, s), przeplywy: widokPrzeplywow(w, s), wiadomosci: s.wiadomosci, redakcje: widokMediow(w, s), wstrzasy: widokWstrzasow(w, s), grafik: widokGrafiku(w, s), archiwumPartii: widokArchiwum(s), slady: s.slady.slice(-25).reverse(),
    fabuly: widokFabul(w, s), epoki: widokEpok(w, s), rywale: widokRywali(w, s), nastepca: widokNastepcy(s), strategia: widokStrategii(w, s), studio: widokStudia(w, s), zaczepka: widokZaczepki(w, s), protesty: widokProtestow(w, s), poWyborach: widokPoWyborach(s), tempo: tempoGry(s), zalatwione: (s.zalatwione ?? []).slice().reverse(), prasa: (s.prasa ?? []).slice().reverse(), scenariusz: w.t.scenariusze.find((x) => x.id === s.scenariusz)?.nazwa ?? null,
    punktyKomisji: Math.floor(s.parlament.wplywy ?? 2), samouczek: s.samouczek ?? null, mapaZywa: widokZywejMapy(s), noweOsiagniecia: (s.osiagniecia ?? []).filter((o) => o.data && o.data >= dodajDni(s.data, -21)).map((o) => ({ id: o.id, nazwa: znajdz(t.osiagniecia, o.id, 'osiągnięcie').nazwa, opis: znajdz(t.osiagniecia, o.id, 'osiągnięcie').opis, obraz: znajdz(t.osiagniecia, o.id, 'osiągnięcie').obraz, data: o.data })),
    rok: (() => { const r2 = s.roczniki?.findLast((y) => y.zamkniety); return r2 && dniMiedzy(r2.do.data, s.data) < 45 ? r2.rok : null; })(),
    media: s.media, kronika: s.kronika.slice(-450),
  };
}
/** Partie, które zniknęły w trakcie gry: kiedy, dlaczego i jak wysoko zaszły. */
function widokArchiwum(s: StanGry) {
  return s.partie.filter((p) => p.wycofana !== undefined).map((p) => {
    const l = s.historia.filter((h) => h.sondaze[p.id] !== undefined);
    const szczyt = l.reduce((a, h) => (h.sondaze[p.id]! > a.ile ? { ile: h.sondaze[p.id]!, data: h.data } : a), { ile: 0, data: s.data });
    return { id: p.id, powod: p.wycofana!, od: l[0]?.data ?? null, do: l.at(-1)?.data ?? null, szczyt: zaokr(100 * szczyt.ile), dataSzczytu: szczyt.data, wpisy: s.kronika.filter((k) => k.partia === p.id && k.wazne).slice(-6).reverse().map((k) => ({ data: k.data, tekst: k.tekst })) };
  }).sort((a, b) => ((a.do ?? '') < (b.do ?? '') ? 1 : -1));
}
export type Widok = ReturnType<typeof widok>;

/** Niezmienne w trakcie gry: opisy, geografia i słowniki. Interfejs pobiera je raz. */
export function slowniki(w: Swiat) {
  const { t } = w;
  return {
    kraj: t.kraj.nazwa, wystapienia: { okazje: t.wystapienia.okazje, tony: t.wystapienia.tony }, limitBudzetu: LIMIT_BUDZETU, bilansBudzetu: BILANS_BUDZETU, scenariusze: t.scenariusze.map(({ id, nazwa, opis, obraz, trudnosc, dla }) => ({ id, nazwa, opis, obraz, trudnosc, dla })), start: t.kraj.start, cechy: CECHY, osie: t.osie, typy: t.model.typy, linie: t.linie, programy: t.programy, wojewodztwa: t.swiat.wojewodztwa, przeszlosci: t.przeszlosci, punktyCech: PUNKTY_CECH, zakresCech: ZAKRES_CECH,
    historia: t.historia, media: t.media, wiekiMediow: w.wieki, jednostki: t.model.jednostki.map((j) => ({ id: j.id, woj: j.woj, okreg: j.okreg, nazwa: t.swiat.nazwy[j.id] ?? 'Głosujący za granicą' })), okregi: t.kraj.okregi, koloryPartii: t.nazwy.kolory, resorty: t.resorty, ustroj: t.ustroj, plany: t.plany, tony: TONY.map((x) => ({ ...x })), izby: t.kraj.ustroj.izby, zbiorcza: t.kraj.zbiorcza,
    partie: t.partie.filter((p) => p.id !== t.kraj.zbiorcza).map((p) => ({ ...p, sondaz: zaokr((t.model.start[p.id] ?? 0) * 100), rzadzi: t.kraj.rzad[p.id] ?? 0 })), problemy: t.problemy.map((p) => ({ id: p.id, nazwa: p.nazwa })), parametry: t.parametry, podpisyRejestracja: regula(t.regulyPartii, 'partia.podpisyRejestracja', t.kraj.start).wartosc as number,
  };
}
export type Slowniki = ReturnType<typeof slowniki>;

/** „Gdyby wybory były dziś”: liczone z sondaży i planowanych komitetów. */
export function prognozaGracza(w: Swiat, s: StanGry, losowania = 200) {
  const o = w.ordynacjaList(s);
  const lista = s.wybory.komitety.length ? s.wybory.komitety : komitety(w, s);
  const poId = new Map(lista.map((k) => [k.id, k]));
  const m = w.model(s);
  const pr = prognozuj(m, srednia(w, s), {
    ordynacja: o, okregi: w.okregi(s), rodzaj: w.t.kraj.listy, pole: w.pole, ziarno: `${s.ziarno}/${s.tydzien}`, losowania,
    komitety: lista.map((k) => ({ id: k.id, rodzaj: k.rodzaj })), sklady: new Map(lista.map((k) => [k.id, k.czlonkowie])),
  });
  const wiekszosc = Math.floor(mandatyRazem(w, s) / 2) + 1;
  const rzadzace = lista.filter((k) => k.czlonkowie.some((id) => s.rzad.udzial[id])).map((k) => k.id);
  return {
    losowania, wiekszosc, partie: pr.partie.map((p) => ({ ...p, nazwa: poId.get(p.id)!.nazwa, kolor: poId.get(p.id)!.kolor })),
    rzad: pr.szansaWiekszosci(rzadzace, wiekszosc), opozycja: pr.szansaWiekszosci(lista.filter((k) => !rzadzace.includes(k.id) && k.id !== w.t.kraj.zbiorcza).map((k) => k.id), wiekszosc),
  };
}
export type PrognozaGracza = ReturnType<typeof prognozaGracza>;

function widokZarzadu(w: Swiat, s: StanGry) {
  const p = partia(s, s.gracz);
  const ludzie = s.osoby.filter((o) => o.partia === p.id);
  return {
    funkcje: FUNKCJE_ZARZADU.map((f) => { const o = ludzie.find((x) => x.id === p.zarzad[f.id]); return { id: f.id, nazwa: f.nazwa, opis: f.opis, cecha: f.cecha, osoba: o ? { id: o.id, nazwa: nazwaOsoby(o), ocena: Math.round(o.cechy[f.cecha]), lojalnosc: Math.round(o.lojalnosc), ambicja: Math.round(o.ambicja), plec: o.plec, wiek: o.wiek, cel: charakter(w, o).cel.nazwa, usposobienie: charakter(w, o).usposobienie.nazwa, doLidera: Math.round(stosunek(s, o.id, p.lider.id)) } : null, wplyw: Math.round(100 * (wplywZarzadu(s, p, f.id) - 1)) }; }),
    // Kto przy stole się lubi, a kto nie: z tego biorą się sojusze i kłótnie
    pary: (s.ludzie?.wiezi ?? []).filter((v) => Math.abs(v.ile) >= 15 && [v.a, v.b].every((id) => id === p.lider.id || Object.values(p.zarzad).includes(id))).map((v) => ({ a: v.a, b: v.b, ile: Math.round(v.ile), powod: v.powod })), lider: p.lider.id,
    kandydaci: ludzie.map((o) => ({ id: o.id, nazwa: nazwaOsoby(o), plec: o.plec, wiek: o.wiek, ambicja: Math.round(o.ambicja), cechy: o.cechy, lojalnosc: Math.round(o.lojalnosc) })).sort((a, b) => (a.nazwa < b.nazwa ? -1 : 1)),
  };
}
function widokDebat(s: StanGry) {
  return [...s.debaty].filter((d) => !d.rundy || d.rundy.length).sort((a, b) => (a.data < b.data ? 1 : -1)).map((d) => ({
    id: d.id, data: d.data, nazwa: d.nazwa, opis: d.opis, odbyta: !!d.rundy, rundy: d.rundy ?? [],
    uczestnicy: Object.entries(d.uczestnicy).map(([id, u]) => ({ partia: id, nazwa: nazwaOsoby(osoba(s, u.osoba)?.o ?? partia(s, id).lider), osoba: u.osoba, nieobecny: !!u.nieobecny, nota: d.noty?.[id] ?? null, ...(id === s.gracz ? { przygotowanie: u.przygotowanie, taktyka: u.taktyka } : {}) })).sort((a, b) => (b.nota ?? 0) - (a.nota ?? 0)),
  }));
}
/** Co działo się w izbach od poprzedniego posiedzenia: głosowania i podpisy, żeby nic nie szło bokiem. */
function wTygodniu(s: StanGry) {
  const od = dodajDni(s.data, -7 * CO_ILE_POSIEDZENIE);
  const druki = s.parlament.druki;
  return {
    glosowania: [...s.parlament.glosowania.map((g) => ({ g, druk: null as number | null })), ...druki.flatMap((d) => d.glosowania.map((g) => ({ g, druk: d.id as number | null })))].filter(({ g }) => g.data >= od).sort((a, b) => b.g.id - a.g.id).slice(0, 8)
      .map(({ g, druk }) => ({ id: g.id, druk, izba: g.izba, komisja: !!g.komisja, sprawa: g.sprawa, za: g.za, przeciw: g.przeciw, wstrzymalo: g.wstrzymalo, przyjete: g.przyjete, wybor: !!g.kandydaci, my: g.kluby[s.gracz]?.stanowisko ?? null })),
    decyzje: druki.filter((d) => d.decyzja && d.decyzja.data >= od).map((d) => ({ druk: d.id, ustawa: d.nazwa, ...d.decyzja! })),
    wToku: druki.filter((d) => !KONCOWE.has(d.etap)).length,
  };
}
